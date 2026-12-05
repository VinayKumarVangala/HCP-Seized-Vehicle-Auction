// Court holds on vehicles in police custody (docs/FEATv3.md §3: SHO places during police stages; PA lifts)

import { Router } from "express"

import { z } from "zod"

import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  approvalOrders,
  courtStays,
  policeStations,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import type { VehicleStatus } from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can, requirePermission } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

import { loadCase, vehicleScope } from "../lib/vehicles.js"

import { CLAIMABLE, HANDED_OFF } from "../lib/vehicle-stage.js"

import { AUCTION_HOLDABLE, releaseForHold } from "../lib/auction-stage.js"

import { statusToRestore } from "../lib/proclamations.js"

const router = Router()

router.use(requireAuth, requirePermission("vehicle:view"))

/** Police stages: SHO / Police Admin place holds. Auction stages: Auction Incharge / Admin (v3.5). */

const POLICE_ROLES = new Set(["SHO", "PoliceAdmin"])

const AUCTION_ROLES = new Set(["AuctionIncharge", "AuctionAdmin"])

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const istDate = (d: string) => new Date(`${d}T00:00:00+05:30`)

const invalid = (field: string, message: string) =>
  new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
    [field]: [message],
  })

const columns = {
  id: courtStays.id,

  caseId: courtStays.collectionRecordId,

  courtName: courtStays.courtName,

  caseNumber: courtStays.caseNumber,

  stayOrderDate: courtStays.stayOrderDate,

  nextHearingDate: courtStays.nextHearingDate,

  stayReason: courtStays.stayReason,

  status: courtStays.status,

  statusBefore: courtStays.statusBefore,

  recordedAt: courtStays.recordedAt,

  recordedByName: courtStays.recordedByName,

  vacatedAt: courtStays.vacatedAt,

  vacatedByName: courtStays.vacatedByName,

  vacateReason: courtStays.vacateReason,

  collectionNumber: vehicleCollectionRecords.collectionNumber,

  vehicleStatus: vehicleCollectionRecords.status,

  registrationNumber: vehicles.registrationNumber,

  chassisNumber: vehicles.chassisNumber,

  make: vehicles.make,

  model: vehicles.model,

  stationId: policeStations.id,

  stationName: policeStations.name,
}

