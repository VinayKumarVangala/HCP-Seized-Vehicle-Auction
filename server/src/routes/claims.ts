// Ownership claims: register, verify, decide (Police Admin with an order), hand over (docs/FEATv3.md §3 step 7, §5.1)

import { Router } from "express"

import { z } from "zod"

import { and, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  approvalOrders,
  ownershipClaims,
  policeStations,
  publicReclaimRequests,
  vehicleCollectionRecords,
  vehicleDocuments,
  vehicles,
  CLAIM_STATES,
} from "../db/schema/index.js"

import type { ClaimState, VehicleStatus } from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { requirePermission } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

import { encryptField, last4 } from "../lib/crypto.js"

import { CLAIMABLE } from "../lib/vehicle-stage.js"

import { AUCTION_HOLDABLE, releaseForHold } from "../lib/auction-stage.js"

import { statusToRestore } from "../lib/proclamations.js"

import {
  assertFilesUsable,
  loadCase,
  vehicleScope,
  type CaseRow,
} from "../lib/vehicles.js"

const router = Router()

router.use(requireAuth, requirePermission("vehicle:view"))

const OPEN: ClaimState[] = [
  "registered",

  "documents_pending",

  "verified",

  "discrepancy",

  "approved",
]

const VERIFIABLE: ClaimState[] = [
  "registered",

  "documents_pending",

  "discrepancy",
]

const WITHDRAWABLE: ClaimState[] = [
  "registered",

  "documents_pending",

  "verified",

  "discrepancy",
]

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const columns = {
  id: ownershipClaims.id,

  claimNumber: ownershipClaims.claimNumber,

  collectionRecordId: ownershipClaims.collectionRecordId,

  claimType: ownershipClaims.claimType,

  claimantName: ownershipClaims.claimantName,

  claimantAddress: ownershipClaims.claimantAddress,

  claimantPhone: ownershipClaims.claimantPhone,

  claimantIdType: ownershipClaims.claimantIdType,

  claimantIdLast4: ownershipClaims.claimantIdLast4,

  claimDescription: ownershipClaims.claimDescription,

  status: ownershipClaims.status,

  channel: ownershipClaims.channel,

  stage: ownershipClaims.stage,

  vehicleStatusBefore: ownershipClaims.vehicleStatusBefore,

  filedAt: ownershipClaims.filedAt,

  filedByName: ownershipClaims.filedByName,

  verificationNotes: ownershipClaims.verificationNotes,

  verifiedByName: ownershipClaims.verifiedByName,

  verifiedAt: ownershipClaims.verifiedAt,

  decisionOrderId: ownershipClaims.decisionOrderId,

  decidedAt: ownershipClaims.decidedAt,

  handoverAt: ownershipClaims.handoverAt,

  handoverRef: ownershipClaims.handoverRef,

  handoverNotes: ownershipClaims.handoverNotes,

  handedOverByName: ownershipClaims.handedOverByName,

  updatedAt: ownershipClaims.updatedAt,

  collectionNumber: vehicleCollectionRecords.collectionNumber,

  vehicleStatus: vehicleCollectionRecords.status,

  registrationNumber: vehicles.registrationNumber,

  chassisNumber: vehicles.chassisNumber,

  make: vehicles.make,

  model: vehicles.model,

  stationId: policeStations.id,

  stationName: policeStations.name,
}

