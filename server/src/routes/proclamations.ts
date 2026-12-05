// Proclamation batches — UV Cell (docs/FEATv3.md §3, §5.2)

// draft → submitted_to_cp (sheet stored) → cp_approved | cp_rejected (CP order) →

// claim_period_active (publication) → claim_period_expired (vehicles handed off)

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
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  approvalOrders,
  notices,
  ownershipClaims,
  policeStations,
  proclamationBatches,
  proclamationBatchVehicles,
  storedFiles,
  tgpauVerifications,
  unclaimedClassifications,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can } from "../lib/permissions.js"

import { logActivity, logMany } from "../lib/activity.js"

import { readUpload, storeGenerated } from "../lib/files.js"

import { vehicleScope } from "../lib/vehicles.js"

import {
  OPEN_BATCH,
  batchSheetRows,
  claimPeriodDays,
  expireClaimPeriods,
  nextBatchNumber,
  writeBatchSheet,
  type BatchStatus,
} from "../lib/proclamations.js"

const router = Router()

type Batch = typeof proclamationBatches.$inferSelect

const OPEN_CLAIMS = [
  "registered",

  "documents_pending",

  "verified",

  "discrepancy",

  "approved",
] as const

// Police Admin manages; Super Admin reads

const canView: RequestHandler = (req, _res, next) => {
  const role = req.user!.role

  if (role === "SuperAdmin" || can(role, "proclamation:manage")) return next()

  throw new AppError(
    403,
    "FORBIDDEN",
    "You do not have permission for this action",
  )
}

const canManage: RequestHandler = (req, _res, next) => {
  if (can(req.user!.role, "proclamation:manage")) return next()

  throw new AppError(
    403,
    "FORBIDDEN",
    "You do not have permission for this action",
  )
}

router.use(requireAuth, canView)

/* ── Scope ───────────────────────────────────────────────────────────────── */

const cityWide = (u: AuthUser) =>
  u.role === "SuperAdmin" || u.zoneIds.length === 0

/** A zone-scoped Police Admin sees batches they created or that hold a vehicle of their zones */

function batchScope(user: AuthUser): SQL | undefined {
  if (cityWide(user)) return undefined

  const scope = vehicleScope(user)

  const inZone = db

    .select({ id: proclamationBatchVehicles.batchId })

    .from(proclamationBatchVehicles)

    .innerJoin(
      vehicleCollectionRecords,

      eq(
        proclamationBatchVehicles.collectionRecordId,
        vehicleCollectionRecords.id,
      ),
    )

    .where(scope)

  return or(
    eq(proclamationBatches.createdBy, user.sub),

    inArray(proclamationBatches.id, inZone),
  )
}

async function loadBatch(user: AuthUser, id: string): Promise<Batch> {
  const scope = batchScope(user)

  const [row] = await db

    .select()

    .from(proclamationBatches)

    .where(
      scope
        ? and(eq(proclamationBatches.id, id), scope)
        : eq(proclamationBatches.id, id),
    )

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

/** Only the creator or a city-wide Police Admin changes a batch */

function assertOwner(user: AuthUser, batch: Batch) {
  if (!cityWide(user) && batch.createdBy !== user.sub)
    throw new AppError(
      403,

      "FORBIDDEN",

      "Only the officer who created this batch or a city-wide Police Admin can change it",
    )
}

function assertStatus(batch: Batch, allowed: BatchStatus[], what: string) {
  if (!allowed.includes(batch.status))
    throw new AppError(
      409,
      "WRONG_STAGE",
      `${what} is not possible at this stage of the batch`,
    )
}

const invalid = (field: string, message: string) =>
  new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
    [field]: [message],
  })

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const istDate = (d: string) => new Date(`${d}T00:00:00+05:30`)

/* ── List ────────────────────────────────────────────────────────────────── */

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z

    .enum([
      "draft",

      "submitted_to_cp",

      "cp_approved",

      "cp_rejected",

      "published",

      "claim_period_active",

      "claim_period_expired",
    ])

    .optional(),

  open: z.enum(["true", "false"]).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

// Correlated counts per batch (outer column qualified explicitly: single-table selects are unqualified)

const BATCH_ID = sql.raw(`"proclamation_batches"."id"`)

const vehicleCount = sql<number>`(select count(*)::int from proclamation_batch_vehicles pbv where pbv.batch_id = ${BATCH_ID})`

