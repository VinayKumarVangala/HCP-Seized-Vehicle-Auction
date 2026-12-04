import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import { tgpauVerifications, vehicleCollectionRecords } from "../db/schema/index.js"
import { eq, and } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth, requireRole } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

router.get("/collection-record/:recordId", requireAuth, async (req, res) => {
  const rows = await db
    .select()
    .from(tgpauVerifications)
    .where(eq(tgpauVerifications.collectionRecordId, req.params.recordId as string))
    .orderBy(tgpauVerifications.createdAt)
  res.json(rows)
})

const createSchema = z.object({
  collectionRecordId: z.string().uuid(),
  searchedRegistrationNumber: z.string().optional(),
  searchedChassisNumber: z.string().optional(),
  searchedEngineNumber: z.string().optional(),
  searchedOwnerName: z.string().optional(),
  verifiedByName: z.string().min(1),
  verificationDate: z.string().min(1),
})

router.post("/", requireAuth, validate(createSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof createSchema>

  const [record] = await db
    .select()
    .from(vehicleCollectionRecords)
    .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
    .limit(1)
  if (!record) throw new AppError(404, "NOT_FOUND", "Collection record not found")

  const [created] = await db
    .insert(tgpauVerifications)
    .values({
      collectionRecordId: data.collectionRecordId,
      searchedRegistrationNumber: data.searchedRegistrationNumber ?? null,
      searchedChassisNumber: data.searchedChassisNumber ?? null,
      searchedEngineNumber: data.searchedEngineNumber ?? null,
      searchedOwnerName: data.searchedOwnerName ?? null,
      verifiedBy: req.user.sub,
      verifiedByName: data.verifiedByName,
      verificationDate: new Date(data.verificationDate),
      clearanceStatus: "pending",
    })
    .returning()

  // Advance collection record status to pending_tgpau if still sho_approved
  if (record.status === "sho_approved") {
    await db
      .update(vehicleCollectionRecords)
      .set({ status: "pending_tgpau", updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
  }

  res.status(201).json(created)
})

const updateResultSchema = z.object({
  verificationResult: z.enum(["clear", "record_found", "inconclusive", "further_required"]),
  resultNotes: z.string().optional(),
})

router.patch("/:id/result", requireAuth, validate(updateResultSchema), async (req, res) => {
  const { verificationResult, resultNotes } = req.body as z.infer<typeof updateResultSchema>

  const [row] = await db
    .select()
    .from(tgpauVerifications)
    .where(eq(tgpauVerifications.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Verification not found")

  const [updated] = await db
    .update(tgpauVerifications)
    .set({
      verificationResult,
      resultNotes: resultNotes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(tgpauVerifications.id, req.params.id as string))
    .returning()

  res.json(updated)
})

const clearanceSchema = z.object({
  clearanceStatus: z.enum(["cleared", "blocked", "escalated"]),
  clearanceApprovedByName: z.string().min(1),
  clearanceNotes: z.string().optional(),
})

router.patch(
  "/:id/clearance",
  requireAuth,
  requireRole("SHO", "SuperAdmin"),
  validate(clearanceSchema),
  async (req, res) => {
    if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const { clearanceStatus, clearanceApprovedByName, clearanceNotes } =
      req.body as z.infer<typeof clearanceSchema>

    const [row] = await db
      .select()
      .from(tgpauVerifications)
      .where(eq(tgpauVerifications.id, req.params.id as string))
      .limit(1)
    if (!row) throw new AppError(404, "NOT_FOUND", "Verification not found")

    const [updated] = await db
      .update(tgpauVerifications)
      .set({
        clearanceStatus,
        clearanceApprovedBy: req.user.sub,
        clearanceApprovedByName,
        clearanceDate: new Date(),
        clearanceNotes: clearanceNotes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(tgpauVerifications.id, req.params.id as string))
      .returning()

    // Advance collection record status when cleared
    if (clearanceStatus === "cleared") {
      await db
        .update(vehicleCollectionRecords)
        .set({ status: "tgpau_cleared", updatedAt: new Date() })
        .where(
          and(
            eq(vehicleCollectionRecords.id, row.collectionRecordId),
            eq(vehicleCollectionRecords.status, "pending_tgpau"),
          ),
        )
    }

    res.json(updated)
  },
)

export default router