const claimQuery = () =>
  db.select(columns)

    .from(ownershipClaims)

    .innerJoin(
      vehicleCollectionRecords,

      eq(ownershipClaims.collectionRecordId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z.enum(CLAIM_STATES).optional(),

  open: z.enum(["true", "false"]).optional(),

  caseId: z.string().uuid().optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const c: SQL[] = []

  const scope = vehicleScope(req.user!)

  if (scope) c.push(scope)

  if (q.status) c.push(eq(ownershipClaims.status, q.status))

  if (q.open === "true") c.push(inArray(ownershipClaims.status, OPEN))

  if (q.caseId) c.push(eq(ownershipClaims.collectionRecordId, q.caseId))

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(ownershipClaims.claimNumber, term),

        ilike(ownershipClaims.claimantName, term),

        ilike(vehicleCollectionRecords.collectionNumber, term),

        ilike(vehicles.registrationNumber, term),

        ilike(vehicles.chassisNumber, term),
      )!,
    )
  }

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    claimQuery()

      .where(where)

      .orderBy(desc(ownershipClaims.filedAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db

      .select({ total: sql<number>`count(*)::int` })

      .from(ownershipClaims)

      .innerJoin(
        vehicleCollectionRecords,

        eq(ownershipClaims.collectionRecordId, vehicleCollectionRecords.id),
      )

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(where),
  ])

  const total = count?.total ?? 0

  res.json({
    data: rows,

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

async function loadClaim(user: AuthUser, id: string) {
  const scope = vehicleScope(user)

  const [claim] = await claimQuery()

    .where(
      scope
        ? and(eq(ownershipClaims.id, id), scope)
        : eq(ownershipClaims.id, id),
    )

    .limit(1)

  if (!claim) throw new AppError(404, "NOT_FOUND", "Record not found")

  return claim
}

type Claim = Awaited<ReturnType<typeof loadClaim>>

router.get("/:id", async (req, res) => {
  res.json(await loadClaim(req.user!, idParam(req)))
})

function assertSho(user: AuthUser, claim: Claim) {
  if (user.role !== "SHO" || user.policeStationId !== claim.stationId) {
    throw new AppError(
      403,

      "FORBIDDEN",

      "Only the SHO of this vehicle's police station can do this",
    )
  }
}

function assertState(claim: Claim, allowed: ClaimState[]) {
  if (!allowed.includes(claim.status))
    throw new AppError(
      409,

      "WRONG_STAGE",

      "This action is not possible at the claim's current stage",
    )
}

const log = (
  claim: Claim,

  action: string,

  summary: string,

  before: unknown,

  after: unknown,

  approvalOrderId?: string,
) => ({
  action,

  summary,

  entityType: "vehicle",

  entityId: claim.collectionRecordId,

  entityRef: claim.claimNumber,

  before,

  after,

  ...(approvalOrderId ? { approvalOrderId } : {}),
})

/* ── Register ────────────────────────────────────────────────────────────── */

const registerSchema = z.object({
  collectionRecordId: z.string().uuid(),

  claimType: z.enum(["owner", "legal_heir", "financier", "insurance", "other"]),

  claimantName: z.string().trim().min(2).max(120),

  claimantAddress: z.string().trim().min(5).max(300),

  claimantPhone: z

    .string()

    .trim()

    .regex(/^[0-9+\- ]{6,20}$/, "Enter a valid phone number"),

  claimantIdType: z.enum([
    "aadhaar",

    "pan",

    "driving_licence",

    "voter_id",

    "passport",

    "other",
  ]),

  claimantIdNumber: z

    .string()

    .trim()

    .min(4)

    .max(30)

    .regex(/^[A-Za-z0-9 -]+$/, "Use letters and numbers only"),

  claimDescription: z.string().trim().min(5).max(2000),

  documents: z.array(z.string().uuid()).max(10).default([]),

  // Online reclaim request this claim is registered from (citizen portal)

  publicRequestId: z.string().uuid().optional(),
})

async function nextClaimNumber(row: CaseRow): Promise<string> {
  const year = new Date(Date.now() + 330 * 60_000).getUTCFullYear()

  const prefix = `CLM/${row.station.stationCode}/${year}/`

  const [r] = await db

    .select({
      n: sql<number>`coalesce(max(nullif(regexp_replace(${ownershipClaims.claimNumber}, '^.*/', ''), '')::int), 0)`,
    })

    .from(ownershipClaims)

    .where(sql`${ownershipClaims.claimNumber} like ${`${prefix}%`}`)

  return `${prefix}${(r?.n ?? 0) + 1}`
}

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" &&
  e !== null &&
  "code" in e &&
  (e as { code: string }).code === "23505"

router.post(
  "/",

  requirePermission("claim:register"),

  validate(registerSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof registerSchema>

    const row = await loadCase(user, body.collectionRecordId)

    if (user.role === "SHO" && user.policeStationId !== row.c.policeStationId) {
      throw new AppError(
        403,

        "FORBIDDEN",

        "Only the SHO of this vehicle's police station can do this",
      )
    }

    // After the hand-off a claim is a re-claim: raised by the Auction Incharge, the vehicle goes on

    // hold, the SHO verifies and the Auction Admin decides (FEATv3 §3, §5.4)

    const reclaim = user.role === "AuctionIncharge"

    if (!(reclaim ? AUCTION_HOLDABLE : CLAIMABLE).includes(row.c.status))
      throw new AppError(
        409,

        "WRONG_STAGE",

        reclaim && row.c.status === "court_hold"
          ? "The vehicle is under a court hold"
          : "A claim cannot be registered at the vehicle's current stage",
      )

    const [open] = await db

      .select({ claimNumber: ownershipClaims.claimNumber })

      .from(ownershipClaims)

      .where(
        and(
          eq(ownershipClaims.collectionRecordId, row.c.id),

          inArray(ownershipClaims.status, OPEN),
        ),
      )

      .limit(1)

    if (open)
      throw new AppError(
        409,

        "CLAIM_OPEN",

        `Claim ${open.claimNumber} is already open for this vehicle`,
      )

    await assertFilesUsable(user, body.documents)

    const idNumber = body.claimantIdNumber.replace(/\s+/g, "").toUpperCase()

    for (let attempt = 0; attempt < 5; attempt++) {
      const claimNumber = await nextClaimNumber(row)

      try {
        const created = await db.transaction(async (tx) => {
          const statusBefore = reclaim
            ? await releaseForHold(tx, row.c.id, row.c.status)
            : row.c.status

          const moved = await tx

            .update(vehicleCollectionRecords)

            .set({
              status: reclaim ? "on_hold_reclaim" : "claim_under_review",

              updatedAt: new Date(),
            })

            .where(
              and(
                eq(vehicleCollectionRecords.id, row.c.id),

                eq(vehicleCollectionRecords.status, row.c.status),
              ),
            )

            .returning({ id: vehicleCollectionRecords.id })

          if (!moved.length)
            throw new AppError(
              409,

              "CONFLICT",

              "The vehicle changed meanwhile. Reload and try again.",
            )

          const [c] = await tx

            .insert(ownershipClaims)

            .values({
              claimNumber,

              collectionRecordId: row.c.id,

              claimType: body.claimType,

              claimantName: body.claimantName,

              claimantAddress: body.claimantAddress,

              claimantPhone: body.claimantPhone,

              claimantIdType: body.claimantIdType,

              claimantIdNumber: encryptField(idNumber),

              claimantIdLast4: last4(idNumber),

              claimDescription: body.claimDescription,

              channel:
                user.role === "SHO"
                  ? "station"
                  : user.role === "AuctionIncharge"
                    ? "auction"
                    : "office",

              vehicleStatusBefore: statusBefore,

              stage: reclaim ? "auction" : "police",

              filedAt: new Date(),

              filedBy: user.sub,

              filedByName: user.name,
            })

            .returning({ id: ownershipClaims.id })

          if (body.publicRequestId) {
            const linked = await tx

              .update(publicReclaimRequests)

              .set({
                status: "claim_registered",

                claimId: c!.id,

                handledByName: user.name,

                handledAt: new Date(),

                updatedAt: new Date(),
              })

              .where(
                and(
                  eq(publicReclaimRequests.id, body.publicRequestId),

                  eq(publicReclaimRequests.caseId, row.c.id),

                  eq(publicReclaimRequests.status, "received"),
                ),
              )

              .returning({ id: publicReclaimRequests.id })

            if (!linked.length)
              throw new AppError(
                409,

                "CONFLICT",

                "The online request is not open for this vehicle any more. Reload and try again.",
              )
          }

          if (body.documents.length) {
            await tx.insert(vehicleDocuments).values(
              body.documents.map((fileId) => ({
                collectionRecordId: row.c.id,

                fileId,

                category: "claim_document",

                addedBy: user.sub,

                addedByName: user.name,
              })),
            )
          }

          return c!
        })

        const claim = await loadClaim(user, created.id)

        await logActivity(
          req,

          log(
            claim,

            "claim.register",

            `Registered claim ${claimNumber} by ${body.claimantName} (${body.claimType.replace("_", " ")}) for ${row.c.collectionNumber}`,

            { status: row.c.status },

            claim,
          ),
        )

        res.status(201).json(claim)

        return
      } catch (e) {
        if (isUniqueViolation(e) && attempt < 4) continue

        throw e
      }
    }

    throw new AppError(
      503,

      "BUSY",

      "Could not allocate a claim number. Try again.",
    )
  },
)

/* ── Verify documents (SHO) ──────────────────────────────────────────────── */

const verifySchema = z.object({
  outcome: z.enum(["verified", "discrepancy", "documents_pending"]),

  notes: z.string().trim().min(3).max(2000),

  documents: z.array(z.string().uuid()).max(10).default([]),
})

router.post(
  "/:id/verify",

  requirePermission("claim:verify-documents"),

  validate(verifySchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof verifySchema>

    const claim = await loadClaim(user, idParam(req))

    assertSho(user, claim)

    assertState(claim, VERIFIABLE)

    await assertFilesUsable(user, body.documents)

    await db.transaction(async (tx) => {
      await tx

        .update(ownershipClaims)

        .set({
          status: body.outcome,

          verificationNotes: body.notes,

          verifiedBy: user.sub,

          verifiedByName: user.name,

          verifiedAt: new Date(),

          updatedAt: new Date(),
        })

        .where(eq(ownershipClaims.id, claim.id))

      if (body.documents.length) {
        await tx.insert(vehicleDocuments).values(
          body.documents.map((fileId) => ({
            collectionRecordId: claim.collectionRecordId,

            fileId,

            category: "claim_document",

            addedBy: user.sub,

            addedByName: user.name,
          })),
        )
      }
    })

    const after = await loadClaim(user, claim.id)

    await logActivity(
      req,

      log(
        claim,

        "claim.verify",

        `Verified documents of claim ${claim.claimNumber}: ${body.outcome.replace("_", " ")}`,

        claim,

        after,
      ),
    )

    res.json(after)
  },
)

/* ── Decision (Police Admin, backed by an approval order) ────────────────── */

const decisionSchema = z.object({ approvalOrderId: z.string().uuid() })

// The vehicle's batch may have moved on while the claim was open (CP order, publication, expiry)

async function restoreVehicle(claim: Claim) {
  const status = await statusToRestore(
    claim.collectionRecordId,

    claim.vehicleStatusBefore as VehicleStatus,
  )

  await db

    .update(vehicleCollectionRecords)

    .set({
      status,

      updatedAt: new Date(),
    })

    .where(
      and(
        eq(vehicleCollectionRecords.id, claim.collectionRecordId),

        inArray(vehicleCollectionRecords.status, [
          "claim_under_review",

          "on_hold_reclaim",
        ]),
      ),
    )
}

router.post(
  "/:id/decision",

  requirePermission("approval-order:record"),

  validate(decisionSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof decisionSchema>

    const claim = await loadClaim(user, idParam(req))

    // Re-claims after the hand-off are decided on the auction side

    const side = claim.stage === "auction" ? "auction" : "police"

    if (user.role !== (side === "auction" ? "AuctionAdmin" : "PoliceAdmin"))
      throw new AppError(
        403,

        "FORBIDDEN",

        side === "auction"
          ? "The Auction Admin records the decision on a re-claim"
          : "Only a Police Admin can record the decision on a claim",
      )

    assertState(claim, [
      "verified",

      "discrepancy",

      "documents_pending",

      "registered",
    ])

    const [order] = await db

      .select()

      .from(approvalOrders)

      .where(
        and(
          eq(approvalOrders.id, body.approvalOrderId),

          eq(approvalOrders.side, side),
        ),
      )

      .limit(1)

    if (!order)
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        approvalOrderId: [`Choose an order from the ${side} register`],
      })

    if (order.outcome !== "approved" && order.outcome !== "rejected") {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        approvalOrderId: ["The order must approve or reject the claim"],
      })
    }

    if (order.outcome === "approved" && claim.status !== "verified") {
      throw new AppError(
        409,

        "WRONG_STAGE",

        "The station must verify the claimant's documents before the claim can be approved",
      )
    }

    const [used] = await db

      .select({ id: ownershipClaims.id })

      .from(ownershipClaims)

      .where(eq(ownershipClaims.decisionOrderId, order.id))

      .limit(1)

    if (used)
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        approvalOrderId: ["This order already decided another claim"],
      })

    const outcome: ClaimState =
      order.outcome === "approved" ? "approved" : "rejected"

    await db

      .update(ownershipClaims)

      .set({
        status: outcome,

        decisionOrderId: order.id,

        decidedAt: new Date(),

        updatedAt: new Date(),
      })

      .where(
        and(
          eq(ownershipClaims.id, claim.id),

          eq(ownershipClaims.status, claim.status),
        ),
      )

    if (outcome === "rejected") await restoreVehicle(claim)

    if (!order.linkedId) {
      await db

        .update(approvalOrders)

        .set({
          linkedType: "ownership_claim",

          linkedId: claim.id,

          updatedAt: new Date(),
        })

        .where(eq(approvalOrders.id, order.id))
    }

    const after = await loadClaim(user, claim.id)

    await logActivity(
      req,

      log(
        claim,

        "claim.decide",

        `Claim ${claim.claimNumber} ${outcome} under order ${order.referenceNo}`,

        claim,

        after,

        order.id,
      ),
    )

    res.json(after)
  },
)

