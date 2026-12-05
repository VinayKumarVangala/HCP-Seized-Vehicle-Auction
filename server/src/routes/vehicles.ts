// Vehicle cases: register, view, TGPAU, notices, unclaimed (docs/FEATv3.md §3, §5.1)

import { Router } from "express"

import type { Request } from "express"

import { z } from "zod"

import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  activityLogs,
  auctionRequests,
  courtStays,
  disposalProposals,
  disposalProposalVehicles,
  rtoBatches,
  rtoBatchVehicles,
  saleEvents,
  saleLots,
  salePayments,
  scrapDisposals,
  divisions,
  notices,
  ownershipClaims,
  policeStations,
  proclamationBatches,
  proclamationBatchVehicles,
  storedFiles,
  tgpauVerifications,
  unclaimedClassifications,
  vehicleCollectionRecords,
  vehicleDocuments,
  vehicles,
  zones,
  COLLECTION_NATURES,
  SOURCE_DEPARTMENTS,
  VEHICLE_DOCUMENT_CATEGORIES,
  VEHICLE_STATUSES,
} from "../db/schema/index.js"

import type { VehicleStatus } from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can, requirePermission } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

import { stationScope } from "../lib/scope.js"

import { OPEN_BATCH } from "../lib/proclamations.js"

import { AUCTION_HOLDABLE } from "../lib/auction-stage.js"

import {
  CLAIMABLE,
  CLOSED,
  HANDED_OFF,
  POLICE_EDITABLE,
  STATUS_GROUPS,
  STATUS_LABELS,
  noticeSchedule,
  noticeSettings,
  type StatusGroup,
} from "../lib/vehicle-stage.js"

import {
  assertFilesUsable,
  assertStationOfficer,
  attachDocuments,
  caseNotices,
  collectionSchema,
  duplicateError,
  findDuplicates,
  loadCase,
  recordNoticeService,
  registerSchema,
  registerVehicle,
  serviceSchema,
  vehicleDetailsSchema,
  vehicleScope,
  type CaseRow,
  type RegisterInput,
  type ServiceInput,
} from "../lib/vehicles.js"

import { writeNoticeLetter } from "../lib/notice-letter.js"

const router = Router()

router.use(requireAuth, requirePermission("vehicle:view"))

const DAY = 86_400_000

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const istDay = (iso: string) => new Date(`${iso}T00:00:00+05:30`)

const todayIst = () =>
  new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

/** Statuses at which the station still holds and works on the vehicle */

const STATION_HOLDS: readonly VehicleStatus[] = [
  ...POLICE_EDITABLE,

  "unclaimed",

  "proclamation_pending",

  "proclaimed",

  "claim_period_active",
]

const NOTICE_STAGE: VehicleStatus[] = [
  "tgpau_cleared",

  "notice_1",

  "notice_2",

  "notice_3",

  "notices_complete",
]

const TGPAU_RECORDABLE: VehicleStatus[] = [
  "registered",

  "tgpau_pending",

  "tgpau_blocked",
]

const OPEN_CLAIM = [
  "registered",

  "documents_pending",

  "verified",

  "discrepancy",

  "approved",
] as const

const ref = (row: CaseRow) => row.c.collectionNumber

const plate = (row: CaseRow) =>
  row.v.registrationNumber ??
  row.v.trNumber ??
  `chassis …${row.v.chassisNumber.slice(-5)}`

function caseScope(user: AuthUser, extra: SQL[] = []): SQL | undefined {
  const scope = vehicleScope(user)

  const all = scope ? [scope, ...extra] : extra

  return all.length ? and(...all) : undefined
}

/* ── List ────────────────────────────────────────────────────────────────── */

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z.enum(VEHICLE_STATUSES).optional(),

  group: z

    .enum(Object.keys(STATUS_GROUPS) as [StatusGroup, ...StatusGroup[]])

    .optional(),

  source: z.enum(SOURCE_DEPARTMENTS).optional(),

  nature: z.enum(COLLECTION_NATURES).optional(),

  stationId: z.string().uuid().optional(),

  from: isoDay.optional(),

  to: isoDay.optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

type ListQuery = z.infer<typeof listSchema>

function listConditions(q: ListQuery): SQL[] {
  const c: SQL[] = []

  if (q.status) c.push(eq(vehicleCollectionRecords.status, q.status))

  if (q.group)
    c.push(
      inArray(vehicleCollectionRecords.status, [...STATUS_GROUPS[q.group]]),
    )

  if (q.source) c.push(eq(vehicleCollectionRecords.sourceDepartment, q.source))

  if (q.nature) c.push(eq(vehicleCollectionRecords.collectionNature, q.nature))

  if (q.stationId)
    c.push(eq(vehicleCollectionRecords.policeStationId, q.stationId))

  if (q.from)
    c.push(gte(vehicleCollectionRecords.collectionDate, istDay(q.from)))

  if (q.to)
    c.push(
      lte(
        vehicleCollectionRecords.collectionDate,

        new Date(istDay(q.to).getTime() + DAY - 1),
      ),
    )

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(vehicleCollectionRecords.collectionNumber, term),

        ilike(vehicles.registrationNumber, term),

        ilike(vehicles.chassisNumber, term),

        ilike(vehicles.engineNumber, term),

        ilike(vehicles.trNumber, term),

        ilike(vehicles.ownerName, term),

        ilike(vehicles.make, term),
      )!,
    )
  }

  return c
}

