import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  saleConfirmations,
  auctionLots,
  auctionLotResults,
  vehicleCollectionRecords,
} from "../db/schema/index.js"
import { eq } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

function formatConfirmation(
  sc: typeof saleConfirmations.$inferSelect,
  lotNumber: string,
) {
  return {
    ...sc,
    lotNumber,
    winningAmount: Number(sc.winningAmount),
    paidAmount: sc.paidAmount != null ? Number(sc.paidAmount) : undefined,
    h2Amount: sc.h2Amount != null ? Number(sc.h2Amount) : undefined,
  }
}

// ── List ──────────────────────────────────────────────────────────────────────

router.get("/", requireAuth, async (req, res) => {
  const { paymentStatus, lotId } =
    req.query as Record<string, string | undefined>

  const rows = await db
    .select({ sc: saleConfirmations, lotNumber: auctionLots.lotNumber })
    .from(saleConfirmations)
    .innerJoin(auctionLots, eq(auctionLots.id, saleConfirmations.lotId))

  const filtered = rows.filter((r) => {
    if (paymentStatus && r.sc.paymentStatus !== paymentStatus) return false
    if (lotId && r.sc.lotId !== lotId) return false
    return true
  })

  const data = filtered.map((r) => formatConfirmation(r.sc, r.lotNumber))

  res.json({ data, total: data.length, page: 1, limit: data.length })
})

// ── Get single ────────────────────────────────────────────────────────────────

router.get("/:id", requireAuth, async (req, res) => {
  const id = req.params.id as string
  const [row] = await db
    .select({ sc: saleConfirmations, lotNumber: auctionLots.lotNumber })
    .from(saleConfirmations)
    .innerJoin(auctionLots, eq(auctionLots.id, saleConfirmations.lotId))
    .where(eq(saleConfirmations.id, id))
    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Sale confirmation not found")
  res.json(formatConfirmation(row.sc, row.lotNumber))
})

// ── Create confirmation from lot ──────────────────────────────────────────────

const createSchema = z.object({
  lotId: z.string().uuid(),
  paymentDeadlineDays: z.number().int().positive().default(7),
})

router.post("/", requireAuth, validate(createSchema), async (req, res) => {
  if (!req.user)
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof createSchema>

  const [lot] = await db
    .select()
    .from(auctionLots)
    .where(eq(auctionLots.id, data.lotId))
    .limit(1)
  if (!lot) throw new AppError(404, "NOT_FOUND", "Lot not found")
  if (lot.status !== "sold")
    throw new AppError(422, "WRONG_STATUS", "Lot must be sold")

  const existing = await db
    .select({ id: saleConfirmations.id })
    .from(saleConfirmations)
    .where(eq(saleConfirmations.lotId, data.lotId))
    .limit(1)
  if (existing.length > 0)
    throw new AppError(409, "ALREADY_EXISTS", "Confirmation already exists")

  const [lotResult] = await db
    .select()
    .from(auctionLotResults)
    .where(eq(auctionLotResults.lotId, data.lotId))
    .limit(1)
  if (
    !lotResult?.winnerBidderId ||
    !lotResult.winnerBidderName ||
    !lotResult.finalAmount
  ) {
    throw new AppError(422, "NO_WINNER", "Winner details not in lot result")
  }

  const deadline = new Date()
  deadline.setDate(deadline.getDate() + data.paymentDeadlineDays)

  const [created] = await db
    .insert(saleConfirmations)
    .values({
      lotId: data.lotId,
      winnerBidderId: lotResult.winnerBidderId,
      winnerBidderName: lotResult.winnerBidderName,
      winningAmount: lotResult.finalAmount,
      paymentDeadline: deadline,
      confirmedAt: new Date(),
      confirmedBy: req.user.sub,
    })
    .returning()

  if (!created)
    throw new AppError(500, "INSERT_FAILED", "Failed to create confirmation")
  res.status(201).json(formatConfirmation(created, lot.lotNumber))
})

// ── Record payment ────────────────────────────────────────────────────────────

const paySchema = z.object({
  utrNumber: z.string().min(1),
  amount: z.number().positive(),
})

router.post("/:id/pay", requireAuth, validate(paySchema), async (req, res) => {
  if (!req.user)
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof paySchema>
  const id = req.params.id as string

  const [row] = await db
    .select({ sc: saleConfirmations, lotNumber: auctionLots.lotNumber })
    .from(saleConfirmations)
    .innerJoin(auctionLots, eq(auctionLots.id, saleConfirmations.lotId))
    .where(eq(saleConfirmations.id, id))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Sale confirmation not found")
  if (!["pending", "overdue"].includes(row.sc.paymentStatus)) {
    throw new AppError(
      422,
      "WRONG_STATUS",
      "Confirmation is not pending or overdue",
    )
  }

  const [updated] = await db
    .update(saleConfirmations)
    .set({
      paymentStatus: "paid",
      paidAt: new Date(),
      utrNumber: data.utrNumber,
      paidAmount: String(data.amount),
    })
    .where(eq(saleConfirmations.id, id))
    .returning()

  if (!updated) throw new AppError(500, "UPDATE_FAILED", "Update failed")
  res.json(formatConfirmation(updated, row.lotNumber))
})

// ── Declare default ───────────────────────────────────────────────────────────

const defaultSchema = z.object({
  action: z.enum(["offered_to_h2", "relisted", "cancelled"]),
})

router.post(
  "/:id/default",
  requireAuth,
  validate(defaultSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof defaultSchema>
    const id = req.params.id as string

    const [row] = await db
      .select({ sc: saleConfirmations, lot: auctionLots })
      .from(saleConfirmations)
      .innerJoin(auctionLots, eq(auctionLots.id, saleConfirmations.lotId))
      .where(eq(saleConfirmations.id, id))
      .limit(1)
    if (!row)
      throw new AppError(404, "NOT_FOUND", "Sale confirmation not found")
    if (!["pending", "overdue"].includes(row.sc.paymentStatus)) {
      throw new AppError(
        422,
        "WRONG_STATUS",
        "Confirmation is not pending or overdue",
      )
    }

    if (data.action === "relisted") {
      await db
        .update(vehicleCollectionRecords)
        .set({ status: "unsold", updatedAt: new Date() })
        .where(eq(vehicleCollectionRecords.id, row.lot.collectionRecordId))
    }

    const [updated] = await db
      .update(saleConfirmations)
      .set({
        paymentStatus: "defaulted",
        defaultedAt: new Date(),
        defaultAction: data.action,
      })
      .where(eq(saleConfirmations.id, id))
      .returning()

    if (!updated) throw new AppError(500, "UPDATE_FAILED", "Update failed")
    res.json(formatConfirmation(updated, row.lot.lotNumber))
  },
)

export default router
