import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import { ownershipClaims, vehicleCollectionRecords } from "../db/schema/index.js"
import { eq } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── List claims ───────────────────────────────────────────────────────────────

router.get("/", requireAuth, async (req, res) => {
  const { status, collectionRecordId } = req.query as {
    status?: string
    collectionRecordId?: string
  }
  let rows = await db.select().from(ownershipClaims)
  if (status) rows = rows.filter((r) => r.status === status)
  if (collectionRecordId) rows = rows.filter((r) => r.collectionRecordId === collectionRecordId)
  res.json(rows)
})

router.get("/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  res.json(row)
})

// ── File a claim ──────────────────────────────────────────────────────────────

const fileSchema = z.object({
  collectionRecordId: z.string().uuid(),
  claimType: z.enum(["owner", "legal_heir", "financier", "insurance", "other"]),
  claimantName: z.string().min(1),
  claimantAddress: z.string().min(1),
  claimantPhone: z.string().min(1),
  claimantIdType: z.string().min(1),
  claimantIdNumber: z.string().min(1),
  claimDescription: z.string().min(1),
  filedAt: z.string().min(1),
})

router.post("/", requireAuth, validate(fileSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof fileSchema>

  const [record] = await db
    .select()
    .from(vehicleCollectionRecords)
    .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
    .limit(1)
  if (!record) throw new AppError(404, "NOT_FOUND", "Collection record not found")

  const allowedStatuses = ["claim_period_active", "proclamation_published", "notice_3_sent", "notices_complete"]
  if (!allowedStatuses.includes(record.status)) {
    throw new AppError(422, "WRONG_STATUS", `Claims can only be filed during the claim period. Current status: ${record.status}`)
  }

  const year = new Date().getFullYear()
  const count = await db.select().from(ownershipClaims)
  const seq = String(count.length + 1).padStart(6, "0")
  const claimNumber = `HYD-CLM-${year}-${seq}`

  const [created] = await db
    .insert(ownershipClaims)
    .values({
      claimNumber,
      collectionRecordId: data.collectionRecordId,
      claimType: data.claimType,
      claimantName: data.claimantName,
      claimantAddress: data.claimantAddress,
      claimantPhone: data.claimantPhone,
      claimantIdType: data.claimantIdType,
      claimantIdNumber: data.claimantIdNumber,
      claimDescription: data.claimDescription,
      status: "filed",
      filedAt: new Date(data.filedAt),
      filedBy: req.user.sub,
    })
    .returning()

  // Advance record status to claim_period_active if not already
  if (record.status !== "claim_period_active") {
    await db
      .update(vehicleCollectionRecords)
      .set({ status: "claim_period_active", updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
  }

  res.status(201).json(created)
})

// ── PS verification ───────────────────────────────────────────────────────────

const psVerifySchema = z.object({
  psVerificationStatus: z.enum(["approved", "rejected"]),
  psVerificationNotes: z.string().optional(),
})

router.patch("/:id/ps-verify", requireAuth, validate(psVerifySchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { psVerificationStatus, psVerificationNotes } = req.body as z.infer<typeof psVerifySchema>

  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (!["filed", "documents_pending"].includes(row.status)) {
    throw new AppError(422, "WRONG_STATUS", `PS verification requires status filed/documents_pending. Current: ${row.status}`)
  }

  const nextStatus = psVerificationStatus === "approved" ? "ps_verified" : "ps_rejected"

  const [updated] = await db
    .update(ownershipClaims)
    .set({
      status: nextStatus,
      psVerificationStatus,
      psVerificationNotes: psVerificationNotes ?? null,
      psVerifiedBy: req.user.sub,
      psVerifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── Forward to committee ──────────────────────────────────────────────────────

router.patch("/:id/forward-committee", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (row.status !== "ps_verified") {
    throw new AppError(422, "WRONG_STATUS", `Must be PS-verified before forwarding to committee. Current: ${row.status}`)
  }

  const [updated] = await db
    .update(ownershipClaims)
    .set({ status: "forwarded_to_committee", committeeForwardedAt: new Date(), updatedAt: new Date() })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── Committee decision ────────────────────────────────────────────────────────

const committeeSchema = z.object({
  committeeDecision: z.enum(["approved", "rejected"]),
  committeeDecisionBy: z.string().min(1),
  committeeNotes: z.string().optional(),
})

router.patch("/:id/committee-decision", requireAuth, validate(committeeSchema), async (req, res) => {
  const { committeeDecision, committeeDecisionBy, committeeNotes } = req.body as z.infer<typeof committeeSchema>

  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (row.status !== "forwarded_to_committee") {
    throw new AppError(422, "WRONG_STATUS", `Claim must be forwarded to committee first. Current: ${row.status}`)
  }

  const nextStatus = committeeDecision === "approved" ? "committee_approved" : "committee_rejected"

  const [updated] = await db
    .update(ownershipClaims)
    .set({
      status: nextStatus,
      committeeDecision,
      committeeDecisionDate: new Date(),
      committeeDecisionBy,
      committeeNotes: committeeNotes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── Forward to DCP ────────────────────────────────────────────────────────────

router.patch("/:id/forward-dcp", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (row.status !== "committee_approved") {
    throw new AppError(422, "WRONG_STATUS", `Must have committee approval before forwarding to DCP. Current: ${row.status}`)
  }

  const [updated] = await db
    .update(ownershipClaims)
    .set({ status: "forwarded_to_dcp", dcpForwardedAt: new Date(), updatedAt: new Date() })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── DCP decision ──────────────────────────────────────────────────────────────

const dcpSchema = z.object({
  dcpApprovalStatus: z.enum(["approved", "rejected"]),
  dcpApprovedBy: z.string().min(1),
  dcpApprovalReferenceNumber: z.string().optional(),
  dcpNotes: z.string().optional(),
})

router.patch("/:id/dcp-decision", requireAuth, validate(dcpSchema), async (req, res) => {
  const { dcpApprovalStatus, dcpApprovedBy, dcpApprovalReferenceNumber, dcpNotes } =
    req.body as z.infer<typeof dcpSchema>

  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (row.status !== "forwarded_to_dcp") {
    throw new AppError(422, "WRONG_STATUS", `Claim must be forwarded to DCP first. Current: ${row.status}`)
  }

  const nextStatus = dcpApprovalStatus === "approved" ? "dcp_approved" : "dcp_rejected"

  const [updated] = await db
    .update(ownershipClaims)
    .set({
      status: nextStatus,
      dcpApprovalStatus,
      dcpApprovedBy,
      dcpApprovalReferenceNumber: dcpApprovalReferenceNumber ?? null,
      dcpApprovedAt: new Date(),
      dcpNotes: dcpNotes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── Authorize return ──────────────────────────────────────────────────────────

router.patch("/:id/authorize-return", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (row.status !== "dcp_approved") {
    throw new AppError(422, "WRONG_STATUS", `DCP approval required before return authorization. Current: ${row.status}`)
  }

  const year = new Date().getFullYear()
  const returnAuthorizationNumber = `HYD-RET-${year}-${row.claimNumber.slice(-6)}`

  const [updated] = await db
    .update(ownershipClaims)
    .set({
      status: "return_authorized",
      returnAuthorizationNumber,
      returnAuthorizedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── Record vehicle handover ───────────────────────────────────────────────────

const handoverSchema = z.object({
  vehicleHandoverDate: z.string().min(1),
  handoverAcknowledgmentRef: z.string().min(1),
})

router.patch("/:id/handover", requireAuth, validate(handoverSchema), async (req, res) => {
  const { vehicleHandoverDate, handoverAcknowledgmentRef } = req.body as z.infer<typeof handoverSchema>

  const [row] = await db
    .select()
    .from(ownershipClaims)
    .where(eq(ownershipClaims.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Claim not found")
  if (row.status !== "return_authorized") {
    throw new AppError(422, "WRONG_STATUS", `Return must be authorized before recording handover. Current: ${row.status}`)
  }

  const [updated] = await db
    .update(ownershipClaims)
    .set({
      status: "vehicle_returned",
      vehicleHandoverDate: new Date(vehicleHandoverDate),
      handoverAcknowledgmentRef,
      updatedAt: new Date(),
    })
    .where(eq(ownershipClaims.id, req.params.id as string))
    .returning()

  // Advance collection record to returned_to_owner
  await db
    .update(vehicleCollectionRecords)
    .set({ status: "returned_to_owner", updatedAt: new Date() })
    .where(eq(vehicleCollectionRecords.id, row.collectionRecordId))

  res.json(updated)
})

export default router