const stationCount = sql<number>`(select count(distinct c.police_station_id)::int from proclamation_batch_vehicles pbv join vehicle_collection_records c on c.id = pbv.collection_record_id where pbv.batch_id = ${BATCH_ID})`

const openClaimCount = sql<number>`(select count(*)::int from ownership_claims oc join proclamation_batch_vehicles pbv on pbv.collection_record_id = oc.collection_record_id where pbv.batch_id = ${BATCH_ID} and oc.status in ('registered','documents_pending','verified','discrepancy','approved'))`

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const c: SQL[] = []

  const scope = batchScope(req.user!)

  if (scope) c.push(scope)

  if (q.status) c.push(eq(proclamationBatches.status, q.status))

  if (q.open === "true")
    c.push(inArray(proclamationBatches.status, [...OPEN_BATCH]))

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(proclamationBatches.batchNumber, term),

        ilike(proclamationBatches.proclamationOrderNumber, term),

        ilike(proclamationBatches.notes, term),
      )!,
    )
  }

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    db

      .select({
        batch: proclamationBatches,

        vehicles: vehicleCount,

        stations: stationCount,

        openClaims: openClaimCount,
      })

      .from(proclamationBatches)

      .where(where)

      .orderBy(desc(proclamationBatches.createdAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(proclamationBatches)

      .where(where),
  ])

  const total = count?.n ?? 0

  res.json({
    data: rows.map((r) => ({
      ...r.batch,

      vehicleCount: r.vehicles,

      stationCount: r.stations,

      openClaims: r.openClaims,
    })),

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

/* ── Eligible vehicles (left pane of the builder) ────────────────────────── */

const eligibleSchema = z.object({
  q: z.string().trim().max(64).optional(),

  stationId: z.string().uuid().optional(),

  wing: z.enum(["LawAndOrder", "Traffic"]).optional(),
})

/** Unclaimed, in scope and not in any open batch */

function eligibleWhere(user: AuthUser): SQL {
  const inOpenBatch = db

    .select({ id: proclamationBatchVehicles.collectionRecordId })

    .from(proclamationBatchVehicles)

    .innerJoin(
      proclamationBatches,

      eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
    )

    .where(inArray(proclamationBatches.status, [...OPEN_BATCH]))

  const scope = vehicleScope(user)

  return and(
    eq(vehicleCollectionRecords.status, "unclaimed"),

    notInArray(vehicleCollectionRecords.id, inOpenBatch),

    scope,
  )!
}

router.get("/eligible", validate(eligibleSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof eligibleSchema>

  const c: SQL[] = [eligibleWhere(req.user!)]

  if (q.stationId)
    c.push(eq(vehicleCollectionRecords.policeStationId, q.stationId))

  if (q.wing) c.push(eq(vehicleCollectionRecords.sourceDepartment, q.wing))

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

  const rows = await db

    .select({
      id: vehicleCollectionRecords.id,

      collectionNumber: vehicleCollectionRecords.collectionNumber,

      collectionDate: vehicleCollectionRecords.collectionDate,

      sourceDepartment: vehicleCollectionRecords.sourceDepartment,

      registrationNumber: vehicles.registrationNumber,

      chassisNumber: vehicles.chassisNumber,

      vehicleType: vehicles.vehicleType,

      make: vehicles.make,

      model: vehicles.model,

      stationId: policeStations.id,

      stationName: policeStations.name,

      unclaimedSince: unclaimedClassifications.classificationDate,

      tgpauClear: sql<boolean>`exists (select 1 from ${tgpauVerifications} where ${tgpauVerifications.collectionRecordId} = ${vehicleCollectionRecords.id} and ${tgpauVerifications.clearanceStatus} = 'cleared')`,

      noticesIssued: sql<number>`(select count(*)::int from ${notices} where ${notices.collectionRecordId} = ${vehicleCollectionRecords.id})`,

      noticesServed: sql<number>`(select count(*)::int from ${notices} where ${notices.collectionRecordId} = ${vehicleCollectionRecords.id} and ${notices.serviceStatus} in ('service_confirmed','returned_undelivered','service_failed'))`,
    })

    .from(vehicleCollectionRecords)

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .leftJoin(
      unclaimedClassifications,

      eq(
        unclaimedClassifications.collectionRecordId,
        vehicleCollectionRecords.id,
      ),
    )

    .where(and(...c))

    .orderBy(asc(vehicleCollectionRecords.collectionDate))

    .limit(500)

  res.json({ data: rows })
})

/* ── Detail ──────────────────────────────────────────────────────────────── */

async function batchDetail(user: AuthUser, batch: Batch) {
  const exportIds = [batch.exportPdfFileId, batch.exportXlsxFileId].filter(
    (x): x is string => Boolean(x),
  )

  const [items, order, files, claimRows] = await Promise.all([
    db

      .select({
        id: vehicleCollectionRecords.id,

        collectionNumber: vehicleCollectionRecords.collectionNumber,

        status: vehicleCollectionRecords.status,

        collectionDate: vehicleCollectionRecords.collectionDate,

        sourceDepartment: vehicleCollectionRecords.sourceDepartment,

        registrationNumber: vehicles.registrationNumber,

        chassisNumber: vehicles.chassisNumber,

        vehicleType: vehicles.vehicleType,

        make: vehicles.make,

        model: vehicles.model,

        stationId: policeStations.id,

        stationName: policeStations.name,

        addedAt: proclamationBatchVehicles.addedAt,
      })

      .from(proclamationBatchVehicles)

      .innerJoin(
        vehicleCollectionRecords,

        eq(
          proclamationBatchVehicles.collectionRecordId,
          vehicleCollectionRecords.id,
        ),
      )

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .innerJoin(
        policeStations,

        eq(vehicleCollectionRecords.policeStationId, policeStations.id),
      )

      .where(eq(proclamationBatchVehicles.batchId, batch.id))

      .orderBy(
        asc(policeStations.name),
        asc(vehicleCollectionRecords.collectionNumber),
      ),

    batch.cpOrderId
      ? db

          .select({
            id: approvalOrders.id,

            referenceNo: approvalOrders.referenceNo,

            orderDate: approvalOrders.orderDate,

            authority: approvalOrders.authority,

            outcome: approvalOrders.outcome,

            fileId: approvalOrders.fileId,
          })

          .from(approvalOrders)

          .where(eq(approvalOrders.id, batch.cpOrderId))

          .limit(1)
      : Promise.resolve([]),

    exportIds.length
      ? db

          .select({
            id: storedFiles.id,

            fileName: storedFiles.fileName,

            size: storedFiles.size,

            sha256: storedFiles.sha256,

            uploadedAt: storedFiles.uploadedAt,
          })

          .from(storedFiles)

          .where(inArray(storedFiles.id, exportIds))
      : Promise.resolve([]),

    db

      .select({
        caseId: ownershipClaims.collectionRecordId,

        claimId: ownershipClaims.id,

        claimNumber: ownershipClaims.claimNumber,

        status: ownershipClaims.status,
      })

      .from(ownershipClaims)

      .innerJoin(
        proclamationBatchVehicles,

        eq(
          proclamationBatchVehicles.collectionRecordId,
          ownershipClaims.collectionRecordId,
        ),
      )

      .where(
        and(
          eq(proclamationBatchVehicles.batchId, batch.id),

          inArray(ownershipClaims.status, [...OPEN_CLAIMS]),
        ),
      ),
  ])

  // A zone-scoped admin sees which vehicles are outside their zones but not their details

  const scope = vehicleScope(user)

  const visible = new Set<string>()

  if (scope && items.length) {
    const ids = await db

      .select({ id: vehicleCollectionRecords.id })

      .from(vehicleCollectionRecords)

      .where(
        and(
          inArray(
            vehicleCollectionRecords.id,
            items.map((i) => i.id),
          ),
          scope,
        ),
      )

    for (const r of ids) visible.add(r.id)
  }

  const claims = new Map(claimRows.map((r) => [r.caseId, r]))

  const fileOf = (id: string | null) => files.find((f) => f.id === id) ?? null

  const owner = cityWide(user) || batch.createdBy === user.sub

  const manage = can(user.role, "proclamation:manage") && owner

  const endPassed = Boolean(
    batch.claimPeriodEndDate &&
      batch.claimPeriodEndDate.getTime() <= Date.now(),
  )

  return {
    ...batch,

    vehicles: items.map((v) =>
      !scope || visible.has(v.id)
        ? { ...v, inScope: true, openClaim: claims.get(v.id) ?? null }
        : {
            id: v.id,

            collectionNumber: v.collectionNumber,

            status: v.status,

            stationId: v.stationId,

            stationName: v.stationName,

            inScope: false,

            openClaim: null,
          },
    ),

    order: order[0] ?? null,

    exportPdf: fileOf(batch.exportPdfFileId),

    exportXlsx: fileOf(batch.exportXlsxFileId),

    actions: {
      edit: manage && batch.status === "draft",

      submit: manage && batch.status === "draft" && items.length > 0,

      reopen: manage && batch.status === "submitted_to_cp" && !batch.cpOrderId,

      recordOrder: manage && batch.status === "submitted_to_cp",

      publish: manage && batch.status === "cp_approved",

      portal:
        can(user.role, "public:publish") &&
        owner &&
        (batch.status === "cp_approved" ||
          batch.status === "claim_period_active"),

      handOff: manage && batch.status === "claim_period_active" && endPassed,

      remove: manage && batch.status === "draft",
    },
  }
}

router.get("/:id", async (req, res) => {
  const batch = await loadBatch(req.user!, idParam(req))

  res.json(await batchDetail(req.user!, batch))
})

/* ── Create / edit draft ─────────────────────────────────────────────────── */

const createSchema = z.object({
  notes: z.string().trim().max(1000).optional().or(z.literal("")),

  caseIds: z.array(z.string().uuid()).max(200).optional(),
})

const caseIdsSchema = z.object({
  caseIds: z.array(z.string().uuid()).min(1).max(200),
})

/** Adds unclaimed in-scope vehicles to a draft; they become `proclamation_pending` */

async function addVehicles(req: Request, batch: Batch, caseIds: string[]) {
  const user = req.user!

  const unique = [...new Set(caseIds)]

  const now = new Date()

  const added = await db.transaction(async (tx) => {
    const ok = await tx

      .select({
        id: vehicleCollectionRecords.id,

        ref: vehicleCollectionRecords.collectionNumber,
      })

      .from(vehicleCollectionRecords)

      .where(
        and(inArray(vehicleCollectionRecords.id, unique), eligibleWhere(user)),
      )

      .for("update")

    if (ok.length !== unique.length) {
      throw invalid(
        "caseIds",

        `${unique.length - ok.length} vehicle(s) are no longer eligible (not unclaimed, outside your zones or already in a batch). Refresh the list and try again.`,
      )
    }

    if (!ok.length) return ok

    await tx.insert(proclamationBatchVehicles).values(
      ok.map((v) => ({
        batchId: batch.id,
        collectionRecordId: v.id,
        addedBy: user.sub,
      })),
    )

    await tx

      .update(vehicleCollectionRecords)

      .set({ status: "proclamation_pending", updatedAt: now })

      .where(
        inArray(
          vehicleCollectionRecords.id,
          ok.map((v) => v.id),
        ),
      )

    await tx

      .update(proclamationBatches)

      .set({ updatedAt: now })

      .where(eq(proclamationBatches.id, batch.id))

    return ok
  })

  await logMany(
    req,

    added.map((v) => ({
      action: "vehicle.batch-add",

      summary: `Added to proclamation batch ${batch.batchNumber}`,

      entityType: "vehicle",

      entityId: v.id,

      entityRef: v.ref,
    })),
  )

  return added
}

router.post("/", canManage, validate(createSchema), async (req, res) => {
  const user = req.user!

  const body = req.body as z.infer<typeof createSchema>

  let created: Batch | undefined

  for (let attempt = 0; attempt < 3 && !created; attempt++) {
    try {
      ;[created] = await db

        .insert(proclamationBatches)

        .values({
          batchNumber: await nextBatchNumber(),

          status: "draft",

          notes: body.notes || null,

          claimPeriodDays: await claimPeriodDays(),

          createdBy: user.sub,

          createdByName: user.name,
        })

        .returning()
    } catch (err) {
      // Two admins creating at once: take the next number

      if ((err as { code?: string }).code !== "23505" || attempt === 2)
        throw err
    }
  }

  const batch = created!

  await logActivity(req, {
    action: "batch.create",

    summary: `Created proclamation batch ${batch.batchNumber}`,

    entityType: "proclamation_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,
  })

  if (body.caseIds?.length) await addVehicles(req, batch, body.caseIds)

  res.status(201).json(await batchDetail(user, batch))
})

router.patch(
  "/:id",

  canManage,

  validate(z.object({ notes: z.string().trim().max(1000) })),

  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertOwner(user, batch)

    const { notes } = req.body as { notes: string }

    const [after] = await db

      .update(proclamationBatches)

      .set({ notes: notes || null, updatedAt: new Date() })

      .where(eq(proclamationBatches.id, batch.id))

      .returning()

    await logActivity(req, {
      action: "batch.edit",

      summary: `Edited the notes of batch ${batch.batchNumber}`,

      entityType: "proclamation_batch",

      entityId: batch.id,

      entityRef: batch.batchNumber,

      before: { notes: batch.notes },

      after: { notes: after!.notes },
    })

    res.json(await batchDetail(user, after!))
  },
)

router.post(
  "/:id/vehicles",
  canManage,
  validate(caseIdsSchema),
  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertOwner(user, batch)

    assertStatus(batch, ["draft"], "Adding vehicles")

    const { caseIds } = req.body as z.infer<typeof caseIdsSchema>

    await addVehicles(req, batch, caseIds)

    res.json(await batchDetail(user, await loadBatch(user, batch.id)))
  },
)

