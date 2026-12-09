// RTO forwarding batches (docs/FEATv3.md §5.3, §5.5)

// draft → forwarded (letter stored, inspector assigned; vehicles rto_forwarded) → completed (all classified)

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
  isNotNull,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  policeStations,
  rtoBatches,
  rtoBatchVehicles,
  storedFiles,
  users,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can } from "../lib/permissions.js"

import { logActivity, logMany } from "../lib/activity.js"

import { readUpload } from "../lib/files.js"

import { vehicleScope } from "../lib/vehicles.js"

import {
  assertAuctionFile,
  caseColumns,
  changed,
  invalid,
  istToday,
  nextNumber,
  saveGenerated,
  vehicleEntries,
  writeRtoLetter,
} from "../lib/auction-stage.js"

import { classifyVehicle, loadBatchVehicle } from "../lib/rto.js"

const router = Router()

type Batch = typeof rtoBatches.$inferSelect

const VIEWERS = new Set([
  "AuctionAdmin",
  "RTOInspector",
  "SuperAdmin",
  "AuctionIncharge",
])

router.use(requireAuth, ((req, _res, next) => {
  if (VIEWERS.has(req.user!.role)) return next()

  throw new AppError(
    403,
    "FORBIDDEN",
    "You do not have permission for this action",
  )
}) as RequestHandler)

const canManage: RequestHandler = (req, _res, next) => {
  if (can(req.user!.role, "rto-batch:manage")) return next()

  throw new AppError(
    403,
    "FORBIDDEN",
    "You do not have permission for this action",
  )
}

/** Auction Inspectors see only batches forwarded to them */

function batchScope(user: AuthUser): SQL | undefined {
  if (user.role !== "RTOInspector") return undefined

  return and(
    eq(rtoBatches.inspectorId, user.sub),
    inArray(rtoBatches.status, ["forwarded", "completed"]),
  )
}

