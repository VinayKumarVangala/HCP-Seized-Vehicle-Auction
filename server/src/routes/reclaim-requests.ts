// Online reclaim requests from the citizen portal (docs/FEATv3.md §6.3): the staff queue.
// Before the hand-off the station (SHO, Police Admin) handles them; after it the Auction Incharge.
// Handling means registering a claim from the request (claims route, publicRequestId) or closing
// it as invalid.
import { Router } from "express"
import { z } from "zod"
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm"
import { db } from "../db/index.js"
import {
  ownershipClaims,
  policeStations,
  publicReclaimRequests,
  RECLAIM_STATUSES,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"
import { idParam, validate } from "../lib/validate.js"
import { requireAuth, type AuthUser } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"
import { requirePermission } from "../lib/permissions.js"
import { stationScope } from "../lib/scope.js"
import { decryptField } from "../lib/crypto.js"
import { logActivity } from "../lib/activity.js"

const router = Router()

router.use(requireAuth, requirePermission("vehicle:view"))

const POLICE_ROLES = new Set(["SHO", "PoliceAdmin"])
const AUCTION_ROLES = new Set(["AuctionIncharge", "AuctionAdmin"])

/** Requests the user may see: station / zone scope, then the stage their role works in */
function scope(user: AuthUser): SQL {
  const c: SQL[] = []
  const station = stationScope(user, vehicleCollectionRecords.policeStationId)
  if (station) c.push(station)
  // The SHO also sees auction-stage requests of the station: it verifies re-claims
  if (user.role === "PoliceAdmin")
    c.push(eq(publicReclaimRequests.stage, "police"))
  else if (AUCTION_ROLES.has(user.role))
    c.push(eq(publicReclaimRequests.stage, "auction"))
  else if (user.role !== "SHO" && user.role !== "SuperAdmin") c.push(sql`false`)
  return c.length ? and(...c)! : sql`true`
}

/** Whether the user registers claims from / closes this request */
const handles = (user: AuthUser, r: { stage: string, stationId: string }) =>
  r.stage === "police"
    ? (user.role === "SHO" && user.policeStationId === r.stationId) ||
      user.role === "PoliceAdmin"
    : user.role === "AuctionIncharge"

const columns = {
  id: publicReclaimRequests.id,
  requestNumber: publicReclaimRequests.requestNumber,
  caseId: publicReclaimRequests.caseId,
  stage: publicReclaimRequests.stage,
  claimantName: publicReclaimRequests.claimantName,
  mobileLast4: publicReclaimRequests.mobileLast4,
  relationship: publicReclaimRequests.relationship,
  message: publicReclaimRequests.message,
  status: publicReclaimRequests.status,
  claimId: publicReclaimRequests.claimId,
  claimNumber: ownershipClaims.claimNumber,
  claimStatus: ownershipClaims.status,
  closedReason: publicReclaimRequests.closedReason,
  handledByName: publicReclaimRequests.handledByName,
  handledAt: publicReclaimRequests.handledAt,
  createdAt: publicReclaimRequests.createdAt,
  collectionNumber: vehicleCollectionRecords.collectionNumber,
  publicRef: vehicleCollectionRecords.publicRef,
  vehicleStatus: vehicleCollectionRecords.status,
  registrationNumber: vehicles.registrationNumber,
  chassisNumber: vehicles.chassisNumber,
  make: vehicles.make,
  model: vehicles.model,
  stationId: policeStations.id,
  stationName: policeStations.name,
}

const baseQuery = () =>
  db.select(columns)
    .from(publicReclaimRequests)
    .innerJoin(
      vehicleCollectionRecords,
      eq(publicReclaimRequests.caseId, vehicleCollectionRecords.id),
    )
    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )
    .leftJoin(
      ownershipClaims,
      eq(publicReclaimRequests.claimId, ownershipClaims.id),
    )