/* ── Hand over to the claimant (SHO) ─────────────────────────────────────── */

const handoverSchema = z.object({
  handoverDate: isoDay,

  handoverRef: z.string().trim().min(2).max(80),

  notes: z.string().trim().max(1000).optional().or(z.literal("")),

  receiptFileId: z.string().uuid().optional(),
})

router.post(
  "/:id/handover",

  requirePermission("claim:handover"),

  validate(handoverSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof handoverSchema>

    const claim = await loadClaim(user, idParam(req))

    assertSho(user, claim)

    assertState(claim, ["approved"])

    const date = new Date(`${body.handoverDate}T00:00:00+05:30`)

    if (
      date.getTime() > Date.now() ||
      (claim.decidedAt &&
        date.getTime() < claim.decidedAt.getTime() - 86_400_000)
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        handoverDate: [
          "The date must be after the decision and not in the future",
        ],
      })
    }

    if (body.receiptFileId) await assertFilesUsable(user, [body.receiptFileId])

    await db.transaction(async (tx) => {
      const moved = await tx

        .update(vehicleCollectionRecords)

        .set({ status: "returned_to_owner", updatedAt: new Date() })

        .where(
          and(
            eq(vehicleCollectionRecords.id, claim.collectionRecordId),

            inArray(vehicleCollectionRecords.status, [
              "claim_under_review",

              "on_hold_reclaim",
            ]),
          ),
        )

        .returning({ id: vehicleCollectionRecords.id })

      if (!moved.length)
        throw new AppError(
          409,

          "CONFLICT",

          "The vehicle changed meanwhile. Reload and try again.",
        )

      await tx

        .update(ownershipClaims)

        .set({
          status: "handed_over",

          handoverAt: date,

          handoverRef: body.handoverRef,

          handoverNotes: body.notes || null,

          handedOverBy: user.sub,

          handedOverByName: user.name,

          updatedAt: new Date(),
        })

        .where(eq(ownershipClaims.id, claim.id))

      if (body.receiptFileId) {
        await tx.insert(vehicleDocuments).values({
          collectionRecordId: claim.collectionRecordId,

          fileId: body.receiptFileId,

          category: "handover_receipt",

          addedBy: user.sub,

          addedByName: user.name,
        })
      }
    })

    const after = await loadClaim(user, claim.id)

    await logActivity(
      req,

      log(
        claim,

        "claim.handover",

        `Returned ${claim.collectionNumber} to ${claim.claimantName} (claim ${claim.claimNumber})`,

        claim,

        after,
      ),
    )

    res.json(after)
  },
)

/* ── Withdraw ────────────────────────────────────────────────────────────── */

const withdrawSchema = z.object({ reason: z.string().trim().min(5).max(500) })

router.post(
  "/:id/withdraw",

  requirePermission("claim:register"),

  validate(withdrawSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof withdrawSchema>

    const claim = await loadClaim(user, idParam(req))

    if (user.role === "SHO") assertSho(user, claim)

    assertState(claim, WITHDRAWABLE)

    await db

      .update(ownershipClaims)

      .set({
        status: "withdrawn",

        verificationNotes: `${
          claim.verificationNotes ? `${claim.verificationNotes}\n` : ""
        }Withdrawn: ${body.reason}`,

        updatedAt: new Date(),
      })

      .where(
        and(
          eq(ownershipClaims.id, claim.id),

          eq(ownershipClaims.status, claim.status),
        ),
      )

    await restoreVehicle(claim)

    const after = await loadClaim(user, claim.id)

    await logActivity(
      req,

      log(
        claim,

        "claim.withdraw",

        `Claim ${claim.claimNumber} withdrawn: ${body.reason}`,

        claim,

        after,
      ),
    )

    res.json(after)
  },
)

export default router
