// Offline auction events (docs/FEATv3.md §5.4, §5.5)

// draft (lots added) → scheduled (vehicles in_auction; catalogue may be published) → results →

// closed (every lot sold / unsold / withdrawn). Sold → payment → verified → handover.

import { noOpenRequest } from "../lib/public-portal.js"

import { Router } from "express"

import type { Request, RequestHandler } from "express"

import { z } from "zod"

import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  policeStations,
  saleEvents,
  saleLots,
  salePayments,
  storedFiles,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can } from "../lib/permissions.js"

import { logActivity, logMany } from "../lib/activity.js"

import { vehicleScope } from "../lib/vehicles.js"

import {
  PROOF_LABELS,
  assertAuctionFile,
  caseColumns,
  cautionMissing,
  changed,
  invalid,
  istToday,
  missingProofs,
  nextNumber,
  proofColumns,
  vehicleEntries,
} from "../lib/auction-stage.js"

/** Proofs a lot still lacks: the vehicle's certificate / valuation, and the sale proof once sold */
const lotMissing = (r: {
  lotStatus: string
  saleProofFileId: string | null
  classification: string | null
  certificateFileId: string | null
  valuationFileId: string | null
}) => {
  const out = missingProofs(r)
  if (r.lotStatus === "sold" && !r.saleProofFileId) out.push(PROOF_LABELS.sale)
  return out
}

import {
  BUYER_ID_TYPES,
  approvedCategory,
  loadLot,
  recordResult,
} from "../lib/sales.js"

const router = Router()

type SaleEvent = typeof saleEvents.$inferSelect

const VIEWERS = new Set(["AuctionAdmin", "AuctionIncharge", "SuperAdmin"])

router.use(requireAuth, ((req, _res, next) => {
  if (VIEWERS.has(req.user!.role)) return next()

  throw new AppError(
    403,

    "FORBIDDEN",

    "You do not have permission for this action",
  )
}) as RequestHandler)

const canManage: RequestHandler = (req, _res, next) => {
  if (can(req.user!.role, "auction-event:manage")) return next()

  throw new AppError(
    403,

    "FORBIDDEN",

    "You do not have permission for this action",
  )
}

const forbid = () =>
  new AppError(403, "FORBIDDEN", "You do not have permission for this action")

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const money = z.coerce.number().min(0).max(100_000_000)

