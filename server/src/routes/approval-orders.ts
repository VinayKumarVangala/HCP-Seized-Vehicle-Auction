// Uploaded files and offline approval orders (docs/FEATv3.md §7.4, §7.5)

import { Router, raw } from "express"

import type { Request } from "express"

import { z } from "zod"

import { and, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  approvalOrders,
  storedFiles,
  vehicleCollectionRecords,
  vehicleDocuments,
} from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can, requirePermission, type Permission } from "../lib/permissions.js"

import { vehicleScope } from "../lib/vehicles.js"

import { logActivity } from "../lib/activity.js"

import {
  MAX_UPLOAD_BYTES,
  cleanFileName,
  readUpload,
  storeUpload,
} from "../lib/files.js"

type Side = "police" | "auction"

// Which register the user works in. Super Admin reads both; other roles have no register yet.

function sideOf(req: Request): Side | null {
  if (req.user!.role === "PoliceAdmin") return "police"

  if (req.user!.role === "AuctionAdmin") return "auction"

  return null
}

function viewScope(req: Request): SQL | undefined {
  if (req.user!.role === "SuperAdmin") return undefined

  const side = sideOf(req)

  if (!side)
    throw new AppError(
      403,

      "FORBIDDEN",

      "You do not have permission for this action",
    )

  return eq(approvalOrders.side, side)
}

/* ── Files ───────────────────────────────────────────────────────────────── */

export const filesRouter = Router()

// Each upload purpose needs the permission of the action that will use the file

const UPLOAD_PURPOSES: Record<string, Permission[]> = {
  approval_order: ["approval-order:record"],

  // RTO certificates, payment receipts, handover and scrap disposal certificates (v3.5)

  auction_document: [
    "rto-batch:manage",

    "rto:classify",

    "payment:record",

    "handover:record",
  ],

  vehicle_document: [
    "vehicle:create",

    "vehicle:edit",

    "tgpau:record",

    "notice:record-service",

    "claim:register",

    "claim:verify-documents",

    "claim:handover",
  ],
}

function uploadPurpose(req: Request): string {
  const purpose =
    typeof req.query.purpose === "string" ? req.query.purpose : "approval_order"

  const perms = UPLOAD_PURPOSES[purpose]

  if (!perms)
    throw new AppError(400, "VALIDATION_ERROR", "Unknown upload purpose")

  if (!perms.some((p) => can(req.user!.role, p))) {
    throw new AppError(
      403,

      "FORBIDDEN",

      "You do not have permission for this action",
    )
  }

  return purpose
}

filesRouter.post(
  "/",

  requireAuth,

  (req, _res, next) => {
    uploadPurpose(req)

    next()
  },

  raw({ type: () => true, limit: MAX_UPLOAD_BYTES }),

  async (req, res) => {
    const purpose = uploadPurpose(req)

    const body = req.body as unknown

    if (!Buffer.isBuffer(body))
      throw new AppError(400, "EMPTY_FILE", "Send the file as the request body")

    const stored = await storeUpload(body)

    const header = req.get("X-File-Name") ?? "upload"

    let name = header

    try {
      name = decodeURIComponent(header)
    } catch {
      // keep the raw header value
    }

    const [row] = await db

      .insert(storedFiles)

      .values({
        fileName: cleanFileName(name, stored.kind.ext),

        storageKey: stored.key,

        mimeType: stored.kind.mime,

        size: stored.data.length,

        sha256: stored.sha256,

        purpose,

        uploadedBy: req.user!.sub,

        uploadedByName: req.user!.name,
      })

      .returning()

    res.status(201).json({
      id: row!.id,

      fileName: row!.fileName,

      mimeType: row!.mimeType,

      size: row!.size,

      uploadedAt: row!.uploadedAt,
    })
  },
)

filesRouter.get("/:id", requireAuth, async (req, res) => {
  const id = idParam(req)

  const [file] = await db

    .select()

    .from(storedFiles)

    .where(eq(storedFiles.id, id))

    .limit(1)

  if (!file) throw new AppError(404, "NOT_FOUND", "Record not found")

  let allowed =
    file.uploadedBy === req.user!.sub || req.user!.role === "SuperAdmin"

  if (!allowed) {
    const side = sideOf(req)

    if (side) {
      const [order] = await db

        .select({ id: approvalOrders.id })

        .from(approvalOrders)

        .where(
          and(eq(approvalOrders.fileId, id), eq(approvalOrders.side, side)),
        )

        .limit(1)

      allowed = Boolean(order)
    }
  }

  if (
    !allowed &&
    (file.purpose === "auction_document" || file.purpose === "auction_export")
  ) {
    // Auction-stage documents and generated letters / reports: the auction side

    allowed = ["AuctionAdmin", "AuctionIncharge", "RTOInspector"].includes(
      req.user!.role,
    )
  }

  if (!allowed) {
    // Vehicle photos and documents: anyone who can see the vehicle

    const [doc] = await db

      .select({ caseId: vehicleDocuments.collectionRecordId })

      .from(vehicleDocuments)

      .where(eq(vehicleDocuments.fileId, id))

      .limit(1)

    if (doc) {
      const scope = vehicleScope(req.user!)

      const [visible] = await db

        .select({ id: vehicleCollectionRecords.id })

        .from(vehicleCollectionRecords)

        .where(
          scope
            ? and(eq(vehicleCollectionRecords.id, doc.caseId), scope)
            : eq(vehicleCollectionRecords.id, doc.caseId),
        )

        .limit(1)

      allowed = Boolean(visible) && can(req.user!.role, "vehicle:view")
    }
  }

  if (!allowed) throw new AppError(404, "NOT_FOUND", "Record not found")

  const data = await readUpload(file.storageKey)

  res.setHeader("Content-Type", file.mimeType)

  res.setHeader("Content-Length", String(data.length))

  res.setHeader(
    "Content-Disposition",

    `attachment; filename="${file.fileName.replace(/"/g, "")}"`,
  )

  res.setHeader("Cache-Control", "private, no-store")

  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox")

  res.send(data)
})