const listSchema = z.object({
  status: z.enum(RECLAIM_STATUSES).optional(),
  caseId: z.string().uuid().optional(),
  q: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const user = req.user!
  const q = req.query as unknown as z.infer<typeof listSchema>
  const c: SQL[] = [scope(user)]
  if (q.status) c.push(eq(publicReclaimRequests.status, q.status))
  if (q.caseId) c.push(eq(publicReclaimRequests.caseId, q.caseId))
  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`
    c.push(
      or(
        ilike(publicReclaimRequests.requestNumber, term),
        ilike(publicReclaimRequests.claimantName, term),
        ilike(vehicleCollectionRecords.collectionNumber, term),
        ilike(vehicles.registrationNumber, term),
      )!,
    )
  }
  const where = and(...c)
  const [rows, [count], [open]] = await Promise.all([
    baseQuery()
      .where(where)
      .orderBy(
        sql`case when ${publicReclaimRequests.status} = 'received' then 0 else 1 end`,
        desc(publicReclaimRequests.createdAt),
      )
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(publicReclaimRequests)
      .innerJoin(
        vehicleCollectionRecords,
        eq(publicReclaimRequests.caseId, vehicleCollectionRecords.id),
      )
      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
      .where(where),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(publicReclaimRequests)
      .innerJoin(
        vehicleCollectionRecords,
        eq(publicReclaimRequests.caseId, vehicleCollectionRecords.id),
      )
      .where(and(scope(user), eq(publicReclaimRequests.status, "received"))),
  ])
  const total = count?.n ?? 0
  res.json({
    data: rows.map((r) => ({
      ...r,
      canHandle: r.status === "received" && handles(user, r),
    })),
    total,
    open: open?.n ?? 0,
    page: q.page,
    limit: q.limit,
    totalPages: Math.ceil(total / q.limit),
  })
})

async function load(user: AuthUser, id: string) {
  const [r] = await baseQuery()
    .where(and(eq(publicReclaimRequests.id, id), scope(user)))
    .limit(1)
  if (!r) throw new AppError(404, "NOT_FOUND", "Record not found")
  return r
}

router.get("/:id", async (req, res) => {
  const user = req.user!
  const r = await load(user, idParam(req))
  const [secret] = await db
    .select({
      mobile: publicReclaimRequests.mobileEncrypted,
      email: publicReclaimRequests.emailEncrypted,
    })
    .from(publicReclaimRequests)
    .where(eq(publicReclaimRequests.id, r.id))
  res.json({
    ...r,
    mobile: secret ? decryptField(secret.mobile) : null,
    email: secret?.email ? decryptField(secret.email) : null,
    canHandle: r.status === "received" && handles(user, r),
  })
})

const closeSchema = z.object({ reason: z.string().trim().min(5).max(500) })

router.post(
  "/:id/close",
  requirePermission("claim:register"),
  validate(closeSchema),
  async (req, res) => {
    const user = req.user!
    const r = await load(user, idParam(req))
    if (!handles(user, r))
      throw new AppError(
        403,
        "FORBIDDEN",
        r.stage === "police"
          ? "Only the station or the Police Admin handles this request"
          : "Only the Auction Incharge handles this request",
      )
    const { reason } = req.body as z.infer<typeof closeSchema>
    const [done] = await db
      .update(publicReclaimRequests)
      .set({
        status: "invalid",
        closedReason: reason,
        handledByName: user.name,
        handledAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(publicReclaimRequests.id, r.id),
          eq(publicReclaimRequests.status, "received"),
        ),
      )
      .returning({ id: publicReclaimRequests.id })
    if (!done)
      throw new AppError(
        409,
        "CONFLICT",
        "The request was handled meanwhile. Reload and try again.",
      )
    await logActivity(req, {
      action: "reclaim-request.close",
      summary: `Closed online request ${r.requestNumber} as invalid: ${reason}`,
      entityType: "vehicle",
      entityId: r.caseId,
      entityRef: r.collectionNumber,
      before: { status: r.status },
      after: { status: "invalid", reason },
    })
    res.json(await load(user, r.id))
  },
)

export default router
