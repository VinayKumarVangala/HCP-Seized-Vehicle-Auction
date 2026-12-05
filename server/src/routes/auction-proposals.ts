import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  auctionProposals,
  auctionProposalVehicles,
  rtoInspections,
  vehicleCollectionRecords,
} from "../db/schema/index.js"
import { eq, and, inArray } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── List / get ────────────────────────────────────────────────────────────────

router.get("/", requireAuth, async (_req, res) => {
  const proposals = await db.select().from(auctionProposals)
  res.json(proposals)
})

router.get("/:id", requireAuth, async (req, res) => {
  const [proposal] = await db
    .select()
    .from(auctionProposals)
    .where(eq(auctionProposals.id, req.params.id as string))
    .limit(1)
  if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal not found")

  const vehicles = await db
    .select()
    .from(auctionProposalVehicles)
    .where(eq(auctionProposalVehicles.proposalId, proposal.id))

  res.json({ ...proposal, vehicles })
})

// ── Create ────────────────────────────────────────────────────────────────────

const createSchema = z.object({
  proposedAuctionDate: z.string().optional(),
  proposedVenue: z.string().optional(),
  notes: z.string().optional(),
})

router.post("/", requireAuth, validate(createSchema), async (req, res) => {
  if (!req.user)
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof createSchema>

  const year = new Date().getFullYear()
  const count = await db.select().from(auctionProposals)
  const seq = String(count.length + 1).padStart(4, "0")
  const proposalNumber = `HYD-AUC-${year}-${seq}`

  const [created] = await db
    .insert(auctionProposals)
    .values({
      proposalNumber,
      status: "draft",
      proposedAuctionDate: data.proposedAuctionDate
        ? new Date(data.proposedAuctionDate)
        : null,
      proposedVenue: data.proposedVenue ?? null,
      notes: data.notes ?? null,
      createdBy: req.user.sub,
    })
    .returning()

  res.status(201).json(created)
})

// ── Add vehicle to proposal ───────────────────────────────────────────────────

const addVehicleSchema = z.object({
  collectionRecordId: z.string().uuid(),
  reservePrice: z.number().positive(),
})

router.post(
  "/:id/vehicles",
  requireAuth,
  validate(addVehicleSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const { collectionRecordId, reservePrice } =
      req.body as z.infer<typeof addVehicleSchema>
    const proposalId = req.params.id as string

    // Proposal must be draft
    const [proposal] = await db
      .select()
      .from(auctionProposals)
      .where(eq(auctionProposals.id, proposalId))
      .limit(1)
    if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal not found")
    if (proposal.status !== "draft") {
      throw new AppError(
        422,
        "WRONG_STATUS",
        "Can only add vehicles to a draft proposal",
      )
    }

    // Vehicle must be rto_inspected and not scrapped
    const [record] = await db
      .select()
      .from(vehicleCollectionRecords)
      .where(eq(vehicleCollectionRecords.id, collectionRecordId))
      .limit(1)
    if (!record)
      throw new AppError(404, "NOT_FOUND", "Collection record not found")
    if (record.status !== "roadworthy") {
      throw new AppError(
        422,
        "WRONG_STATUS",
        `Vehicle must be in rto_inspected status. Current: ${record.status}`,
      )
    }

    // RTO inspection must be roadworthy with certificate
    const [inspection] = await db
      .select()
      .from(rtoInspections)
      .where(eq(rtoInspections.collectionRecordId, collectionRecordId))
      .limit(1)
    if (!inspection || inspection.classification === "scrap") {
      throw new AppError(
        422,
        "SCRAP_VEHICLE",
        "Scrap vehicles cannot be added to auction proposals",
      )
    }
    if (inspection.status !== "certificate_issued") {
      throw new AppError(
        422,
        "NO_CERTIFICATE",
        "Roadworthy certificate must be issued before auction",
      )
    }

    // No duplicate
    const [dup] = await db
      .select()
      .from(auctionProposalVehicles)
      .where(
        and(
          eq(auctionProposalVehicles.proposalId, proposalId),
          eq(auctionProposalVehicles.collectionRecordId, collectionRecordId),
        ),
      )
      .limit(1)
    if (dup)
      throw new AppError(
        409,
        "ALREADY_IN_PROPOSAL",
        "Vehicle already in this proposal",
      )

    const [entry] = await db
      .insert(auctionProposalVehicles)
      .values({
        proposalId,
        collectionRecordId,
        reservePrice: String(reservePrice),
        addedBy: req.user.sub,
      })
      .returning()

    // Advance record to auction_proposal_pending
    await db
      .update(vehicleCollectionRecords)
      .set({ status: "proposal_pending", updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, collectionRecordId))

    res.status(201).json(entry)
  },
)

