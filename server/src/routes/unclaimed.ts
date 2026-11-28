import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  unclaimedClassifications,
  vehicleCollectionRecords,
  notices,
} from "../db/schema/index.js"
import { eq, and } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── List unclaimed classifications ────────────────────────────────────────────

const listSchema = z.object({
  status: z.enum(["pending", "classified", "revoked"]).optional(),
  collectionRecordId: z.string().uuid().optional(),
})

router.get("/", requireAuth, async (req, res) => {
  const query = req.query as unknown as z.infer<typeof listSchema>
  let rows = await db.select().from(unclaimedClassifications)

  if (query.status) {
    rows = rows.filter((r) => r.status === query.status)
  }
  if (query.collectionRecordId) {
    rows = rows.filter((r) => r.collectionRecordId === query.collectionRecordId)
  }

  res.json(rows)
})

router.get("/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(unclaimedClassifications)
    .where(eq(unclaimedClassifications.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Classification not found")
  res.json(row)
})

// ── Create unclaimed classification ──────────────────────────────────────────

const createSchema = z.object({
  collectionRecordId: z.string().uuid(),
  classificationDate: z.string().min(1),
  eligibilityCheckNotes: z.string().optional(),
})

router.post("/", requireAuth, validate(createSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof createSchema>

  // Verify collection record exists
  const [record] = await db
    .select()
    .from(vehicleCollectionRecords)
    .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
    .limit(1)
  if (!record) throw new AppError(404, "NOT_FOUND", "Collection record not found")

  // Verify 3 notices have been issued
  const allNotices = await db
    .select()
    .from(notices)
    .where(eq(notices.collectionRecordId, data.collectionRecordId))
  if (allNotices.length < 3) {
    throw new AppError(
      422,
      "NOTICES_INCOMPLETE",
      `Only ${allNotices.length} of 3 notices issued. All 3 notices required for unclaimed classification.`,
    )
  }

  // No blocking owner response (claim_filed/dispute_raised on final notice)
  const finalNotice = allNotices.find((n) => n.isFinalNotice)
  if (
    finalNotice?.ownerResponseStatus === "claim_filed" ||
    finalNotice?.ownerResponseStatus === "dispute_raised"
  ) {
    throw new AppError(
      422,
      "OWNER_CLAIM_ACTIVE",
      "Owner has filed a claim or dispute. Vehicle cannot be classified as unclaimed.",
    )
  }

  // Prevent duplicate active classification
  const [existing] = await db
    .select()
    .from(unclaimedClassifications)
    .where(
      and(
        eq(unclaimedClassifications.collectionRecordId, data.collectionRecordId),
        eq(unclaimedClassifications.status, "classified"),
      ),
    )
    .limit(1)
  if (existing) {
    throw new AppError(409, "ALREADY_CLASSIFIED", "This record already has an active unclaimed classification.")
  }

  const [created] = await db
    .insert(unclaimedClassifications)
    .values({
      collectionRecordId: data.collectionRecordId,
      classificationDate: new Date(data.classificationDate),
      recommendedBy: req.user.sub,
      recommendedByName: req.user.employeeId,
      eligibilityCheckNotes: data.eligibilityCheckNotes ?? null,
      status: "classified",
    })
    .returning()

  // Advance record status to unclaimed
  await db
    .update(vehicleCollectionRecords)
    .set({ status: "unclaimed", updatedAt: new Date() })
    .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))

  res.status(201).json(created)
})

// ── Revoke classification ─────────────────────────────────────────────────────

const revokeSchema = z.object({
  revocationReason: z.string().min(1),
})

router.patch("/:id/revoke", requireAuth, validate(revokeSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { revocationReason } = req.body as z.infer<typeof revokeSchema>

  const [row] = await db
    .select()
    .from(unclaimedClassifications)
    .where(eq(unclaimedClassifications.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Classification not found")
  if (row.status !== "classified") {
    throw new AppError(422, "WRONG_STATUS", "Only active classifications can be revoked")
  }

  const [updated] = await db
    .update(unclaimedClassifications)
    .set({
      status: "revoked",
      revokedBy: req.user.sub,
      revokedAt: new Date(),
      revocationReason,
    })
    .where(eq(unclaimedClassifications.id, req.params.id as string))
    .returning()

  res.json(updated)
})

export default router
