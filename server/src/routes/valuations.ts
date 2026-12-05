// Valuation of roadworthy vehicles before the disposal proposal (v3.7, docs/FEATv3.md Rev 2.7).
// The Auction Incharge records the assessed value with the valuation report as proof; the
// Auction Admin sees it when building the proposal. Optional when recorded, but finalising a
// proposal shows a caution and scheduling an auction refuses vehicles without it.
import { Router } from "express"
import { z } from "zod"
import {
  and,
  asc,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm"
import { db } from "../db/index.js"
import {
  policeStations,
  vehicleCollectionRecords,
  vehicles,
  vehicleValuations,
} from "../db/schema/index.js"
import type { VehicleStatus } from "../db/schema/index.js"
import { idParam, validate } from "../lib/validate.js"
import { requireAuth, type AuthUser } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"
import { can } from "../lib/permissions.js"
import { logActivity } from "../lib/activity.js"
import { vehicleScope } from "../lib/vehicles.js"
import {
  assertAuctionFile,
  caseColumns,
  invalid,
  istToday,
  missingProofs,
  proofColumns,
} from "../lib/auction-stage.js"

const router = Router()

const VIEWERS = new Set(["AuctionAdmin", "AuctionIncharge", "SuperAdmin"])

router.use(requireAuth, (req, _res, next) => {
  if (VIEWERS.has(req.user!.role)) return next()
  throw new AppError(
    403,
    "FORBIDDEN",
    "You do not have permission for this action",
  )
})

/** Stages in which a roadworthy vehicle is valued: before the proposal up to the auction */
const VALUED_STATUSES: VehicleStatus[] = [
  "roadworthy",
  "proposal_pending",
  "auction_approved",
  "in_auction",
  "unsold",
]

const roadworthy = sql`${proofColumns.classification} = 'roadworthy'`

const columns = {
  ...caseColumns,
  ...proofColumns,
  valuationId: vehicleValuations.id,
  valuationDate: vehicleValuations.valuationDate,
  valuerName: vehicleValuations.valuerName,
  valuationRemarks: vehicleValuations.remarks,
  valuedByName: vehicleValuations.recordedByName,
  valuedAt: vehicleValuations.updatedAt,
}

const baseQuery = () =>
  db.select(columns)
    .from(vehicleCollectionRecords)
    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )
    .leftJoin(
      vehicleValuations,
      eq(vehicleValuations.caseId, vehicleCollectionRecords.id),
    )

