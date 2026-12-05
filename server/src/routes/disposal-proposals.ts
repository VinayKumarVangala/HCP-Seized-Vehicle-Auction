// Disposal proposals: final report for the CP / DCP and the CP order (docs/FEATv3.md §5.5)

// draft (vehicles proposal_pending) → submitted (report stored) → cp_approved (auction_approved) |

// cp_rejected (vehicles back to their classification)

import { noOpenRequest } from "../lib/public-portal.js"

import { Router } from "express"

import type { Request, RequestHandler } from "express"

import { z } from "zod"

import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  approvalOrders,
  disposalProposals,
  disposalProposalVehicles,
  policeStations,
  storedFiles,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth, type AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can } from "../lib/permissions.js"

import { logActivity, logMany } from "../lib/activity.js"

import { readUpload } from "../lib/files.js"

import { vehicleScope } from "../lib/vehicles.js"

import {
  caseColumns,
  cautionMissing,
  missingProofs,
  proofColumns,
  changed,
  invalid,
  istDay,
  nextNumber,
  proposalReportRows,
  saveGenerated,
  vehicleEntries,
  writeProposalReport,
} from "../lib/auction-stage.js"

const router = Router()

/** Vehicles of a proposal that still lack their certificate / valuation report (v3.7) */
async function proposalMissing(proposalId: string) {
  const rows = await db
    .select({
      caseId: vehicleCollectionRecords.id,
      ref: vehicleCollectionRecords.collectionNumber,
      ...proofColumns,
    })
    .from(disposalProposalVehicles)
    .innerJoin(
      vehicleCollectionRecords,
      eq(disposalProposalVehicles.caseId, vehicleCollectionRecords.id),
    )
    .where(eq(disposalProposalVehicles.proposalId, proposalId))
  return rows.map((r) => ({
    caseId: r.caseId,
    ref: r.ref,
    missing: missingProofs(r),
  }))
}

const acknowledgeSchema = z
  .object({
    acknowledgeMissingProof: z.boolean().optional(),
  })
  .optional()
  .default({})

type Proposal = typeof disposalProposals.$inferSelect

const VIEWERS = new Set(["AuctionAdmin", "AuctionIncharge", "SuperAdmin"])

router.use(requireAuth, ((req, _res, next) => {
  if (VIEWERS.has(req.user!.role)) return next()

  throw new AppError(
    403,

    "FORBIDDEN",

    "You do not have permission for this action",
  )
}) as RequestHandler)

const canManage: RequestHandler = (req, _res, next) => {
  if (can(req.user!.role, "proposal:manage")) return next()

  throw new AppError(
    403,

    "FORBIDDEN",

    "You do not have permission for this action",
  )
}

