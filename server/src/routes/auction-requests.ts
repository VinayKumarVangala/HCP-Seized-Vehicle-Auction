// Auction Incharge requests (withdrawal, carry-forward, reserve change), the Auction Admin's

// approvals inbox and the auction-side dashboard figures (docs/FEATv3.md §5.4, §5.5)

import { Router } from "express"

import type { RequestHandler } from "express"

import { z } from "zod"

import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  auctionRequests,
  disposalProposals,
  ownershipClaims,
  rtoBatches,
  rtoBatchVehicles,
  saleEvents,
  saleLots,
  users,
  vehicleCollectionRecords,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can, requirePermission } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

import { vehicleScope } from "../lib/vehicles.js"

import { HANDED_OFF } from "../lib/vehicle-stage.js"

import { changed, invalid, istToday } from "../lib/auction-stage.js"

import { approvedCategory, loadLot } from "../lib/sales.js"

const router = Router()

const VIEWERS = new Set(["AuctionAdmin", "AuctionIncharge", "SuperAdmin"])

router.use(requireAuth, ((req, _res, next) => {
  if (VIEWERS.has(req.user!.role)) return next()

  throw new AppError(
    403,
    "FORBIDDEN",
    "You do not have permission for this action",
  )
}) as RequestHandler)

const TYPE_LABEL = {
  carry_forward: "carry forward",

  withdrawal: "withdrawal",

  reserve_change: "reserve price change",
} as const

const columns = {
  id: auctionRequests.id,

  type: auctionRequests.type,

  lotId: auctionRequests.lotId,

  caseId: auctionRequests.caseId,

  reason: auctionRequests.reason,

  newReservePrice: auctionRequests.newReservePrice,

  status: auctionRequests.status,

  requestedBy: auctionRequests.requestedBy,

  requestedByName: auctionRequests.requestedByName,

  requestedAt: auctionRequests.requestedAt,

  decidedByName: auctionRequests.decidedByName,

  decidedAt: auctionRequests.decidedAt,

  decisionNote: auctionRequests.decisionNote,

  collectionNumber: vehicleCollectionRecords.collectionNumber,

  eventId: saleEvents.id,

  eventNumber: saleEvents.eventNumber,

  eventDate: saleEvents.eventDate,

  lotNo: saleLots.lotNo,

  lotStatus: saleLots.status,

  reservePrice: saleLots.reservePrice,
}

const requestQuery = () =>
  db.select(columns)

    .from(auctionRequests)

    .innerJoin(saleLots, eq(auctionRequests.lotId, saleLots.id))

    .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

    .innerJoin(
      vehicleCollectionRecords,
      eq(auctionRequests.caseId, vehicleCollectionRecords.id),
    )

/* ── List ────────────────────────────────────────────────────────────────── */

const listSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "cancelled"]).optional(),

  type: z.enum(["carry_forward", "withdrawal", "reserve_change"]).optional(),

  caseId: z.string().uuid().optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const user = req.user!

  const c: SQL[] = []

  if (q.status) c.push(eq(auctionRequests.status, q.status))

  if (q.type) c.push(eq(auctionRequests.type, q.type))

  if (q.caseId) c.push(eq(auctionRequests.caseId, q.caseId))

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    requestQuery()

      .where(where)

      .orderBy(desc(auctionRequests.requestedAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db
      .select({ n: sql<number>`count(*)::int` })
      .from(auctionRequests)
      .where(where),
  ])

  const total = count?.n ?? 0

  res.json({
    data: rows.map((r) => ({
      ...r,

      actions: {
        decide:
          r.status === "pending" && can(user.role, "carry-forward:approve"),

        cancel: r.status === "pending" && r.requestedBy === user.sub,
      },
    })),

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

/* ── Raise (Auction Incharge) ────────────────────────────────────────────── */

const createSchema = z.object({
  type: z.enum(["carry_forward", "withdrawal", "reserve_change"]),

  eventId: z.string().uuid(),

  lotId: z.string().uuid(),

  reason: z.string().trim().min(5).max(1000),

  newReservePrice: z.coerce.number().positive().max(100_000_000).optional(),
})

router.post("/", validate(createSchema), async (req, res) => {
  const user = req.user!

  if (user.role !== "AuctionIncharge")
    throw new AppError(
      403,
      "FORBIDDEN",
      "Requests are raised by the Auction Incharge",
    )

  const body = req.body as z.infer<typeof createSchema>

  const row = await loadLot(body.eventId, body.lotId)

  const [pending] = await db

    .select({ id: auctionRequests.id })

    .from(auctionRequests)

    .where(
      and(
        eq(auctionRequests.lotId, row.lot.id),
        eq(auctionRequests.status, "pending"),
      ),
    )

    .limit(1)

  if (pending)
    throw new AppError(
      409,
      "REQUEST_OPEN",
      "A request for this lot is already waiting for the Auction Admin",
    )

  if (body.type === "carry_forward") {
    if (row.lot.status !== "unsold" || row.lot.carriedForward)
      throw new AppError(
        409,
        "WRONG_STAGE",
        "Only an unsold lot that has not been carried forward can be proposed",
      )
  } else {
    if (row.lot.status !== "open" || row.event.status === "closed")
      throw new AppError(
        409,
        "WRONG_STAGE",
        "Only an open lot of an event that is not closed can be changed",
      )

    if (body.type === "reserve_change" && !body.newReservePrice)
      throw invalid("newReservePrice", "Enter the new reserve price")
  }

  const [created] = await db

    .insert(auctionRequests)

    .values({
      type: body.type,

      lotId: row.lot.id,

      caseId: row.lot.caseId,

      reason: body.reason,

      newReservePrice:
        body.type === "reserve_change" ? String(body.newReservePrice) : null,

      requestedBy: user.sub,

      requestedByName: user.name,
    })

    .returning({ id: auctionRequests.id })

  await logActivity(req, {
    action: `request.${body.type}`,

    summary: `Requested ${TYPE_LABEL[body.type]} of lot ${row.lot.lotNo} (${row.event.eventNumber})${
      body.type === "reserve_change"
        ? ` to ₹${body.newReservePrice!.toLocaleString("en-IN")}`
        : ""
    }: ${body.reason}`,

    entityType: "vehicle",

    entityId: row.lot.caseId,

    entityRef: row.ref,
  })

  const [out] = await requestQuery().where(eq(auctionRequests.id, created!.id))

  res.status(201).json(out)
})

/* ── Decide (Auction Admin) / cancel (requester) ─────────────────────────── */

router.post(
  "/:id/decide",

  requirePermission("carry-forward:approve"),

  validate(
    z.object({
      decision: z.enum(["approve", "reject"]),
      note: z.string().trim().min(3).max(1000),
    }),
  ),

  async (req, res) => {
    const user = req.user!

    if (!can(user.role, "carry-forward:approve"))
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only the Auction Admin decides requests",
      )

    const { decision, note } = req.body as {
      decision: "approve" | "reject"
      note: string
    }

    const [r] = await db
      .select()
      .from(auctionRequests)
      .where(eq(auctionRequests.id, idParam(req)))
      .limit(1)

    if (!r) throw new AppError(404, "NOT_FOUND", "Record not found")

    if (r.status !== "pending")
      throw new AppError(
        409,
        "WRONG_STAGE",
        "This request has already been decided",
      )

    const [lotRow] = await db
      .select({ eventId: saleLots.eventId })
      .from(saleLots)
      .where(eq(saleLots.id, r.lotId))
      .limit(1)

    if (!lotRow) throw new AppError(404, "NOT_FOUND", "Record not found")

    const row = await loadLot(lotRow.eventId, r.lotId)

    const now = new Date()

    const approve = decision === "approve"

    await db.transaction(async (tx) => {
      const [locked] = await tx

        .update(auctionRequests)

        .set({
          status: approve ? "approved" : "rejected",
          decidedByName: user.name,
          decidedAt: now,
          decisionNote: note,
        })

        .where(
          and(
            eq(auctionRequests.id, r.id),
            eq(auctionRequests.status, "pending"),
          ),
        )

        .returning({ id: auctionRequests.id })

      if (!locked) throw changed()

      if (!approve) return

      if (r.type === "carry_forward") {
        if (row.lot.status !== "unsold" || row.lot.carriedForward)
          throw changed()

        await tx
          .update(saleLots)
          .set({ carriedForward: true, updatedAt: now })
          .where(eq(saleLots.id, r.lotId))

        const [moved] = await tx

          .update(vehicleCollectionRecords)

          .set({ status: "auction_approved", updatedAt: now })

          .where(
            and(
              eq(vehicleCollectionRecords.id, r.caseId),
              eq(vehicleCollectionRecords.status, "unsold"),
            ),
          )

          .returning({ id: vehicleCollectionRecords.id })

        if (!moved) throw changed()
      } else if (r.type === "withdrawal") {
        if (row.lot.status !== "open") throw changed()

        await tx
          .update(saleLots)
          .set({
            status: "withdrawn",
            resultRemarks: `Withdrawn: ${r.reason}`,
            resultAt: now,
            resultByName: user.name,
            updatedAt: now,
          })
          .where(eq(saleLots.id, r.lotId))

        await tx

          .update(vehicleCollectionRecords)

          .set({ status: "auction_approved", updatedAt: now })

          .where(
            and(
              eq(vehicleCollectionRecords.id, r.caseId),
              eq(vehicleCollectionRecords.status, "in_auction"),
            ),
          )
      } else {
        if (row.lot.status !== "open") throw changed()

        await tx
          .update(saleLots)
          .set({ reservePrice: r.newReservePrice!, updatedAt: now })
          .where(eq(saleLots.id, r.lotId))
      }
    })

    const what = TYPE_LABEL[(r.type as keyof typeof TYPE_LABEL)] ?? r.type

    await logActivity(req, {
      action: `request.${decision}`,

      summary: `${
        approve ? "Approved" : "Rejected"
      } ${what} of lot ${row.lot.lotNo} (${row.event.eventNumber}): ${note}`,

      entityType: "vehicle",

      entityId: r.caseId,

      entityRef: row.ref,

      before: {
        lotStatus: row.lot.status,
        reservePrice: Number(row.lot.reservePrice),
        carriedForward: row.lot.carriedForward,
      },
    })

    const [out] = await requestQuery().where(eq(auctionRequests.id, r.id))

    res.json(out)
  },
)

router.post("/:id/cancel", async (req, res) => {
  const user = req.user!

  const [r] = await db
    .select()
    .from(auctionRequests)
    .where(eq(auctionRequests.id, idParam(req)))
    .limit(1)

  if (!r) throw new AppError(404, "NOT_FOUND", "Record not found")

  if (r.requestedBy !== user.sub)
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the officer who raised the request can cancel it",
    )

  const [done] = await db

    .update(auctionRequests)

    .set({
      status: "cancelled",
      decidedAt: new Date(),
      decidedByName: user.name,
    })

    .where(
      and(eq(auctionRequests.id, r.id), eq(auctionRequests.status, "pending")),
    )

    .returning({ id: auctionRequests.id })

  if (!done)
    throw new AppError(
      409,
      "WRONG_STAGE",
      "This request has already been decided",
    )

  await logActivity(req, {
    action: "request.cancel",

    summary: `Cancelled the ${TYPE_LABEL[(r.type as keyof typeof TYPE_LABEL)] ?? r.type} request`,

    entityType: "vehicle",

    entityId: r.caseId,
  })

  const [out] = await requestQuery().where(eq(auctionRequests.id, r.id))

  res.json(out)
})