async function loadBatch(user: AuthUser, id: string): Promise<Batch> {
  const scope = batchScope(user)

  const [row] = await db

    .select()

    .from(rtoBatches)

    .where(scope ? and(eq(rtoBatches.id, id), scope) : eq(rtoBatches.id, id))

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

function assertStatus(batch: Batch, allowed: Batch["status"][], what: string) {
  if (!allowed.includes(batch.status))
    throw new AppError(
      409,
      "WRONG_STAGE",
      `${what} is not possible at this stage of the batch`,
    )
}

/* ── List ────────────────────────────────────────────────────────────────── */

const BATCH_ID = sql.raw(`"rto_batches"."id"`)

const counts = {
  vehicleCount: sql<number>`(select count(*)::int from rto_batch_vehicles x where x.batch_id = ${BATCH_ID})`,

  classifiedCount: sql<number>`(select count(*)::int from rto_batch_vehicles x where x.batch_id = ${BATCH_ID} and x.classification is not null)`,

  roadworthyCount: sql<number>`(select count(*)::int from rto_batch_vehicles x where x.batch_id = ${BATCH_ID} and x.classification = 'roadworthy')`,

  scrapCount: sql<number>`(select count(*)::int from rto_batch_vehicles x where x.batch_id = ${BATCH_ID} and x.classification = 'scrap')`,

  certificateMissing: sql<number>`(select count(*)::int from rto_batch_vehicles x where x.batch_id = ${BATCH_ID} and x.classification is not null and x.certificate_file_id is null)`,
}

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z.enum(["draft", "forwarded", "completed"]).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const c: SQL[] = []

  const scope = batchScope(req.user!)

  if (scope) c.push(scope)

  if (q.status) c.push(eq(rtoBatches.status, q.status))

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(rtoBatches.batchNumber, term),
        ilike(rtoBatches.rtoOffice, term),
        ilike(rtoBatches.inspectorName, term),
      )!,
    )
  }

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    db

      .select({
        id: rtoBatches.id,

        batchNumber: rtoBatches.batchNumber,

        status: rtoBatches.status,

        rtoOffice: rtoBatches.rtoOffice,

        inspectorId: rtoBatches.inspectorId,

        inspectorName: rtoBatches.inspectorName,

        forwardedAt: rtoBatches.forwardedAt,

        completedAt: rtoBatches.completedAt,

        createdByName: rtoBatches.createdByName,

        createdAt: rtoBatches.createdAt,

        ...counts,
      })

      .from(rtoBatches)

      .where(where)

      .orderBy(desc(rtoBatches.createdAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db.select({ n: sql<number>`count(*)::int` }).from(rtoBatches).where(where),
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

/* ── Vehicles ready for forwarding ───────────────────────────────────────── */

const inDraftBatch = () =>
  db.select({ id: rtoBatchVehicles.caseId })

    .from(rtoBatchVehicles)

    .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

    .where(eq(rtoBatches.status, "draft"))

const eligibleSchema = z.object({
  q: z.string().trim().max(64).optional(),

  stationId: z.string().uuid().optional(),

  source: z.enum(["LawAndOrder", "Traffic"]).optional(),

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
      eq(vehicleCollectionRecords.status, "claim_period_expired"),

      notInArray(vehicleCollectionRecords.id, inDraftBatch()),
    ]

    const scope = vehicleScope(req.user!)

    if (scope) c.push(scope)

    if (q.stationId)
      c.push(eq(vehicleCollectionRecords.policeStationId, q.stationId))

    if (q.source)
      c.push(eq(vehicleCollectionRecords.sourceDepartment, q.source))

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

    const base = () =>
      db.select(caseColumns)

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,
          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

    const [rows, [count]] = await Promise.all([
      base()

        .where(where)

        .orderBy(
          asc(policeStations.name),
          asc(vehicleCollectionRecords.collectionNumber),
        )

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
      data: rows,
      total,
      page: q.page,
      limit: q.limit,
      totalPages: Math.ceil(total / q.limit),
    })
  },
)

/** Active Auction Inspector accounts that a batch can be assigned to */

router.get("/inspectors", canManage, async (_req, res) => {
  const rows = await db

    .select({
      id: users.id,

      name: users.name,

      employeeId: users.employeeId,

      openVehicles: sql<number>`(select count(*)::int from rto_batch_vehicles x join rto_batches b on b.id = x.batch_id where b.inspector_id = ${sql.raw(`"users"."id"`)} and b.status = 'forwarded' and x.classification is null)`,
    })

    .from(users)

    .where(and(eq(users.role, "RTOInspector"), eq(users.status, "active")))

    .orderBy(asc(users.name))

  res.json(rows)
})

/* ── Detail ──────────────────────────────────────────────────────────────── */

async function batchDetail(user: AuthUser, batch: Batch) {
  const rows = await db

    .select({
      ...caseColumns,

      classification: rtoBatchVehicles.classification,

      certificateNumber: rtoBatchVehicles.certificateNumber,

      certificateDate: rtoBatchVehicles.certificateDate,

      inspectionDate: rtoBatchVehicles.inspectionDate,

      chassisMatches: rtoBatchVehicles.chassisMatches,

      remarks: rtoBatchVehicles.remarks,

      certificateFileId: rtoBatchVehicles.certificateFileId,

      inspectedByName: rtoBatchVehicles.inspectedByName,

      inspectedAt: rtoBatchVehicles.inspectedAt,

      photoFileId: sql<string | null>`(select vd.file_id from vehicle_documents vd where vd.collection_record_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and vd.category like 'photo%' order by vd.added_at limit 1)`,
    })

    .from(rtoBatchVehicles)

    .innerJoin(
      vehicleCollectionRecords,
      eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(eq(rtoBatchVehicles.batchId, batch.id))

    .orderBy(
      asc(policeStations.name),
      asc(vehicleCollectionRecords.collectionNumber),
    )

  const manage = can(user.role, "rto-batch:manage")

  const inspector =
    user.role === "RTOInspector" && batch.inspectorId === user.sub

  return {
    ...batch,

    vehicles: rows,

    summary: {
      vehicles: rows.length,

      classified: rows.filter((r) => r.classification).length,

      roadworthy: rows.filter((r) => r.classification === "roadworthy").length,

      scrap: rows.filter((r) => r.classification === "scrap").length,

      certificateMissing: rows.filter(
        (r) => r.classification && !r.certificateFileId,
      ).length,
    },

    actions: {
      edit: manage && batch.status === "draft",

      forward: manage && batch.status === "draft" && rows.length > 0,

      delete: manage && batch.status === "draft",

      classify: inspector && batch.status !== "draft",
    },
  }
}

router.get("/:id", async (req, res) => {
  const user = req.user!

  res.json(await batchDetail(user, await loadBatch(user, idParam(req))))
})

/* ── Create / edit / vehicles ────────────────────────────────────────────── */

const caseIdsSchema = z.object({
  caseIds: z.array(z.string().uuid()).min(1).max(500),
})

const createSchema = z.object({
  rtoOffice: z.string().trim().min(3).max(120),

  notes: z.string().trim().max(1000).optional().or(z.literal("")),

  caseIds: z.array(z.string().uuid()).max(500).default([]),
})

async function addVehicles(req: Request, batch: Batch, caseIds: string[]) {
  const unique = [...new Set(caseIds)]

  const scope = vehicleScope(req.user!)

  const ok = await db

    .select({
      id: vehicleCollectionRecords.id,
      ref: vehicleCollectionRecords.collectionNumber,
    })

    .from(vehicleCollectionRecords)

    .where(
      and(
        inArray(vehicleCollectionRecords.id, unique),

        eq(vehicleCollectionRecords.status, "claim_period_expired"),

        notInArray(vehicleCollectionRecords.id, inDraftBatch()),

        scope,
      ),
    )

  if (ok.length !== unique.length)
    throw invalid(
      "caseIds",
      "Some vehicles are not ready for RTO forwarding or are already in a draft batch",
    )

  await db
    .insert(rtoBatchVehicles)
    .values(ok.map((v) => ({ batchId: batch.id, caseId: v.id })))

  await db
    .update(rtoBatches)
    .set({ updatedAt: new Date() })
    .where(eq(rtoBatches.id, batch.id))

  await logActivity(req, {
    action: "rto-batch.add",

    summary: `Added ${ok.length} vehicle(s) to RTO batch ${batch.batchNumber}`,

    entityType: "rto_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,

    after: { vehicles: ok.map((v) => v.ref) },
  })
}

router.post("/", canManage, validate(createSchema), async (req, res) => {
  const user = req.user!

  const body = req.body as z.infer<typeof createSchema>

  let batch: Batch | undefined

  for (let attempt = 0; attempt < 5 && !batch; attempt++) {
    const batchNumber = await nextNumber(
      "RTO",
      rtoBatches,
      rtoBatches.batchNumber,
    )

    try {
      ;[batch] = await db

        .insert(rtoBatches)

        .values({
          batchNumber,

          rtoOffice: body.rtoOffice,

          notes: body.notes || null,

          createdBy: user.sub,

          createdByName: user.name,
        })

        .returning()
    } catch (e) {
      if (
        !(typeof e === "object" && e && "code" in e && e.code === "23505") ||
        attempt === 4
      )
        throw e
    }
  }

  await logActivity(req, {
    action: "rto-batch.create",

    summary: `Created RTO forwarding batch ${batch!.batchNumber} (${body.rtoOffice})`,

    entityType: "rto_batch",

    entityId: batch!.id,

    entityRef: batch!.batchNumber,
  })

  if (body.caseIds.length) await addVehicles(req, batch!, body.caseIds)

  res.status(201).json(await batchDetail(user, batch!))
})

const editSchema = z.object({
  rtoOffice: z.string().trim().min(3).max(120).optional(),

  notes: z.string().trim().max(1000).optional().or(z.literal("")),
})

router.patch("/:id", canManage, validate(editSchema), async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  assertStatus(batch, ["draft"], "Editing")

  const body = req.body as z.infer<typeof editSchema>

  const [after] = await db

    .update(rtoBatches)

    .set({
      ...(body.rtoOffice ? { rtoOffice: body.rtoOffice } : {}),

      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),

      updatedAt: new Date(),
    })

    .where(and(eq(rtoBatches.id, batch.id), eq(rtoBatches.status, "draft")))

    .returning()

  if (!after) throw changed()

  await logActivity(req, {
    action: "rto-batch.edit",

    summary: `Edited RTO batch ${batch.batchNumber}`,

    entityType: "rto_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,

    before: { rtoOffice: batch.rtoOffice, notes: batch.notes },

    after: { rtoOffice: after.rtoOffice, notes: after.notes },
  })

  res.json(await batchDetail(user, after))
})

