import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  rtoForwardingBatches,
  rtoForwardingBatchVehicles,
  rtoInspections,
  vehicleCollectionRecords,
} from "../db/schema/index.js"
import { eq, and } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── Forwarding Batches ────────────────────────────────────────────────────────

router.get("/forwarding-batches", requireAuth, async (_req, res) => {
  const batches = await db.select().from(rtoForwardingBatches)
  res.json(batches)
})

router.get("/forwarding-batches/:id", requireAuth, async (req, res) => {
  const [batch] = await db
    .select()
    .from(rtoForwardingBatches)
    .where(eq(rtoForwardingBatches.id, req.params.id as string))
    .limit(1)
  if (!batch) throw new AppError(404, "NOT_FOUND", "Forwarding batch not found")

  const vehicles = await db
    .select()
    .from(rtoForwardingBatchVehicles)
    .where(eq(rtoForwardingBatchVehicles.batchId, batch.id))

  res.json({ ...batch, vehicles })
})

const createBatchSchema = z.object({
  forwardedTo: z.string().min(1),
  forwardedAt: z.string().min(1),
  forwardedByName: z.string().min(1),
  notes: z.string().optional(),
})

router.post(
  "/forwarding-batches",
  requireAuth,
  validate(createBatchSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof createBatchSchema>

    const year = new Date().getFullYear()
    const count = await db.select().from(rtoForwardingBatches)
    const seq = String(count.length + 1).padStart(4, "0")
    const batchNumber = `HYD-RTO-${year}-${seq}`

    const [created] = await db
      .insert(rtoForwardingBatches)
      .values({
        batchNumber,
        forwardedTo: data.forwardedTo,
        forwardedAt: new Date(data.forwardedAt),
        forwardedBy: req.user.sub,
        forwardedByName: data.forwardedByName,
        notes: data.notes ?? null,
      })
      .returning()

    res.status(201).json(created)
  },
)

// Add vehicle to forwarding batch

const addVehicleSchema = z.object({
  collectionRecordId: z.string().uuid(),
})

router.post(
  "/forwarding-batches/:id/vehicles",
  requireAuth,
  validate(addVehicleSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const { collectionRecordId } = req.body as z.infer<typeof addVehicleSchema>
    const batchId = req.params.id as string

    // Validate record exists and is eligible
    const [record] = await db
      .select()
      .from(vehicleCollectionRecords)
      .where(eq(vehicleCollectionRecords.id, collectionRecordId))
      .limit(1)
    if (!record)
      throw new AppError(404, "NOT_FOUND", "Collection record not found")

    const eligibleStatuses = [
      "claim_period_expired",
      "unclaimed",
      "proclamation_published",
      "claim_period_active",
      "notices_complete",
      "notice_3_sent",
    ]
    if (!eligibleStatuses.includes(record.status)) {
      throw new AppError(
        422,
        "WRONG_STATUS",
        `Vehicle is not eligible for RTO forwarding. Current status: ${record.status}`,
      )
    }

    // Not already in this batch
    const [dup] = await db
      .select()
      .from(rtoForwardingBatchVehicles)
      .where(
        and(
          eq(rtoForwardingBatchVehicles.batchId, batchId),
          eq(rtoForwardingBatchVehicles.collectionRecordId, collectionRecordId),
        ),
      )
      .limit(1)
    if (dup)
      throw new AppError(
        409,
        "ALREADY_IN_BATCH",
        "Vehicle is already in this batch",
      )

    const [entry] = await db
      .insert(rtoForwardingBatchVehicles)
      .values({ batchId, collectionRecordId })
      .returning()

    // Advance record status to rto_pending
    await db
      .update(vehicleCollectionRecords)
      .set({ status: "rto_forwarded", updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, collectionRecordId))

    res.status(201).json(entry)
  },
)

// ── Inspections ───────────────────────────────────────────────────────────────

router.get("/inspections", requireAuth, async (req, res) => {
  const { collectionRecordId, forwardingBatchId } = req.query as {
    collectionRecordId?: string
    forwardingBatchId?: string
  }
  let rows = await db.select().from(rtoInspections)
  if (collectionRecordId)
    rows = rows.filter((r) => r.collectionRecordId === collectionRecordId)
  if (forwardingBatchId)
    rows = rows.filter((r) => r.forwardingBatchId === forwardingBatchId)
  res.json(rows)
})

