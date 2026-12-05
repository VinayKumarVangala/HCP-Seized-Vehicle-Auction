import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  proclamationBatches,
  proclamationBatchVehicles,
  unclaimedClassifications,
  vehicleCollectionRecords,
} from "../db/schema/index.js"
import { eq, and, inArray } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── List batches ──────────────────────────────────────────────────────────────

router.get("/", requireAuth, async (_req, res) => {
  const batches = await db
    .select()
    .from(proclamationBatches)
    .orderBy(proclamationBatches.createdAt)
  res.json(batches)
})

// ── Get single batch with vehicles ───────────────────────────────────────────

router.get("/:id", requireAuth, async (req, res) => {
  const [batch] = await db
    .select()
    .from(proclamationBatches)
    .where(eq(proclamationBatches.id, req.params.id as string))
    .limit(1)
  if (!batch) throw new AppError(404, "NOT_FOUND", "Batch not found")

  const vehicles = await db
    .select()
    .from(proclamationBatchVehicles)
    .where(eq(proclamationBatchVehicles.batchId, batch.id))

  res.json({ ...batch, vehicles })
})

// ── Create batch (draft) ──────────────────────────────────────────────────────

router.post("/", requireAuth, async (req, res) => {
  if (!req.user)
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")

  const year = new Date().getFullYear()
  const count = await db.select().from(proclamationBatches)
  const seq = String(count.length + 1).padStart(3, "0")
  const batchNumber = `HYD-PROC-${year}-${seq}`

  const [created] = await db
    .insert(proclamationBatches)
    .values({
      batchNumber,
      status: "draft",
      createdBy: req.user.sub,
      notes: null,
      claimPeriodDays: 180,
    })
    .returning()

  res.status(201).json(created)
})

// ── Add vehicle to batch ──────────────────────────────────────────────────────

const addVehicleSchema = z.object({
  collectionRecordId: z.string().uuid(),
})

router.post(
  "/:id/vehicles",
  requireAuth,
  validate(addVehicleSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const { collectionRecordId } = req.body as z.infer<typeof addVehicleSchema>
    const batchId = req.params.id as string

    const [batch] = await db
      .select()
      .from(proclamationBatches)
      .where(eq(proclamationBatches.id, batchId))
      .limit(1)
    if (!batch) throw new AppError(404, "NOT_FOUND", "Batch not found")
    if (batch.status !== "draft") {
      throw new AppError(
        422,
        "BATCH_NOT_DRAFT",
        "Vehicles can only be added to draft batches",
      )
    }

    // Vehicle must have an active unclaimed classification
    const [classification] = await db
      .select()
      .from(unclaimedClassifications)
      .where(
        and(
          eq(unclaimedClassifications.collectionRecordId, collectionRecordId),
          eq(unclaimedClassifications.status, "classified"),
        ),
      )
      .limit(1)
    if (!classification) {
      throw new AppError(
        422,
        "NOT_CLASSIFIED_UNCLAIMED",
        "Vehicle must be classified as unclaimed before being added to a proclamation batch",
      )
    }

    // Not already in another active batch
    const existingBatchVehicles = await db
      .select()
      .from(proclamationBatchVehicles)
      .where(
        eq(proclamationBatchVehicles.collectionRecordId, collectionRecordId),
      )

    if (existingBatchVehicles.length > 0) {
      const activeBatchIds = existingBatchVehicles.map((v) => v.batchId)
      const activeBatches = await db
        .select()
        .from(proclamationBatches)
        .where(
          and(
            inArray(proclamationBatches.id, activeBatchIds),
            inArray(proclamationBatches.status, [
              "draft",
              "submitted_to_cp",
              "cp_approved",
              "published",
              "claim_period_active",
            ]),
          ),
        )
      if (activeBatches.length > 0) {
        throw new AppError(
          409,
          "ALREADY_IN_BATCH",
          `Vehicle is already in an active proclamation batch (${activeBatches[0]?.batchNumber})`,
        )
      }
    }

    // Not already in this batch
    const [dup] = await db
      .select()
      .from(proclamationBatchVehicles)
      .where(
        and(
          eq(proclamationBatchVehicles.batchId, batchId),
          eq(proclamationBatchVehicles.collectionRecordId, collectionRecordId),
        ),
      )
      .limit(1)
    if (dup)
      throw new AppError(
        409,
        "ALREADY_IN_THIS_BATCH",
        "Vehicle is already in this batch",
      )

    const [entry] = await db
      .insert(proclamationBatchVehicles)
      .values({ batchId, collectionRecordId, addedBy: req.user.sub })
      .returning()

    res.status(201).json(entry)
  },
)