const listColumns = {
  id: vehicleCollectionRecords.id,

  collectionNumber: vehicleCollectionRecords.collectionNumber,

  status: vehicleCollectionRecords.status,

  sourceDepartment: vehicleCollectionRecords.sourceDepartment,

  collectionNature: vehicleCollectionRecords.collectionNature,

  collectionDate: vehicleCollectionRecords.collectionDate,

  storageLocation: vehicleCollectionRecords.storageLocation,

  updatedAt: vehicleCollectionRecords.updatedAt,

  registrationNumber: vehicles.registrationNumber,

  trNumber: vehicles.trNumber,

  chassisNumber: vehicles.chassisNumber,

  vehicleType: vehicles.vehicleType,

  make: vehicles.make,

  model: vehicles.model,

  color: vehicles.color,

  ownerName: vehicles.ownerName,

  ownerAddress: vehicles.ownerAddress,

  stationId: policeStations.id,

  stationName: policeStations.name,

  stationCode: policeStations.stationCode,
}

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as ListQuery

  const where = caseScope(req.user!, listConditions(q))

  const base = () =>
    db.select(listColumns)

      .from(vehicleCollectionRecords)

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .innerJoin(
        policeStations,

        eq(vehicleCollectionRecords.policeStationId, policeStations.id),
      )

  const [rows, [count]] = await Promise.all([
    base()

      .where(where)

      .orderBy(
        desc(vehicleCollectionRecords.collectionDate),

        desc(vehicleCollectionRecords.createdAt),
      )

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db

      .select({ total: sql<number>`count(*)::int` })

      .from(vehicleCollectionRecords)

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

/* ── Notice board (cases in the notice stage, with what is due) ──────────── */

async function noticeBoard(user: AuthUser) {
  const rows = await db

    .select(listColumns)

    .from(vehicleCollectionRecords)

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(
      caseScope(user, [inArray(vehicleCollectionRecords.status, NOTICE_STAGE)]),
    )

    .orderBy(asc(vehicleCollectionRecords.collectionDate))

    .limit(1000)

  const ids = rows.map((r) => r.id)

  const [list, settings] = await Promise.all([
    ids.length
      ? db

          .select()

          .from(notices)

          .where(inArray(notices.collectionRecordId, ids))

          .orderBy(notices.noticeSequence)
      : Promise.resolve([]),

    noticeSettings(),
  ])

  const byCase = new Map<string, typeof list[number][]>()

  for (const n of list)
    byCase.set(n.collectionRecordId, [
      ...(byCase.get(n.collectionRecordId) ?? []),

      n,
    ])

  return {
    settings,

    data: rows.map((r) => {
      const ns = byCase.get(r.id) ?? []

      return {
        ...r,

        notices: ns,

        schedule: noticeSchedule(r.status, ns, settings),
      }
    }),
  }
}

router.get("/board", async (req, res) => {
  res.json(await noticeBoard(req.user!))
})

/* ── Dashboard summary ───────────────────────────────────────────────────── */

router.get("/summary", async (req, res) => {
  const user = req.user!

  const scope = vehicleScope(user)

  const [byStatus, board, claims] = await Promise.all([
    db

      .select({
        status: vehicleCollectionRecords.status,

        source: vehicleCollectionRecords.sourceDepartment,

        n: sql<number>`count(*)::int`,
      })

      .from(vehicleCollectionRecords)

      .where(scope)

      .groupBy(
        vehicleCollectionRecords.status,

        vehicleCollectionRecords.sourceDepartment,
      ),

    noticeBoard(user),

    db

      .select({ status: ownershipClaims.status, n: sql<number>`count(*)::int` })

      .from(ownershipClaims)

      .innerJoin(
        vehicleCollectionRecords,

        eq(ownershipClaims.collectionRecordId, vehicleCollectionRecords.id),
      )

      .where(scope)

      .groupBy(ownershipClaims.status),
  ])

  const total = { all: 0, Traffic: 0, LawAndOrder: 0 }

  const statuses: Record<string, number> = {}

  const groups = Object.fromEntries(
    Object.keys(STATUS_GROUPS).map((g) => [
      g,

      { all: 0, Traffic: 0, LawAndOrder: 0 },
    ]),
  ) as Record<StatusGroup, { all: number, Traffic: number, LawAndOrder: number }>

  for (const r of byStatus) {
    statuses[r.status] = (statuses[r.status] ?? 0) + r.n

    total.all += r.n

    total[r.source] += r.n

    for (const [g, list] of Object.entries(
      STATUS_GROUPS,
    ) as [StatusGroup, readonly VehicleStatus[]][]) {
      if (list.includes(r.status)) {
        groups[g].all += r.n

        groups[g][r.source] += r.n
      }
    }
  }

  const claimCount = (states: string[]) =>
    claims.filter((c) => states.includes(c.status)).reduce((s, c) => s + c.n, 0)

  res.json({
    total,

    groups,

    statuses,

    tasks: {
      tgpauPending: (statuses.registered ?? 0) + (statuses.tgpau_pending ?? 0),

      tgpauBlocked: statuses.tgpau_blocked ?? 0,

      noticeDue: board.data.filter((b) => b.schedule.canIssue).length,

      serviceNotConfirmed: board.data.reduce(
        (s, b) => s + b.schedule.pendingService.length,

        0,
      ),

      readyToClassify: board.data.filter((b) => b.schedule.readyToClassify)
        .length,

      claimsToVerify: claimCount([
        "registered",

        "documents_pending",

        "discrepancy",
      ]),

      claimsAwaitingDecision: claimCount(["verified"]),

      handoverPending: claimCount(["approved"]),
    },
  })
})

/* ── UV Cell: station heatmap and Police Admin tiles (FEATv3 §5.2) ─────── */

const TGPAU_OVERDUE_DAYS = 15

router.get("/heatmap", async (req, res) => {
  const user = req.user!

  const scope = vehicleScope(user)

  const stationWhere = stationScope(user, policeStations.id)

  const overdueBefore = new Date(Date.now() - TGPAU_OVERDUE_DAYS * DAY)

  const [stations, counts, board] = await Promise.all([
    db

      .select({
        id: policeStations.id,

        name: policeStations.name,

        code: policeStations.stationCode,

        divisionName: divisions.name,

        zoneId: zones.id,

        zoneName: zones.name,
      })

      .from(policeStations)

      .leftJoin(divisions, eq(policeStations.divisionId, divisions.id))

      .leftJoin(zones, eq(divisions.zoneId, zones.id))

      .where(stationWhere)

      .orderBy(asc(zones.name), asc(policeStations.name)),

    db

      .select({
        stationId: vehicleCollectionRecords.policeStationId,

        status: vehicleCollectionRecords.status,

        n: sql<number>`count(*)::int`,

        tgpauOverdue: sql<number>`count(*) filter (where ${vehicleCollectionRecords.status} in ('registered','tgpau_pending') and ${vehicleCollectionRecords.collectionDate} < ${overdueBefore})::int`,
      })

      .from(vehicleCollectionRecords)

      .where(scope)

      .groupBy(
        vehicleCollectionRecords.policeStationId,

        vehicleCollectionRecords.status,
      ),

    noticeBoard(user),
  ])

  const groupOf = new Map<VehicleStatus, StatusGroup>()

  for (const [g, list] of Object.entries(
    STATUS_GROUPS,
  ) as [StatusGroup, readonly VehicleStatus[]][])
    for (const st of list) groupOf.set(st, g)

  const empty = () =>
    Object.fromEntries(
      Object.keys(STATUS_GROUPS).map((g) => [g, 0]),
    ) as Record<StatusGroup, number>

  const rows = new Map(
    stations.map((st) => [
      st.id,

      {
        ...st,

        groups: empty(),

        total: 0,

        tgpauOverdue: 0,

        noticeActions: 0,

        lag: 0,
      },
    ]),
  )

  for (const r of counts) {
    const row = rows.get(r.stationId)

    if (!row) continue

    const g = groupOf.get(r.status)

    if (g) row.groups[g] += r.n

    row.total += r.n

    row.tgpauOverdue += r.tgpauOverdue
  }

  for (const b of board.data) {
    const row = rows.get(b.stationId)

    if (
      row &&
      (b.schedule.canIssue ||
        b.schedule.readyToClassify ||
        b.schedule.pendingService.length)
    )
      row.noticeActions += 1
  }

  for (const row of rows.values())
    row.lag = row.tgpauOverdue + row.noticeActions

  res.json({
    tgpauOverdueDays: TGPAU_OVERDUE_DAYS,

    groups: Object.keys(STATUS_GROUPS),

    data: [...rows.values()],
  })
})

router.get("/uv-summary", async (req, res) => {
  const user = req.user!

  if (!can(user.role, "proclamation:manage") && user.role !== "SuperAdmin")
    throw new AppError(
      403,

      "FORBIDDEN",

      "You do not have permission for this action",
    )

  const scope = vehicleScope(user)

  const in30 = new Date(Date.now() + 30 * DAY)

  const inOpenBatch = db

    .select({ id: proclamationBatchVehicles.collectionRecordId })

    .from(proclamationBatchVehicles)

    .innerJoin(
      proclamationBatches,

      eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
    )

    .where(inArray(proclamationBatches.status, [...OPEN_BATCH]))

  const batchHasScopedVehicle = (status: SQL) =>
    db.select({
      n: sql<number>`count(distinct ${proclamationBatches.id})::int`,
    })

      .from(proclamationBatches)

      .innerJoin(
        proclamationBatchVehicles,

        eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
      )

      .innerJoin(
        vehicleCollectionRecords,

        eq(
          proclamationBatchVehicles.collectionRecordId,

          vehicleCollectionRecords.id,
        ),
      )

      .where(and(status, scope))

  const [
    [unbatched],

    [draft],

    [awaitingOrder],

    [toPublish],

    [ending],

    [expiredDue],

    [held],

    [claimsPending],
  ] = await Promise.all([
    db

      .select({ n: sql<number>`count(*)::int` })

      .from(vehicleCollectionRecords)

      .where(
        and(
          eq(vehicleCollectionRecords.status, "unclaimed"),

          notInArray(vehicleCollectionRecords.id, inOpenBatch),

          scope,
        ),
      ),

    batchHasScopedVehicle(eq(proclamationBatches.status, "draft")),

    batchHasScopedVehicle(eq(proclamationBatches.status, "submitted_to_cp")),

    batchHasScopedVehicle(eq(proclamationBatches.status, "cp_approved")),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(vehicleCollectionRecords)

      .innerJoin(
        proclamationBatchVehicles,

        eq(
          proclamationBatchVehicles.collectionRecordId,

          vehicleCollectionRecords.id,
        ),
      )

      .innerJoin(
        proclamationBatches,

        eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
      )

      .where(
        and(
          eq(proclamationBatches.status, "claim_period_active"),

          lte(proclamationBatches.claimPeriodEndDate, in30),

          inArray(vehicleCollectionRecords.status, [
            "claim_period_active",

            "claim_under_review",
          ]),

          scope,
        ),
      ),

    batchHasScopedVehicle(
      and(
        eq(proclamationBatches.status, "claim_period_active"),

        lte(proclamationBatches.claimPeriodEndDate, new Date()),
      )!,
    ),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(vehicleCollectionRecords)

      .where(and(eq(vehicleCollectionRecords.status, "court_hold"), scope)),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(ownershipClaims)

      .innerJoin(
        vehicleCollectionRecords,

        eq(ownershipClaims.collectionRecordId, vehicleCollectionRecords.id),
      )

      .where(and(eq(ownershipClaims.status, "verified"), scope)),
  ])

  res.json({
    unclaimedNotInBatch: unbatched?.n ?? 0,

    draftBatches: draft?.n ?? 0,

    batchesAwaitingOrder: awaitingOrder?.n ?? 0,

    batchesToPublish: toPublish?.n ?? 0,

    claimPeriodEnding30: ending?.n ?? 0,

    batchesDueForHandOff: expiredDue?.n ?? 0,

    courtHolds: held?.n ?? 0,

    claimDecisionsPending: claimsPending?.n ?? 0,
  })
})

/* ── Duplicate check (used live by the register form) ────────────────────── */

const dupSchema = z.object({
  registrationNumber: z.string().trim().max(15).optional(),

  chassisNumber: z.string().trim().max(30).optional(),

  engineNumber: z.string().trim().max(30).optional(),

  excludeId: z.string().uuid().optional(),
})

router.get(
  "/duplicates",

  requirePermission("vehicle:create", "vehicle:edit"),

  validate(dupSchema, "query"),

  async (req, res) => {
    const q = req.query as unknown as z.infer<typeof dupSchema>

    let exclude: string | undefined

    if (q.excludeId) exclude = (await loadCase(req.user!, q.excludeId)).v.id

    const hits = await findDuplicates(
      {
        registrationNumber: q.registrationNumber || undefined,

        chassisNumber:
          q.chassisNumber && q.chassisNumber.length >= 5
            ? q.chassisNumber
            : undefined,

        engineNumber: q.engineNumber || undefined,
      },

      exclude,
    )

    // Other stations' records are only named, never linked, unless the user can see them

    const visible = new Set(
      hits.length
        ? (
            await db

              .select({ id: vehicleCollectionRecords.id })

              .from(vehicleCollectionRecords)

              .where(
                caseScope(req.user!, [
                  inArray(
                    vehicleCollectionRecords.id,

                    hits.map((h) => h.caseId),
                  ),
                ]),
              )
          )

            .map((r) => r.id)
        : [],
    )

    res.json({
      data: hits.map((h) => ({
        ...h,

        caseId: visible.has(h.caseId) ? h.caseId : null,
      })),
    })
  },
)

/* ── Register ────────────────────────────────────────────────────────────── */

router.post(
  "/",

  requirePermission("vehicle:create"),

  validate(registerSchema),

  async (req, res) => {
    const input = req.body as RegisterInput

    const created = await registerVehicle(req.user!, input)

    const row = await loadCase(req.user!, created.id)

    await logActivity(req, {
      action: "vehicle.register",

      summary: `Registered ${plate(row)} (${row.v.make}) as ${row.c.collectionNumber}`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      after: { case: row.c, vehicle: row.v, documents: input.documents.length },
    })

    res

      .status(201)

      .json({
        id: row.c.id,

        collectionNumber: row.c.collectionNumber,

        status: row.c.status,
      })
  },
)

/* ── Detail ──────────────────────────────────────────────────────────────── */

function maskClaim(c: typeof ownershipClaims.$inferSelect) {
  const { claimantIdNumber: _hidden, ...rest } = c

  return { ...rest, claimantIdMasked: `XXXX${c.claimantIdLast4}` }
}

async function caseDocuments(caseId: string) {
  return db

    .select({
      id: vehicleDocuments.id,

      category: vehicleDocuments.category,

      isPublic: vehicleDocuments.isPublic,

      addedByName: vehicleDocuments.addedByName,

      addedAt: vehicleDocuments.addedAt,

      file: {
        id: storedFiles.id,

        fileName: storedFiles.fileName,

        mimeType: storedFiles.mimeType,

        size: storedFiles.size,
      },
    })

    .from(vehicleDocuments)

    .innerJoin(storedFiles, eq(vehicleDocuments.fileId, storedFiles.id))

    .where(eq(vehicleDocuments.collectionRecordId, caseId))

    .orderBy(asc(vehicleDocuments.addedAt))
}

function allowedActions(
  user: AuthUser,

  row: CaseRow,

  schedule: ReturnType<typeof noticeSchedule>,

  openClaim: boolean,

  auctionHold: boolean,
) {
  const status = row.c.status

  const isSho =
    user.role === "SHO" && user.policeStationId === row.c.policeStationId

  return {
    edit: isSho && POLICE_EDITABLE.includes(status),

    correct:
      (user.role === "PoliceAdmin" || user.role === "SuperAdmin") &&
      can(user.role, "vehicle:edit") &&
      !CLOSED.includes(status),

    addDocuments: isSho && STATION_HOLDS.includes(status),

    recordTgpau: isSho && TGPAU_RECORDABLE.includes(status),

    issueNotice: isSho && schedule.canIssue,

    recordService:
      isSho &&
      schedule.pendingService.length > 0 &&
      NOTICE_STAGE.includes(status),

    recordResponse:
      isSho &&
      ["notice_1", "notice_2", "notice_3", "notices_complete"].includes(status),

    recommendUnclaimed: isSho && schedule.readyToClassify,

    registerClaim:
      can(user.role, "claim:register") &&
      (user.role === "AuctionIncharge" ? AUCTION_HOLDABLE : CLAIMABLE).includes(
        status,
      ) &&
      !openClaim,

    placeCourtHold:
      can(user.role, "court-hold:place") &&
      (isSho || user.role === "PoliceAdmin"
        ? CLAIMABLE.includes(status)
        : (user.role === "AuctionIncharge" || user.role === "AuctionAdmin") &&
          AUCTION_HOLDABLE.includes(status)),

    // Police-stage holds are lifted by the Police Admin, auction-stage holds by the Auction Admin

    liftCourtHold:
      status === "court_hold" &&
      can(user.role, "court-hold:lift") &&
      (user.role === "AuctionAdmin") === auctionHold,
  }
}

/** RTO inspections, proposals, lots, payments, scrap disposal and requests of one vehicle */

async function auctionHistory(caseId: string) {
  const [inspections, proposals, lots, disposal, requests] = await Promise.all([
    db

      .select({
        batchId: rtoBatches.id,

        batchNumber: rtoBatches.batchNumber,

        batchStatus: rtoBatches.status,

        rtoOffice: rtoBatches.rtoOffice,

        inspectorName: rtoBatches.inspectorName,

        forwardedAt: rtoBatches.forwardedAt,

        classification: rtoBatchVehicles.classification,

        certificateNumber: rtoBatchVehicles.certificateNumber,

        certificateDate: rtoBatchVehicles.certificateDate,

        inspectionDate: rtoBatchVehicles.inspectionDate,

        chassisMatches: rtoBatchVehicles.chassisMatches,

        remarks: rtoBatchVehicles.remarks,

        certificateFileId: rtoBatchVehicles.certificateFileId,
      })

      .from(rtoBatchVehicles)

      .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

      .where(eq(rtoBatchVehicles.caseId, caseId))

      .orderBy(desc(rtoBatchVehicles.addedAt)),

    db

      .select({
        id: disposalProposals.id,

        proposalNumber: disposalProposals.proposalNumber,

        status: disposalProposals.status,

        category: disposalProposalVehicles.category,

        reservePrice: disposalProposalVehicles.reservePrice,

        orderNumber: disposalProposals.orderNumber,

        orderDate: disposalProposals.orderDate,
      })

      .from(disposalProposalVehicles)

      .innerJoin(
        disposalProposals,

        eq(disposalProposalVehicles.proposalId, disposalProposals.id),
      )

      .where(eq(disposalProposalVehicles.caseId, caseId))

      .orderBy(desc(disposalProposalVehicles.addedAt)),

    db

      .select({
        id: saleLots.id,

        eventId: saleEvents.id,

        eventNumber: saleEvents.eventNumber,

        eventDate: saleEvents.eventDate,

        venue: saleEvents.venue,

        eventStatus: saleEvents.status,

        lotNo: saleLots.lotNo,

        status: saleLots.status,

        reservePrice: saleLots.reservePrice,

        buyerName: saleLots.buyerName,

        buyerIdLast4: saleLots.buyerIdLast4,

        amount: saleLots.amount,

        carriedForward: saleLots.carriedForward,

        carriedFromLotId: saleLots.carriedFromLotId,

        receiptNumber: salePayments.receiptNumber,

        paidOn: salePayments.paidOn,

        verifiedAt: salePayments.verifiedAt,

        handoverDate: salePayments.handoverDate,

        handoverRef: salePayments.handoverRef,
      })

      .from(saleLots)

      .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

      .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

      .where(eq(saleLots.caseId, caseId))

      .orderBy(desc(saleLots.createdAt)),

    db

      .select()

      .from(scrapDisposals)

      .where(eq(scrapDisposals.caseId, caseId))

      .limit(1),

    db

      .select()

      .from(auctionRequests)

      .where(eq(auctionRequests.caseId, caseId))

      .orderBy(desc(auctionRequests.requestedAt)),
  ])

  return {
    inspections,

    proposals,

    lots,

    scrapDisposal: disposal[0] ?? null,

    requests,
  }
}

router.get("/:id", async (req, res) => {
  const user = req.user!

  const row = await loadCase(user, idParam(req))

  const [documents, tgpau, noticeInfo, claims, [unclaimed]] = await Promise.all(
    [
      caseDocuments(row.c.id),

      db

        .select()

        .from(tgpauVerifications)

        .where(eq(tgpauVerifications.collectionRecordId, row.c.id))

        .orderBy(
          desc(tgpauVerifications.verificationDate),

          desc(tgpauVerifications.createdAt),
        ),

      caseNotices(row.c.id, row.c.status),

      db

        .select()

        .from(ownershipClaims)

        .where(eq(ownershipClaims.collectionRecordId, row.c.id))

        .orderBy(desc(ownershipClaims.filedAt)),

      db

        .select()

        .from(unclaimedClassifications)

        .where(eq(unclaimedClassifications.collectionRecordId, row.c.id))

        .limit(1),
    ],
  )

  const [holds, batches] = await Promise.all([
    db

      .select()

      .from(courtStays)

      .where(eq(courtStays.collectionRecordId, row.c.id))

      .orderBy(desc(courtStays.recordedAt)),

    db

      .select({
        id: proclamationBatches.id,

        batchNumber: proclamationBatches.batchNumber,

        status: proclamationBatches.status,

        proclamationOrderNumber: proclamationBatches.proclamationOrderNumber,

        claimPeriodStartDate: proclamationBatches.claimPeriodStartDate,

        claimPeriodEndDate: proclamationBatches.claimPeriodEndDate,

        addedAt: proclamationBatchVehicles.addedAt,
      })

      .from(proclamationBatchVehicles)

      .innerJoin(
        proclamationBatches,

        eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
      )

      .where(eq(proclamationBatchVehicles.collectionRecordId, row.c.id))

      .orderBy(desc(proclamationBatchVehicles.addedAt)),
  ])

  const openClaim = claims.some((c) =>
    (OPEN_CLAIM as readonly string[]).includes(c.status),
  )

  const activeHold = holds.find((h) => h.status === "active")

  const auctionHold = HANDED_OFF.includes(
    (activeHold?.statusBefore ?? "unclaimed") as VehicleStatus,
  )

  const auction = await auctionHistory(row.c.id)

  const s = row.station

  res.json({
    case: row.c,

    statusLabel: STATUS_LABELS[row.c.status],

    vehicle: row.v,

    station: {
      id: s.id,

      name: s.name,

      stationCode: s.stationCode,

      wing: s.wing,

      address: s.address,

      phone: s.phone,
    },

    documents,

    tgpau,

    notices: noticeInfo.notices,

    schedule: noticeInfo.schedule,

    noticeSettings: noticeInfo.settings,

    claims: claims.map(maskClaim),

    unclaimed: unclaimed ?? null,

    courtHolds: holds.map((h) => ({
      id: h.id,

      statusBefore: h.statusBefore,

      courtName: h.courtName,

      caseNumber: h.caseNumber,

      stayOrderDate: h.stayOrderDate,

      nextHearingDate: h.nextHearingDate,

      stayReason: h.stayReason,

      status: h.status,

      recordedAt: h.recordedAt,

      recordedByName: h.recordedByName,

      vacatedAt: h.vacatedAt,

      vacatedByName: h.vacatedByName,

      vacateReason: h.vacateReason,
    })),

    batches,

    auction,

    actions: allowedActions(
      user,

      row,

      noticeInfo.schedule,

      openClaim,

      auctionHold,
    ),
  })
})

router.get("/:id/history", async (req, res) => {
  const row = await loadCase(req.user!, idParam(req))

  const rows = await db

    .select({
      id: activityLogs.id,

      createdAt: activityLogs.createdAt,

      actorName: activityLogs.actorName,

      actorRole: activityLogs.actorRole,

      action: activityLogs.action,

      summary: activityLogs.summary,

      approvalOrderId: activityLogs.approvalOrderId,

      importJobId: activityLogs.importJobId,
    })

    .from(activityLogs)

    .where(
      and(
        eq(activityLogs.entityType, "vehicle"),

        eq(activityLogs.entityId, row.c.id),
      ),
    )

    .orderBy(desc(activityLogs.createdAt))

    .limit(500)

  res.json({ data: rows })
})

/* ── Edit ────────────────────────────────────────────────────────────────── */

const editSchema = vehicleDetailsSchema

  .merge(collectionSchema)

  .partial()

  .extend({ reason: z.string().trim().max(300).optional() })

type VehicleField = keyof typeof vehicleDetailsSchema.shape

type CaseField = keyof typeof collectionSchema.shape

const VEHICLE_FIELDS = Object.keys(
  vehicleDetailsSchema.shape,
) as VehicleField[]

const CASE_FIELDS = Object.keys(
  collectionSchema.shape,
) as CaseField[]

router.patch(
  "/:id",

  requirePermission("vehicle:edit"),

  validate(editSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof editSchema>

    const row = await loadCase(user, idParam(req))

    const isSho = user.role === "SHO"

    if (isSho) assertStationOfficer(user, row, POLICE_EDITABLE)
    else {
      if (user.role !== "PoliceAdmin" && user.role !== "SuperAdmin") {
        throw new AppError(
          403,

          "FORBIDDEN",

          "You do not have permission for this action",
        )
      }

      if (CLOSED.includes(row.c.status))
        throw new AppError(
          409,

          "WRONG_STAGE",

          "Closed records cannot be changed",
        )

      if (!body.reason || body.reason.length < 10) {
        throw new AppError(
          400,

          "VALIDATION_ERROR",

          "Request validation failed",

          {
            reason: [
              "Give a reason of at least 10 characters for the correction",
            ],
          },
        )
      }
    }

    const vPatch: Record<string, unknown> = {}

    const cPatch: Record<string, unknown> = {}

    for (const k of VEHICLE_FIELDS)
      if (body[k] !== undefined && body[k] !== row.v[k]) vPatch[k] = body[k]

    for (const k of CASE_FIELDS) {
      const val = body[k]

      if (val === undefined) continue

      if (k === "collectionDate") {
        const d = istDay(val)

        if (d.getTime() > Date.now() || d.getFullYear() < 1990) {
          throw new AppError(
            400,

            "VALIDATION_ERROR",

            "Request validation failed",

            { collectionDate: ["Enter a real date that is not in the future"] },
          )
        }

        if (d.getTime() !== row.c.collectionDate.getTime()) cPatch[k] = d
      } else if (val !== row.c[k]) cPatch[k] = val
    }

    if (!Object.keys(vPatch).length && !Object.keys(cPatch).length) {
      res.json({ id: row.c.id, changed: [] })

      return
    }

    if (
      vPatch.registrationNumber ||
      vPatch.chassisNumber ||
      vPatch.engineNumber
    ) {
      const hits = await findDuplicates(
        {
          registrationNumber: vPatch.registrationNumber as string | undefined,

          chassisNumber: vPatch.chassisNumber as string | undefined,

          engineNumber: vPatch.engineNumber as string | undefined,
        },

        row.v.id,
      )

      if (hits.length) throw duplicateError(hits)
    }

    await db.transaction(async (tx) => {
      if (Object.keys(vPatch).length)
        await tx

          .update(vehicles)

          .set({ ...vPatch, updatedAt: new Date() })

          .where(eq(vehicles.id, row.v.id))

      if (Object.keys(cPatch).length) {
        await tx

          .update(vehicleCollectionRecords)

          .set({ ...cPatch, updatedAt: new Date() })

          .where(eq(vehicleCollectionRecords.id, row.c.id))
      }
    })

    const changed = [...Object.keys(vPatch), ...Object.keys(cPatch)]

    const before: Record<string, unknown> = {}

    for (const k of Object.keys(vPatch))
      before[k] = row.v[(k as keyof typeof row.v)]

    for (const k of Object.keys(cPatch))
      before[k] = row.c[(k as keyof typeof row.c)]

    await logActivity(req, {
      action: isSho ? "vehicle.edit" : "vehicle.correct",

      summary: `${
        isSho ? "Edited" : "Corrected"
      } ${ref(row)}: ${changed.join(", ")}${
        body.reason ? ` (reason: ${body.reason})` : ""
      }`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before,

      after: { ...vPatch, ...cPatch },
    })

    res.json({ id: row.c.id, changed })
  },
)

/* ── Documents and photos ────────────────────────────────────────────────── */

const docsSchema = z.object({
  documents: z

    .array(
      z.object({
        fileId: z.string().uuid(),

        category: z.enum(VEHICLE_DOCUMENT_CATEGORIES),
      }),
    )

    .min(1)

    .max(20),
})

router.post(
  "/:id/documents",

  requirePermission("vehicle:edit"),

  validate(docsSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof docsSchema>

    const row = await loadCase(user, idParam(req))

    assertStationOfficer(user, row, STATION_HOLDS)

    await assertFilesUsable(
      user,

      body.documents.map((d) => d.fileId),
    )

    await attachDocuments(user, row.c.id, body.documents)

    await logActivity(req, {
      action: "vehicle.documents.add",

      summary: `Added ${body.documents.length} photo(s) or document(s) to ${ref(row)}`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      after: body.documents,
    })

    res.status(201).json({ data: await caseDocuments(row.c.id) })
  },
)

// Only photos added by mistake at registration: evidence attached later stays on record

router.delete(
  "/:id/documents/:docId",

  requirePermission("vehicle:edit"),

  async (req, res) => {
    const user = req.user!

    const row = await loadCase(user, idParam(req))

    const docId = idParam(req, "docId")

    assertStationOfficer(user, row, ["registered", "tgpau_pending"])

    const [doc] = await db

      .select()

      .from(vehicleDocuments)

      .where(
        and(
          eq(vehicleDocuments.id, docId),

          eq(vehicleDocuments.collectionRecordId, row.c.id),
        ),
      )

      .limit(1)

    if (!doc) throw new AppError(404, "NOT_FOUND", "Record not found")

    if (!doc.category.startsWith("photo_"))
      throw new AppError(409, "WRONG_STAGE", "Only photos can be removed")

    await db.delete(vehicleDocuments).where(eq(vehicleDocuments.id, doc.id))

    await logActivity(req, {
      action: "vehicle.documents.remove",

      summary: `Removed a photo (${doc.category.replace("photo_", "")}) from ${ref(row)}`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before: doc,
    })

    res.json({ data: await caseDocuments(row.c.id) })
  },
)

/* ── TGPAU ───────────────────────────────────────────────────────────────── */

const tgpauSchema = z.object({
  verificationResult: z.enum([
    "clear",

    "record_found",

    "inconclusive",

    "further_required",
  ]),

  verificationDate: isoDay,

  referenceNumber: z.string().trim().max(60).optional().or(z.literal("")),

  resultNotes: z.string().trim().max(1000).optional().or(z.literal("")),

  documentFileId: z.string().uuid().optional(),
})

const TGPAU_OUTCOME = {
  clear: { status: "tgpau_cleared", clearance: "cleared" },

  record_found: { status: "tgpau_blocked", clearance: "blocked" },

  inconclusive: { status: "tgpau_pending", clearance: "pending" },

  further_required: { status: "tgpau_pending", clearance: "escalated" },
} as const

router.post(
  "/:id/tgpau",

  requirePermission("tgpau:record"),

  validate(tgpauSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof tgpauSchema>

    const row = await loadCase(user, idParam(req))

    assertStationOfficer(user, row, TGPAU_RECORDABLE)

    const date = istDay(body.verificationDate)

    if (
      date.getTime() > Date.now() ||
      date.getTime() < row.c.collectionDate.getTime() - DAY
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        verificationDate: [
          "The check date must be on or after the collection date and not in the future",
        ],
      })
    }

    if (body.documentFileId)
      await assertFilesUsable(user, [body.documentFileId])

    if (body.verificationResult !== "clear" && !body.resultNotes) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        resultNotes: ["Describe what TGPAU reported"],
      })
    }

    const outcome = TGPAU_OUTCOME[body.verificationResult]

    const record = await db.transaction(async (tx) => {
      const moved = await tx

        .update(vehicleCollectionRecords)

        .set({ status: outcome.status, updatedAt: new Date() })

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

      const [t] = await tx

        .insert(tgpauVerifications)

        .values({
          collectionRecordId: row.c.id,

          searchedRegistrationNumber: row.v.registrationNumber,

          searchedChassisNumber: row.v.chassisNumber,

          searchedEngineNumber: row.v.engineNumber,

          searchedOwnerName: row.v.ownerName,

          verificationResult: body.verificationResult,

          resultNotes: body.resultNotes || null,

          referenceNumber: body.referenceNumber || null,

          documentFileId: body.documentFileId ?? null,

          verifiedBy: user.sub,

          verifiedByName: user.name,

          verificationDate: date,

          clearanceStatus: outcome.clearance,

          ...(outcome.clearance === "cleared"
            ? {
                clearanceApprovedBy: user.sub,

                clearanceApprovedByName: user.name,

                clearanceDate: date,
              }
            : {}),
        })

        .returning()

      if (body.documentFileId) {
        await tx.insert(vehicleDocuments).values({
          collectionRecordId: row.c.id,

          fileId: body.documentFileId,

          category: "tgpau_result",

          addedBy: user.sub,

          addedByName: user.name,
        })
      }

      return t!
    })

    await logActivity(req, {
      action: "tgpau.record",

      summary: `TGPAU check for ${ref(row)}: ${body.verificationResult.replace("_", " ")}${
        body.referenceNumber ? ` (ref ${body.referenceNumber})` : ""
      }`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before: { status: row.c.status },

      after: { status: outcome.status, verification: record },
    })

    res.status(201).json({ status: outcome.status, verification: record })
  },
)

