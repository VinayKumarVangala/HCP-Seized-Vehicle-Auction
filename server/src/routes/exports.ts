// Export Builder (docs/FEATv3.md §7.8): pick a report, columns, filters and a format
import { Router } from "express"
import type { Request } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import { exportLogs } from "../db/schema/index.js"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"
import { logActivity } from "../lib/activity.js"
import { MAX_EXPORT_ROWS, REPORTS, type Report } from "../lib/reports.js"
import { writeCsv, writePdf, writeXlsx } from "../lib/export-writers.js"

const router = Router()
router.use(requireAuth)

router.get("/reports", (req, res) => {
  res.json(
    Object.values(REPORTS)
      .filter((r) => r.available(req))
      .map((r) => ({
        key: r.key,
        label: r.label,
        description: r.description,
        columns: r.columns,
        filters: r.filters,
        maxRows: MAX_EXPORT_ROWS,
      })),
  )
})

const baseSchema = z.object({
  report: z.string().max(40),
  columns: z.array(z.string().max(40)).min(1).max(40),
  filters: z.record(z.string().max(40), z.string().max(100)).default({}),
})
const downloadSchema = baseSchema.extend({
  format: z.enum(["csv", "xlsx", "pdf"]),
})

function resolve(req: Request, body: z.infer<typeof baseSchema>) {
  const report: Report | undefined = REPORTS[body.report]
  if (!report || !report.available(req))
    throw new AppError(404, "NOT_FOUND", "Unknown report")
  const columns = report.columns.filter((c) => body.columns.includes(c.key))
  if (!columns.length)
    throw new AppError(400, "VALIDATION_ERROR", "Choose at least one column")
  const allowed = new Set(report.filters.map((f) => f.key))
  const filters = Object.fromEntries(
    Object.entries(body.filters).filter(([k, v]) => allowed.has(k) && v !== ""),
  )
  return { report, columns, filters }
}

function filterSummary(report: Report, filters: Record<string, string>) {
  return report.filters
    .filter((f) => filters[f.key])
    .map(
      (f) =>
        `${f.label}: ${f.options?.find((o) => o.value === filters[f.key])?.label ?? filters[f.key]}`,
    )
    .join(", ")
}

router.post("/preview", validate(baseSchema), async (req, res) => {
  const { report, columns, filters } = resolve(
    req,
    req.body as z.infer<typeof baseSchema>,
  )
  const { rows, total } = await report.fetch(req, filters, 20)
  res.json({
    columns,
    rows: rows.map((r) =>
      Object.fromEntries(columns.map((c) => [c.key, r[c.key] ?? null])),
    ),
    total,
    maxRows: MAX_EXPORT_ROWS,
  })
})

const MIME = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
} as const

router.post("/download", validate(downloadSchema), async (req, res) => {
  const body = req.body as z.infer<typeof downloadSchema>
  const { report, columns, filters } = resolve(req, body)
  const { rows, total } = await report.fetch(req, filters, MAX_EXPORT_ROWS + 1)
  if (total > MAX_EXPORT_ROWS) {
    throw new AppError(
      400,
      "TOO_MANY_ROWS",
      `This export has ${total} rows. Narrow the filters to ${MAX_EXPORT_ROWS} rows or fewer.`,
    )
  }
  const meta = {
    title: report.label,
    generatedBy: `${req.user!.name} (${req.user!.employeeId})`,
    generatedAt: new Date(),
    filterSummary: filterSummary(report, filters),
  }
  const data =
    body.format === "csv"
      ? writeCsv(columns, rows)
      : body.format === "xlsx"
        ? await writeXlsx(columns, rows, meta)
        : await writePdf(columns, rows, meta)

  await db.insert(exportLogs).values({
    report: report.key,
    format: body.format,
    columns: columns.map((c) => c.key),
    filters,
    rowCount: rows.length,
    userId: req.user!.sub,
    userName: req.user!.name,
  })
  await logActivity(req, {
    action: "export.download",
    summary: `Exported ${report.label} as ${body.format.toUpperCase()} (${rows.length} rows)`,
    entityType: "export",
    entityRef: report.key,
    after: { columns: columns.map((c) => c.key), filters },
  })

  const stamp = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)
  res.setHeader("Content-Type", MIME[body.format])
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="svams-${report.key}-${stamp}.${body.format}"`,
  )
  res.setHeader("Cache-Control", "private, no-store")
  res.send(data)
})

export default router