/** Takes vehicles out of a draft; those still pending go back to `unclaimed` */

async function removeVehicles(
  req: Request,
  batch: Batch,
  caseIds: string[] | null,
) {
  const now = new Date()

  const removed = await db.transaction(async (tx) => {
    const rows = await tx

      .delete(proclamationBatchVehicles)

      .where(
        and(
          eq(proclamationBatchVehicles.batchId, batch.id),

          caseIds
            ? inArray(proclamationBatchVehicles.collectionRecordId, caseIds)
            : undefined,
        ),
      )

      .returning({ id: proclamationBatchVehicles.collectionRecordId })

    if (!rows.length) return []

    return tx

      .update(vehicleCollectionRecords)

      .set({ status: "unclaimed", updatedAt: now })

      .where(
        and(
          inArray(
            vehicleCollectionRecords.id,
            rows.map((r) => r.id),
          ),

          eq(vehicleCollectionRecords.status, "proclamation_pending"),
        ),
      )

      .returning({
        id: vehicleCollectionRecords.id,

        ref: vehicleCollectionRecords.collectionNumber,
      })
  })

  await logMany(
    req,

    removed.map((v) => ({
      action: "vehicle.batch-remove",

      summary: `Removed from proclamation batch ${batch.batchNumber}`,

      entityType: "vehicle",

      entityId: v.id,

      entityRef: v.ref,
    })),
  )

  return removed
}