/* ── Notices ─────────────────────────────────────────────────────────────── */

const noticeSchema = z.object({
  deliveryMethod: z.enum([
    "registered_post",

    "speed_post",

    "newspaper",

    "hand_delivery",
  ]),

  issueDate: isoDay.optional(),

  addresseeName: z.string().trim().max(120).optional().or(z.literal("")),

  addresseeAddress: z.string().trim().max(300).optional().or(z.literal("")),
})

router.post(
  "/:id/notices",

  requirePermission("notice:issue"),

  validate(noticeSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof noticeSchema>

    const row = await loadCase(user, idParam(req))

    assertStationOfficer(user, row, ["tgpau_cleared", "notice_1", "notice_2"])

    const { schedule, settings } = await caseNotices(row.c.id, row.c.status)

    if (!schedule.canIssue || !schedule.nextSequence) {
      throw new AppError(
        409,

        "NOT_DUE",

        schedule.waitingFor[0] ?? "The next notice is not due yet",
      )
    }

    const issueIso = body.issueDate ?? todayIst()

    const issueDate = istDay(issueIso)

    if (
      issueDate.getTime() > Date.now() ||
      issueDate.getTime() < row.c.collectionDate.getTime()
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        issueDate: [
          "The issue date must be on or after the collection date and not in the future",
        ],
      })
    }

    if (
      schedule.nextAllowedFrom &&
      issueDate.getTime() + DAY <= schedule.nextAllowedFrom.getTime()
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        issueDate: [
          `Notice ${schedule.nextSequence} cannot be dated before ${schedule.nextAllowedFrom.toISOString().slice(0, 10)}`,
        ],
      })
    }

    const addresseeName =
      body.addresseeName ||
      row.v.ownerName ||
      "The Registered Owner / Person Interested"

    const addresseeAddress =
      body.addresseeAddress || row.v.ownerAddress || "Address not known"

    if (
      !body.addresseeAddress &&
      !row.v.ownerAddress &&
      body.deliveryMethod !== "newspaper"
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        addresseeAddress: [
          "The owner's address is not known: enter an address or publish the notice in a newspaper",
        ],
      })
    }

    const seq = schedule.nextSequence

    const nextStatus = `notice_${seq}` as VehicleStatus

    const notice = await db.transaction(async (tx) => {
      const moved = await tx

        .update(vehicleCollectionRecords)

        .set({ status: nextStatus, updatedAt: new Date() })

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

      const [n] = await tx

        .insert(notices)

        .values({
          collectionRecordId: row.c.id,

          noticeSequence: seq,

          noticeNumber: `${row.c.collectionNumber}/N${seq}`,

          deliveryMethod: body.deliveryMethod,

          issueDate,

          dueDate: new Date(issueDate.getTime() + settings.intervalDays * DAY),

          addresseeName,

          addresseeAddress,

          serviceStatus: "sent",

          isFinalNotice: seq === 3,

          createdBy: user.sub,

          createdByName: user.name,
        })

        .returning()

      return n!
    })

    await logActivity(req, {
      action: "notice.issue",

      summary: `Issued notice ${seq} for ${ref(row)} by ${body.deliveryMethod.replace(/_/g, " ")}`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before: { status: row.c.status },

      after: { status: nextStatus, notice },
    })

    res.status(201).json(notice)
  },
)