// ── Remove vehicle from batch ─────────────────────────────────────────────────

router.delete(
  "/:id/vehicles/:collectionRecordId",
  requireAuth,
  async (req, res) => {
    const batchId = req.params.id as string
    const collectionRecordId = req.params.collectionRecordId as string

    const [batch] = await db
      .select()
      .from(proclamationBatches)
      .where(eq(proclamationBatches.id, batchId))
      .limit(1)
    if (!batch) throw new AppError(404, "NOT_FOUND", "Batch not found")
    if (batch.status !== "draft") {
      throw new AppError(
        422,
        "BATCH_NOT_DRAFT",
        "Vehicles can only be removed from draft batches",
      )
    }

    const result = await db
      .delete(proclamationBatchVehicles)
      .where(
        and(
          eq(proclamationBatchVehicles.batchId, batchId),
          eq(proclamationBatchVehicles.collectionRecordId, collectionRecordId),
        ),
      )
      .returning()

    if (result.length === 0)
      throw new AppError(404, "NOT_FOUND", "Vehicle not in this batch")
    res.json({ removed: true })
  },
)

// ── Advance batch status ──────────────────────────────────────────────────────

const statusSchema = z.object({
  status: z.enum([
    "submitted_to_cp",
    "cp_approved",
    "cp_rejected",
    "published",
    "claim_period_expired",
  ]),
  cpApprovedBy: z.string().optional(),
  proclamationOrderNumber: z.string().optional(),
  orderDate: z.string().optional(),
  pressNoteReference: z.string().optional(),
  publicationDate: z.string().optional(),
  claimPeriodDays: z.number().int().min(1).optional(),
  notes: z.string().optional(),
})

router.patch(
  "/:id/status",
  requireAuth,
  validate(statusSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof statusSchema>
    const batchId = req.params.id as string

    const [batch] = await db
      .select()
      .from(proclamationBatches)
      .where(eq(proclamationBatches.id, batchId))
      .limit(1)
    if (!batch) throw new AppError(404, "NOT_FOUND", "Batch not found")

    // Validate at least one vehicle when submitting
    if (data.status === "submitted_to_cp") {
      const vehicles = await db
        .select()
        .from(proclamationBatchVehicles)
        .where(eq(proclamationBatchVehicles.batchId, batchId))
      if (vehicles.length === 0) {
        throw new AppError(
          422,
          "EMPTY_BATCH",
          "Cannot submit an empty batch to CP",
        )
      }
    }

    // Build update payload
    const now = new Date()
    const updateData: Record<string, unknown> = {
      status: data.status,
      updatedAt: now,
    }

    if (data.status === "submitted_to_cp") {
      updateData.submittedToCpAt = now
      updateData.submittedBy = req.user.sub
    }
    if (data.status === "cp_approved") {
      updateData.cpApprovedAt = now
      updateData.cpApprovedBy = data.cpApprovedBy ?? null
      updateData.proclamationOrderNumber = data.proclamationOrderNumber ?? null
      updateData.orderDate = data.orderDate ? new Date(data.orderDate) : null
    }
    if (data.status === "published") {
      const pubDate = data.publicationDate
        ? new Date(data.publicationDate)
        : now
      const claimDays = data.claimPeriodDays ?? batch.claimPeriodDays
      const claimEnd = new Date(pubDate.getTime() + claimDays * 86400000)
      updateData.publicationDate = pubDate
      updateData.pressNoteReference = data.pressNoteReference ?? null
      updateData.claimPeriodStartDate = pubDate
      updateData.claimPeriodEndDate = claimEnd
      updateData.claimPeriodDays = claimDays
      updateData.status = "claim_period_active"

      // Advance all vehicle collection records to proclamation_published
      const batchVehicles = await db
        .select()
        .from(proclamationBatchVehicles)
        .where(eq(proclamationBatchVehicles.batchId, batchId))
      const recordIds = batchVehicles.map((v) => v.collectionRecordId)
      if (recordIds.length > 0) {
        await db
          .update(vehicleCollectionRecords)
          .set({ status: "proclaimed", updatedAt: now })
          .where(inArray(vehicleCollectionRecords.id, recordIds))
      }
    }
    if (data.notes) updateData.notes = data.notes

    const [updated] = await db
      .update(proclamationBatches)
      .set(
        updateData as Parameters<typeof db.update>[0] extends infer T
          ? Record<string, unknown>
          : never,
      )
      .where(eq(proclamationBatches.id, batchId))
      .returning()

    res.json(updated)
  },
)

export default router