router.post(
  "/:id/vehicles/remove",

  canManage,

  validate(caseIdsSchema),

  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertOwner(user, batch)

    assertStatus(batch, ["draft"], "Removing vehicles")

    const { caseIds } = req.body as z.infer<typeof caseIdsSchema>

    await removeVehicles(req, batch, caseIds)

    res.json(await batchDetail(user, batch))
  },
)

router.delete("/:id", canManage, async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  assertOwner(user, batch)

  assertStatus(batch, ["draft"], "Deleting")

  await removeVehicles(req, batch, null)

  await db.delete(proclamationBatches).where(
    and(
      eq(proclamationBatches.id, batch.id),
      eq(proclamationBatches.status, "draft"),
    ),
  )

  await logActivity(req, {
    action: "batch.delete",

    summary: `Deleted draft batch ${batch.batchNumber}`,

    entityType: "proclamation_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,
  })

  res.json({ deleted: true })
})

/* ── Consolidated sheet: preview, submit to the CP, reopen ───────────────── */

const sheetSchema = z.object({ format: z.enum(["pdf", "xlsx"]).default("pdf") })

const MIME = {
  pdf: "application/pdf",

  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const

router.get("/:id/sheet", validate(sheetSchema, "query"), async (req, res) => {
  const user = req.user!

  const { format } = req.query as unknown as z.infer<typeof sheetSchema>

  const batch = await loadBatch(user, idParam(req))

  const stored =
    format === "pdf" ? batch.exportPdfFileId : batch.exportXlsxFileId

  let data: Buffer

  let name: string

  if (stored) {
    const [file] = await db

      .select()

      .from(storedFiles)

      .where(eq(storedFiles.id, stored))

      .limit(1)

    if (!file) throw new AppError(404, "NOT_FOUND", "Record not found")

    data = await readUpload(file.storageKey)

    name = file.fileName
  } else {
    // Draft preview: generated on the fly, not stored

    data = await writeBatchSheet(
      batch,
      await batchSheetRows(batch.id),
      format,
      user.name,
      true,
    )

    name = `${batch.batchNumber.replace(/\//g, "-")}-preview.${format}`
  }

  res.setHeader("Content-Type", MIME[format])

  res.setHeader("Content-Length", String(data.length))

  res.setHeader("Content-Disposition", `attachment; filename="${name}"`)

  res.setHeader("Cache-Control", "private, no-store")

  res.send(data)
})

router.post("/:id/submit", canManage, async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  assertOwner(user, batch)

  assertStatus(batch, ["draft"], "Submitting")

  const rows = await batchSheetRows(batch.id)

  if (!rows.length)
    throw new AppError(
      409,
      "EMPTY_BATCH",
      "Add at least one vehicle before submitting the batch",
    )

  const base = batch.batchNumber.replace(/\//g, "-")

  const fileIds: Record<"pdf" | "xlsx", string> = { pdf: "", xlsx: "" }

  for (const format of ["pdf", "xlsx"] as const) {
    const data = await writeBatchSheet(batch, rows, format, user.name, false)

    const stored = await storeGenerated(data, format)

    const [file] = await db

      .insert(storedFiles)

      .values({
        fileName: `${base}.${format}`,

        storageKey: stored.key,

        mimeType: stored.mime,

        size: data.length,

        sha256: stored.sha256,

        purpose: "batch_export",

        uploadedBy: user.sub,

        uploadedByName: user.name,
      })

      .returning({ id: storedFiles.id })

    fileIds[format] = file!.id
  }

  const now = new Date()

  const [after] = await db

    .update(proclamationBatches)

    .set({
      status: "submitted_to_cp",

      submittedToCpAt: now,

      submittedBy: user.sub,

      exportPdfFileId: fileIds.pdf,

      exportXlsxFileId: fileIds.xlsx,

      exportedByName: user.name,

      updatedAt: now,
    })

    .where(
      and(
        eq(proclamationBatches.id, batch.id),
        eq(proclamationBatches.status, "draft"),
      ),
    )

    .returning()

  if (!after)
    throw new AppError(
      409,
      "WRONG_STAGE",
      "The batch changed meanwhile. Reload and try again.",
    )

  await logActivity(req, {
    action: "batch.submit",

    summary: `Submitted batch ${batch.batchNumber} (${rows.length} vehicles) to the Commissioner of Police`,

    entityType: "proclamation_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,

    after: {
      vehicles: rows.length,
      exportPdfFileId: fileIds.pdf,
      exportXlsxFileId: fileIds.xlsx,
    },
  })

  res.json(await batchDetail(user, after))
})

router.post("/:id/reopen", canManage, async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  assertOwner(user, batch)

  assertStatus(batch, ["submitted_to_cp"], "Reopening")

  if (batch.cpOrderId)
    throw new AppError(
      409,
      "WRONG_STAGE",
      "An order is already recorded for this batch",
    )

  const [after] = await db

    .update(proclamationBatches)

    .set({
      status: "draft",

      submittedToCpAt: null,

      submittedBy: null,

      exportPdfFileId: null,

      exportXlsxFileId: null,

      exportedByName: null,

      updatedAt: new Date(),
    })

    .where(
      and(
        eq(proclamationBatches.id, batch.id),
        eq(proclamationBatches.status, "submitted_to_cp"),
      ),
    )

    .returning()

  if (!after)
    throw new AppError(
      409,
      "WRONG_STAGE",
      "The batch changed meanwhile. Reload and try again.",
    )

  await logActivity(req, {
    action: "batch.reopen",

    summary: `Reopened batch ${batch.batchNumber} for changes; the submitted sheet is withdrawn`,

    entityType: "proclamation_batch",

    entityId: batch.id,

    entityRef: batch.batchNumber,
  })

  res.json(await batchDetail(user, after))
})