router.post(
  "/:id/vehicles",
  canManage,
  validate(caseIdsSchema),
  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertStatus(batch, ["draft"], "Adding vehicles")

    await addVehicles(
      req,
      batch,
      (req.body as z.infer<typeof caseIdsSchema>).caseIds,
    )

    res.json(await batchDetail(user, await loadBatch(user, batch.id)))
  },
)

router.post(
  "/:id/vehicles/remove",
  canManage,
  validate(caseIdsSchema),
  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertStatus(batch, ["draft"], "Removing vehicles")

    const { caseIds } = req.body as z.infer<typeof caseIdsSchema>

    const removed = await db

      .delete(rtoBatchVehicles)

      .where(
        and(
          eq(rtoBatchVehicles.batchId, batch.id),
          inArray(rtoBatchVehicles.caseId, caseIds),
        ),
      )

      .returning({ id: rtoBatchVehicles.caseId })

    await logActivity(req, {
      action: "rto-batch.remove",

      summary: `Removed ${removed.length} vehicle(s) from RTO batch ${batch.batchNumber}`,

      entityType: "rto_batch",

      entityId: batch.id,

      entityRef: batch.batchNumber,
    })

    res.json(await batchDetail(user, await loadBatch(user, batch.id)))
  },
)

router.delete("/:id", canManage, async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  assertStatus(batch, ["draft"], "Deleting")

  const [gone] = await db

    .delete(rtoBatches)

    .where(and(eq(rtoBatches.id, batch.id), eq(rtoBatches.status, "draft")))

    .returning({ id: rtoBatches.id })

  if (!gone) throw changed()

  await logActivity(req, {
    action: "rto-batch.delete",

    summary: `Deleted draft RTO batch ${batch.batchNumber}`,

    entityType: "rto_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,
  })

  res.status(204).end()
})

