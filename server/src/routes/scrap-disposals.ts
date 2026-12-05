// Scrap disposal of vehicles the CP approved as scrap (docs/FEATv3.md §5.4)

import { Router } from "express"

import type { RequestHandler } from "express"

import { z } from "zod"

import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  policeStations,
  scrapDisposals,
  storedFiles,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

import { loadCase, vehicleScope } from "../lib/vehicles.js"

import {
  caseColumns,
  changed,
  invalid,
  istToday,
} from "../lib/auction-stage.js"

import { approvedCategory } from "../lib/sales.js"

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

const canRecord: RequestHandler = (req, _res, next) => {
  if (can(req.user!.role, "handover:record")) return next()

  throw new AppError(
    403,
    "FORBIDDEN",
    "Scrap disposals are recorded by the Auction Incharge",
  )
}

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const pageSchema = z.object({
  q: z.string().trim().max(64).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

const search = (q?: string): SQL | undefined => {
  if (!q) return undefined

  const term = `%${q.replace(/[%_\\]/g, "")}%`

  return or(
    ilike(vehicleCollectionRecords.collectionNumber, term),

    ilike(vehicles.registrationNumber, term),

    ilike(vehicles.chassisNumber, term),
  )
}

/** Approved as scrap and not yet disposed */

router.get("/eligible", validate(pageSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof pageSchema>

  const where = and(
    eq(vehicleCollectionRecords.status, "auction_approved"),

    sql`${approvedCategory} = 'scrap'`,

    vehicleScope(req.user!),

    search(q.q),
  )

  const [rows, [count]] = await Promise.all([
    db

      .select({
        ...caseColumns,

        orderNumber: sql<string | null>`(select dp.order_number from disposal_proposal_vehicles dpv join disposal_proposals dp on dp.id = dpv.proposal_id where dpv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and dp.status = 'cp_approved' order by dp.updated_at desc limit 1)`,

        reservePrice: sql<string | null>`(select dpv.reserve_price::text from disposal_proposal_vehicles dpv join disposal_proposals dp on dp.id = dpv.proposal_id where dpv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and dp.status = 'cp_approved' order by dp.updated_at desc limit 1)`,
      })

      .from(vehicleCollectionRecords)

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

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

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(where),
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

const disposalQuery = () =>
  db.select({
    ...caseColumns,

    id: scrapDisposals.id,

    disposedOn: scrapDisposals.disposedOn,

    facility: scrapDisposals.facility,

    receiptNumber: scrapDisposals.receiptNumber,

    amount: scrapDisposals.amount,

    certificateNumber: scrapDisposals.certificateNumber,

    certificateFileId: scrapDisposals.certificateFileId,

    remarks: scrapDisposals.remarks,

    recordedByName: scrapDisposals.recordedByName,

    recordedAt: scrapDisposals.recordedAt,
  })

    .from(scrapDisposals)

    .innerJoin(
      vehicleCollectionRecords,
      eq(scrapDisposals.caseId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

router.get("/", validate(pageSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof pageSchema>

  const where = and(vehicleScope(req.user!), search(q.q))

  const [rows, [count]] = await Promise.all([
    disposalQuery()
      .where(where)
      .orderBy(desc(scrapDisposals.recordedAt))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(scrapDisposals)

      .innerJoin(
        vehicleCollectionRecords,
        eq(scrapDisposals.caseId, vehicleCollectionRecords.id),
      )

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(where),
  ])

  const user = req.user!

  const total = count?.n ?? 0

  res.json({
    data: rows.map((r) => ({
      ...r,
      actions: { edit: can(user.role, "handover:record") },
    })),

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

const fields = {
  disposedOn: isoDay,

  facility: z.string().trim().min(3).max(200),

  receiptNumber: z.string().trim().min(2).max(60),

  amount: z.coerce.number().min(0).max(100_000_000),

  certificateNumber: z.string().trim().max(60).optional().or(z.literal("")),

  certificateFileId: z.string().uuid().optional(),

  remarks: z.string().trim().max(1000).optional().or(z.literal("")),
}

const createSchema = z.object({ caseId: z.string().uuid(), ...fields })

async function assertFile(user: AuthUser, id: string | undefined) {
  if (!id) return

  const [file] = await db

    .select({ by: storedFiles.uploadedBy, purpose: storedFiles.purpose })

    .from(storedFiles)

    .where(eq(storedFiles.id, id))

    .limit(1)

  if (!file || file.by !== user.sub || file.purpose !== "auction_document")
    throw invalid("certificateFileId", "Upload the certificate again")
}

router.post("/", canRecord, validate(createSchema), async (req, res) => {
  const user = req.user!

  const body = req.body as z.infer<typeof createSchema>

  const row = await loadCase(user, body.caseId)

  const [cat] = await db

    .select({ category: approvedCategory })

    .from(vehicleCollectionRecords)

    .where(eq(vehicleCollectionRecords.id, row.c.id))

  if (row.c.status !== "auction_approved" || cat?.category !== "scrap")
    throw new AppError(
      409,
      "WRONG_STAGE",
      "Only vehicles the CP approved as scrap can be disposed",
    )

  if (body.disposedOn > istToday())
    throw invalid("disposedOn", "The disposal date cannot be in the future")

  await assertFile(user, body.certificateFileId)

  const now = new Date()

  const [created] = await db.transaction(async (tx) => {
    const [moved] = await tx

      .update(vehicleCollectionRecords)

      .set({ status: "scrap_disposed", updatedAt: now })

      .where(
        and(
          eq(vehicleCollectionRecords.id, row.c.id),
          eq(vehicleCollectionRecords.status, "auction_approved"),
        ),
      )

      .returning({ id: vehicleCollectionRecords.id })

    if (!moved) throw changed()

    return tx

      .insert(scrapDisposals)

      .values({
        caseId: row.c.id,

        disposedOn: body.disposedOn,

        facility: body.facility,

        receiptNumber: body.receiptNumber,

        amount: String(body.amount),

        certificateNumber: body.certificateNumber || null,

        certificateFileId: body.certificateFileId ?? null,

        remarks: body.remarks || null,

        recordedBy: user.sub,

        recordedByName: user.name,

        recordedAt: now,
      })

      .returning({ id: scrapDisposals.id })
  })

  await logActivity(req, {
    action: "vehicle.scrap-disposed",

    summary: `Scrap disposed at ${body.facility} on ${body.disposedOn} (receipt ${body.receiptNumber}, ₹${body.amount.toLocaleString("en-IN")})`,

    entityType: "vehicle",

    entityId: row.c.id,

    entityRef: row.c.collectionNumber,

    before: { status: "auction_approved" },

    after: {
      status: "scrap_disposed",
      facility: body.facility,
      receiptNumber: body.receiptNumber,
      amount: body.amount,
    },
  })

  const [out] = await disposalQuery().where(eq(scrapDisposals.id, created!.id))

  res.status(201).json(out)
})

router.patch(
  "/:id",
  canRecord,
  validate(z.object(fields).partial()),
  async (req, res) => {
    const user = req.user!

    const body = req.body as Partial<z.infer<typeof createSchema>>

    const [before] = await disposalQuery().where(
      and(eq(scrapDisposals.id, idParam(req)), vehicleScope(user)),
    )

    if (!before) throw new AppError(404, "NOT_FOUND", "Record not found")

    if (body.disposedOn && body.disposedOn > istToday())
      throw invalid("disposedOn", "The disposal date cannot be in the future")

    await assertFile(user, body.certificateFileId)

    await db

      .update(scrapDisposals)

      .set({
        ...(body.disposedOn ? { disposedOn: body.disposedOn } : {}),

        ...(body.facility ? { facility: body.facility } : {}),

        ...(body.receiptNumber ? { receiptNumber: body.receiptNumber } : {}),

        ...(body.amount !== undefined ? { amount: String(body.amount) } : {}),

        ...(body.certificateNumber !== undefined
          ? { certificateNumber: body.certificateNumber || null }
          : {}),

        ...(body.certificateFileId
          ? { certificateFileId: body.certificateFileId }
          : {}),

        ...(body.remarks !== undefined
          ? { remarks: body.remarks || null }
          : {}),
      })

      .where(eq(scrapDisposals.id, before.id))

    const [after] = await disposalQuery().where(
      eq(scrapDisposals.id, before.id),
    )

    await logActivity(req, {
      action: "scrap-disposal.edit",

      summary: `Corrected the scrap disposal record of ${before.collectionNumber}`,

      entityType: "vehicle",

      entityId: before.caseId,

      entityRef: before.collectionNumber,

      before: {
        facility: before.facility,
        receiptNumber: before.receiptNumber,
        amount: before.amount,
        certificateNumber: before.certificateNumber,
        disposedOn: before.disposedOn,
      },

      after: {
        facility: after!.facility,
        receiptNumber: after!.receiptNumber,
        amount: after!.amount,
        certificateNumber: after!.certificateNumber,
        disposedOn: after!.disposedOn,
      },
    })

    res.json(after)
  },
)

export default router