/* ── CP order ────────────────────────────────────────────────────────────── */

router.post(
  "/:id/cp-order",

  canManage,

  validate(z.object({ approvalOrderId: z.string().uuid() })),

  async (req, res) => {
    const user = req.user!

    if (user.role !== "PoliceAdmin")
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only a Police Admin can record the CP order",
      )

    const batch = await loadBatch(user, idParam(req))

    assertOwner(user, batch)

    assertStatus(batch, ["submitted_to_cp"], "Recording the CP order")

    const { approvalOrderId } = req.body as { approvalOrderId: string }

    const [order] = await db

      .select()

      .from(approvalOrders)

      .where(
        and(
          eq(approvalOrders.id, approvalOrderId),
          eq(approvalOrders.side, "police"),
        ),
      )

      .limit(1)

    if (!order)
      throw invalid(
        "approvalOrderId",
        "Choose an order from the police register",
      )

    if (order.outcome !== "approved" && order.outcome !== "rejected")
      throw invalid(
        "approvalOrderId",
        "The order must approve or reject the proclamation",
      )

    if (order.linkedId && order.linkedId !== batch.id)
      throw invalid("approvalOrderId", "This order is linked to another record")

    const [used] = await db

      .select({ id: proclamationBatches.id })

      .from(proclamationBatches)

      .where(eq(proclamationBatches.cpOrderId, order.id))

      .limit(1)

    if (used)
      throw invalid(
        "approvalOrderId",
        "This order already decided another batch",
      )

    const submitted = batch.submittedToCpAt
      ? new Date(batch.submittedToCpAt.getTime() + 330 * 60_000)
          .toISOString()
          .slice(0, 10)
      : null

    if (submitted && order.orderDate < submitted)
      throw invalid(
        "approvalOrderId",
        "The order is dated before the batch was submitted",
      )

    const approved = order.outcome === "approved"

    const now = new Date()

    const moved = await db.transaction(async (tx) => {
      const [locked] = await tx

        .update(proclamationBatches)

        .set({
          status: approved ? "cp_approved" : "cp_rejected",

          cpOrderId: order.id,

          cpApprovedAt: now,

          cpApprovedBy: order.authority,

          proclamationOrderNumber: order.referenceNo,

          orderDate: istDate(order.orderDate),

          updatedAt: now,
        })

        .where(
          and(
            eq(proclamationBatches.id, batch.id),
            eq(proclamationBatches.status, "submitted_to_cp"),
          ),
        )

        .returning({ id: proclamationBatches.id })

      if (!locked)
        throw new AppError(
          409,
          "WRONG_STAGE",
          "The batch changed meanwhile. Reload and try again.",
        )

      const ids = tx

        .select({ id: proclamationBatchVehicles.collectionRecordId })

        .from(proclamationBatchVehicles)

        .where(eq(proclamationBatchVehicles.batchId, batch.id))

      return tx

        .update(vehicleCollectionRecords)

        .set({ status: approved ? "proclaimed" : "unclaimed", updatedAt: now })

        .where(
          and(
            inArray(vehicleCollectionRecords.id, ids),

            eq(vehicleCollectionRecords.status, "proclamation_pending"),
          ),
        )

        .returning({
          id: vehicleCollectionRecords.id,

          ref: vehicleCollectionRecords.collectionNumber,
        })
    })

    if (!order.linkedId)
      await db

        .update(approvalOrders)

        .set({
          linkedType: "proclamation_batch",
          linkedId: batch.id,
          updatedAt: now,
        })

        .where(eq(approvalOrders.id, order.id))

    await logActivity(req, {
      action: "batch.cp-order",

      summary: `CP order ${order.referenceNo} ${
        approved ? "approved" : "rejected"
      } batch ${batch.batchNumber}`,

      entityType: "proclamation_batch",

      entityId: batch.id,

      entityRef: batch.batchNumber,

      approvalOrderId: order.id,
    })

    await logMany(
      req,

      moved.map((v) => ({
        action: approved
          ? "vehicle.proclaimed"
          : "vehicle.proclamation-rejected",

        summary: approved
          ? `Proclaimed under CP order ${order.referenceNo} (batch ${batch.batchNumber})`
          : `Proclamation rejected by CP order ${order.referenceNo}; back to unclaimed`,

        entityType: "vehicle",

        entityId: v.id,

        entityRef: v.ref,

        approvalOrderId: order.id,
      })),
    )

    res.json(await batchDetail(user, await loadBatch(user, batch.id)))
  },
)

