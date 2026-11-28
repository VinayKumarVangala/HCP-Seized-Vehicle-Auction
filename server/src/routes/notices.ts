import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import {
  notices,
  noticeRules,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"
import { eq, and } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

// ── List notices for a collection record ─────────────────────────────────────

const listSchema = z.object({
  collectionRecordId: z.string().uuid(),
})

router.get("/", requireAuth, validate(listSchema, "query"), async (req, res) => {
  const { collectionRecordId } = req.query as z.infer<typeof listSchema>
  const rows = await db
    .select()
    .from(notices)
    .where(eq(notices.collectionRecordId, collectionRecordId))
    .orderBy(notices.noticeSequence)
  res.json(rows)
})

router.get("/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(notices)
    .where(eq(notices.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Notice not found")
  res.json(row)
})

// ── Create notice (sequence validated) ───────────────────────────────────────

const createSchema = z.object({
  collectionRecordId: z.string().uuid(),
  noticeSequence: z.number().int().min(1).max(3),
  deliveryMethod: z.enum(["registered_post", "speed_post", "newspaper", "hand_delivery"]),
  issueDate: z.string().min(1),
  dueDate: z.string().min(1),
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

  // Enforce status gate: notices can only be issued after TGPAU clearance
  const allowedStatuses = [
    "tgpau_cleared",
    "notice_1_sent",
    "notice_2_sent",
    "notice_in_progress",
    "notices_complete",
  ]
  if (!allowedStatuses.includes(record.status)) {
    throw new AppError(
      422,
      "WRONG_STATUS",
      `Notices require TGPAU clearance. Current status: ${record.status}`,
    )
  }

  // Enforce sequence order: cannot create notice N until N-1 exists
  if (data.noticeSequence > 1) {
    const [prev] = await db
      .select()
      .from(notices)
      .where(
        and(
          eq(notices.collectionRecordId, data.collectionRecordId),
          eq(notices.noticeSequence, data.noticeSequence - 1),
        ),
      )
      .limit(1)
    if (!prev) {
      throw new AppError(
        422,
        "SEQUENCE_VIOLATION",
        `Notice ${data.noticeSequence - 1} must be created before notice ${data.noticeSequence}`,
      )
    }
  }

  // Check for duplicate sequence
  const [existing] = await db
    .select()
    .from(notices)
    .where(
      and(
        eq(notices.collectionRecordId, data.collectionRecordId),
        eq(notices.noticeSequence, data.noticeSequence),
      ),
    )
    .limit(1)
  if (existing) {
    throw new AppError(
      409,
      "DUPLICATE_NOTICE",
      `Notice ${data.noticeSequence} already exists for this collection record`,
    )
  }

  // Generate notice number: HYD-NOT-YYYY-NNNNNN-SEQ
  const year = new Date().getFullYear()
  const count = await db.select().from(notices)
  const seq = String(count.length + 1).padStart(6, "0")
  const noticeNumber = `HYD-NOT-${year}-${seq}-${data.noticeSequence}`

  const isFinalNotice = data.noticeSequence === 3

  const [created] = await db
    .insert(notices)
    .values({
      collectionRecordId: data.collectionRecordId,
      noticeSequence: data.noticeSequence,
      noticeNumber,
      deliveryMethod: data.deliveryMethod,
      issueDate: new Date(data.issueDate),
      dueDate: new Date(data.dueDate),
      isFinalNotice,
      createdBy: req.user.sub,
    })
    .returning()

  // Advance collection record status
  const statusMap: Record<number, string> = {
    1: "notice_1_sent",
    2: "notice_2_sent",
    3: "notice_3_sent",
  }
  const nextStatus = statusMap[data.noticeSequence]
  if (nextStatus) {
    await db
      .update(vehicleCollectionRecords)
      .set({ status: nextStatus as typeof vehicleCollectionRecords.status._.data, updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, data.collectionRecordId))
  }

  res.status(201).json(created)
})

// ── Confirm service ───────────────────────────────────────────────────────────

const serviceSchema = z.object({
  serviceStatus: z.enum(["service_confirmed", "service_failed", "returned_undelivered"]),
  serviceDate: z.string().optional(),
  acknowledgmentNumber: z.string().optional(),
  returnedReason: z.string().optional(),
  deliveryAttempts: z.number().int().min(1).optional(),
})

router.patch("/:id/service", requireAuth, validate(serviceSchema), async (req, res) => {
  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  const { serviceStatus, serviceDate, acknowledgmentNumber, returnedReason, deliveryAttempts } =
    req.body as z.infer<typeof serviceSchema>

  const [row] = await db
    .select()
    .from(notices)
    .where(eq(notices.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Notice not found")

  const [updated] = await db
    .update(notices)
    .set({
      serviceStatus,
      serviceDate: serviceDate ? new Date(serviceDate) : null,
      serviceConfirmedBy: req.user.sub,
      acknowledgmentNumber: acknowledgmentNumber ?? null,
      returnedReason: returnedReason ?? null,
      deliveryAttempts: deliveryAttempts ?? row.deliveryAttempts,
      updatedAt: new Date(),
    })
    .where(eq(notices.id, req.params.id as string))
    .returning()

  res.json(updated)
})

// ── Record owner response ─────────────────────────────────────────────────────

const responseSchema = z.object({
  ownerResponseStatus: z.enum(["owner_responded", "claim_filed", "dispute_raised"]),
  ownerResponseDate: z.string().min(1),
  ownerResponseNotes: z.string().optional(),
})

router.patch("/:id/response", requireAuth, validate(responseSchema), async (req, res) => {
  const { ownerResponseStatus, ownerResponseDate, ownerResponseNotes } =
    req.body as z.infer<typeof responseSchema>

  const [row] = await db
    .select()
    .from(notices)
    .where(eq(notices.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Notice not found")

  const [updated] = await db
    .update(notices)
    .set({
      ownerResponseStatus,
      ownerResponseDate: new Date(ownerResponseDate),
      ownerResponseNotes: ownerResponseNotes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(notices.id, req.params.id as string))
    .returning()

  // If owner responded/claimed, block automatic eligibility via status update
  if (
    ownerResponseStatus === "claim_filed" ||
    ownerResponseStatus === "dispute_raised"
  ) {
    await db
      .update(vehicleCollectionRecords)
      .set({ status: "claim_period_active", updatedAt: new Date() })
      .where(eq(vehicleCollectionRecords.id, row.collectionRecordId))
  }

  res.json(updated)
})

export default router

// ── Notice rules sub-router ──────────────────────────────────────────────────

export const noticeRulesRouter = Router()

noticeRulesRouter.get("/", requireAuth, async (_req, res) => {
  const rows = await db.select().from(noticeRules).where(eq(noticeRules.isActive, true))
  res.json(rows)
})

const scheduleSchema = z.object({
  vehicleType: z.enum(["2W", "3W", "LMV", "LGV", "MMV", "HMV", "Farm", "Construction", "Special"]),
  crimeType: z.string().default("general"),
  issueDateNotice1: z.string().min(1),
})

noticeRulesRouter.post(
  "/calculate-schedule",
  requireAuth,
  validate(scheduleSchema),
  async (req, res) => {
    const { vehicleType, crimeType, issueDateNotice1 } =
      req.body as z.infer<typeof scheduleSchema>

    const [rule] = await db
      .select()
      .from(noticeRules)
      .where(
        and(
          eq(noticeRules.vehicleType, vehicleType),
          eq(noticeRules.crimeType, crimeType),
          eq(noticeRules.isActive, true),
        ),
      )
      .limit(1)

    if (!rule) {
      // Fallback: 7-day intervals for 3 notices
      const base = new Date(issueDateNotice1)
      const n2 = new Date(base); n2.setDate(n2.getDate() + 7)
      const n3 = new Date(n2); n3.setDate(n3.getDate() + 7)
      res.json({
        noticesRequired: 3,
        intervalDays: [7, 7],
        schedule: [
          { sequence: 1, issueDate: base.toISOString(), dueDate: new Date(base.getTime() + 7 * 86400000).toISOString() },
          { sequence: 2, issueDate: n2.toISOString(), dueDate: new Date(n2.getTime() + 7 * 86400000).toISOString() },
          { sequence: 3, issueDate: n3.toISOString(), dueDate: new Date(n3.getTime() + 7 * 86400000).toISOString() },
        ],
        source: "fallback_defaults",
      })
      return
    }

    const base = new Date(issueDateNotice1)
    const schedule: { sequence: number; issueDate: string; dueDate: string }[] = [
      {
        sequence: 1,
        issueDate: base.toISOString(),
        dueDate: new Date(base.getTime() + (rule.intervalDays[0] ?? 7) * 86400000).toISOString(),
      },
    ]

    let prev = base
    for (let i = 1; i < rule.noticesRequired; i++) {
      const intervalDays = rule.intervalDays[i - 1] ?? 7
      const issueDate = new Date(prev.getTime() + intervalDays * 86400000)
      const dueDate = new Date(issueDate.getTime() + (rule.intervalDays[i] ?? 7) * 86400000)
      schedule.push({ sequence: i + 1, issueDate: issueDate.toISOString(), dueDate: dueDate.toISOString() })
      prev = issueDate
    }

    res.json({
      noticesRequired: rule.noticesRequired,
      intervalDays: rule.intervalDays,
      schedule,
      source: "notice_rules",
    })
  },
)

// ── Eligibility pre-check (preliminary) ──────────────────────────────────────

export const eligibilityRouter = Router()

eligibilityRouter.get("/:collectionRecordId", requireAuth, async (req, res) => {
  const recordId = req.params.collectionRecordId as string

  const [record] = await db
    .select()
    .from(vehicleCollectionRecords)
    .where(eq(vehicleCollectionRecords.id, recordId))
    .limit(1)
  if (!record) throw new AppError(404, "NOT_FOUND", "Collection record not found")

  // 1. SHO approved
  const shoApproved = record.shoApprovedAt !== null

  // 2. TGPAU cleared
  const tgpauOk = record.status === "tgpau_cleared" ||
    ["notice_1_sent", "notice_2_sent", "notice_3_sent", "notices_complete",
     "unclaimed", "proclamation_pending", "proclamation_published",
     "claim_period_active", "claim_period_expired"].includes(record.status)

  // 3. All 3 notices issued
  const allNotices = await db
    .select()
    .from(notices)
    .where(eq(notices.collectionRecordId, recordId))
  const noticeCount = allNotices.length

  // 4. No blocking owner response on final notice
  const finalNotice = allNotices.find((n) => n.isFinalNotice)
  const ownerResponseBlocking =
    finalNotice?.ownerResponseStatus === "claim_filed" ||
    finalNotice?.ownerResponseStatus === "dispute_raised"

  const eligible = shoApproved && tgpauOk && noticeCount >= 3 && !ownerResponseBlocking

  res.json({
    eligible,
    checks: {
      shoApproved,
      tgpauCleared: tgpauOk,
      noticeCount,
      noticesComplete: noticeCount >= 3,
      ownerResponseBlocking,
    },
    currentStatus: record.status,
  })
})