/* ── Forwarding letter and forward ───────────────────────────────────────── */

router.get("/:id/letter", async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  let data: Buffer

  let name: string

  if (batch.letterFileId) {
    const [file] = await db
      .select()
      .from(storedFiles)
      .where(eq(storedFiles.id, batch.letterFileId))
      .limit(1)

    if (!file) throw new AppError(404, "NOT_FOUND", "Record not found")

    data = await readUpload(file.storageKey)

    name = file.fileName
  } else {
    data = await writeRtoLetter(batch, user.name, true)

    name = `${batch.batchNumber.replace(/\//g, "-")}-preview.pdf`
  }

  res.setHeader("Content-Type", "application/pdf")

  res.setHeader("Content-Length", String(data.length))

  res.setHeader("Content-Disposition", `attachment; filename="${name}"`)

  res.setHeader("Cache-Control", "private, no-store")

  res.send(data)
})

router.post(
  "/:id/forward",

  canManage,

  validate(z.object({ inspectorId: z.string().uuid() })),

  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertStatus(batch, ["draft"], "Forwarding")

    const { inspectorId } = req.body as { inspectorId: string }

    const [inspector] = await db

      .select({ id: users.id, name: users.name })

      .from(users)

      .where(
        and(
          eq(users.id, inspectorId),
          eq(users.role, "RTOInspector"),
          eq(users.status, "active"),
        ),
      )

      .limit(1)

    if (!inspector)
      throw invalid("inspectorId", "Choose an active Auction Inspector")

    // Every vehicle must still be waiting (a re-claim or court hold may have stopped one)

    const members = await db

      .select({
        id: rtoBatchVehicles.caseId,
        status: vehicleCollectionRecords.status,
        ref: vehicleCollectionRecords.collectionNumber,
      })

      .from(rtoBatchVehicles)

      .innerJoin(
        vehicleCollectionRecords,
        eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
      )

      .where(eq(rtoBatchVehicles.batchId, batch.id))

    if (!members.length)
      throw new AppError(
        409,
        "EMPTY_BATCH",
        "Add at least one vehicle before forwarding",
      )

    const stopped = members.filter((m) => m.status !== "claim_period_expired")

    if (stopped.length)
      throw new AppError(
        409,

        "WRONG_STAGE",

        `Remove ${stopped.map((m) => m.ref).join(", ")} first: no longer waiting for RTO forwarding`,
      )

    const named = { ...batch, inspectorName: inspector.name }

    const letter = await writeRtoLetter(named, user.name, false)

    const fileId = await saveGenerated(
      letter,
      "pdf",
      `${batch.batchNumber.replace(/\//g, "-")}.pdf`,
      "auction_export",
      user,
    )

    const now = new Date()

    const moved = await db.transaction(async (tx) => {
      const [locked] = await tx

        .update(rtoBatches)

        .set({
          status: "forwarded",

          inspectorId: inspector.id,

          inspectorName: inspector.name,

          forwardedAt: now,

          letterFileId: fileId,

          updatedAt: now,
        })

        .where(and(eq(rtoBatches.id, batch.id), eq(rtoBatches.status, "draft")))

        .returning({ id: rtoBatches.id })

      if (!locked) throw changed()

      const done = await tx

        .update(vehicleCollectionRecords)

        .set({ status: "rto_forwarded", updatedAt: now })

        .where(
          and(
            inArray(
              vehicleCollectionRecords.id,
              members.map((m) => m.id),
            ),

            eq(vehicleCollectionRecords.status, "claim_period_expired"),
          ),
        )

        .returning({
          id: vehicleCollectionRecords.id,
          ref: vehicleCollectionRecords.collectionNumber,
        })

      if (done.length !== members.length) throw changed()

      return done
    })

    await logActivity(req, {
      action: "rto-batch.forward",

      summary: `Forwarded RTO batch ${batch.batchNumber} (${moved.length} vehicles) to ${batch.rtoOffice}; inspector ${inspector.name}`,

      entityType: "rto_batch",

      entityId: batch.id,

      entityRef: batch.batchNumber,

      after: { inspectorId: inspector.id, letterFileId: fileId },
    })

    await logMany(
      req,
      vehicleEntries(
        moved,
        "vehicle.rto-forwarded",
        `Forwarded to ${batch.rtoOffice} for inspection (batch ${batch.batchNumber})`,
      ),
    )

    res.json(await batchDetail(user, await loadBatch(user, batch.id)))
  },
)