/* ── Dashboard figures for the auction side ──────────────────────────────── */

const OPEN_CLAIMS = [
  "registered",
  "documents_pending",
  "verified",
  "discrepancy",
  "approved",
] as const

router.get("/dashboard", async (req, res) => {
  const user = req.user!

  const scope = vehicleScope(user)

  const today = istToday()

  const auctionHold = sql`(${vehicleCollectionRecords.status} = 'court_hold' and exists (select 1 from court_stays cs where cs.collection_record_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and cs.status = 'active' and cs.status_before = any(${sql.raw(`ARRAY[${HANDED_OFF.map((s) => `'${s}'`).join(",")}]`)})))`

  const byStatus = await db

    .select({
      status: vehicleCollectionRecords.status,

      category: approvedCategory,

      source: vehicleCollectionRecords.sourceDepartment,

      n: sql<number>`count(*)::int`,
    })

    .from(vehicleCollectionRecords)

    .where(
      and(
        sql`(${inArray(vehicleCollectionRecords.status, [...HANDED_OFF])} or ${auctionHold})`,
        scope,
      ),
    )

    .groupBy(
      vehicleCollectionRecords.status,
      approvedCategory,
      vehicleCollectionRecords.sourceDepartment,
    )

  const one = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0

  const count = sql<number>`count(*)::int`

  const [
    rtoInProgress,

    proposalsAwaitingOrder,

    requestsPending,

    eventsDraft,

    eventsToClose,

    lotsAwaitingResults,

    paymentsPending,

    paymentsOverdue,

    paymentsToVerify,

    handoversPending,

    reclaimsOpen,

    reclaimsToDecide,
  ] = await Promise.all([
    one(
      db
        .select({ n: count })
        .from(rtoBatches)
        .where(eq(rtoBatches.status, "forwarded")),
    ),

    one(
      db
        .select({ n: count })
        .from(disposalProposals)
        .where(eq(disposalProposals.status, "submitted")),
    ),

    one(
      db
        .select({ n: count })
        .from(auctionRequests)
        .where(eq(auctionRequests.status, "pending")),
    ),

    one(
      db
        .select({ n: count })
        .from(saleEvents)
        .where(eq(saleEvents.status, "draft")),
    ),

    one(
      db
        .select({ n: count })
        .from(saleEvents)
        .where(
          and(
            eq(saleEvents.status, "scheduled"),
            sql`${saleEvents.eventDate} < ${today}`,
          ),
        ),
    ),

    one(
      db

        .select({ n: count })

        .from(saleLots)

        .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

        .where(
          and(
            eq(saleEvents.status, "scheduled"),
            sql`${saleEvents.eventDate} <= ${today}`,
            eq(saleLots.status, "open"),
          ),
        ),
    ),

    one(
      db
        .select({ n: count })
        .from(saleLots)
        .where(
          and(
            eq(saleLots.status, "sold"),
            sql`not exists (select 1 from sale_payments p where p.lot_id = ${sql.raw(`"sale_lots"."id"`)})`,
          ),
        ),
    ),

    one(
      db

        .select({ n: count })

        .from(saleLots)

        .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

        .where(
          and(
            eq(saleLots.status, "sold"),

            sql`not exists (select 1 from sale_payments p where p.lot_id = ${sql.raw(`"sale_lots"."id"`)})`,

            sql`${saleEvents.eventDate} + ${saleEvents.paymentDays} < ${today}::date`,
          ),
        ),
    ),

    one(
      db
        .select({ n: count })
        .from(saleLots)
        .where(
          sql`exists (select 1 from sale_payments p where p.lot_id = ${sql.raw(`"sale_lots"."id"`)} and p.verified_at is null)`,
        ),
    ),

    one(
      db
        .select({ n: count })
        .from(saleLots)
        .where(
          sql`exists (select 1 from sale_payments p where p.lot_id = ${sql.raw(`"sale_lots"."id"`)} and p.verified_at is not null and p.handover_date is null)`,
        ),
    ),

    one(
      db

        .select({ n: count })

        .from(ownershipClaims)

        .innerJoin(
          vehicleCollectionRecords,
          eq(ownershipClaims.collectionRecordId, vehicleCollectionRecords.id),
        )

        .where(
          and(
            eq(ownershipClaims.stage, "auction"),
            inArray(ownershipClaims.status, [...OPEN_CLAIMS]),
            scope,
          ),
        ),
    ),

    one(
      db

        .select({ n: count })

        .from(ownershipClaims)

        .where(
          and(
            eq(ownershipClaims.stage, "auction"),
            inArray(ownershipClaims.status, ["verified", "discrepancy"]),
          ),
        ),
    ),
  ])

  const events = await db

    .select({
      id: saleEvents.id,

      eventNumber: saleEvents.eventNumber,

      title: saleEvents.title,

      venue: saleEvents.venue,

      eventDate: saleEvents.eventDate,

      status: saleEvents.status,

      lots: sql<number>`(select count(*)::int from sale_lots x where x.event_id = ${sql.raw(`"sale_events"."id"`)})`,
    })

    .from(saleEvents)

    .where(and(inArray(saleEvents.status, ["draft", "scheduled"])))

    .orderBy(asc(saleEvents.eventDate))

    .limit(8)

  const inspectors = can(user.role, "rto-batch:manage")
    ? await db

        .select({
          id: users.id,

          name: users.name,

          assigned: sql<number>`count(${rtoBatchVehicles.id})::int`,

          inspected: sql<number>`count(${rtoBatchVehicles.classification})::int`,
        })

        .from(users)

        .leftJoin(
          rtoBatches,
          and(
            eq(rtoBatches.inspectorId, users.id),
            inArray(rtoBatches.status, ["forwarded", "completed"]),
          ),
        )

        .leftJoin(rtoBatchVehicles, eq(rtoBatchVehicles.batchId, rtoBatches.id))

        .where(and(eq(users.role, "RTOInspector"), eq(users.status, "active")))

        .groupBy(users.id, users.name)

        .orderBy(asc(users.name))
    : []

  res.json({
    byStatus,

    tasks: {
      rtoInProgress,

      proposalsAwaitingOrder,

      requestsPending,

      eventsDraft,

      eventsToClose,

      lotsAwaitingResults,

      paymentsPending,

      paymentsOverdue,

      paymentsToVerify,

      handoversPending,

      reclaimsOpen,

      reclaimsToDecide,
    },

    events,

    inspectors,
  })
})

