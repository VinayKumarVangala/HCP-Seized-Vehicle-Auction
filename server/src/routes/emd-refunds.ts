import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  emdRefunds,
  auctionLots,
  bids,
  auctionLotResults,
} from "../db/schema/index.js"
import { eq } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

function formatRefund(r: typeof emdRefunds.$inferSelect) {
  return {
    ...r,
    emdAmount: Number(r.emdAmount),
  }
}

// ── List ──────────────────────────────────────────────────────────────────────

router.get("/", requireAuth, async (req, res) => {
  const { status, lotId, bidderId, search } = req.query as Record<string, string | undefined>

  const rows = await db.select().from(emdRefunds)

  const filtered = rows.filter((r) => {
    if (status && r.status !== status) return false
    if (lotId && r.lotId !== lotId) return false
    if (bidderId && r.bidderId !== bidderId) return false
    if (search) {
      const q = search.toLowerCase()
      if (
        !r.bidderName.toLowerCase().includes(q) &&
        !r.lotId.includes(q) &&
        !(r.utrNumber ?? "").toLowerCase().includes(q)
      ) {
        return false
      }
    }
    return true
  })

  const data = filtered.map(formatRefund)
  res.json({ data, total: data.length, page: 1, limit: data.length })
})

// ── Create refunds for a lot (non-winners) ────────────────────────────────────

const createForLotSchema = z.object({
  emdAmountPerBidder: z.number().positive(),
})

router.post("/lot/:lotId", requireAuth, validate(createForLotSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { emdAmountPerBidder } = req.body as z.infer<typeof createForLotSchema>
  const lotId = req.params.lotId as string

  const [lot] = await db.select().from(auctionLots).where(eq(auctionLots.id, lotId)).limit(1)
  if (!lot) throw new AppError(404, "NOT_FOUND", "Lot not found")
  if (!["sold", "unsold", "cancelled"].includes(lot.status)) {
    throw new AppError(422, "WRONG_STATUS", "Lot must be completed to generate refunds")
  }

  const [lotResult] = await db.select().from(auctionLotResults).where(eq(auctionLotResults.lotId, lotId)).limit(1)
  const winnerId = lotResult?.winnerBidderId

  const lotBids = await db
    .select({ bidderId: bids.bidderId, bidderName: bids.bidderName })
    .from(bids)
    .where(eq(bids.lotId, lotId))

  const seen = new Set<string>()
  const eligibleBidders: { bidderId: string; bidderName: string }[] = []
  for (const b of lotBids) {
    if (!seen.has(b.bidderId) && b.bidderId !== winnerId) {
      seen.add(b.bidderId)
      eligibleBidders.push(b)
    }
  }

  if (eligibleBidders.length === 0) {
    res.json({ data: [], total: 0, page: 1, limit: 0 })
    return
  }

  const inserted = await db
    .insert(emdRefunds)
    .values(
      eligibleBidders.map((b) => ({
        lotId,
        bidderId: b.bidderId,
        bidderName: b.bidderName,
        emdAmount: String(emdAmountPerBidder),
        status: "eligible" as const,
        eligibleAt: new Date(),
      })),
    )
    .onConflictDoNothing()
    .returning()

  const data = inserted.map(formatRefund)
  res.status(201).json({ data, total: data.length, page: 1, limit: data.length })
})

// ── Initiate ──────────────────────────────────────────────────────────────────

const initiateSchema = z.object({
  initiatedBy: z.string().min(1),
})

router.post("/:id/initiate", requireAuth, validate(initiateSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { initiatedBy } = req.body as z.infer<typeof initiateSchema>
  const id = req.params.id as string

  const [refund] = await db.select().from(emdRefunds).where(eq(emdRefunds.id, id)).limit(1)
  if (!refund) throw new AppError(404, "NOT_FOUND", "EMD refund not found")
  if (refund.status !== "eligible") {
    throw new AppError(422, "WRONG_STATUS", "Only eligible refunds can be initiated")
  }

  const [updated] = await db
    .update(emdRefunds)
    .set({ status: "initiated", initiatedAt: new Date(), initiatedBy })
    .where(eq(emdRefunds.id, id))
    .returning()

  if (!updated) throw new AppError(500, "UPDATE_FAILED", "Update failed")
  res.json(formatRefund(updated))
})

// ── Complete ──────────────────────────────────────────────────────────────────

const completeSchema = z.object({
  utrNumber: z.string().min(1),
})

router.post("/:id/complete", requireAuth, validate(completeSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { utrNumber } = req.body as z.infer<typeof completeSchema>
  const id = req.params.id as string

  const [refund] = await db.select().from(emdRefunds).where(eq(emdRefunds.id, id)).limit(1)
  if (!refund) throw new AppError(404, "NOT_FOUND", "EMD refund not found")
  if (refund.status !== "initiated") {
    throw new AppError(422, "WRONG_STATUS", "Only initiated refunds can be completed")
  }

  const [updated] = await db
    .update(emdRefunds)
    .set({ status: "completed", completedAt: new Date(), utrNumber })
    .where(eq(emdRefunds.id, id))
    .returning()

  if (!updated) throw new AppError(500, "UPDATE_FAILED", "Update failed")
  res.json(formatRefund(updated))
})

// ── Fail ──────────────────────────────────────────────────────────────────────

const failSchema = z.object({
  failureReason: z.string().min(1),
})

router.post("/:id/fail", requireAuth, validate(failSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { failureReason } = req.body as z.infer<typeof failSchema>
  const id = req.params.id as string

  const [refund] = await db.select().from(emdRefunds).where(eq(emdRefunds.id, id)).limit(1)
  if (!refund) throw new AppError(404, "NOT_FOUND", "EMD refund not found")
  if (refund.status !== "initiated") {
    throw new AppError(422, "WRONG_STATUS", "Only initiated refunds can be marked failed")
  }

  const [updated] = await db
    .update(emdRefunds)
    .set({ status: "failed", failureReason })
    .where(eq(emdRefunds.id, id))
    .returning()

  if (!updated) throw new AppError(500, "UPDATE_FAILED", "Update failed")
  res.json(formatRefund(updated))
})

// ── Forfeit ───────────────────────────────────────────────────────────────────

const forfeitSchema = z.object({
  forfeitReason: z.string().min(20),
})

router.post("/:id/forfeit", requireAuth, validate(forfeitSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { forfeitReason } = req.body as z.infer<typeof forfeitSchema>
  const id = req.params.id as string

  const [refund] = await db.select().from(emdRefunds).where(eq(emdRefunds.id, id)).limit(1)
  if (!refund) throw new AppError(404, "NOT_FOUND", "EMD refund not found")
  if (!["eligible", "initiated"].includes(refund.status)) {
    throw new AppError(422, "WRONG_STATUS", "Only eligible or initiated refunds can be forfeited")
  }

  const [updated] = await db
    .update(emdRefunds)
    .set({ status: "forfeited", forfeitReason })
    .where(eq(emdRefunds.id, id))
    .returning()

  if (!updated) throw new AppError(500, "UPDATE_FAILED", "Update failed")
  res.json(formatRefund(updated))
})

export default router