/* ── Classification by the inspector (card view) ─────────────────────────── */

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const classifySchema = z.object({
  classification: z.enum(["scrap", "roadworthy"]),

  inspectionDate: isoDay,

  certificateNumber: z.string().trim().max(60).optional().or(z.literal("")),

  certificateDate: isoDay.optional().or(z.literal("")),

  chassisMatches: z.boolean().optional(),

  remarks: z.string().trim().max(500).optional().or(z.literal("")),

  certificateFileId: z.string().uuid().optional(),

  overrideReason: z.string().trim().max(300).optional().or(z.literal("")),
})

router.post(
  "/:id/vehicles/:caseId/classify",

  validate(classifySchema),

  async (req, res) => {
    const user = req.user!

    if (!can(user.role, "rto:classify"))
      throw new AppError(
        403,
        "FORBIDDEN",
        "You do not have permission for this action",
      )

    const body = req.body as z.infer<typeof classifySchema>

    const row = await loadBatchVehicle(
      user,
      idParam(req),
      idParam(req, "caseId"),
    )

    const result = await classifyVehicle(user, row, {
      classification: body.classification,

      inspectionDate: body.inspectionDate,

      certificateNumber: body.certificateNumber || undefined,

      certificateDate: body.certificateDate || undefined,

      chassisMatches: body.chassisMatches,

      remarks: body.remarks || undefined,

      certificateFileId: body.certificateFileId,

      overrideReason: body.overrideReason || undefined,
    })

    const again = Boolean(row.rbv.classification)

    await logActivity(req, {
      action: again ? "rto.reclassify" : "rto.classify",

      summary: again
        ? `RTO inspection: ${row.ref} changed from ${row.rbv.classification} to ${body.classification}`
        : `RTO inspection: ${row.ref} classified ${body.classification}${
            body.certificateNumber
              ? ` (certificate ${body.certificateNumber})`
              : ""
          }`,

      entityType: "vehicle",

      entityId: row.rbv.caseId,

      entityRef: row.ref,

      before: result.before,

      after: result.after,
    })

    if (result.batchCompleted)
      await logActivity(req, {
        action: "rto-batch.complete",

        summary: `Every vehicle of RTO batch ${row.batch.batchNumber} is classified`,

        entityType: "rto_batch",

        entityId: row.batch.id,

        entityRef: row.batch.batchNumber,
      })

    res.json(await batchDetail(user, await loadBatch(user, row.batch.id)))
  },
)