const listSchema = z.object({
  state: z.enum(["missing", "no_report", "done"]).optional(),
  q: z.string().trim().max(64).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const user = req.user!
  const q = req.query as unknown as z.infer<typeof listSchema>
  const base: SQL[] = [
    inArray(vehicleCollectionRecords.status, VALUED_STATUSES),
    roadworthy,
  ]
  const scope = vehicleScope(user)
  if (scope) base.push(scope)
  const c = [...base]
  if (q.state === "missing") c.push(isNull(vehicleValuations.id))
  if (q.state === "no_report")
    c.push(
      and(
        isNotNull(vehicleValuations.id),
        isNull(vehicleValuations.reportFileId),
      )!,
    )
  if (q.state === "done") c.push(isNotNull(vehicleValuations.reportFileId))
  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`
    c.push(
      or(
        ilike(vehicleCollectionRecords.collectionNumber, term),
        ilike(vehicles.registrationNumber, term),
        ilike(vehicles.chassisNumber, term),
      )!,
    )
  }
  const countOf = (where: SQL | undefined) =>
    db.select({ n: sql<number>`count(*)::int` })
      .from(vehicleCollectionRecords)
      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
      .leftJoin(
        vehicleValuations,
        eq(vehicleValuations.caseId, vehicleCollectionRecords.id),
      )
      .where(where)
  const [rows, [count], [all]] = await Promise.all([
    baseQuery()
      .where(and(...c))
      .orderBy(
        sql`case when ${vehicleValuations.reportFileId} is null then 0 else 1 end`,
        asc(vehicleCollectionRecords.collectionNumber),
      )
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    countOf(and(...c)),
    db
      .select({
        total: sql<number>`count(*)::int`,
        missing: sql<number>`count(*) filter (where ${vehicleValuations.id} is null)::int`,
        noReport: sql<number>`count(*) filter (where ${vehicleValuations.id} is not null and ${vehicleValuations.reportFileId} is null)::int`,
      })
      .from(vehicleCollectionRecords)
      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
      .leftJoin(
        vehicleValuations,
        eq(vehicleValuations.caseId, vehicleCollectionRecords.id),
      )
      .where(and(...base)),
  ])
  const total = count?.n ?? 0
  const record = can(user.role, "valuation:record")
  res.json({
    data: rows.map((r) => ({
      ...r,
      missing: missingProofs(r),
      canRecord: record,
    })),
    counts: all ?? { total: 0, missing: 0, noReport: 0 },
    total,
    page: q.page,
    limit: q.limit,
    totalPages: Math.ceil(total / q.limit),
  })
})

const money = z.coerce.number().positive().max(9_99_99_999)

const saveSchema = z.object({
  assessedValue: money,
  valuationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  valuerName: z.string().trim().min(2).max(120),
  reportFileId: z.string().uuid().optional(),
  remarks: z.string().trim().max(500).optional().or(z.literal("")),
})

async function loadCase(user: AuthUser, caseId: string) {
  const c: SQL[] = [eq(vehicleCollectionRecords.id, caseId)]
  const scope = vehicleScope(user)
  if (scope) c.push(scope)
  const [row] = await baseQuery()
    .where(and(...c))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")
  return row
}

router.get("/:caseId", async (req, res) => {
  const user = req.user!
  const row = await loadCase(user, idParam(req, "caseId"))
  res.json({
    ...row,
    missing: missingProofs(row),
    canRecord: can(user.role, "valuation:record"),
  })
})

router.put("/:caseId", validate(saveSchema), async (req, res) => {
  const user = req.user!
  if (!can(user.role, "valuation:record"))
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the Auction Incharge records valuations",
    )
  const row = await loadCase(user, idParam(req, "caseId"))
  if (
    row.classification !== "roadworthy" ||
    !VALUED_STATUSES.includes(row.status)
  )
    throw new AppError(
      409,
      "WRONG_STAGE",
      "Only roadworthy vehicles in the auction stage are valued",
    )
  const body = req.body as z.infer<typeof saveSchema>
  if (body.valuationDate > istToday())
    throw invalid("valuationDate", "The valuation date cannot be in the future")
  if (body.reportFileId)
    await assertAuctionFile(
      user.sub,
      body.reportFileId,
      "reportFileId",
      "the valuation report",
    )
  const values = {
    assessedValue: String(body.assessedValue),
    valuationDate: body.valuationDate,
    valuerName: body.valuerName,
    reportFileId: body.reportFileId ?? row.valuationFileId,
    remarks: body.remarks || null,
    recordedBy: user.sub,
    recordedByName: user.name,
    updatedAt: new Date(),
  }
  await db
    .insert(vehicleValuations)
    .values({ caseId: row.caseId, ...values })
    .onConflictDoUpdate({ target: vehicleValuations.caseId, set: values })
  const fresh = await loadCase(user, row.caseId)
  const amount = `₹${Number(body.assessedValue).toLocaleString("en-IN")}`
  await logActivity(req, {
    action: row.valuationId ? "valuation.update" : "valuation.record",
    summary: `${
      row.valuationId ? "Updated the valuation of" : "Valued"
    } ${row.collectionNumber} at ${amount}${
      values.reportFileId ? "" : " (report not uploaded yet)"
    }`,
    entityType: "vehicle",
    entityId: row.caseId,
    entityRef: row.collectionNumber,
    before: row.valuationId
      ? {
          assessedValue: row.assessedValue,
          valuationDate: row.valuationDate,
          valuerName: row.valuerName,
          reportFileId: row.valuationFileId,
        }
      : null,
    after: {
      assessedValue: values.assessedValue,
      valuationDate: values.valuationDate,
      valuerName: values.valuerName,
      reportFileId: values.reportFileId,
    },
  })
  res.json({
    ...fresh,
    missing: missingProofs(fresh),
    canRecord: true,
  })
})

export default router