/* ── Publication starts the claim period ─────────────────────────────────── */

const publishSchema = z.object({
  publicationDate: isoDay,

  pressNoteReference: z.string().trim().min(2).max(120),

  claimPeriodDays: z.coerce.number().int().min(30).max(730).optional(),
})

router.post(
  "/:id/publish",
  canManage,
  validate(publishSchema),
  async (req, res) => {
    const user = req.user!

    const batch = await loadBatch(user, idParam(req))

    assertOwner(user, batch)

    assertStatus(batch, ["cp_approved"], "Publishing")

    const body = req.body as z.infer<typeof publishSchema>

    const start = istDate(body.publicationDate)

    if (Number.isNaN(start.getTime()) || start.getTime() > Date.now())
      throw invalid(
        "publicationDate",
        "Enter the date the proclamation was published (not in the future)",
      )

    if (batch.orderDate && start.getTime() < batch.orderDate.getTime())
      throw invalid(
        "publicationDate",
        "The proclamation cannot be published before the CP order",
      )

    const days = body.claimPeriodDays ?? batch.claimPeriodDays

    const end = new Date(start.getTime() + days * 86_400_000)

    const now = new Date()

    const moved = await db.transaction(async (tx) => {
      const [locked] = await tx

        .update(proclamationBatches)

        .set({
          status: "claim_period_active",

          publicationDate: start,

          pressNoteReference: body.pressNoteReference,

          claimPeriodStartDate: start,

          claimPeriodEndDate: end,

          claimPeriodDays: days,

          updatedAt: now,
        })

        .where(
          and(
            eq(proclamationBatches.id, batch.id),
            eq(proclamationBatches.status, "cp_approved"),
          ),
        )

        .returning({ id: proclamationBatches.id })

      if (!locked)
        throw new AppError(
          409,
          "WRONG_STAGE",
          "The batch changed meanwhile. Reload and try again.",
        )

      const ids = tx

        .select({ id: proclamationBatchVehicles.collectionRecordId })

        .from(proclamationBatchVehicles)

        .where(eq(proclamationBatchVehicles.batchId, batch.id))

      return tx

        .update(vehicleCollectionRecords)

        .set({ status: "claim_period_active", updatedAt: now })

        .where(
          and(
            inArray(vehicleCollectionRecords.id, ids),

            eq(vehicleCollectionRecords.status, "proclaimed"),
          ),
        )

        .returning({
          id: vehicleCollectionRecords.id,

          ref: vehicleCollectionRecords.collectionNumber,
        })
    })

    const endDay = new Date(end.getTime() + 330 * 60_000)
      .toISOString()
      .slice(0, 10)

    await logActivity(req, {
      action: "batch.publish",

      summary: `Batch ${batch.batchNumber} published (${body.pressNoteReference}); claim period of ${days} days ends ${endDay}`,

      entityType: "proclamation_batch",

      entityId: batch.id,

      entityRef: batch.batchNumber,
    })

    await logMany(
      req,

      moved.map((v) => ({
        action: "vehicle.claim-period",

        summary: `Claim period started (batch ${batch.batchNumber}); ends ${endDay}`,

        entityType: "vehicle",

        entityId: v.id,

        entityRef: v.ref,
      })),
    )

    // Claim period already over (back-dated publication): hand off at once

    await expireClaimPeriods(req, batch.id)

    res.json(await batchDetail(user, await loadBatch(user, batch.id)))
  },
)