// ── Remove vehicle from proposal ──────────────────────────────────────────────

router.delete(
  "/:id/vehicles/:collectionRecordId",
  requireAuth,
  async (req, res) => {
    const proposalId = req.params.id as string
    const collectionRecordId = req.params.collectionRecordId as string

    const [proposal] = await db
      .select()
      .from(auctionProposals)
      .where(eq(auctionProposals.id, proposalId))
      .limit(1)
    if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal not found")
    if (proposal.status !== "draft") {
      throw new AppError(
        422,
        "WRONG_STATUS",
        "Cannot remove vehicles from a submitted proposal",
      )
    }

    await db
      .delete(auctionProposalVehicles)
      .where(
        and(
          eq(auctionProposalVehicles.proposalId, proposalId),
          eq(auctionProposalVehicles.collectionRecordId, collectionRecordId),
        ),
      )

    // Revert record to rto_inspected
    await db
      .update(vehicleCollectionRecords)
      .set({ status: "roadworthy", updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, collectionRecordId))

    res.json({ ok: true })
  },
)

// ── Status transitions ────────────────────────────────────────────────────────

const statusUpdateSchema = z.object({
  status: z.enum([
    "submitted_to_cp",
    "cp_approved",
    "cp_rejected",
    "returned_for_correction",
  ]),
  cpOrderNumber: z.string().optional(),
  rejectionReason: z.string().optional(),
  cpDecisionBy: z.string().optional(),
})

router.patch(
  "/:id/status",
  requireAuth,
  validate(statusUpdateSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof statusUpdateSchema>
    const proposalId = req.params.id as string

    const [proposal] = await db
      .select()
      .from(auctionProposals)
      .where(eq(auctionProposals.id, proposalId))
      .limit(1)
    if (!proposal) throw new AppError(404, "NOT_FOUND", "Proposal not found")

    // Validate transition
    const validTransitions: Record<string, string[]> = {
      draft: ["submitted_to_cp"],
      submitted_to_cp: [
        "cp_approved",
        "cp_rejected",
        "returned_for_correction",
      ],
      returned_for_correction: ["submitted_to_cp"],
    }
    const allowed = validTransitions[proposal.status] ?? []
    if (!allowed.includes(data.status)) {
      throw new AppError(
        422,
        "INVALID_TRANSITION",
        `Cannot transition from ${proposal.status} to ${data.status}`,
      )
    }

    const now = new Date()
    const updateValues: Record<string, unknown> = {
      status: data.status,
      updatedAt: now,
    }

    if (data.status === "submitted_to_cp") {
      updateValues["submittedToCpAt"] = now
      updateValues["submittedBy"] = req.user.sub
    }
    if (data.status === "cp_approved" || data.status === "cp_rejected") {
      updateValues["cpDecisionAt"] = now
      updateValues["cpDecisionBy"] = data.cpDecisionBy ?? req.user.sub
      if (data.cpOrderNumber) updateValues["cpOrderNumber"] = data.cpOrderNumber
      if (data.rejectionReason)
        updateValues["rejectionReason"] = data.rejectionReason
    }

    const [updated] = await db
      .update(auctionProposals)
      .set(updateValues as unknown as typeof auctionProposals.$inferInsert)
      .where(eq(auctionProposals.id, proposalId))
      .returning()

    // On CP approval: advance all vehicles to cp_approved
    if (data.status === "cp_approved") {
      const propVehicles = await db
        .select()
        .from(auctionProposalVehicles)
        .where(eq(auctionProposalVehicles.proposalId, proposalId))

      if (propVehicles.length > 0) {
        await db
          .update(vehicleCollectionRecords)
          .set({ status: "auction_approved", updatedAt: now })
          .where(
            inArray(
              vehicleCollectionRecords.id,
              propVehicles.map((v) => v.collectionRecordId),
            ),
          )
      }
    }

    res.json(updated)
  },
)

export default router