async function loadProposal(id: string): Promise<Proposal> {
  const [row] = await db

    .select()

    .from(disposalProposals)

    .where(eq(disposalProposals.id, id))

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

function assertStatus(
  p: Proposal,

  allowed: Proposal["status"][],

  what: string,
) {
  if (!allowed.includes(p.status))
    throw new AppError(
      409,

      "WRONG_STAGE",

      `${what} is not possible at this stage of the proposal`,
    )
}

const money = z.coerce.number().min(0).max(100_000_000)

const itemSchema = z.object({ caseId: z.string().uuid(), reservePrice: money })

/* ── List ────────────────────────────────────────────────────────────────── */

const P_ID = sql.raw(`"disposal_proposals"."id"`)

const counts = {
  vehicleCount: sql<number>`(select count(*)::int from disposal_proposal_vehicles x where x.proposal_id = ${P_ID})`,

  roadworthyCount: sql<number>`(select count(*)::int from disposal_proposal_vehicles x where x.proposal_id = ${P_ID} and x.category = 'roadworthy')`,

  scrapCount: sql<number>`(select count(*)::int from disposal_proposal_vehicles x where x.proposal_id = ${P_ID} and x.category = 'scrap')`,

  reserveTotal: sql<string>`(select coalesce(sum(x.reserve_price), 0)::text from disposal_proposal_vehicles x where x.proposal_id = ${P_ID})`,
}

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  status: z

    .enum(["draft", "submitted", "cp_approved", "cp_rejected"])

    .optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const c: SQL[] = []

  if (q.status) c.push(eq(disposalProposals.status, q.status))

  if (q.q) {
    const term = `%${q.q.replace(/[%_\\]/g, "")}%`

    c.push(
      or(
        ilike(disposalProposals.proposalNumber, term),

        ilike(disposalProposals.orderNumber, term),
      )!,
    )
  }

  const where = c.length ? and(...c) : undefined

  const [rows, [count]] = await Promise.all([
    db

      .select({
        id: disposalProposals.id,

        proposalNumber: disposalProposals.proposalNumber,

        status: disposalProposals.status,

        notes: disposalProposals.notes,

        submittedAt: disposalProposals.submittedAt,

        orderNumber: disposalProposals.orderNumber,

        orderDate: disposalProposals.orderDate,

        createdByName: disposalProposals.createdByName,

        createdAt: disposalProposals.createdAt,

        ...counts,
      })

      .from(disposalProposals)

      .where(where)

      .orderBy(desc(disposalProposals.createdAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(disposalProposals)

      .where(where),
  ])

  const total = count?.n ?? 0

  res.json({
    data: rows,

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

/* ── Classified vehicles not yet proposed ────────────────────────────────── */

const eligibleSchema = z.object({
  q: z.string().trim().max(64).optional(),

  category: z.enum(["scrap", "roadworthy"]).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(200).default(50),
})

router.get(
  "/eligible",

  canManage,

  validate(eligibleSchema, "query"),

  async (req, res) => {
    const q = req.query as unknown as z.infer<typeof eligibleSchema>

    const c: SQL[] = [
      q.category
        ? eq(vehicleCollectionRecords.status, q.category)
        : inArray(vehicleCollectionRecords.status, ["scrap", "roadworthy"]),

      noOpenRequest,
    ]

    const scope = vehicleScope(req.user!)

    if (scope) c.push(scope)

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

    const where = and(...c)

    const [rows, [count]] = await Promise.all([
      db

        .select({
          ...caseColumns,

          certificateNumber: sql<string | null>`(select rbv.certificate_number from rto_batch_vehicles rbv where rbv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,

          ...proofColumns,

          lastReserve: sql<string | null>`(select sl.reserve_price::text from sale_lots sl where sl.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} order by sl.created_at desc limit 1)`,
        })

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,

          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,

          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

        .where(where)

        .orderBy(
          asc(vehicleCollectionRecords.status),

          asc(vehicleCollectionRecords.collectionNumber),
        )

        .limit(q.limit)

        .offset((q.page - 1) * q.limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,

          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .where(where),
    ])

    const total = count?.n ?? 0

    res.json({
      data: rows.map((r) => ({ ...r, missing: missingProofs(r) })),

      total,

      page: q.page,

      limit: q.limit,

      totalPages: Math.ceil(total / q.limit),
    })
  },
)

/* ── Detail ──────────────────────────────────────────────────────────────── */

async function proposalDetail(user: AuthUser, p: Proposal) {
  const rows = await db

    .select({
      ...caseColumns,

      category: disposalProposalVehicles.category,

      reservePrice: disposalProposalVehicles.reservePrice,

      certificateNumber: sql<string | null>`(select rbv.certificate_number from rto_batch_vehicles rbv where rbv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,

      ...proofColumns,
    })

    .from(disposalProposalVehicles)

    .innerJoin(
      vehicleCollectionRecords,

      eq(disposalProposalVehicles.caseId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(eq(disposalProposalVehicles.proposalId, p.id))

    .orderBy(
      asc(disposalProposalVehicles.category),

      asc(vehicleCollectionRecords.collectionNumber),
    )

  const manage = can(user.role, "proposal:manage")

  return {
    ...p,

    vehicles: rows.map((r) => ({ ...r, missing: missingProofs(r) })),

    summary: {
      vehicles: rows.length,

      roadworthy: rows.filter((r) => r.category === "roadworthy").length,

      scrap: rows.filter((r) => r.category === "scrap").length,

      reserveTotal: rows.reduce((s, r) => s + Number(r.reservePrice), 0),

      certificateMissing: rows.filter((r) => !r.certificateFileId).length,

      valuationMissing: rows.filter(
        (r) => r.classification === "roadworthy" && !r.valuationFileId,
      ).length,

      proofsMissing: rows.filter((r) => missingProofs(r).length).length,
    },

    actions: {
      edit: manage && p.status === "draft",

      submit: manage && p.status === "draft" && rows.length > 0,

      reopen: manage && p.status === "submitted" && !p.cpOrderId,

      recordOrder: user.role === "AuctionAdmin" && p.status === "submitted",

      delete: manage && p.status === "draft",
    },
  }
}

router.get("/:id", async (req, res) => {
  res.json(await proposalDetail(req.user!, await loadProposal(idParam(req))))
})

/* ── Create / vehicles ───────────────────────────────────────────────────── */

async function addVehicles(
  req: Request,

  p: Proposal,

  items: z.infer<typeof itemSchema>[],
) {
  const byCase = new Map(items.map((i) => [i.caseId, i.reservePrice]))

  const ids = [...byCase.keys()]

  const scope = vehicleScope(req.user!)

  const now = new Date()

  const moved = await db.transaction(async (tx) => {
    const rows = await tx

      .select({
        id: vehicleCollectionRecords.id,

        status: vehicleCollectionRecords.status,

        ref: vehicleCollectionRecords.collectionNumber,
      })

      .from(vehicleCollectionRecords)

      .where(
        and(
          inArray(vehicleCollectionRecords.id, ids),

          inArray(vehicleCollectionRecords.status, ["scrap", "roadworthy"]),

          noOpenRequest,

          scope,
        ),
      )

    if (rows.length !== ids.length)
      throw invalid(
        "items",

        "Some vehicles are not classified, are already in a proposal or have an open online reclaim request",
      )

    for (const r of rows)
      if (r.status === "roadworthy" && !(byCase.get(r.id)! > 0))
        throw invalid(
          "items",

          `Enter a reserve price above zero for roadworthy vehicle ${r.ref}`,
        )

    const done = await tx

      .update(vehicleCollectionRecords)

      .set({ status: "proposal_pending", updatedAt: now })

      .where(
        and(
          inArray(vehicleCollectionRecords.id, ids),

          inArray(vehicleCollectionRecords.status, ["scrap", "roadworthy"]),
        ),
      )

      .returning({
        id: vehicleCollectionRecords.id,

        ref: vehicleCollectionRecords.collectionNumber,
      })

    if (done.length !== rows.length) throw changed()

    await tx.insert(disposalProposalVehicles).values(
      rows.map((r) => ({
        proposalId: p.id,

        caseId: r.id,

        category: r.status,

        reservePrice: String(byCase.get(r.id)!),
      })),
    )

    await tx

      .update(disposalProposals)

      .set({ updatedAt: now })

      .where(eq(disposalProposals.id, p.id))

    return done
  })

  await logActivity(req, {
    action: "proposal.add",

    summary: `Added ${moved.length} vehicle(s) to proposal ${p.proposalNumber}`,

    entityType: "disposal_proposal",

    entityId: p.id,

    entityRef: p.proposalNumber,

    after: { vehicles: moved.map((v) => v.ref) },
  })

  await logMany(
    req,

    vehicleEntries(
      moved,

      "vehicle.proposed",

      `Added to disposal proposal ${p.proposalNumber}`,
    ),
  )
}

/** Takes vehicles out of a draft proposal and returns them to their classification */

async function releaseVehicles(proposalId: string, caseIds: string[] | null) {
  return db.transaction(async (tx) => {
    const removed = await tx

      .delete(disposalProposalVehicles)

      .where(
        and(
          eq(disposalProposalVehicles.proposalId, proposalId),

          caseIds
            ? inArray(disposalProposalVehicles.caseId, caseIds)
            : undefined,
        ),
      )

      .returning({
        caseId: disposalProposalVehicles.caseId,

        category: disposalProposalVehicles.category,
      })

    const out: { id: string, ref: string }[] = []

    for (const cat of ["scrap", "roadworthy"] as const) {
      const ids = removed.filter((r) => r.category === cat).map((r) => r.caseId)

      if (!ids.length) continue

      out.push(
        ...(await tx

          .update(vehicleCollectionRecords)

          .set({ status: cat, updatedAt: new Date() })

          .where(
            and(
              inArray(vehicleCollectionRecords.id, ids),

              eq(vehicleCollectionRecords.status, "proposal_pending"),
            ),
          )

          .returning({
            id: vehicleCollectionRecords.id,

            ref: vehicleCollectionRecords.collectionNumber,
          })),
      )
    }

    return out
  })
}

const createSchema = z.object({
  notes: z.string().trim().max(1000).optional().or(z.literal("")),

  items: z.array(itemSchema).max(500).default([]),
})

router.post("/", canManage, validate(createSchema), async (req, res) => {
  const user = req.user!

  const body = req.body as z.infer<typeof createSchema>

  let p: Proposal | undefined

  for (let attempt = 0; attempt < 5 && !p; attempt++) {
    const proposalNumber = await nextNumber(
      "DP",

      disposalProposals,

      disposalProposals.proposalNumber,
    )

    try {
      ;[p] = await db

        .insert(disposalProposals)

        .values({
          proposalNumber,

          notes: body.notes || null,

          createdBy: user.sub,

          createdByName: user.name,
        })

        .returning()
    } catch (e) {
      if (
        !(typeof e === "object" && e && "code" in e && e.code === "23505") ||
        attempt === 4
      )
        throw e
    }
  }

  await logActivity(req, {
    action: "proposal.create",

    summary: `Created disposal proposal ${p!.proposalNumber}`,

    entityType: "disposal_proposal",

    entityId: p!.id,

    entityRef: p!.proposalNumber,
  })

  if (body.items.length) await addVehicles(req, p!, body.items)

  res.status(201).json(await proposalDetail(user, p!))
})

router.patch(
  "/:id",

  canManage,

  validate(
    z.object({
      notes: z.string().trim().max(1000).optional().or(z.literal("")),
    }),
  ),

  async (req, res) => {
    const p = await loadProposal(idParam(req))

    assertStatus(p, ["draft"], "Editing")

    const { notes } = req.body as { notes?: string }

    const [after] = await db

      .update(disposalProposals)

      .set({ notes: notes || null, updatedAt: new Date() })

      .where(
        and(
          eq(disposalProposals.id, p.id),

          eq(disposalProposals.status, "draft"),
        ),
      )

      .returning()

    if (!after) throw changed()

    await logActivity(req, {
      action: "proposal.edit",

      summary: `Edited proposal ${p.proposalNumber}`,

      entityType: "disposal_proposal",

      entityId: p.id,

      entityRef: p.proposalNumber,

      before: { notes: p.notes },

      after: { notes: after.notes },
    })

    res.json(await proposalDetail(req.user!, after))
  },
)

router.post(
  "/:id/vehicles",

  canManage,

  validate(z.object({ items: z.array(itemSchema).min(1).max(500) })),

  async (req, res) => {
    const p = await loadProposal(idParam(req))

    assertStatus(p, ["draft"], "Adding vehicles")

    await addVehicles(
      req,

      p,

      (req.body as { items: z.infer<typeof itemSchema>[] }).items,
    )

    res.json(await proposalDetail(req.user!, await loadProposal(p.id)))
  },
)

router.patch(
  "/:id/vehicles/:caseId",

  canManage,

  validate(z.object({ reservePrice: money })),

  async (req, res) => {
    const p = await loadProposal(idParam(req))

    assertStatus(p, ["draft"], "Changing the reserve price")

    const caseId = idParam(req, "caseId")

    const { reservePrice } = req.body as { reservePrice: number }

    const [row] = await db

      .select({
        v: disposalProposalVehicles,

        ref: vehicleCollectionRecords.collectionNumber,
      })

      .from(disposalProposalVehicles)

      .innerJoin(
        vehicleCollectionRecords,

        eq(disposalProposalVehicles.caseId, vehicleCollectionRecords.id),
      )

      .where(
        and(
          eq(disposalProposalVehicles.proposalId, p.id),

          eq(disposalProposalVehicles.caseId, caseId),
        ),
      )

      .limit(1)

    if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

    if (row.v.category === "roadworthy" && !(reservePrice > 0))
      throw invalid("reservePrice", "Enter a reserve price above zero")

    await db

      .update(disposalProposalVehicles)

      .set({ reservePrice: String(reservePrice) })

      .where(eq(disposalProposalVehicles.id, row.v.id))

    await logActivity(req, {
      action: "proposal.reserve",

      summary: `Reserve price of ${row.ref} in proposal ${p.proposalNumber} set to ₹${reservePrice.toLocaleString("en-IN")}`,

      entityType: "disposal_proposal",

      entityId: p.id,

      entityRef: p.proposalNumber,

      before: { reservePrice: Number(row.v.reservePrice) },

      after: { reservePrice },
    })

    res.json(await proposalDetail(req.user!, p))
  },
)

router.post(
  "/:id/vehicles/remove",

  canManage,

  validate(z.object({ caseIds: z.array(z.string().uuid()).min(1).max(500) })),

  async (req, res) => {
    const p = await loadProposal(idParam(req))

    assertStatus(p, ["draft"], "Removing vehicles")

    const moved = await releaseVehicles(
      p.id,

      (req.body as { caseIds: string[] }).caseIds,
    )

    await logActivity(req, {
      action: "proposal.remove",

      summary: `Removed ${moved.length} vehicle(s) from proposal ${p.proposalNumber}`,

      entityType: "disposal_proposal",

      entityId: p.id,

      entityRef: p.proposalNumber,
    })

    await logMany(
      req,

      vehicleEntries(
        moved,

        "vehicle.unproposed",

        `Removed from disposal proposal ${p.proposalNumber}`,
      ),
    )

    res.json(await proposalDetail(req.user!, await loadProposal(p.id)))
  },
)

router.delete("/:id", canManage, async (req, res) => {
  const p = await loadProposal(idParam(req))

  assertStatus(p, ["draft"], "Deleting")

  const moved = await releaseVehicles(p.id, null)

  await db

    .delete(disposalProposals)

    .where(
      and(
        eq(disposalProposals.id, p.id),

        eq(disposalProposals.status, "draft"),
      ),
    )

  await logActivity(req, {
    action: "proposal.delete",

    summary: `Deleted draft proposal ${p.proposalNumber}; ${moved.length} vehicle(s) returned to their classification`,

    entityType: "disposal_proposal",

    entityId: p.id,

    entityRef: p.proposalNumber,
  })

  res.status(204).end()
})

/* ── Final report ────────────────────────────────────────────────────────── */

const MIME = {
  pdf: "application/pdf",

  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const

router.get(
  "/:id/report",

  validate(
    z.object({ format: z.enum(["pdf", "xlsx"]).default("pdf") }),

    "query",
  ),

  async (req, res) => {
    const user = req.user!

    const { format } = req.query as unknown as { format: "pdf" | "xlsx" }

    const p = await loadProposal(idParam(req))

    const stored = format === "pdf" ? p.reportPdfFileId : p.reportXlsxFileId

    let data: Buffer

    let name: string

    if (stored) {
      const [file] = await db

        .select()

        .from(storedFiles)

        .where(eq(storedFiles.id, stored))

        .limit(1)

      if (!file) throw new AppError(404, "NOT_FOUND", "Record not found")

      data = await readUpload(file.storageKey)

      name = file.fileName
    } else {
      data = await writeProposalReport(
        p,

        await proposalReportRows(p.id),

        format,

        user.name,

        true,
      )

      name = `${p.proposalNumber.replace(/\//g, "-")}-preview.${format}`
    }

    res.setHeader("Content-Type", MIME[format])

    res.setHeader("Content-Length", String(data.length))

    res.setHeader("Content-Disposition", `attachment; filename="${name}"`)

    res.setHeader("Cache-Control", "private, no-store")

    res.send(data)
  },
)

router.post(
  "/:id/submit",
  canManage,
  validate(acknowledgeSchema),
  async (req, res) => {
    const user = req.user!

    const p = await loadProposal(idParam(req))

    assertStatus(p, ["draft"], "Submitting")

    const { acknowledgeMissingProof } =
      req.body as z.infer<typeof acknowledgeSchema>

    const rows = await proposalReportRows(p.id)

    if (!rows.length)
      throw new AppError(
        409,

        "EMPTY_PROPOSAL",

        "Add at least one vehicle before submitting",
      )

    cautionMissing(
      await proposalMissing(p.id),
      acknowledgeMissingProof,
      "submit the proposal",
    )

    const base = p.proposalNumber.replace(/\//g, "-")

    const ids = { pdf: "", xlsx: "" }

    for (const format of ["pdf", "xlsx"] as const)
      ids[format] = await saveGenerated(
        await writeProposalReport(p, rows, format, user.name, false),

        format,

        `${base}.${format}`,

        "auction_export",

        user,
      )

    const now = new Date()

    const [after] = await db

      .update(disposalProposals)

      .set({
        status: "submitted",

        submittedAt: now,

        submittedByName: user.name,

        reportPdfFileId: ids.pdf,

        reportXlsxFileId: ids.xlsx,

        updatedAt: now,
      })

      .where(
        and(
          eq(disposalProposals.id, p.id),

          eq(disposalProposals.status, "draft"),
        ),
      )

      .returning()

    if (!after) throw changed()

    await logActivity(req, {
      action: "proposal.submit",

      summary: `Submitted proposal ${p.proposalNumber} (${rows.length} vehicles) for the CP's approval`,

      entityType: "disposal_proposal",

      entityId: p.id,

      entityRef: p.proposalNumber,

      after: {
        vehicles: rows.length,

        reportPdfFileId: ids.pdf,

        reportXlsxFileId: ids.xlsx,
      },
    })

    res.json(await proposalDetail(user, after))
  },
)

router.post("/:id/reopen", canManage, async (req, res) => {
  const p = await loadProposal(idParam(req))

  assertStatus(p, ["submitted"], "Reopening")

  const [after] = await db

    .update(disposalProposals)

    .set({
      status: "draft",

      submittedAt: null,

      submittedByName: null,

      reportPdfFileId: null,

      reportXlsxFileId: null,

      updatedAt: new Date(),
    })

    .where(
      and(
        eq(disposalProposals.id, p.id),

        eq(disposalProposals.status, "submitted"),
      ),
    )

    .returning()

  if (!after) throw changed()

  await logActivity(req, {
    action: "proposal.reopen",

    summary: `Reopened proposal ${p.proposalNumber}; the submitted report is withdrawn`,

    entityType: "disposal_proposal",

    entityId: p.id,

    entityRef: p.proposalNumber,
  })

  res.json(await proposalDetail(req.user!, after))
})

/* ── CP order ────────────────────────────────────────────────────────────── */

router.post(
  "/:id/cp-order",

  canManage,

  validate(
    z.object({
      approvalOrderId: z.string().uuid(),
      acknowledgeMissingProof: z.boolean().optional(),
    }),
  ),

  async (req, res) => {
    const user = req.user!

    if (user.role !== "AuctionAdmin")
      throw new AppError(
        403,

        "FORBIDDEN",

        "Only the Auction Admin can record the CP order",
      )

    const p = await loadProposal(idParam(req))

    assertStatus(p, ["submitted"], "Recording the CP order")

    const { approvalOrderId, acknowledgeMissingProof } = req.body as {
      approvalOrderId: string
      acknowledgeMissingProof?: boolean
    }

    const [order] = await db

      .select()

      .from(approvalOrders)

      .where(
        and(
          eq(approvalOrders.id, approvalOrderId),

          eq(approvalOrders.side, "auction"),
        ),
      )

      .limit(1)

    if (!order)
      throw invalid(
        "approvalOrderId",

        "Choose an order from the auction register",
      )

    if (order.outcome !== "approved" && order.outcome !== "rejected")
      throw invalid(
        "approvalOrderId",

        "The order must approve or reject the proposal",
      )

    if (order.linkedId && order.linkedId !== p.id)
      throw invalid("approvalOrderId", "This order is linked to another record")

    const [used] = await db

      .select({ id: disposalProposals.id })

      .from(disposalProposals)

      .where(eq(disposalProposals.cpOrderId, order.id))

      .limit(1)

    if (used)
      throw invalid(
        "approvalOrderId",

        "This order already decided another proposal",
      )

    const submitted = istDay(p.submittedAt)

    if (submitted && order.orderDate < submitted)
      throw invalid(
        "approvalOrderId",

        "The order is dated before the proposal was submitted",
      )

    const approved = order.outcome === "approved"

    if (approved)
      cautionMissing(
        await proposalMissing(p.id),
        acknowledgeMissingProof,
        "apply the CP order",
      )
    const now = new Date()

    const moved = await db.transaction(async (tx) => {
      const [locked] = await tx

        .update(disposalProposals)

        .set({
          status: approved ? "cp_approved" : "cp_rejected",

          cpOrderId: order.id,

          orderNumber: order.referenceNo,

          orderDate: order.orderDate,

          updatedAt: now,
        })

        .where(
          and(
            eq(disposalProposals.id, p.id),

            eq(disposalProposals.status, "submitted"),
          ),
        )

        .returning({ id: disposalProposals.id })

      if (!locked) throw changed()

      const members = await tx

        .select({
          caseId: disposalProposalVehicles.caseId,

          category: disposalProposalVehicles.category,
        })

        .from(disposalProposalVehicles)

        .where(eq(disposalProposalVehicles.proposalId, p.id))

      const out: { id: string, ref: string }[] = []

      for (const cat of ["scrap", "roadworthy"] as const) {
        const ids = members

          .filter((m) => m.category === cat)

          .map((m) => m.caseId)

        if (!ids.length) continue

        out.push(
          ...(await tx

            .update(vehicleCollectionRecords)

            .set({
              status: approved ? "auction_approved" : cat,

              updatedAt: now,
            })

            .where(
              and(
                inArray(vehicleCollectionRecords.id, ids),

                eq(vehicleCollectionRecords.status, "proposal_pending"),
              ),
            )

            .returning({
              id: vehicleCollectionRecords.id,

              ref: vehicleCollectionRecords.collectionNumber,
            })),
        )
      }

      return out
    })

    if (!order.linkedId)
      await db

        .update(approvalOrders)

        .set({
          linkedType: "disposal_proposal",

          linkedId: p.id,

          updatedAt: now,
        })

        .where(eq(approvalOrders.id, order.id))

    await logActivity(req, {
      action: "proposal.cp-order",

      summary: `CP order ${order.referenceNo} ${
        approved ? "approved" : "rejected"
      } proposal ${p.proposalNumber}`,

      entityType: "disposal_proposal",

      entityId: p.id,

      entityRef: p.proposalNumber,

      approvalOrderId: order.id,
    })

    await logMany(
      req,

      vehicleEntries(
        moved,

        approved ? "vehicle.disposal-approved" : "vehicle.disposal-rejected",

        approved
          ? `Disposal approved by CP order ${order.referenceNo} (proposal ${p.proposalNumber})`
          : `Proposal ${p.proposalNumber} rejected by CP order ${order.referenceNo}; back to its classification`,

        { approvalOrderId: order.id },
      ),
    )

    res.json(await proposalDetail(user, await loadProposal(p.id)))
  },
)

export default router
