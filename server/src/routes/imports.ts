// Bulk import jobs (docs/FEATv3.md §7.3): template → preview → edit rows → apply → rollback

import { Router } from "express"

import type { Request } from "express"

import { z } from "zod"

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"

import { db } from "../db/index.js"

import { importJobs, importJobRows } from "../db/schema/index.js"

import type { ImportMessage } from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { can } from "../lib/permissions.js"

import { logActivity } from "../lib/activity.js"

import { parseCsv, toCsv } from "../lib/csv.js"

import {
  IMPORT_TYPES,
  MAX_IMPORT_ROWS,
  exampleRow,
  validateRow,
  type ImportType,
  type PreparedImport,
} from "../lib/imports.js"

const router = Router()

router.use(requireAuth)

const ROLLBACK_WINDOW_MS = 24 * 60 * 60 * 1000

// A rule the service layer enforced (duplicate, wrong stage…) is worth showing on the row

function rowErrors(e: unknown): ImportMessage[] {
  if (e instanceof AppError && e.statusCode < 500) {
    const details = e.details ?? {}

    const fields = Object.entries(details).flatMap(([k, msgs]) =>
      msgs.map((m) => ({
        field: k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`),

        level: "error" as const,

        message: m,
      })),
    )

    return fields.length
      ? fields
      : [{ field: null, level: "error", message: e.message }]
  }

  return [
    {
      field: null,

      level: "error",

      message: "Could not save this row. Check the values and try again.",
    },
  ]
}

function importType(req: Request, name: string | undefined): ImportType {
  const type = name ? IMPORT_TYPES[name] : undefined

  if (!type) throw new AppError(404, "NOT_FOUND", "Unknown import type")

  if (!can(req.user!.role, type.permission))
    throw new AppError(
      403,

      "FORBIDDEN",

      "You do not have permission for this import",
    )

  return type
}

function typeView(t: ImportType) {
  return {
    type: t.type,

    label: t.label,

    description: t.description,

    entityType: t.entityType,

    columns: t.columns,
  }
}

router.get("/types", (req, res) => {
  res.json(
    Object.values(IMPORT_TYPES)

      .filter((t) => can(req.user!.role, t.permission))

      .map(typeView),
  )
})

router.get("/:type/template", async (req, res) => {
  const type = importType(req, String(req.params.type))

  const header = type.columns.map((c) => c.key)

  // Some types pre-fill the template with the user's own records (e.g. an RTO batch's vehicles)

  const prefilled = type.prefill ? await type.prefill(req) : null

  const body = prefilled?.length
    ? prefilled.map((r) => header.map((k) => r[k] ?? ""))
    : [header.map((k) => exampleRow(type)[k] ?? "")]

  const notes = [
    [
      prefilled?.length
        ? "# Instructions: keep the first line as it is. Fill in the rows below and delete rows you are not importing. Lines starting with # are ignored."
        : "# Instructions: keep the first line as it is. Replace the example row with your data. Lines starting with # are ignored.",
    ],

    ...type.columns.map((c) => [
      `# ${c.key} — ${c.label}${c.required ? " (required)" : ""}: ${c.help}${
        c.options ? ` Allowed: ${c.options.join(" / ")}.` : ""
      }`,
    ]),
  ]

  res.setHeader("Content-Type", "text/csv; charset=utf-8")

  res.setHeader(
    "Content-Disposition",

    `attachment; filename="svams-${type.type}-template.csv"`,
  )

  res.send(toCsv([header, ...body, ...notes]))
})

/* ── Validation of a whole job ───────────────────────────────────────────── */

type RowRecord = typeof importJobRows.$inferSelect

const OPEN = new Set(["ready", "warning", "error"])

// Re-checks every row that has not been applied yet, including duplicates inside the file

async function revalidate(
  type: ImportType,

  prepared: PreparedImport,

  rows: RowRecord[],
) {
  const seen = new Map<string, number>()

  for (const r of rows) {
    if (OPEN.has(r.status)) continue

    for (const col of type.uniqueColumns) {
      const v = r.data[col]

      if (v) seen.set(`${col}|${v.toLowerCase()}`, r.rowNo)
    }
  }

  const updates: { id: string, status: string, messages: ImportMessage[] }[] = []

  for (const r of rows) {
    if (!OPEN.has(r.status)) continue

    const result = validateRow(type, prepared, r.data)

    for (const col of type.uniqueColumns) {
      const v = r.data[col]

      if (!v) continue

      const key = `${col}|${v.toLowerCase()}`

      const first = seen.get(key)

      if (first !== undefined && first !== r.rowNo) {
        result.messages.push({
          field: col,

          level: "error",

          message: `Same value as row ${first}`,
        })

        result.status = "error"
      } else seen.set(key, r.rowNo)
    }

    if (
      result.status !== r.status ||
      JSON.stringify(result.messages) !== JSON.stringify(r.messages)
    ) {
      updates.push({
        id: r.id,

        status: result.status,

        messages: result.messages,
      })
    }

    r.status = result.status

    r.messages = result.messages
  }

  for (const u of updates) {
    await db

      .update(importJobRows)

      .set({ status: u.status, messages: u.messages })

      .where(eq(importJobRows.id, u.id))
  }
}

function counts(rows: RowRecord[]) {
  const c = { ready: 0, warning: 0, error: 0, applied: 0, rolled_back: 0 }

  for (const r of rows) {
    if (r.status in c) c[(r.status as keyof typeof c)]++
  }

  return c
}

async function loadJob(req: Request, id: string) {
  const [job] = await db

    .select()

    .from(importJobs)

    .where(eq(importJobs.id, id))

    .limit(1)

  // Jobs are visible to their creator; Super Admin sees all

  if (
    !job ||
    (job.createdBy !== req.user!.sub && req.user!.role !== "SuperAdmin")
  ) {
    throw new AppError(404, "NOT_FOUND", "Record not found")
  }

  return job
}

async function jobRows(jobId: string) {
  return db

    .select()

    .from(importJobRows)

    .where(eq(importJobRows.jobId, jobId))

    .orderBy(asc(importJobRows.rowNo))
}

function jobView(job: typeof importJobs.$inferSelect, rows: RowRecord[]) {
  const type = IMPORT_TYPES[job.type]

  const rollbackUntil = job.firstAppliedAt
    ? new Date(job.firstAppliedAt.getTime() + ROLLBACK_WINDOW_MS)
    : null

  return {
    ...job,

    typeLabel: type?.label ?? job.type,

    entityType: type?.entityType ?? null,

    columns: type?.columns ?? [],

    counts: counts(rows),

    rollbackUntil,

    canRollback:
      job.status !== "rolled_back" &&
      rows.some((r) => r.status === "applied") &&
      rollbackUntil !== null &&
      rollbackUntil > new Date(),

    rows: rows.map((r) => ({
      rowNo: r.rowNo,

      data: r.data,

      status: r.status,

      messages: r.messages,

      entityId: r.entityId,

      entityRef: r.entityRef,

      appliedAt: r.appliedAt,
    })),
  }
}

/* ── Preview (upload) ────────────────────────────────────────────────────── */

const previewSchema = z.object({
  fileName: z.string().trim().min(1).max(200),

  content: z.string().min(1).max(4_000_000),
})

router.post("/:type/preview", validate(previewSchema), async (req, res) => {
  const type = importType(req, String(req.params.type))

  const body = req.body as z.infer<typeof previewSchema>

  if (!/\.csv$/i.test(body.fileName))
    throw new AppError(
      400,

      "INVALID_FILE",

      "Upload a .csv file made from the template",
    )

  const all = parseCsv(body.content)

  const lines = all.filter(
    (r) =>
      r.some((c) => c.trim() !== "") && !(r[0] ?? "").trim().startsWith("#"),
  )

  const [header, ...data] = lines

  if (!header)
    throw new AppError(400, "EMPTY_FILE", "The file has no header row")

  const keys = header.map((h) =>
    h.trim()

      .toLowerCase()

      .replace(/[\s-]+/g, "_"),
  )

  const missing = type.columns

    .filter((c) => !keys.includes(c.key))

    .map((c) => c.key)

  if (missing.length) {
    throw new AppError(
      400,

      "BAD_HEADER",

      `Missing columns: ${missing.join(", ")}. Download the template and keep its first line.`,
    )
  }

  if (!data.length)
    throw new AppError(400, "EMPTY_FILE", "The file has no data rows")

  if (data.length > MAX_IMPORT_ROWS) {
    throw new AppError(
      400,

      "TOO_MANY_ROWS",

      `At most ${MAX_IMPORT_ROWS} rows per file. Split the file and import in parts.`,
    )
  }

  const prepared = await type.prepare(req)

  const known = new Set(type.columns.map((c) => c.key))

  const [job] = await db

    .insert(importJobs)

    .values({
      type: type.type,

      fileName: body.fileName.replace(/[^\w.\- ]/g, "_"),

      totalRows: data.length,

      createdBy: req.user!.sub,

      createdByName: req.user!.name,

      createdByRole: req.user!.role,
    })

    .returning()

  const rowValues = data.map((cells, i) => {
    const raw: Record<string, string> = {}

    keys.forEach((k, idx) => {
      if (known.has(k)) raw[k] = (cells[idx] ?? "").trim()
    })

    return {
      jobId: job!.id,

      rowNo: i + 1,

      data: prepared.normalize(raw),

      status: "ready",

      messages: [] as ImportMessage[],
    }
  })

  for (let i = 0; i < rowValues.length; i += 500) {
    await db.insert(importJobRows).values(rowValues.slice(i, i + 500))
  }

  const rows = await jobRows(job!.id)

  await revalidate(type, prepared, rows)

  const c = counts(rows)

  await logActivity(req, {
    action: "import.preview",

    summary: `Uploaded ${type.label.toLowerCase()} file ${job!.fileName}: ${data.length} rows (${c.error} with errors)`,

    entityType: "import_job",

    entityId: job!.id,

    entityRef: job!.fileName,

    importJobId: job!.id,
  })

  res.status(201).json(jobView(job!, rows))
})

/* ── Jobs ────────────────────────────────────────────────────────────────── */

const listSchema = z.object({
  type: z.string().max(32).optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(100).default(25),
})

router.get("/jobs", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const conditions = []

  if (req.user!.role !== "SuperAdmin")
    conditions.push(eq(importJobs.createdBy, req.user!.sub))

  if (q.type) conditions.push(eq(importJobs.type, q.type))

  const where = conditions.length ? and(...conditions) : undefined

  const [rows, [count]] = await Promise.all([
    db

      .select()

      .from(importJobs)

      .where(where)

      .orderBy(desc(importJobs.createdAt))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db

      .select({ total: sql<number>`count(*)::int` })

      .from(importJobs)

      .where(where),
  ])

  const total = count?.total ?? 0

  res.json({
    data: rows.map((j) => ({
      ...j,

      typeLabel: IMPORT_TYPES[j.type]?.label ?? j.type,
    })),

    total,

    page: q.page,

    limit: q.limit,

    totalPages: Math.ceil(total / q.limit),
  })
})

router.get("/jobs/:id", async (req, res) => {
  const job = await loadJob(req, idParam(req))

  res.json(jobView(job, await jobRows(job.id)))
})

const rowSchema = z.object({
  data: z.record(z.string().max(32), z.string().max(400)),
})

// Edit one row before it is applied ("Save & Next" in the import flow)

router.put("/jobs/:id/rows/:rowNo", validate(rowSchema), async (req, res) => {
  const job = await loadJob(req, idParam(req))

  const type = importType(req, job.type)

  if (job.status === "rolled_back" || job.status === "cancelled")
    throw new AppError(409, "JOB_CLOSED", "This import is closed")

  const rowNo = Number(req.params.rowNo)

  const rows = await jobRows(job.id)

  const row = rows.find((r) => r.rowNo === rowNo)

  if (!row) throw new AppError(404, "NOT_FOUND", "Row not found")

  if (!OPEN.has(row.status))
    throw new AppError(
      409,

      "ROW_APPLIED",

      "This row has already been imported. Edit the record itself instead.",
    )

  const prepared = await type.prepare(req)

  const body = req.body as z.infer<typeof rowSchema>

  const raw: Record<string, string> = {}

  for (const c of type.columns) raw[c.key] = (body.data[c.key] ?? "").trim()

  const before = row.data

  row.data = prepared.normalize(raw)

  await db

    .update(importJobRows)

    .set({ data: row.data })

    .where(eq(importJobRows.id, row.id))

  await revalidate(type, prepared, rows)

  await logActivity(req, {
    action: "import.row.edit",

    summary: `Edited row ${rowNo} of ${job.fileName}`,

    entityType: "import_job",

    entityId: job.id,

    entityRef: job.fileName,

    before,

    after: row.data,

    importJobId: job.id,
  })

  res.json(jobView(job, rows))
})

const applySchema = z.object({
  includeWarnings: z.boolean().default(true),

  rowNos: z.array(z.number().int().min(1)).max(MAX_IMPORT_ROWS).optional(),
})

router.post("/jobs/:id/apply", validate(applySchema), async (req, res) => {
  const job = await loadJob(req, idParam(req))

  const type = importType(req, job.type)

  if (job.status === "rolled_back" || job.status === "cancelled")
    throw new AppError(409, "JOB_CLOSED", "This import is closed")

  const body = req.body as z.infer<typeof applySchema>

  const credentials: {
    rowNo: number

    entityRef: string

    name: string

    secret: string
  }[] = []

  let applied = 0

  let failed = 0

  const prepared = await type.prepare(req)

  const rows = await jobRows(job.id)

  await revalidate(type, prepared, rows)

  const wanted = body.rowNos ? new Set(body.rowNos) : null

  for (const r of rows) {
    if (wanted && !wanted.has(r.rowNo)) continue

    if (
      !(
        r.status === "ready" ||
        (r.status === "warning" && body.includeWarnings)
      )
    )
      continue

    // Re-check immediately before writing: earlier rows in this run may have changed things

    const again = validateRow(type, prepared, r.data)

    if (again.status === "error") {
      r.status = "error"

      r.messages = again.messages

      await db

        .update(importJobRows)

        .set({ status: r.status, messages: r.messages })

        .where(eq(importJobRows.id, r.id))

      failed++

      continue
    }

    // Claim the row atomically so a double click or a second tab cannot create the record twice

    const [claimed] = await db

      .update(importJobRows)

      .set({ status: "applying" })

      .where(
        and(
          eq(importJobRows.id, r.id),

          inArray(importJobRows.status, ["ready", "warning"]),
        ),
      )

      .returning({ id: importJobRows.id })

    if (!claimed) continue

    try {
      const outcome = await prepared.apply(r.data)

      const now = new Date()

      await db

        .update(importJobRows)

        .set({
          status: "applied",

          entityId: outcome.entityId,

          entityRef: outcome.entityRef,

          appliedAt: now,
        })

        .where(eq(importJobRows.id, r.id))

      Object.assign(r, {
        status: "applied",

        entityId: outcome.entityId,

        entityRef: outcome.entityRef,

        appliedAt: now,
      })

      applied++

      if (outcome.secret)
        credentials.push({
          rowNo: r.rowNo,

          entityRef: outcome.entityRef,

          name: r.data.name ?? "",

          secret: outcome.secret,
        })

      await logActivity(req, {
        action: type.activityAction ?? `${type.entityType}.import`,

        summary: `${outcome.summary} (import row ${r.rowNo})`,

        entityType: type.entityType,

        entityId: outcome.entityId,

        entityRef: outcome.entityRef,

        after: outcome.after,

        importJobId: job.id,
      })
    } catch (e) {
      r.status = "error"

      r.messages = rowErrors(e)

      await db

        .update(importJobRows)

        .set({ status: r.status, messages: r.messages })

        .where(eq(importJobRows.id, r.id))

      failed++
    }
  }

  const c = counts(rows)

  const status =
    c.applied === rows.length
      ? "applied"
      : c.applied > 0
        ? "partially_applied"
        : job.status

  const [updated] = await db

    .update(importJobs)

    .set({
      status,

      appliedRows: c.applied,

      firstAppliedAt: job.firstAppliedAt ?? (applied ? new Date() : null),
    })

    .where(eq(importJobs.id, job.id))

    .returning()

  if (applied || failed) {
    await logActivity(req, {
      action: "import.apply",

      summary: `Imported ${applied} of ${rows.length} rows from ${job.fileName}${
        failed ? ` (${failed} failed)` : ""
      }`,

      entityType: "import_job",

      entityId: job.id,

      entityRef: job.fileName,

      importJobId: job.id,
    })
  }

  res.json({ job: jobView(updated!, rows), applied, failed, credentials })
})

router.post("/jobs/:id/rollback", async (req, res) => {
  const job = await loadJob(req, idParam(req))

  const type = importType(req, job.type)

  const rows = await jobRows(job.id)

  const view = jobView(job, rows)

  if (!view.canRollback) {
    throw new AppError(
      409,

      "ROLLBACK_CLOSED",

      "This import can no longer be rolled back. Change the records individually instead.",
    )
  }

  let undone = 0

  const kept: { rowNo: number, entityRef: string, reason: string }[] = []

  for (const r of rows) {
    if (r.status !== "applied" || !r.entityId) continue

    let done: string

    try {
      done = await type.rollback(r.entityId, r.entityRef ?? r.entityId, req)
    } catch (e) {
      kept.push({
        rowNo: r.rowNo,

        entityRef: r.entityRef ?? r.entityId,

        reason: e instanceof AppError ? e.message : "Could not undo this row",
      })

      continue
    }

    await db

      .update(importJobRows)

      .set({ status: "rolled_back" })

      .where(eq(importJobRows.id, r.id))

    r.status = "rolled_back"

    undone++

    await logActivity(req, {
      action: `${type.entityType}.import.rollback`,

      summary: `${done} (rollback of import row ${r.rowNo})`,

      entityType: type.entityType,

      entityId: r.entityId,

      entityRef: r.entityRef ?? r.entityId,

      importJobId: job.id,
    })
  }

  const remaining = rows.filter((r) => r.status === "applied").length

  const [updated] = await db

    .update(importJobs)

    .set({
      status: remaining ? "partially_applied" : "rolled_back",

      appliedRows: remaining,

      rolledBackAt: new Date(),
    })

    .where(eq(importJobs.id, job.id))

    .returning()

  await logActivity(req, {
    action: "import.rollback",

    summary: `Rolled back import ${job.fileName}: ${undone} undone${
      kept.length ? `, ${kept.length} kept` : ""
    }`,

    entityType: "import_job",

    entityId: job.id,

    entityRef: job.fileName,

    importJobId: job.id,
  })

  res.json({ ...jobView(updated!, rows), kept })
})

router.post("/jobs/:id/cancel", async (req, res) => {
  const job = await loadJob(req, idParam(req))

  if (job.status !== "previewed")
    throw new AppError(
      409,

      "JOB_CLOSED",

      "Only an import that has not been applied can be discarded",
    )

  const [updated] = await db

    .update(importJobs)

    .set({ status: "cancelled" })

    .where(eq(importJobs.id, job.id))

    .returning()

  await logActivity(req, {
    action: "import.cancel",

    summary: `Discarded import ${job.fileName}`,

    entityType: "import_job",

    entityId: job.id,

    entityRef: job.fileName,

    importJobId: job.id,
  })

  res.json(jobView(updated!, await jobRows(job.id)))
})

export default router