const seqParam = (req: Request): number => {
  const n = Number(req.params.seq)

  if (![1, 2, 3].includes(n))
    throw new AppError(404, "NOT_FOUND", "Record not found")

  return n
}

router.post(
  "/:id/notices/:seq/service",

  requirePermission("notice:record-service"),

  validate(serviceSchema),

  async (req, res) => {
    const row = await loadCase(req.user!, idParam(req))

    const seq = seqParam(req)

    const { before, after } = await recordNoticeService(
      req.user!,

      row,

      seq,

      req.body as ServiceInput,
    )

    await logActivity(req, {
      action: "notice.service",

      summary: `Recorded service of notice ${seq} for ${ref(row)}: ${after.serviceStatus.replace(/_/g, " ")}`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before,

      after,
    })

    res.json(after)
  },
)

const responseSchema = z.object({
  ownerResponseStatus: z.enum(["owner_responded", "dispute_raised"]),

  responseDate: isoDay,

  notes: z.string().trim().min(3).max(1000),
})

router.post(
  "/:id/notices/:seq/response",

  requirePermission("notice:record-service"),

  validate(responseSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof responseSchema>

    const row = await loadCase(user, idParam(req))

    const seq = seqParam(req)

    assertStationOfficer(user, row, [
      "notice_1",

      "notice_2",

      "notice_3",

      "notices_complete",
    ])

    const [notice] = await db

      .select()

      .from(notices)

      .where(
        and(
          eq(notices.collectionRecordId, row.c.id),

          eq(notices.noticeSequence, seq),
        ),
      )

      .limit(1)

    if (!notice)
      throw new AppError(404, "NOT_FOUND", `Notice ${seq} has not been issued`)

    if (notice.ownerResponseStatus !== "no_response")
      throw new AppError(
        409,

        "ALREADY_RECORDED",

        "A response is already recorded for this notice",
      )

    const date = istDay(body.responseDate)

    if (date.getTime() > Date.now()) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        responseDate: ["The date cannot be in the future"],
      })
    }

    const [updated] = await db

      .update(notices)

      .set({
        ownerResponseStatus: body.ownerResponseStatus,

        ownerResponseDate: date,

        ownerResponseNotes: body.notes,

        updatedAt: new Date(),
      })

      .where(eq(notices.id, notice.id))

      .returning()

    await logActivity(req, {
      action: "notice.response",

      summary: `Recorded a response to notice ${seq} for ${ref(row)}: ${body.ownerResponseStatus.replace(/_/g, " ")}`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before: notice,

      after: updated,
    })

    res.json(updated)
  },
)