/* ── Approvals inbox (Auction Admin) ─────────────────────────────────────── */

router.get("/inbox", async (req, res) => {
  const user = req.user!

  if (user.role !== "AuctionAdmin" && user.role !== "SuperAdmin")
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission for this action",
    )

  const [requests, proposals, reclaims] = await Promise.all([
    requestQuery()
      .where(eq(auctionRequests.status, "pending"))
      .orderBy(asc(auctionRequests.requestedAt))
      .limit(100),

    db

      .select({
        id: disposalProposals.id,

        proposalNumber: disposalProposals.proposalNumber,

        submittedAt: disposalProposals.submittedAt,

        vehicles: sql<number>`(select count(*)::int from disposal_proposal_vehicles x where x.proposal_id = ${sql.raw(`"disposal_proposals"."id"`)})`,
      })

      .from(disposalProposals)

      .where(eq(disposalProposals.status, "submitted"))

      .orderBy(asc(disposalProposals.submittedAt)),

    db

      .select({
        id: ownershipClaims.id,

        claimNumber: ownershipClaims.claimNumber,

        claimantName: ownershipClaims.claimantName,

        status: ownershipClaims.status,

        filedAt: ownershipClaims.filedAt,

        caseId: vehicleCollectionRecords.id,

        collectionNumber: vehicleCollectionRecords.collectionNumber,
      })

      .from(ownershipClaims)

      .innerJoin(
        vehicleCollectionRecords,
        eq(ownershipClaims.collectionRecordId, vehicleCollectionRecords.id),
      )

      .where(
        and(
          eq(ownershipClaims.stage, "auction"),
          inArray(ownershipClaims.status, [
            "registered",
            "documents_pending",
            "verified",
            "discrepancy",
          ]),
        ),
      )

      .orderBy(asc(ownershipClaims.filedAt)),
  ])

  res.json({ requests, proposals, reclaims })
})

export default router