/* ── Approval orders ─────────────────────────────────────────────────────── */

export const ORDER_TYPES = [
  "dcp_approval",

  "proclamation",

  "committee_proceeding",

  "sale_confirmation",

  "court_order",

  "other",
] as const

export const ORDER_OUTCOMES = [
  "approved",

  "partially_approved",

  "rejected",

  "noted",
] as const

const LINKED_TYPES = [
  "vehicle",

  "proclamation_batch",

  "rto_batch",

  "disposal_proposal",

  "auction_event",

  "auction_lot",

  "ownership_claim",

  "import_job",

  "other",
] as const

export const approvalOrdersRouter = Router()

approvalOrdersRouter.use(requireAuth)

const columns = {
  id: approvalOrders.id,

  orderType: approvalOrders.orderType,

  referenceNo: approvalOrders.referenceNo,

  orderDate: approvalOrders.orderDate,

  authority: approvalOrders.authority,

  outcome: approvalOrders.outcome,

  remarks: approvalOrders.remarks,

  linkedType: approvalOrders.linkedType,

  linkedId: approvalOrders.linkedId,

  side: approvalOrders.side,

  recordedBy: approvalOrders.recordedBy,

  recordedByName: approvalOrders.recordedByName,

  recordedByRole: approvalOrders.recordedByRole,

  createdAt: approvalOrders.createdAt,

  updatedAt: approvalOrders.updatedAt,

  file: {
    id: storedFiles.id,

    fileName: storedFiles.fileName,

    mimeType: storedFiles.mimeType,

    size: storedFiles.size,
  },
}

function orderQuery() {
  return db

    .select(columns)

    .from(approvalOrders)

    .innerJoin(storedFiles, eq(approvalOrders.fileId, storedFiles.id))
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

const listSchema = z.object({
  q: z.string().trim().max(64).optional(),

  orderType: z.enum(ORDER_TYPES).optional(),

  outcome: z.enum(ORDER_OUTCOMES).optional(),

  linkedType: z.enum(LINKED_TYPES).optional(),

  linkedId: z.string().max(64).optional(),

  from: isoDate.optional(),

  to: isoDate.optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

approvalOrdersRouter.get(
  "/",

  validate(listSchema, "query"),

  async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listSchema>

    const conditions: SQL[] = []

    const scope = viewScope(req)

    if (scope) conditions.push(scope)

    if (q.orderType) conditions.push(eq(approvalOrders.orderType, q.orderType))

    if (q.outcome) conditions.push(eq(approvalOrders.outcome, q.outcome))

    if (q.linkedType)
      conditions.push(eq(approvalOrders.linkedType, q.linkedType))

    if (q.linkedId) conditions.push(eq(approvalOrders.linkedId, q.linkedId))

    if (q.from) conditions.push(gte(approvalOrders.orderDate, q.from))

    if (q.to) conditions.push(lte(approvalOrders.orderDate, q.to))

    if (q.q) {
      const term = `%${q.q.replace(/[%_]/g, "")}%`

      conditions.push(
        or(
          ilike(approvalOrders.referenceNo, term),

          ilike(approvalOrders.authority, term),

          ilike(approvalOrders.remarks, term),
        )!,
      )
    }

    const where = conditions.length ? and(...conditions) : undefined

    const [rows, [count]] = await Promise.all([
      orderQuery()

        .where(where)

        .orderBy(desc(approvalOrders.orderDate), desc(approvalOrders.createdAt))

        .limit(q.limit)

        .offset((q.page - 1) * q.limit),

      db

        .select({ total: sql<number>`count(*)::int` })

        .from(approvalOrders)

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
  },
)

async function loadOrder(req: Request, id: string) {
  const scope = viewScope(req)

  const [row] = await orderQuery()

    .where(
      scope ? and(eq(approvalOrders.id, id), scope) : eq(approvalOrders.id, id),
    )

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

approvalOrdersRouter.get("/:id", async (req, res) => {
  res.json(await loadOrder(req, idParam(req)))
})

const orderSchema = z.object({
  orderType: z.enum(ORDER_TYPES),

  referenceNo: z.string().trim().min(2).max(80),

  orderDate: isoDate,

  authority: z.string().trim().min(2).max(120),

  outcome: z.enum(ORDER_OUTCOMES),

  remarks: z.string().trim().max(1000).optional().or(z.literal("")),

  fileId: z.string().uuid(),

  linkedType: z.enum(LINKED_TYPES).nullable().optional(),

  linkedId: z.string().trim().max(64).nullable().optional(),
})

function checkDate(orderDate: string) {
  const d = new Date(`${orderDate}T00:00:00Z`)

  if (
    Number.isNaN(d.getTime()) ||
    d.getTime() > Date.now() + 24 * 60 * 60 * 1000
  ) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      orderDate: ["Enter a valid date that is not in the future"],
    })
  }
}

// The scanned order must be a file this user uploaded and that is not already attached elsewhere

async function assertFileUsable(
  req: Request,

  fileId: string,

  exceptOrderId?: string,
) {
  const [file] = await db

    .select()

    .from(storedFiles)

    .where(eq(storedFiles.id, fileId))

    .limit(1)

  if (!file || file.uploadedBy !== req.user!.sub) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      fileId: ["Upload the scanned order again"],
    })
  }

  const [used] = await db

    .select({ id: approvalOrders.id })

    .from(approvalOrders)

    .where(eq(approvalOrders.fileId, fileId))

    .limit(1)

  if (used && used.id !== exceptOrderId) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      fileId: ["This file is attached to another order"],
    })
  }
}