/* ── Certificate proof (v3.7): scrap / roadworthy certificate of a classified vehicle ── */

const certificateSchema = z.object({
  fileId: z.string().uuid(),
  certificateNumber: z.string().trim().max(60).optional().or(z.literal("")),
  certificateDate: isoDay.optional().or(z.literal("")),
})

router.put(
  "/:id/vehicles/:caseId/certificate",
  validate(certificateSchema),
  async (req, res) => {
    const user = req.user!
    const row = await loadBatchVehicle(
      user,
      idParam(req),
      idParam(req, "caseId"),
    )
    if (user.role !== "RTOInspector" || row.batch.inspectorId !== user.sub)
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only the inspector assigned to this batch uploads its certificates",
      )
    if (!row.rbv.classification)
      throw new AppError(
        409,
        "WRONG_STAGE",
        "Classify the vehicle before uploading its certificate",
      )
    const body = req.body as z.infer<typeof certificateSchema>
    if (body.certificateDate && body.certificateDate > istToday())
      throw invalid(
        "certificateDate",
        "The certificate date cannot be in the future",
      )
    await assertAuctionFile(user.sub, body.fileId, "fileId", "the certificate")
    const before = {
      certificateFileId: row.rbv.certificateFileId,
      certificateNumber: row.rbv.certificateNumber,
      certificateDate: row.rbv.certificateDate,
    }
    const after = {
      certificateFileId: body.fileId,
      certificateNumber: body.certificateNumber || row.rbv.certificateNumber,
      certificateDate: body.certificateDate || row.rbv.certificateDate,
    }
    await db
      .update(rtoBatchVehicles)
      .set(after)
      .where(eq(rtoBatchVehicles.id, row.rbv.id))
    await logActivity(req, {
      action: "rto.certificate",
      summary: `${
        before.certificateFileId ? "Replaced" : "Uploaded"
      } the ${row.rbv.classification} certificate of ${row.ref}${
        after.certificateNumber ? ` (${after.certificateNumber})` : ""
      }`,
      entityType: "vehicle",
      entityId: row.rbv.caseId,
      entityRef: row.ref,
      before,
      after,
    })
    res.json(await batchDetail(user, await loadBatch(user, row.batch.id)))
  },
)