async function loadEvent(id: string): Promise<SaleEvent> {
  const [row] = await db

    .select()

    .from(saleEvents)

    .where(eq(saleEvents.id, id))

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

function assertStatus(
  e: SaleEvent,

  allowed: SaleEvent["status"][],

  what: string,
) {
  if (!allowed.includes(e.status))
    throw new AppError(
      409,

      "WRONG_STAGE",

      `${what} is not possible at this stage of the event`,
    )
}

const addDays = (iso: string, days: number) =>
  new Date(new Date(`${iso}T00:00:00Z`).getTime() + days * 86_400_000)

    .toISOString()

    .slice(0, 10)

/* ── List ────────────────────────────────────────────────────────────────── */

const E_ID = sql.raw(`"sale_events"."id"`)

const counts = {
  lotCount: sql<number>`(select count(*)::int from sale_lots x where x.event_id = ${E_ID})`,

  openCount: sql<number>`(select count(*)::int from sale_lots x where x.event_id = ${E_ID} and x.status = 'open')`,

  soldCount: sql<number>`(select count(*)::int from sale_lots x where x.event_id = ${E_ID} and x.status = 'sold')`,

  unsoldCount: sql<number>`(select count(*)::int from sale_lots x where x.event_id = ${E_ID} and x.status = 'unsold')`,

  soldTotal: sql<string>`(select coalesce(sum(x.amount), 0)::text from sale_lots x where x.event_id = ${E_ID} and x.status = 'sold')`,
}

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z.enum(["draft", "scheduled", "closed"]).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const c: SQL[] = []

  if (q.status) c.push(eq(saleEvents.status, q.status))

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(saleEvents.eventNumber, term),

        ilike(saleEvents.title, term),

        ilike(saleEvents.venue, term),
      )!,
    )
  }

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    db

      .select({
        id: saleEvents.id,

        eventNumber: saleEvents.eventNumber,

        title: saleEvents.title,

        venue: saleEvents.venue,

        eventDate: saleEvents.eventDate,

        status: saleEvents.status,

        catalogPublished: saleEvents.catalogPublished,

        paymentDays: saleEvents.paymentDays,

        closedAt: saleEvents.closedAt,

        ...counts,
      })

      .from(saleEvents)

      .where(where)

      .orderBy(desc(saleEvents.eventDate), desc(saleEvents.createdAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db.select({ n: sql<number>`count(*)::int` }).from(saleEvents).where(where),
  ])

  const total = count?.n ?? 0

  res.json({
    data: rows,

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

/* ── Vehicles approved for auction and not in an open lot ────────────────── */

const inOpenLot = () =>
  db.select({ id: saleLots.caseId })

    .from(saleLots)

    .where(eq(saleLots.status, "open"))

/** The lot this vehicle was last carried forward from (unsold, approved), if any */

const carriedFrom = sql<string | null>`(select sl.id from sale_lots sl where sl.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and sl.carried_forward and not exists (select 1 from sale_lots n where n.carried_from_lot_id = sl.id) order by sl.created_at desc limit 1)`

const lastReserve = sql<string | null>`coalesce((select sl.reserve_price::text from sale_lots sl where sl.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} order by sl.created_at desc limit 1), (select dpv.reserve_price::text from disposal_proposal_vehicles dpv join disposal_proposals dp on dp.id = dpv.proposal_id where dpv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and dp.status = 'cp_approved' order by dp.updated_at desc limit 1))`

const lastProposal = sql<string | null>`(select dp.id from disposal_proposal_vehicles dpv join disposal_proposals dp on dp.id = dpv.proposal_id where dpv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and dp.status = 'cp_approved' order by dp.updated_at desc limit 1)`

const previousEvents = sql<number>`(select count(*)::int from sale_lots sl where sl.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)})`

const eligibleSchema = z.object({
  q: z.string().trim().max(64).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(200).default(50),
})

router.get(
  "/eligible",

  canManage,

  validate(eligibleSchema, "query"),

  async (req, res) => {
    const q = req.query as unknown as z.infer<typeof eligibleSchema>

    const c: SQL[] = [
      eq(vehicleCollectionRecords.status, "auction_approved"),

      sql`${approvedCategory} = 'roadworthy'`,

      notInArray(vehicleCollectionRecords.id, inOpenLot()),

      noOpenRequest,
    ]

    const scope = vehicleScope(req.user!)

    if (scope) c.push(scope)

    if (q.q) {
      const term = `%${q.q.replace(/[%_\\]/g, "")}%`

      c.push(
        or(
          ilike(vehicleCollectionRecords.collectionNumber, term),

          ilike(vehicles.registrationNumber, term),

          ilike(vehicles.chassisNumber, term),
        )!,
      )
    }

    const where = and(...c)

    const [rows, [count]] = await Promise.all([
      db

        .select({
          ...caseColumns,

          ...proofColumns,

          reservePrice: lastReserve,

          carriedFromLotId: carriedFrom,

          previousLots: previousEvents,
        })

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,

          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,

          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

        .where(where)

        .orderBy(asc(vehicleCollectionRecords.collectionNumber))

        .limit(q.limit)

        .offset((q.page - 1) * q.limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,

          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .where(where),
    ])

    const total = count?.n ?? 0

    res.json({
      data: rows.map((r) => ({ ...r, missing: missingProofs(r) })),

      total,

      page: q.page,

      limit: q.limit,

      totalPages: Math.ceil(total / q.limit),
    })
  },
)

/* ── Detail ──────────────────────────────────────────────────────────────── */

async function eventDetail(user: AuthUser, e: SaleEvent) {
  const rows = await db

    .select({
      ...caseColumns,

      lotId: saleLots.id,

      lotNo: saleLots.lotNo,

      lotStatus: saleLots.status,

      reservePrice: saleLots.reservePrice,

      buyerName: saleLots.buyerName,

      buyerIdType: saleLots.buyerIdType,

      buyerIdLast4: saleLots.buyerIdLast4,

      buyerPhone: saleLots.buyerPhone,

      amount: saleLots.amount,

      resultRemarks: saleLots.resultRemarks,

      resultAt: saleLots.resultAt,

      resultByName: saleLots.resultByName,

      saleProofFileId: saleLots.saleProofFileId,

      ...proofColumns,

      carriedForward: saleLots.carriedForward,

      carriedFromLotId: saleLots.carriedFromLotId,

      carriedFromEvent: sql<string | null>`(select pe.event_number || ' lot ' || pl.lot_no from sale_lots pl join sale_events pe on pe.id = pl.event_id where pl.id = ${sql.raw(`"sale_lots"."carried_from_lot_id"`)})`,

      payment: {
        id: salePayments.id,

        receiptNumber: salePayments.receiptNumber,

        amount: salePayments.amount,

        paidOn: salePayments.paidOn,

        mode: salePayments.mode,

        receiptFileId: salePayments.receiptFileId,

        recordedByName: salePayments.recordedByName,

        verifiedByName: salePayments.verifiedByName,

        verifiedAt: salePayments.verifiedAt,

        handoverDate: salePayments.handoverDate,

        handoverRef: salePayments.handoverRef,

        handoverByName: salePayments.handoverByName,
      },

      pendingRequest: sql<string | null>`(select ar.type from auction_requests ar where ar.lot_id = ${sql.raw(`"sale_lots"."id"`)} and ar.status = 'pending' limit 1)`,
    })

    .from(saleLots)

    .innerJoin(
      vehicleCollectionRecords,

      eq(saleLots.caseId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

    .where(eq(saleLots.eventId, e.id))

    .orderBy(asc(saleLots.lotNo))

  const manage = can(user.role, "auction-event:manage")

  const results = can(user.role, "lot:record-result")

  const held = e.status === "scheduled" && e.eventDate <= istToday()

  const dueBy = addDays(e.eventDate, e.paymentDays)

  return {
    ...e,

    paymentDueBy: dueBy,

    lots: rows.map((r) => {
      const payment = r.payment?.id ? r.payment : null

      return {
        ...r,

        payment,

        missing: lotMissing(r),

        actions: {
          saleProof: results && r.lotStatus === "sold",

          remove: manage && e.status === "draft",

          result:
            results &&
            held &&
            r.lotStatus !== "withdrawn" &&
            !payment &&
            !r.carriedForward,

          pay:
            can(user.role, "payment:record") &&
            r.lotStatus === "sold" &&
            !payment?.verifiedAt,

          verify:
            can(user.role, "payment:verify") &&
            Boolean(payment) &&
            !payment?.verifiedAt,

          handover:
            can(user.role, "handover:record") &&
            Boolean(payment?.verifiedAt) &&
            !payment?.handoverDate,

          requestCarryForward:
            user.role === "AuctionIncharge" &&
            r.lotStatus === "unsold" &&
            !r.carriedForward &&
            !r.pendingRequest,

          requestWithdrawal:
            user.role === "AuctionIncharge" &&
            r.lotStatus === "open" &&
            e.status !== "closed" &&
            !r.pendingRequest,

          requestReserveChange:
            user.role === "AuctionIncharge" &&
            r.lotStatus === "open" &&
            e.status !== "closed" &&
            !r.pendingRequest,
        },
      }
    }),

    summary: {
      lots: rows.length,

      open: rows.filter((r) => r.lotStatus === "open").length,

      sold: rows.filter((r) => r.lotStatus === "sold").length,

      unsold: rows.filter((r) => r.lotStatus === "unsold").length,

      withdrawn: rows.filter((r) => r.lotStatus === "withdrawn").length,

      soldTotal: rows.reduce(
        (s, r) => s + (r.lotStatus === "sold" ? Number(r.amount) : 0),

        0,
      ),

      reserveTotal: rows.reduce((s, r) => s + Number(r.reservePrice), 0),

      paymentsPending: rows.filter(
        (r) => r.lotStatus === "sold" && !r.payment?.id,
      ).length,

      proofsMissing: rows.filter(
        (r) => r.lotStatus !== "withdrawn" && lotMissing(r).length,
      ).length,

      handoversPending: rows.filter(
        (r) => r.payment?.verifiedAt && !r.payment.handoverDate,
      ).length,
    },

    actions: {
      edit: manage && e.status !== "closed",

      addLots: manage && e.status === "draft",

      schedule: manage && e.status === "draft" && rows.length > 0,

      publish: can(user.role, "public:publish") && e.status === "scheduled",

      enterResults: results && held,

      bidEvaluation: results && (held || e.status === "closed"),

      close:
        manage &&
        e.status === "scheduled" &&
        rows.length > 0 &&
        rows.every((r) => r.lotStatus !== "open"),

      delete: manage && e.status === "draft",
    },
  }
}

router.get("/:id", async (req, res) => {
  res.json(await eventDetail(req.user!, await loadEvent(idParam(req))))
})

/* ── Create / edit ───────────────────────────────────────────────────────── */

const eventSchema = z.object({
  title: z.string().trim().min(3).max(160),

  venue: z.string().trim().min(3).max(200),

  eventDate: isoDay,

  paymentDays: z.coerce.number().int().min(1).max(60).default(7),

  notes: z.string().trim().max(1000).optional().or(z.literal("")),
})

router.post("/", canManage, validate(eventSchema), async (req, res) => {
  const user = req.user!

  const body = req.body as z.infer<typeof eventSchema>

  let e: SaleEvent | undefined

  for (let attempt = 0; attempt < 5 && !e; attempt++) {
    const eventNumber = await nextNumber(
      "AE",

      saleEvents,

      saleEvents.eventNumber,
    )

    try {
      ;[e] = await db

        .insert(saleEvents)

        .values({
          eventNumber,

          ...body,

          notes: body.notes || null,

          createdBy: user.sub,

          createdByName: user.name,
        })

        .returning()
    } catch (err) {
      if (
        !(
          typeof err === "object" &&
          err &&
          "code" in err &&
          err.code === "23505"
        ) ||
        attempt === 4
      )
        throw err
    }
  }

  await logActivity(req, {
    action: "event.create",

    summary: `Created auction event ${e!.eventNumber}: ${body.title} on ${body.eventDate} at ${body.venue}`,

    entityType: "auction_event",

    entityId: e!.id,

    entityRef: e!.eventNumber,
  })

  res.status(201).json(await eventDetail(user, e!))
})

router.patch(
  "/:id",

  canManage,

  validate(eventSchema.partial()),

  async (req, res) => {
    const e = await loadEvent(idParam(req))

    assertStatus(e, ["draft", "scheduled"], "Editing")

    const body = req.body as Partial<z.infer<typeof eventSchema>>

    const [after] = await db

      .update(saleEvents)

      .set({
        ...(body.title ? { title: body.title } : {}),

        ...(body.venue ? { venue: body.venue } : {}),

        ...(body.eventDate ? { eventDate: body.eventDate } : {}),

        ...(body.paymentDays ? { paymentDays: body.paymentDays } : {}),

        ...(body.notes !== undefined ? { notes: body.notes || null } : {}),

        updatedAt: new Date(),
      })

      .where(
        and(
          eq(saleEvents.id, e.id),

          inArray(saleEvents.status, ["draft", "scheduled"]),
        ),
      )

      .returning()

    if (!after) throw changed()

    await logActivity(req, {
      action: "event.edit",

      summary: `Edited auction event ${e.eventNumber}`,

      entityType: "auction_event",

      entityId: e.id,

      entityRef: e.eventNumber,

      before: {
        title: e.title,

        venue: e.venue,

        eventDate: e.eventDate,

        paymentDays: e.paymentDays,
      },

      after: {
        title: after.title,

        venue: after.venue,

        eventDate: after.eventDate,

        paymentDays: after.paymentDays,
      },
    })

    res.json(await eventDetail(req.user!, after))
  },
)

router.delete("/:id", canManage, async (req, res) => {
  const e = await loadEvent(idParam(req))

  assertStatus(e, ["draft"], "Deleting")

  const [gone] = await db

    .delete(saleEvents)

    .where(and(eq(saleEvents.id, e.id), eq(saleEvents.status, "draft")))

    .returning({ id: saleEvents.id })

  if (!gone) throw changed()

  await logActivity(req, {
    action: "event.delete",

    summary: `Deleted draft auction event ${e.eventNumber}`,

    entityType: "auction_event",

    entityId: e.id,

    entityRef: e.eventNumber,
  })

  res.status(204).end()
})

/* ── Lots ────────────────────────────────────────────────────────────────── */

const lotsSchema = z.object({
  items: z

    .array(
      z.object({ caseId: z.string().uuid(), reservePrice: money.optional() }),
    )

    .min(1)

    .max(500),
})

router.post(
  "/:id/lots",

  canManage,

  validate(lotsSchema),

  async (req: Request, res) => {
    const e = await loadEvent(idParam(req))

    assertStatus(e, ["draft"], "Adding lots")

    const { items } = req.body as z.infer<typeof lotsSchema>

    const ids = [...new Set(items.map((i) => i.caseId))]

    const scope = vehicleScope(req.user!)

    const added = await db.transaction(async (tx) => {
      const rows = await tx

        .select({
          id: vehicleCollectionRecords.id,

          ref: vehicleCollectionRecords.collectionNumber,

          reserve: lastReserve,

          carriedFromLotId: carriedFrom,

          proposalId: lastProposal,
        })

        .from(vehicleCollectionRecords)

        .where(
          and(
            inArray(vehicleCollectionRecords.id, ids),

            eq(vehicleCollectionRecords.status, "auction_approved"),

            sql`${approvedCategory} = 'roadworthy'`,

            notInArray(vehicleCollectionRecords.id, inOpenLot()),

            noOpenRequest,

            scope,
          ),
        )

      if (rows.length !== ids.length)
        throw invalid(
          "items",

          "Some vehicles are not approved for auction, are already lots of an event or have an open online reclaim request",
        )

      const [max] = await tx

        .select({ n: sql<number>`coalesce(max(${saleLots.lotNo}), 0)::int` })

        .from(saleLots)

        .where(eq(saleLots.eventId, e.id))

      let next = (max?.n ?? 0) + 1

      const byId = new Map(items.map((i) => [i.caseId, i.reservePrice]))

      const values = rows.map((r) => {
        const reserve = byId.get(r.id) ?? Number(r.reserve ?? 0)

        if (!(reserve > 0))
          throw invalid("items", `Enter a reserve price for ${r.ref}`)

        return {
          eventId: e.id,

          lotNo: next++,

          caseId: r.id,

          proposalId: r.proposalId,

          reservePrice: String(reserve),

          carriedFromLotId: r.carriedFromLotId,
        }
      })

      await tx.insert(saleLots).values(values)

      await tx

        .update(saleEvents)

        .set({ updatedAt: new Date() })

        .where(eq(saleEvents.id, e.id))

      return rows.map((r, i) => ({ ...r, lotNo: values[i]!.lotNo }))
    })

    await logActivity(req, {
      action: "event.lots-add",

      summary: `Added ${added.length} lot(s) to auction event ${e.eventNumber}`,

      entityType: "auction_event",

      entityId: e.id,

      entityRef: e.eventNumber,

      after: { lots: added.map((a) => `${a.lotNo}: ${a.ref}`) },
    })

    await logMany(
      req,

      added.map((a) => ({
        action: "vehicle.lot-added",

        summary: `Lot ${a.lotNo} of auction event ${e.eventNumber}${
          a.carriedFromLotId ? " (carried forward)" : ""
        }`,

        entityType: "vehicle",

        entityId: a.id,

        entityRef: a.ref,
      })),
    )

    res.json(await eventDetail(req.user!, await loadEvent(e.id)))
  },
)

router.delete("/:id/lots/:lotId", canManage, async (req, res) => {
  const e = await loadEvent(idParam(req))

  assertStatus(e, ["draft"], "Removing a lot")

  const row = await loadLot(e.id, idParam(req, "lotId"))

  await db.delete(saleLots).where(eq(saleLots.id, row.lot.id))

  await logActivity(req, {
    action: "event.lot-remove",

    summary: `Removed lot ${row.lot.lotNo} (${row.ref}) from auction event ${e.eventNumber}`,

    entityType: "auction_event",

    entityId: e.id,

    entityRef: e.eventNumber,
  })

  res.json(await eventDetail(req.user!, e))
})

/* ── Schedule / catalogue / close ────────────────────────────────────────── */

router.post("/:id/schedule", canManage, async (req, res) => {
  const e = await loadEvent(idParam(req))

  assertStatus(e, ["draft"], "Scheduling")

  const lots = await db

    .select({ caseId: saleLots.caseId })

    .from(saleLots)

    .where(eq(saleLots.eventId, e.id))

  if (!lots.length)
    throw new AppError(
      409,

      "EMPTY_EVENT",

      "Add at least one lot before scheduling",
    )

  // v3.7: going to auction needs every lot's certificate (and valuation report when roadworthy)
  const proofs = await db
    .select({
      lotNo: saleLots.lotNo,
      ref: vehicleCollectionRecords.collectionNumber,
      ...proofColumns,
    })
    .from(saleLots)
    .innerJoin(
      vehicleCollectionRecords,
      eq(saleLots.caseId, vehicleCollectionRecords.id),
    )
    .where(eq(saleLots.eventId, e.id))
  const lacking = proofs.filter((p) => missingProofs(p).length)
  if (lacking.length)
    throw new AppError(
      409,
      "PROOF_MISSING",
      `${lacking.length} lot(s) cannot go to auction without their proofs. Upload them, or remove the lots.`,
      Object.fromEntries(
        lacking.map((p) => [`Lot ${p.lotNo} · ${p.ref}`, missingProofs(p)]),
      ),
    )

  const now = new Date()

  const moved = await db.transaction(async (tx) => {
    const [locked] = await tx

      .update(saleEvents)

      .set({ status: "scheduled", updatedAt: now })

      .where(and(eq(saleEvents.id, e.id), eq(saleEvents.status, "draft")))

      .returning({ id: saleEvents.id })

    if (!locked) throw changed()

    const done = await tx

      .update(vehicleCollectionRecords)

      .set({ status: "in_auction", updatedAt: now })

      .where(
        and(
          inArray(
            vehicleCollectionRecords.id,

            lots.map((l) => l.caseId),
          ),

          eq(vehicleCollectionRecords.status, "auction_approved"),
        ),
      )

      .returning({
        id: vehicleCollectionRecords.id,

        ref: vehicleCollectionRecords.collectionNumber,
      })

    if (done.length !== lots.length)
      throw new AppError(
        409,

        "WRONG_STAGE",

        "Some lots are no longer approved for auction (re-claim or court hold). Remove them first.",
      )

    return done
  })

  await logActivity(req, {
    action: "event.schedule",

    summary: `Scheduled auction event ${e.eventNumber} on ${e.eventDate} with ${moved.length} lot(s)`,

    entityType: "auction_event",

    entityId: e.id,

    entityRef: e.eventNumber,
  })

  await logMany(
    req,

    vehicleEntries(
      moved,

      "vehicle.in-auction",

      `In auction event ${e.eventNumber} on ${e.eventDate}`,
    ),
  )

  res.json(await eventDetail(req.user!, await loadEvent(e.id)))
})

router.post(
  "/:id/catalogue",

  validate(z.object({ published: z.boolean() })),

  async (req, res) => {
    if (!can(req.user!.role, "public:publish")) throw forbid()

    const e = await loadEvent(idParam(req))

    assertStatus(e, ["scheduled"], "Publishing the catalogue")

    const { published } = req.body as { published: boolean }

    await db

      .update(saleEvents)

      .set({ catalogPublished: published, updatedAt: new Date() })

      .where(eq(saleEvents.id, e.id))

    await logActivity(req, {
      action: published
        ? "event.catalogue-publish"
        : "event.catalogue-unpublish",

      summary: `${
        published ? "Published" : "Unpublished"
      } the catalogue of auction event ${e.eventNumber} on the public portal`,

      entityType: "auction_event",

      entityId: e.id,

      entityRef: e.eventNumber,
    })

    res.json(await eventDetail(req.user!, await loadEvent(e.id)))
  },
)

const closeSchema = z
  .object({
    acknowledgeMissingProof: z.boolean().optional(),
  })
  .optional()
  .default({})

router.post(
  "/:id/close",
  canManage,
  validate(closeSchema),
  async (req, res) => {
    const e = await loadEvent(idParam(req))

    assertStatus(e, ["scheduled"], "Closing")

    const [open] = await db

      .select({ n: sql<number>`count(*)::int` })

      .from(saleLots)

      .where(and(eq(saleLots.eventId, e.id), eq(saleLots.status, "open")))

    if ((open?.n ?? 0) > 0)
      throw new AppError(
        409,

        "LOTS_OPEN",

        `Enter the result of every lot first (${open!.n} open)`,
      )

    const sold = await db
      .select({
        lotNo: saleLots.lotNo,
        ref: vehicleCollectionRecords.collectionNumber,
      })
      .from(saleLots)
      .innerJoin(
        vehicleCollectionRecords,
        eq(saleLots.caseId, vehicleCollectionRecords.id),
      )
      .where(
        and(
          eq(saleLots.eventId, e.id),
          eq(saleLots.status, "sold"),
          isNull(saleLots.saleProofFileId),
        ),
      )
    const { acknowledgeMissingProof } = req.body as z.infer<typeof closeSchema>
    cautionMissing(
      [
        {
          caseId: null,
          ref: `Event ${e.eventNumber}`,
          missing: e.bidEvaluationFileId ? [] : ["Bid evaluation sheet"],
        },
        ...sold.map((l) => ({
          caseId: null,
          ref: `Lot ${l.lotNo} · ${l.ref}`,
          missing: [PROOF_LABELS.sale],
        })),
      ],
      acknowledgeMissingProof,
      "close the event",
    )

    const [after] = await db

      .update(saleEvents)

      .set({
        status: "closed",

        closedAt: new Date(),

        catalogPublished: false,

        updatedAt: new Date(),
      })

      .where(and(eq(saleEvents.id, e.id), eq(saleEvents.status, "scheduled")))

      .returning()

    if (!after) throw changed()

    await logActivity(req, {
      action: "event.close",

      summary: `Closed auction event ${e.eventNumber}`,

      entityType: "auction_event",

      entityId: e.id,

      entityRef: e.eventNumber,
    })

    res.json(await eventDetail(req.user!, after))
  },
)

/* ── Results (grid) ──────────────────────────────────────────────────────── */

const resultSchema = z.object({
  result: z.enum(["sold", "unsold"]),

  buyerName: z.string().trim().max(120).optional().or(z.literal("")),

  buyerIdType: z.enum(BUYER_ID_TYPES).optional().or(z.literal("")),

  buyerIdNumber: z

    .string()

    .trim()

    .max(30)

    .regex(/^[A-Za-z0-9 -]*$/, "Use letters and numbers only")

    .optional(),

  buyerPhone: z.string().trim().max(20).optional().or(z.literal("")),

  amount: money.optional(),

  remarks: z.string().trim().max(300).optional().or(z.literal("")),

  saleProofFileId: z.string().uuid().optional(),
})

router.put(
  "/:id/lots/:lotId/result",

  validate(resultSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof resultSchema>

    const row = await loadLot(idParam(req), idParam(req, "lotId"))

    const result = await recordResult(user, row, {
      result: body.result,

      buyerName: body.buyerName || undefined,

      buyerIdType: body.buyerIdType || undefined,

      buyerIdNumber: body.buyerIdNumber || undefined,

      buyerPhone: body.buyerPhone || undefined,

      amount: body.amount,

      remarks: body.remarks || undefined,
    })

    if (body.result === "sold" && body.saleProofFileId) {
      await assertAuctionFile(
        user.sub,
        body.saleProofFileId,
        "saleProofFileId",
        "the sale proof",
      )

      await db
        .update(saleLots)
        .set({ saleProofFileId: body.saleProofFileId, updatedAt: new Date() })
        .where(eq(saleLots.id, row.lot.id))
    }

    await logActivity(req, {
      action: result.corrected ? "lot.result-correct" : "lot.result",

      summary:
        body.result === "sold"
          ? `Lot ${row.lot.lotNo} of ${row.event.eventNumber} sold to ${body.buyerName} for ₹${Number(body.amount).toLocaleString("en-IN")}`
          : `Lot ${row.lot.lotNo} of ${row.event.eventNumber} unsold`,

      entityType: "vehicle",

      entityId: row.lot.caseId,

      entityRef: row.ref,

      before: result.before,

      after: result.after,
    })

    res.json(await eventDetail(user, row.event))
  },
)

/* ── Proofs (v3.7): sale proof of a sold lot, bid evaluation sheet of the event ── */

const proofSchema = z.object({ fileId: z.string().uuid() })

router.put(
  "/:id/lots/:lotId/sale-proof",
  validate(proofSchema),
  async (req, res) => {
    const user = req.user!
    if (!can(user.role, "lot:record-result")) throw forbid()
    const row = await loadLot(idParam(req), idParam(req, "lotId"))
    if (row.lot.status !== "sold")
      throw new AppError(409, "WRONG_STAGE", "Only a sold lot has a sale proof")
    const { fileId } = req.body as z.infer<typeof proofSchema>
    await assertAuctionFile(user.sub, fileId, "fileId", "the sale proof")
    await db
      .update(saleLots)
      .set({ saleProofFileId: fileId, updatedAt: new Date() })
      .where(eq(saleLots.id, row.lot.id))
    await logActivity(req, {
      action: "lot.sale-proof",
      summary: `${
        row.lot.saleProofFileId ? "Replaced" : "Uploaded"
      } the sale proof of lot ${row.lot.lotNo} of ${row.event.eventNumber}`,
      entityType: "vehicle",
      entityId: row.lot.caseId,
      entityRef: row.ref,
      before: { saleProofFileId: row.lot.saleProofFileId },
      after: { saleProofFileId: fileId },
    })
    res.json(await eventDetail(user, row.event))
  },
)

router.put("/:id/bid-evaluation", validate(proofSchema), async (req, res) => {
  const user = req.user!
  if (!can(user.role, "lot:record-result")) throw forbid()
  const e = await loadEvent(idParam(req))
  const held = e.status === "scheduled" && e.eventDate <= istToday()
  if (!held && e.status !== "closed")
    throw new AppError(
      409,
      "WRONG_STAGE",
      "The bid evaluation sheet is uploaded once the auction is held",
    )
  const { fileId } = req.body as z.infer<typeof proofSchema>
  await assertAuctionFile(
    user.sub,
    fileId,
    "fileId",
    "the bid evaluation sheet",
  )
  const [after] = await db
    .update(saleEvents)
    .set({ bidEvaluationFileId: fileId, updatedAt: new Date() })
    .where(eq(saleEvents.id, e.id))
    .returning()
  await logActivity(req, {
    action: "event.bid-evaluation",
    summary: `${
      e.bidEvaluationFileId ? "Replaced" : "Uploaded"
    } the bid evaluation sheet of auction event ${e.eventNumber}`,
    entityType: "auction_event",
    entityId: e.id,
    entityRef: e.eventNumber,
    before: { bidEvaluationFileId: e.bidEvaluationFileId },
    after: { bidEvaluationFileId: fileId },
  })
  res.json(await eventDetail(user, after!))
})

/* ── Payment, verification, handover ─────────────────────────────────────── */

const paymentSchema = z.object({
  receiptNumber: z.string().trim().min(2).max(60),

  amount: money,

  paidOn: isoDay,

  mode: z.enum(["dd", "neft", "rtgs", "upi", "cash", "challan", "other"]),

  receiptFileId: z.string().uuid().optional(),
})

router.put(
  "/:id/lots/:lotId/payment",

  validate(paymentSchema),

  async (req, res) => {
    const user = req.user!

    if (!can(user.role, "payment:record")) throw forbid()

    const body = req.body as z.infer<typeof paymentSchema>

    const row = await loadLot(idParam(req), idParam(req, "lotId"))

    if (row.lot.status !== "sold")
      throw new AppError(
        409,

        "WRONG_STAGE",

        "Payments are recorded for sold lots",
      )

    if (row.payment?.verifiedAt)
      throw new AppError(409, "WRONG_STAGE", "The payment is already verified")

    if (Number(row.lot.amount) !== body.amount)
      throw invalid(
        "amount",

        `The payment must equal the sale amount ₹${Number(row.lot.amount).toLocaleString("en-IN")}`,
      )

    if (body.paidOn > istToday() || body.paidOn < row.event.eventDate)
      throw invalid(
        "paidOn",

        "The payment date must be on or after the event and not in the future",
      )

    if (body.receiptFileId) {
      const [file] = await db

        .select({ by: storedFiles.uploadedBy, purpose: storedFiles.purpose })

        .from(storedFiles)

        .where(eq(storedFiles.id, body.receiptFileId))

        .limit(1)

      if (!file || file.by !== user.sub || file.purpose !== "auction_document")
        throw invalid("receiptFileId", "Upload the receipt again")
    }

    const values = {
      receiptNumber: body.receiptNumber,

      amount: String(body.amount),

      paidOn: body.paidOn,

      mode: body.mode,

      receiptFileId: body.receiptFileId ?? row.payment?.receiptFileId ?? null,

      recordedByName: user.name,

      recordedAt: new Date(),
    }

    if (row.payment)
      await db

        .update(salePayments)

        .set(values)

        .where(eq(salePayments.id, row.payment.id))
    else await db.insert(salePayments).values({ lotId: row.lot.id, ...values })

    await logActivity(req, {
      action: row.payment ? "payment.edit" : "payment.record",

      summary: `Payment ${body.receiptNumber} of ₹${body.amount.toLocaleString("en-IN")} recorded for lot ${row.lot.lotNo} of ${row.event.eventNumber}`,

      entityType: "vehicle",

      entityId: row.lot.caseId,

      entityRef: row.ref,

      before: row.payment
        ? {
            receiptNumber: row.payment.receiptNumber,

            paidOn: row.payment.paidOn,
          }
        : undefined,

      after: {
        receiptNumber: body.receiptNumber,

        amount: body.amount,

        paidOn: body.paidOn,

        mode: body.mode,
      },
    })

    res.json(await eventDetail(user, row.event))
  },
)

router.post("/:id/lots/:lotId/payment/verify", async (req, res) => {
  const user = req.user!

  if (!can(user.role, "payment:verify")) throw forbid()

  const row = await loadLot(idParam(req), idParam(req, "lotId"))

  if (!row.payment || row.payment.verifiedAt)
    throw new AppError(
      409,

      "WRONG_STAGE",

      "There is no unverified payment for this lot",
    )

  const [done] = await db

    .update(salePayments)

    .set({ verifiedByName: user.name, verifiedAt: new Date() })

    .where(
      and(
        eq(salePayments.id, row.payment.id),

        sql`${salePayments.verifiedAt} is null`,
      ),
    )

    .returning({ id: salePayments.id })

  if (!done) throw changed()

  await logActivity(req, {
    action: "payment.verify",

    summary: `Verified payment ${row.payment.receiptNumber} for lot ${row.lot.lotNo} of ${row.event.eventNumber}`,

    entityType: "vehicle",

    entityId: row.lot.caseId,

    entityRef: row.ref,
  })

  res.json(await eventDetail(user, row.event))
})

const handoverSchema = z.object({
  handoverDate: isoDay,

  handoverRef: z.string().trim().min(2).max(80),

  notes: z.string().trim().max(1000).optional().or(z.literal("")),
})

router.post(
  "/:id/lots/:lotId/handover",

  validate(handoverSchema),

  async (req, res) => {
    const user = req.user!

    if (!can(user.role, "handover:record")) throw forbid()

    const body = req.body as z.infer<typeof handoverSchema>

    const row = await loadLot(idParam(req), idParam(req, "lotId"))

    if (!row.payment?.verifiedAt)
      throw new AppError(
        409,

        "WRONG_STAGE",

        "The payment must be verified before the handover",
      )

    if (row.payment.handoverDate)
      throw new AppError(
        409,

        "WRONG_STAGE",

        "The vehicle is already handed over",
      )

    if (
      body.handoverDate > istToday() ||
      body.handoverDate < row.payment.paidOn
    )
      throw invalid(
        "handoverDate",

        "The handover must be on or after the payment and not in the future",
      )

    const now = new Date()

    await db.transaction(async (tx) => {
      const [moved] = await tx

        .update(vehicleCollectionRecords)

        .set({ status: "handed_over", updatedAt: now })

        .where(
          and(
            eq(vehicleCollectionRecords.id, row.lot.caseId),

            eq(vehicleCollectionRecords.status, "sold"),
          ),
        )

        .returning({ id: vehicleCollectionRecords.id })

      if (!moved) throw changed()

      await tx

        .update(salePayments)

        .set({
          handoverDate: body.handoverDate,

          handoverRef: body.handoverRef,

          handoverNotes: body.notes || null,

          handoverByName: user.name,

          handoverAt: now,
        })

        .where(eq(salePayments.id, row.payment!.id))
    })

    await logActivity(req, {
      action: "vehicle.handed-over",

      summary: `Handed over to buyer ${row.lot.buyerName} (lot ${row.lot.lotNo} of ${row.event.eventNumber}, ref ${body.handoverRef})`,

      entityType: "vehicle",

      entityId: row.lot.caseId,

      entityRef: row.ref,

      before: { status: "sold" },

      after: {
        status: "handed_over",

        handoverDate: body.handoverDate,

        handoverRef: body.handoverRef,
      },
    })

    res.json(await eventDetail(user, row.event))
  },
)

/* ── Lots across events (Lot Results / Payments screens) ─────────────────── */

const lotsListSchema = z.object({
  view: z.enum([
    "awaiting_results",

    "payments_pending",

    "to_verify",

    "handover_pending",

    "unsold",
  ]),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(50),
})

router.get(
  "/lots/queue",

  validate(lotsListSchema, "query"),

  async (req, res) => {
    const q = req.query as unknown as z.infer<typeof lotsListSchema>

    const today = istToday()

    const views: Record<typeof q.view, SQL> = {
      awaiting_results: and(
        eq(saleEvents.status, "scheduled"),

        sql`${saleEvents.eventDate} <= ${today}`,

        eq(saleLots.status, "open"),
      )!,

      payments_pending: and(
        eq(saleLots.status, "sold"),

        sql`${salePayments.id} is null`,
      )!,

      to_verify: and(
        sql`${salePayments.id} is not null`,

        sql`${salePayments.verifiedAt} is null`,
      )!,

      handover_pending: and(
        sql`${salePayments.verifiedAt} is not null`,

        sql`${salePayments.handoverDate} is null`,
      )!,

      unsold: and(
        eq(saleLots.status, "unsold"),

        eq(saleLots.carriedForward, false),
      )!,
    }

    const where = views[q.view]

    const base = () =>
      db.select({
        ...caseColumns,

        eventId: saleEvents.id,

        eventNumber: saleEvents.eventNumber,

        eventDate: saleEvents.eventDate,

        paymentDays: saleEvents.paymentDays,

        lotId: saleLots.id,

        lotNo: saleLots.lotNo,

        lotStatus: saleLots.status,

        reservePrice: saleLots.reservePrice,

        buyerName: saleLots.buyerName,

        amount: saleLots.amount,

        receiptNumber: salePayments.receiptNumber,

        paidOn: salePayments.paidOn,

        pendingRequest: sql<string | null>`(select ar.type from auction_requests ar where ar.lot_id = ${sql.raw(`"sale_lots"."id"`)} and ar.status = 'pending' limit 1)`,
      })

        .from(saleLots)

        .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

        .innerJoin(
          vehicleCollectionRecords,

          eq(saleLots.caseId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,

          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,

          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

        .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

    const [rows, [count]] = await Promise.all([
      base()

        .where(where)

        .orderBy(asc(saleEvents.eventDate), asc(saleLots.lotNo))

        .limit(q.limit)

        .offset((q.page - 1) * q.limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(saleLots)

        .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

        .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

        .where(where),
    ])

    const total = count?.n ?? 0

    res.json({
      data: rows.map((r) => ({
        ...r,

        paymentDueBy: addDays(r.eventDate, r.paymentDays),
      })),

      total,

      page: q.page,

      limit: q.limit,

      totalPages: Math.ceil(total / q.limit),
    })
  },
)

export default router