approvalOrdersRouter.post(
  "/",

  requirePermission("approval-order:record"),

  validate(orderSchema),

  async (req, res) => {
    const body = req.body as z.infer<typeof orderSchema>

    const side = sideOf(req)

    if (!side)
      throw new AppError(
        403,

        "FORBIDDEN",

        "You do not have permission for this action",
      )

    checkDate(body.orderDate)

    await assertFileUsable(req, body.fileId)

    const [created] = await db

      .insert(approvalOrders)

      .values({
        orderType: body.orderType,

        referenceNo: body.referenceNo,

        orderDate: body.orderDate,

        authority: body.authority,

        outcome: body.outcome,

        remarks: body.remarks || null,

        fileId: body.fileId,

        linkedType: body.linkedType ?? null,

        linkedId: body.linkedId || null,

        side,

        recordedBy: req.user!.sub,

        recordedByName: req.user!.name,

        recordedByRole: req.user!.role,
      })

      .returning({ id: approvalOrders.id })

    const row = await loadOrder(req, created!.id)

    await logActivity(req, {
      action: "approval_order.create",

      summary: `Recorded order ${body.referenceNo} dated ${body.orderDate} (${body.outcome.replace("_", " ")})`,

      entityType: "approval_order",

      entityId: created!.id,

      entityRef: body.referenceNo,

      after: row,

      approvalOrderId: created!.id,
    })

    res.status(201).json(row)
  },
)

approvalOrdersRouter.patch(
  "/:id",

  requirePermission("approval-order:record"),

  validate(orderSchema.partial()),

  async (req, res) => {
    const id = idParam(req)

    const before = await loadOrder(req, id)

    if (before.side !== sideOf(req))
      throw new AppError(404, "NOT_FOUND", "Record not found")

    const body = req.body as Partial<z.infer<typeof orderSchema>>

    if (body.orderDate) checkDate(body.orderDate)

    if (body.fileId && body.fileId !== before.file.id)
      await assertFileUsable(req, body.fileId, id)

    await db

      .update(approvalOrders)

      .set({
        ...(body.orderType !== undefined && { orderType: body.orderType }),

        ...(body.referenceNo !== undefined && {
          referenceNo: body.referenceNo,
        }),

        ...(body.orderDate !== undefined && { orderDate: body.orderDate }),

        ...(body.authority !== undefined && { authority: body.authority }),

        ...(body.outcome !== undefined && { outcome: body.outcome }),

        ...(body.remarks !== undefined && { remarks: body.remarks || null }),

        ...(body.fileId !== undefined && { fileId: body.fileId }),

        ...(body.linkedType !== undefined && { linkedType: body.linkedType }),

        ...(body.linkedId !== undefined && { linkedId: body.linkedId || null }),

        updatedAt: new Date(),
      })

      .where(eq(approvalOrders.id, id))

    const after = await loadOrder(req, id)

    await logActivity(req, {
      action: "approval_order.update",

      summary: `Updated order ${after.referenceNo}`,

      entityType: "approval_order",

      entityId: id,

      entityRef: after.referenceNo,

      before,

      after,

      approvalOrderId: id,
    })

    res.json(after)
  },
)

/** Reused by the export builder */

export { viewScope as approvalOrderScope }