/* ── Public portal listing ───────────────────────────────────────────────── */

router.post(
  "/:id/portal",

  validate(z.object({ published: z.boolean() })),

  async (req, res) => {
    const user = req.user!

    if (!can(user.role, "public:publish"))
      throw new AppError(
        403,
        "FORBIDDEN",
        "You do not have permission for this action",
      )

    const batch = await loadBatch(user, idParam(req))

    assertOwner(user, batch)

    assertStatus(
      batch,
      ["cp_approved", "claim_period_active"],
      "Changing the portal listing",
    )

    const { published } = req.body as { published: boolean }

    const now = new Date()

    const [after] = await db

      .update(proclamationBatches)

      .set({
        portalPublished: published,
        portalPublishedAt: published ? now : null,
        updatedAt: now,
      })

      .where(eq(proclamationBatches.id, batch.id))

      .returning()

    await logActivity(req, {
      action: published ? "batch.portal-publish" : "batch.portal-unpublish",

      summary: `${
        published ? "Listed" : "Removed"
      } batch ${batch.batchNumber} ${
        published ? "on" : "from"
      } the public portal`,

      entityType: "proclamation_batch",

      entityId: batch.id,

      entityRef: batch.batchNumber,
    })

    res.json(await batchDetail(user, after!))
  },
)

/* ── Hand-off once the claim period is over ──────────────────────────────── */

router.post("/:id/hand-off", canManage, async (req, res) => {
  const user = req.user!

  const batch = await loadBatch(user, idParam(req))

  assertOwner(user, batch)

  assertStatus(batch, ["claim_period_active"], "Handing off")

  if (
    !batch.claimPeriodEndDate ||
    batch.claimPeriodEndDate.getTime() > Date.now()
  )
    throw new AppError(
      409,
      "CLAIM_PERIOD_RUNNING",
      "The claim period has not ended yet",
    )

  await expireClaimPeriods(req, batch.id)

  res.json(await batchDetail(user, await loadBatch(user, batch.id)))
})

export default router