router.get("/:id/notices/:seq/pdf", async (req, res) => {
  const row = await loadCase(req.user!, idParam(req))

  const seq = seqParam(req)

  const [notice] = await db

    .select()

    .from(notices)

    .where(
      and(
        eq(notices.collectionRecordId, row.c.id),

        eq(notices.noticeSequence, seq),
      ),
    )

    .limit(1)

  if (!notice) throw new AppError(404, "NOT_FOUND", "Record not found")

  const pdf = await writeNoticeLetter({
    noticeNumber: notice.noticeNumber,

    sequence: seq,

    issueDate: notice.issueDate,

    replyBy: notice.dueDate,

    addresseeName:
      notice.addresseeName ??
      row.v.ownerName ??
      "The Registered Owner / Person Interested",

    addresseeAddress: notice.addresseeAddress ?? row.v.ownerAddress ?? "",

    deliveryMethod: notice.deliveryMethod,

    station: {
      name: row.station.name,

      address: row.station.address,

      phone: row.station.phone,
    },

    vehicle: row.v,

    collectionNumber: row.c.collectionNumber,

    collectionDate: row.c.collectionDate,

    collectionLocation: row.c.collectionLocation,

    issuedBy: notice.createdByName ?? "SHO",
  })

  res.setHeader("Content-Type", "application/pdf")

  res.setHeader("Content-Length", String(pdf.length))

  res.setHeader(
    "Content-Disposition",

    `attachment; filename="notice-${notice.noticeNumber.replace(/[^A-Za-z0-9-]+/g, "-")}.pdf"`,
  )

  res.setHeader("Cache-Control", "private, no-store")

  res.send(pdf)
})