const holdQuery = () =>
  db.select(columns)

    .from(courtStays)

    .innerJoin(
      vehicleCollectionRecords,

      eq(courtStays.collectionRecordId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

async function loadHold(user: AuthUser, id: string) {
  const scope = vehicleScope(user)

  const [row] = await holdQuery()

    .where(scope ? and(eq(courtStays.id, id), scope) : eq(courtStays.id, id))

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

/* ── List ────────────────────────────────────────────────────────────────── */

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z.enum(["active", "vacated"]).optional(),

  caseId: z.string().uuid().optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const c: SQL[] = []

  const scope = vehicleScope(req.user!)

  if (scope) c.push(scope)

  if (q.status) c.push(eq(courtStays.status, q.status))

  if (q.caseId) c.push(eq(courtStays.collectionRecordId, q.caseId))

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(courtStays.caseNumber, term),

        ilike(courtStays.courtName, term),

        ilike(vehicleCollectionRecords.collectionNumber, term),

        ilike(vehicles.registrationNumber, term),

        ilike(vehicles.chassisNumber, term),
      )!,
    )
  }

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    holdQuery()

      .where(where)

      .orderBy(desc(courtStays.recordedAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(courtStays)

      .innerJoin(
        vehicleCollectionRecords,

        eq(courtStays.collectionRecordId, vehicleCollectionRecords.id),
      )

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(where),
  ])

  const user = req.user!

  const total = count?.n ?? 0

  res.json({
    data: rows.map((r) => ({
      ...r,

      actions: {
        lift:
          r.status === "active" &&
          can(user.role, "court-hold:lift") &&
          HANDED_OFF.includes(
            (r.statusBefore ?? "unclaimed") as VehicleStatus,
          ) ===
            (user.role === "AuctionAdmin"),

        edit: r.status === "active" && can(user.role, "court-hold:place"),
      },
    })),

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

/* ── Place ───────────────────────────────────────────────────────────────── */

const placeSchema = z.object({
  caseId: z.string().uuid(),

  courtName: z.string().trim().min(3).max(160),

  caseNumber: z.string().trim().min(2).max(80),

  stayOrderDate: isoDay,

  nextHearingDate: isoDay.optional().or(z.literal("")),

  stayReason: z.string().trim().min(10).max(1000),
})

router.post(
  "/",

  requirePermission("court-hold:place"),

  validate(placeSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof placeSchema>

    const row = await loadCase(user, body.caseId)

    const auctionStage = AUCTION_ROLES.has(user.role)

    if (!auctionStage && !POLICE_ROLES.has(user.role))
      throw new AppError(
        403,
        "FORBIDDEN",
        "You do not have permission for this action",
      )

    const HOLDABLE = auctionStage ? AUCTION_HOLDABLE : CLAIMABLE

    if (user.role === "SHO" && user.policeStationId !== row.c.policeStationId)
      throw new AppError(
        403,

        "FORBIDDEN",

        "Only the SHO of this vehicle's police station can do this",
      )

    if (!HOLDABLE.includes(row.c.status))
      throw new AppError(
        409,

        "WRONG_STAGE",

        row.c.status === "claim_under_review" ||
          row.c.status === "on_hold_reclaim"
          ? "Decide the open claim before placing a court hold"
          : "A court hold cannot be placed at the vehicle's current stage",
      )

    const order = istDate(body.stayOrderDate)

    if (Number.isNaN(order.getTime()) || order.getTime() > Date.now())
      throw invalid(
        "stayOrderDate",

        "Enter the date of the court's order (not in the future)",
      )

    const hearing = body.nextHearingDate ? istDate(body.nextHearingDate) : null

    if (hearing && hearing.getTime() < order.getTime())
      throw invalid(
        "nextHearingDate",

        "The next hearing cannot be before the order",
      )

    const now = new Date()

    const hold = await db.transaction(async (tx) => {
      const statusBefore = auctionStage
        ? await releaseForHold(tx, row.c.id, row.c.status)
        : row.c.status

      const [moved] = await tx

        .update(vehicleCollectionRecords)

        .set({ status: "court_hold", updatedAt: now })

        .where(
          and(
            eq(vehicleCollectionRecords.id, row.c.id),

            eq(vehicleCollectionRecords.status, row.c.status),
          ),
        )

        .returning({ id: vehicleCollectionRecords.id })

      if (!moved)
        throw new AppError(
          409,

          "WRONG_STAGE",

          "The vehicle changed meanwhile. Reload and try again.",
        )

      const [created] = await tx

        .insert(courtStays)

        .values({
          collectionRecordId: row.c.id,

          courtName: body.courtName,

          caseNumber: body.caseNumber,

          stayOrderDate: order,

          nextHearingDate: hearing,

          stayReason: body.stayReason,

          status: "active",

          statusBefore,

          recordedBy: user.sub,

          recordedByName: user.name,

          recordedAt: now,
        })

        .returning({ id: courtStays.id })

      return created!
    })

    await logActivity(req, {
      action: "vehicle.court-hold",

      summary: `Court hold placed (${body.courtName}, ${body.caseNumber})`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: row.c.collectionNumber,

      before: { status: row.c.status },

      after: {
        status: "court_hold",

        courtName: body.courtName,

        caseNumber: body.caseNumber,
      },
    })

    res.status(201).json(await loadHold(user, hold.id))
  },
)

/* ── Update next hearing ─────────────────────────────────────────────────── */

const editSchema = z.object({
  nextHearingDate: isoDay.optional().or(z.literal("")),

  stayReason: z.string().trim().min(10).max(1000).optional(),
})

router.patch(
  "/:id",

  requirePermission("court-hold:place"),

  validate(editSchema),

  async (req, res) => {
    const user = req.user!

    const hold = await loadHold(user, idParam(req))

    if (hold.status !== "active")
      throw new AppError(409, "WRONG_STAGE", "This court hold has been lifted")

    if (user.role === "SHO" && user.policeStationId !== hold.stationId)
      throw new AppError(
        403,

        "FORBIDDEN",

        "Only the SHO of this vehicle's police station can do this",
      )

    const body = req.body as z.infer<typeof editSchema>

    const hearing = body.nextHearingDate ? istDate(body.nextHearingDate) : null

    if (hearing && hearing.getTime() < hold.stayOrderDate.getTime())
      throw invalid(
        "nextHearingDate",

        "The next hearing cannot be before the order",
      )

    await db

      .update(courtStays)

      .set({
        nextHearingDate: hearing,

        ...(body.stayReason ? { stayReason: body.stayReason } : {}),
      })

      .where(eq(courtStays.id, hold.id))

    const after = await loadHold(user, hold.id)

    await logActivity(req, {
      action: "vehicle.court-hold-edit",

      summary: `Court hold ${hold.caseNumber} updated`,

      entityType: "vehicle",

      entityId: hold.caseId!,

      entityRef: hold.collectionNumber,

      before: {
        nextHearingDate: hold.nextHearingDate,

        stayReason: hold.stayReason,
      },

      after: {
        nextHearingDate: after.nextHearingDate,

        stayReason: after.stayReason,
      },
    })

    res.json(after)
  },
)

/* ── Lift ────────────────────────────────────────────────────────────────── */

const liftSchema = z.object({
  reason: z.string().trim().min(10).max(1000),

  approvalOrderId: z.string().uuid().optional(),
})

router.post(
  "/:id/lift",

  requirePermission("court-hold:lift"),

  validate(liftSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof liftSchema>

    const hold = await loadHold(user, idParam(req))

    if (hold.status !== "active")
      throw new AppError(
        409,

        "WRONG_STAGE",

        "This court hold has already been lifted",
      )

    if (body.approvalOrderId) {
      const side = user.role === "AuctionAdmin" ? "auction" : "police"

      const [order] = await db

        .select({ id: approvalOrders.id })

        .from(approvalOrders)

        .where(
          and(
            eq(approvalOrders.id, body.approvalOrderId),

            eq(approvalOrders.side, side),
          ),
        )

        .limit(1)

      if (!order)
        throw invalid("approvalOrderId", "Choose an order from your register")
    }

    const before = (hold.statusBefore ?? "unclaimed") as VehicleStatus

    // Holds placed after the hand-off are lifted by the Auction Admin, earlier ones by the Police Admin

    const auctionHold = HANDED_OFF.includes(before)

    if (user.role !== (auctionHold ? "AuctionAdmin" : "PoliceAdmin"))
      throw new AppError(
        403,

        "FORBIDDEN",

        auctionHold
          ? "A court hold placed in the auction stage is lifted by the Auction Admin"
          : "A court hold placed in the police stages is lifted by the Police Admin",
      )

    const restored = await statusToRestore(hold.caseId!, before)

    const now = new Date()

    await db.transaction(async (tx) => {
      const [lifted] = await tx

        .update(courtStays)

        .set({
          status: "vacated",

          vacatedAt: now,

          vacatedBy: user.sub,

          vacatedByName: user.name,

          vacateReason: body.reason,
        })

        .where(and(eq(courtStays.id, hold.id), eq(courtStays.status, "active")))

        .returning({ id: courtStays.id })

      if (!lifted)
        throw new AppError(
          409,

          "WRONG_STAGE",

          "This court hold has already been lifted",
        )

      // Another hold on the same vehicle keeps it held

      const [other] = await tx

        .select({ id: courtStays.id })

        .from(courtStays)

        .where(
          and(
            eq(courtStays.collectionRecordId, hold.caseId!),

            eq(courtStays.status, "active"),
          ),
        )

        .limit(1)

      if (!other)
        await tx

          .update(vehicleCollectionRecords)

          .set({ status: restored, updatedAt: now })

          .where(
            and(
              eq(vehicleCollectionRecords.id, hold.caseId!),

              eq(vehicleCollectionRecords.status, "court_hold"),
            ),
          )
    })

    await logActivity(req, {
      action: "vehicle.court-hold-lift",

      summary: `Court hold ${hold.caseNumber} lifted: ${body.reason}`,

      entityType: "vehicle",

      entityId: hold.caseId!,

      entityRef: hold.collectionNumber,

      before: { status: "court_hold" },

      after: { status: restored },

      ...(body.approvalOrderId
        ? { approvalOrderId: body.approvalOrderId }
        : {}),
    })

    res.json(await loadHold(user, hold.id))
  },
)

export default router
