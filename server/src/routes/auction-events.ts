import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  auctionEvents,
  auctionLots,
  auctionLotResults,
  bids,
  vehicleCollectionRecords,
  auctionProposalVehicles,
} from "../db/schema/index.js"
import { eq, and } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── Auction Events ────────────────────────────────────────────────────────────

router.get("/", requireAuth, async (_req, res) => {
  const events = await db.select().from(auctionEvents)
  res.json(events)
})

router.get("/:id", requireAuth, async (req, res) => {
  const [event] = await db
    .select()
    .from(auctionEvents)
    .where(eq(auctionEvents.id, req.params.id as string))
    .limit(1)
  if (!event) throw new AppError(404, "NOT_FOUND", "Auction event not found")

  const lots = await db
    .select()
    .from(auctionLots)
    .where(eq(auctionLots.auctionEventId, event.id))

  res.json({ ...event, lots })
})

const createEventSchema = z.object({
  proposalId: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  venue: z.string().min(1),
  auctionNoticeReference: z.string().optional(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  auctionPhase: z.number().int().positive().optional(),
})

router.post("/", requireAuth, validate(createEventSchema), async (req, res) => {
  if (!req.user)
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const data = req.body as z.infer<typeof createEventSchema>

  const year = new Date().getFullYear()
  const count = await db.select().from(auctionEvents)
  const seq = String(count.length + 1).padStart(4, "0")
  const eventNumber = `HYD-EVT-${year}-${seq}`

  const [created] = await db
    .insert(auctionEvents)
    .values({
      eventNumber,
      proposalId: data.proposalId ?? null,
      auctionPhase: data.auctionPhase ?? 1,
      title: data.title,
      description: data.description ?? null,
      venue: data.venue,
      auctionNoticeReference: data.auctionNoticeReference ?? null,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      status: "draft",
      createdBy: req.user.sub,
      createdByName: req.user.employeeId,
    })
    .returning()

  res.status(201).json(created)
})

// Update event status

const eventStatusSchema = z.object({
  status: z.enum([
    "draft",
    "published",
    "live",
    "paused",
    "closed",
    "cancelled",
  ]),
})

router.patch(
  "/:id/status",
  requireAuth,
  validate(eventStatusSchema),
  async (req, res) => {
    const { status } = req.body as z.infer<typeof eventStatusSchema>
    const id = req.params.id as string

    const [event] = await db
      .select()
      .from(auctionEvents)
      .where(eq(auctionEvents.id, id))
      .limit(1)
    if (!event) throw new AppError(404, "NOT_FOUND", "Event not found")

    const [updated] = await db
      .update(auctionEvents)
      .set({ status, updatedAt: new Date() })
      .where(eq(auctionEvents.id, id))
      .returning()

    // On live: advance lots to live
    if (status === "live") {
      await db
        .update(auctionLots)
        .set({ status: "live", updatedAt: new Date() })
        .where(
          and(
            eq(auctionLots.auctionEventId, id),
            eq(auctionLots.status, "published"),
          ),
        )
      // Advance collection records to in_auction
      const lots = await db
        .select()
        .from(auctionLots)
        .where(eq(auctionLots.auctionEventId, id))
      for (const lot of lots) {
        await db
          .update(vehicleCollectionRecords)
          .set({ status: "in_auction", updatedAt: new Date() })
          .where(eq(vehicleCollectionRecords.id, lot.collectionRecordId))
      }
    }

    res.json(updated)
  },
)

// ── Auction Lots ──────────────────────────────────────────────────────────────

router.get("/:eventId/lots", requireAuth, async (req, res) => {
  const lots = await db
    .select()
    .from(auctionLots)
    .where(eq(auctionLots.auctionEventId, req.params.eventId as string))
  res.json(lots)
})

router.get("/:eventId/lots/:lotId", requireAuth, async (req, res) => {
  const [lot] = await db
    .select()
    .from(auctionLots)
    .where(
      and(
        eq(auctionLots.auctionEventId, req.params.eventId as string),
        eq(auctionLots.id, req.params.lotId as string),
      ),
    )
    .limit(1)
  if (!lot) throw new AppError(404, "NOT_FOUND", "Lot not found")

  const lotBids = await db.select().from(bids).where(eq(bids.lotId, lot.id))

  res.json({ ...lot, bids: lotBids })
})

const createLotSchema = z.object({
  collectionRecordId: z.string().uuid(),
  reservePrice: z.number().positive(),
  startingBid: z.number().positive(),
  bidIncrement: z.number().positive(),
  autoExtendMinutes: z.number().int().positive().optional(),
  autoExtendWindowMinutes: z.number().int().positive().optional(),
  maxExtensions: z.number().int().nonnegative().optional(),
  terms: z.string().optional(),
})

router.post(
  "/:eventId/lots",
  requireAuth,
  validate(createLotSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof createLotSchema>
    const eventId = req.params.eventId as string

    const [event] = await db
      .select()
      .from(auctionEvents)
      .where(eq(auctionEvents.id, eventId))
      .limit(1)
    if (!event) throw new AppError(404, "NOT_FOUND", "Event not found")
    if (!["draft", "published"].includes(event.status)) {
      throw new AppError(
        422,
        "WRONG_STATUS",
        "Can only add lots to draft/published events",
      )
    }

    // Vehicle must be cp_approved
    const [record] = await db
      .select()
      .from(vehicleCollectionRecords)
      .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
      .limit(1)
    if (!record)
      throw new AppError(404, "NOT_FOUND", "Collection record not found")
    if (record.status !== "auction_approved") {
      throw new AppError(
        422,
        "WRONG_STATUS",
        `Vehicle must be cp_approved. Current: ${record.status}`,
      )
    }

    const lotCount = await db
      .select()
      .from(auctionLots)
      .where(eq(auctionLots.auctionEventId, eventId))
    const lotSeq = String(lotCount.length + 1).padStart(3, "0")
    const lotNumber = `${event.eventNumber}-L${lotSeq}`

    const [created] = await db
      .insert(auctionLots)
      .values({
        lotNumber,
        auctionEventId: eventId,
        collectionRecordId: data.collectionRecordId,
        reservePrice: String(data.reservePrice),
        startingBid: String(data.startingBid),
        bidIncrement: String(data.bidIncrement),
        status: "draft",
        autoExtendMinutes: data.autoExtendMinutes ?? 5,
        autoExtendWindowMinutes: data.autoExtendWindowMinutes ?? 5,
        maxExtensions: data.maxExtensions ?? 3,
        terms: data.terms ?? null,
      })
      .returning()

    res.status(201).json(created)
  },
)

// ── Bids ──────────────────────────────────────────────────────────────────────

const placeBidSchema = z.object({
  bidderId: z.string().uuid(),
  bidderName: z.string().min(1),
  amount: z.number().positive(),
  isAutoBid: z.boolean().optional(),
  maxBid: z.number().positive().optional(),
})

router.post(
  "/:eventId/lots/:lotId/bids",
  requireAuth,
  validate(placeBidSchema),
  async (req, res) => {
    const data = req.body as z.infer<typeof placeBidSchema>
    const lotId = req.params.lotId as string

    const [lot] = await db
      .select()
      .from(auctionLots)
      .where(eq(auctionLots.id, lotId))
      .limit(1)
    if (!lot) throw new AppError(404, "NOT_FOUND", "Lot not found")
    if (lot.status !== "live")
      throw new AppError(422, "NOT_LIVE", "Bidding is not open for this lot")

    const currentBid = lot.currentBid ? Number(lot.currentBid) : 0
    const startingBid = Number(lot.startingBid)
    const minRequired =
      currentBid > 0 ? currentBid + Number(lot.bidIncrement) : startingBid

    if (data.amount < minRequired) {
      throw new AppError(422, "BID_TOO_LOW", `Minimum bid is ₹${minRequired}`)
    }

    // Mark previous winning bid as outbid
    await db
      .update(bids)
      .set({ status: "outbid" })
      .where(and(eq(bids.lotId, lotId), eq(bids.status, "winning")))

    const [placed] = await db
      .insert(bids)
      .values({
        lotId,
        bidderId: data.bidderId,
        bidderName: data.bidderName,
        amount: String(data.amount),
        status: "winning",
        isAutoBid: data.isAutoBid ?? false,
        maxBid: data.maxBid ? String(data.maxBid) : null,
      })
      .returning()

    // Update lot's current bid
    await db
      .update(auctionLots)
      .set({
        currentBid: String(data.amount),
        currentBidderId: data.bidderId,
        updatedAt: new Date(),
      })
      .where(eq(auctionLots.id, lotId))

    res.status(201).json(placed)
  },
)

// ── Lot result ────────────────────────────────────────────────────────────────

const lotResultSchema = z.object({
  result: z.enum(["sold", "unsold", "withdrawn", "on_hold"]),
  finalAmount: z.number().positive().optional(),
  winnerBidderName: z.string().optional(),
  winnerBidderId: z.string().uuid().optional(),
  unsoldReason: z.string().optional(),
})

router.post(
  "/:eventId/lots/:lotId/result",
  requireAuth,
  validate(lotResultSchema),
  async (req, res) => {
    if (!req.user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    const data = req.body as z.infer<typeof lotResultSchema>
    const lotId = req.params.lotId as string

    const [lot] = await db
      .select()
      .from(auctionLots)
      .where(eq(auctionLots.id, lotId))
      .limit(1)
    if (!lot) throw new AppError(404, "NOT_FOUND", "Lot not found")
    if (!["live", "closed"].includes(lot.status)) {
      throw new AppError(
        422,
        "WRONG_STATUS",
        "Lot must be live or closed to record result",
      )
    }

    const [lotResult] = await db
      .insert(auctionLotResults)
      .values({
        lotId,
        result: data.result,
        finalAmount: data.finalAmount ? String(data.finalAmount) : null,
        winnerBidderId: data.winnerBidderId ?? null,
        winnerBidderName: data.winnerBidderName ?? null,
        unsoldReason: data.unsoldReason ?? null,
        recordedBy: req.user.sub,
        recordedAt: new Date(),
      })
      .returning()

    // Close lot
    await db
      .update(auctionLots)
      .set({
        status: data.result === "sold" ? "sold" : "unsold",
        closedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(auctionLots.id, lotId))

    // Advance collection record
    const nextStatus = data.result === "sold" ? "sold" : "unsold"
    await db
      .update(vehicleCollectionRecords)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, lot.collectionRecordId))

    res.status(201).json(lotResult)
  },
)

export default router