/* ── Inspector summary (dashboard) ───────────────────────────────────────── */

router.get("/mine/summary", async (req, res) => {
  const user = req.user!

  if (user.role !== "RTOInspector")
    throw new AppError(403, "FORBIDDEN", "Only for Auction Inspectors")

  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

  const mine = and(
    eq(rtoBatches.inspectorId, user.sub),
    inArray(rtoBatches.status, ["forwarded", "completed"]),
  )

  const [row] = await db

    .select({
      assigned: sql<number>`count(*)::int`,

      pending: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} is null)::int`,

      inspected: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} is not null)::int`,

      roadworthy: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} = 'roadworthy')::int`,

      scrap: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} = 'scrap')::int`,

      inspectedToday: sql<number>`count(*) filter (where (${rtoBatchVehicles.inspectedAt} at time zone 'Asia/Kolkata')::date = ${today}::date)::int`,

      certificateMissing: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} is not null and ${rtoBatchVehicles.certificateFileId} is null)::int`,

      pendingTrf: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} is null and ${vehicleCollectionRecords.sourceDepartment} = 'Traffic')::int`,

      pendingLo: sql<number>`count(*) filter (where ${rtoBatchVehicles.classification} is null and ${vehicleCollectionRecords.sourceDepartment} = 'LawAndOrder')::int`,
    })

    .from(rtoBatchVehicles)

    .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

    .innerJoin(
      vehicleCollectionRecords,
      eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
    )

    .where(mine)

  res.json(row)
})

/** Inspection history of the signed-in inspector (My Inspections) */

router.get(
  "/mine/inspections",
  validate(listSchema, "query"),
  async (req, res) => {
    const user = req.user!

    if (user.role !== "RTOInspector")
      throw new AppError(403, "FORBIDDEN", "Only for Auction Inspectors")

    const q = req.query as unknown as z.infer<typeof listSchema>

    const c: SQL[] = [
      eq(rtoBatches.inspectorId, user.sub),
      isNotNull(rtoBatchVehicles.classification),
    ]

    if (q.q) {
      const term = `%${q.q.replace(/[%_\\]/g, "")}%`

      c.push(
        or(
          ilike(vehicleCollectionRecords.collectionNumber, term),

          ilike(vehicles.registrationNumber, term),

          ilike(rtoBatchVehicles.certificateNumber, term),
        )!,
      )
    }

    const where = and(...c)

    const from = () =>
      db.select({
        ...caseColumns,

        batchId: rtoBatches.id,

        batchNumber: rtoBatches.batchNumber,

        classification: rtoBatchVehicles.classification,

        certificateNumber: rtoBatchVehicles.certificateNumber,

        certificateDate: rtoBatchVehicles.certificateDate,

        inspectionDate: rtoBatchVehicles.inspectionDate,

        certificateFileId: rtoBatchVehicles.certificateFileId,

        inspectedAt: rtoBatchVehicles.inspectedAt,
      })

        .from(rtoBatchVehicles)

        .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

        .innerJoin(
          vehicleCollectionRecords,
          eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,
          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

    const [rows, [count]] = await Promise.all([
      from()
        .where(where)
        .orderBy(desc(rtoBatchVehicles.inspectedAt))
        .limit(q.limit)
        .offset((q.page - 1) * q.limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(rtoBatchVehicles)

        .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

        .innerJoin(
          vehicleCollectionRecords,
          eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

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
  },
)

export default router