router.get("/inspections/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(rtoInspections)
    .where(eq(rtoInspections.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Inspection not found")
  res.json(row)
})

const createInspectionSchema = z.object({
  collectionRecordId: z.string().uuid(),
  forwardingBatchId: z.string().uuid().optional(),
  inspectionDate: z.string().min(1),
  inspectorName: z.string().min(1),
  inspectorDesignation: z.string().optional(),
  inspectionFindings: z.string().min(1),
  classification: z.enum(["roadworthy", "scrap"]),
  certificateNumber: z.string().optional(),
  certificateDate: z.string().optional(),
})

router.post(
  "/inspections",
  requireAuth,
  validate(createInspectionSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof createInspectionSchema>

    // Check record exists
    const [record] = await db
      .select()
      .from(vehicleCollectionRecords)
      .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
      .limit(1)
    if (!record)
      throw new AppError(404, "NOT_FOUND", "Collection record not found")

    // Prevent duplicate inspection
    const [existing] = await db
      .select()
      .from(rtoInspections)
      .where(eq(rtoInspections.collectionRecordId, data.collectionRecordId))
      .limit(1)
    if (existing)
      throw new AppError(
        409,
        "DUPLICATE_INSPECTION",
        "An inspection already exists for this vehicle",
      )

    const status = data.certificateNumber ? "certificate_issued" : "inspected"

    const [created] = await db
      .insert(rtoInspections)
      .values({
        collectionRecordId: data.collectionRecordId,
        forwardingBatchId: data.forwardingBatchId ?? null,
        inspectionDate: new Date(data.inspectionDate),
        inspectorName: data.inspectorName,
        inspectorDesignation: data.inspectorDesignation ?? null,
        inspectionFindings: data.inspectionFindings,
        classification: data.classification,
        certificateNumber: data.certificateNumber ?? null,
        certificateDate: data.certificateDate
          ? new Date(data.certificateDate)
          : null,
        status,
        recordedBy: req.user.sub,
      })
      .returning()

    // Advance collection record status based on classification
    const nextStatus = data.classification === "scrap" ? "scrap" : "roadworthy"
    await db
      .update(vehicleCollectionRecords)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))

    res.status(201).json(created)
  },
)

// Issue certificate (update existing inspection)

const certSchema = z.object({
  certificateNumber: z.string().min(1),
  certificateDate: z.string().min(1),
})

router.patch(
  "/inspections/:id/certificate",
  requireAuth,
  validate(certSchema),
  async (req, res) => {
    const { certificateNumber, certificateDate } =
      req.body as z.infer<typeof certSchema>

    const [row] = await db
      .select()
      .from(rtoInspections)
      .where(eq(rtoInspections.id, req.params.id as string))
      .limit(1)
    if (!row) throw new AppError(404, "NOT_FOUND", "Inspection not found")
    if (row.classification === "scrap") {
      throw new AppError(
        422,
        "SCRAP_VEHICLE",
        "Scrap vehicles cannot receive a roadworthy certificate",
      )
    }

    const [updated] = await db
      .update(rtoInspections)
      .set({
        certificateNumber,
        certificateDate: new Date(certificateDate),
        status: "certificate_issued",
        updatedAt: new Date(),
      })
      .where(eq(rtoInspections.id, req.params.id as string))
      .returning()

    res.json(updated)
  },
)

// ── Auction eligibility check ─────────────────────────────────────────────────
// Called by Phase 07 to gate auction proposals

router.get(
  "/inspection-status/:collectionRecordId",
  requireAuth,
  async (req, res) => {
    const [inspection] = await db
      .select()
      .from(rtoInspections)
      .where(
        eq(
          rtoInspections.collectionRecordId,
          req.params.collectionRecordId as string,
        ),
      )
      .limit(1)

    if (!inspection) {
      res.json({
        canProceed: false,
        reason: "No RTO inspection on record",
        classification: null,
      })
      return
    }

    if (inspection.classification === "scrap") {
      res.json({
        canProceed: false,
        reason: "Vehicle classified as scrap",
        classification: "scrap",
      })
      return
    }

    if (inspection.status !== "certificate_issued") {
      res.json({
        canProceed: false,
        reason: "Roadworthy certificate not yet issued",
        classification: "roadworthy",
      })
      return
    }

    res.json({
      canProceed: true,
      reason: null,
      classification: "roadworthy",
      certificateNumber: inspection.certificateNumber,
    })
  },
)

export default router