/* ── Unclaimed recommendation ────────────────────────────────────────────── */

const unclaimedSchema = z.object({
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
})

router.post(
  "/:id/unclaimed",

  requirePermission("unclaimed:recommend"),

  validate(unclaimedSchema),

  async (req, res) => {
    const user = req.user!

    const body = req.body as z.infer<typeof unclaimedSchema>

    const row = await loadCase(user, idParam(req))

    assertStationOfficer(user, row, ["notice_3", "notices_complete"])

    const { schedule } = await caseNotices(row.c.id, row.c.status)

    if (!schedule.readyToClassify)
      throw new AppError(
        409,

        "NOT_DUE",

        schedule.waitingFor[0] ?? "The vehicle cannot be recommended yet",
      )

    const [open] = await db

      .select({ id: ownershipClaims.id })

      .from(ownershipClaims)

      .where(
        and(
          eq(ownershipClaims.collectionRecordId, row.c.id),

          notInArray(ownershipClaims.status, ["rejected", "withdrawn"]),
        ),
      )

      .limit(1)

    if (open)
      throw new AppError(
        409,

        "CLAIM_OPEN",

        "A claim has been registered for this vehicle",
      )

    const classification = await db.transaction(async (tx) => {
      const moved = await tx

        .update(vehicleCollectionRecords)

        .set({ status: "unclaimed", updatedAt: new Date() })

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

      const [u] = await tx

        .insert(unclaimedClassifications)

        .values({
          collectionRecordId: row.c.id,

          classificationDate: new Date(),

          recommendedBy: user.sub,

          recommendedByName: user.name,

          eligibilityCheckNotes: body.notes || null,

          status: "classified",
        })

        .onConflictDoUpdate({
          target: unclaimedClassifications.collectionRecordId,

          set: {
            classificationDate: new Date(),

            recommendedBy: user.sub,

            recommendedByName: user.name,

            eligibilityCheckNotes: body.notes || null,

            status: "classified",

            revokedAt: null,

            revokedBy: null,

            revocationReason: null,
          },
        })

        .returning()

      return u!
    })

    await logActivity(req, {
      action: "unclaimed.recommend",

      summary: `Recommended ${ref(row)} as unclaimed after three notices`,

      entityType: "vehicle",

      entityId: row.c.id,

      entityRef: ref(row),

      before: { status: row.c.status },

      after: { status: "unclaimed", classification },
    })

    res.status(201).json(classification)
  },
)

export default router
