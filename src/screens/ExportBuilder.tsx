/**
 * SVAMS — Export Builder (docs/FEATv3.md §7.8)
 * Choose a report, the columns and filters, check a 20-row preview, then
 * download CSV, Excel or PDF. Reports only contain records in your scope;
 * every download is logged.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { errorMessage, staffApi } from "../api/service"

import { useSourceFilter } from "../contexts/SourceFilterContext"

import type { ExportFormat, ReportInfo, ReportPreview } from "../api/types"

import {
  Alert,
  Button,
  Card,
  Checkbox,
  Download,
  Input,
  PageHeader,
  Select,
} from "../shared/ui"

import { saveBlob } from "../shared/download"

const FORMATS: { value: ExportFormat, label: string, note: string }[] = [
  {
    value: "xlsx",
    label: "Excel (.xlsx)",
    note: "For further work in a spreadsheet",
  },

  { value: "csv", label: "CSV", note: "Plain data for other systems" },

  { value: "pdf", label: "PDF", note: "Printable, with letterhead" },
]

export const ExportBuilder = () => {
  const { source } = useSourceFilter()

  const [reports, setReports] = useState<ReportInfo[]>([])

  const [reportKey, setReportKey] = useState("")

  const [columns, setColumns] = useState<string[]>([])

  const [filters, setFilters] = useState<Record<string, string>>({})

  const [format, setFormat] = useState<ExportFormat>("xlsx")

  const [preview, setPreview] = useState<ReportPreview | null>(null)

  const [loading, setLoading] = useState(true)

  const [previewing, setPreviewing] = useState(false)

  const [downloading, setDownloading] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)

  const report = useMemo(
    () => reports.find((r) => r.key === reportKey) ?? null,

    [reports, reportKey],
  )

  // Reports with a Wing filter start from the header source switch

  // Read through a ref so changing the switch does not reload the report list

  const sourceRef = useRef(source)

  sourceRef.current = source

  const initialFilters = useCallback(
    (r: ReportInfo | undefined): Record<string, string> =>
      r?.filters.some((f) => f.key === "wing") && sourceRef.current
        ? { wing: sourceRef.current }
        : {},

    [],
  )

  const loadReports = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      const list = await staffApi.reports()

      setReports(list)

      const first = list[0]

      if (first) {
        setReportKey(first.key)

        setColumns(first.columns.map((c) => c.key))

        setFilters(initialFilters(first))
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [initialFilters])

  useEffect(() => {
    void loadReports()
  }, [loadReports])

  const chooseReport = (key: string) => {
    const r = reports.find((x) => x.key === key)

    setReportKey(key)

    setColumns(r ? r.columns.map((c) => c.key) : [])

    setFilters(initialFilters(r))

    setPreview(null)

    setNotice(null)
  }

  // Refresh the preview whenever the selection changes

  useEffect(() => {
    if (!report || !columns.length) {
      setPreview(null)

      return
    }

    let cancelled = false

    setPreviewing(true)

    setError(null)

    const timer = window.setTimeout(() => {
      staffApi

        .previewReport({ report: report.key, columns, filters })

        .then((p) => {
          if (!cancelled) setPreview(p)
        })

        .catch((e: unknown) => {
          if (!cancelled) setError(errorMessage(e))
        })

        .finally(() => {
          if (!cancelled) setPreviewing(false)
        })
    }, 250)

    return () => {
      cancelled = true

      window.clearTimeout(timer)
    }
  }, [report, columns, filters])

  const toggleColumn = (key: string, on: boolean) => {
    if (!report) return

    // Keep the report's column order

    const next = new Set(columns)

    if (on) next.add(key)
    else next.delete(key)

    setColumns(report.columns.map((c) => c.key).filter((k) => next.has(k)))
  }

  const download = async () => {
    if (!report) return

    setDownloading(true)

    setError(null)

    setNotice(null)

    try {
      const file = await staffApi.downloadReport(
        { report: report.key, columns, filters },
        format,
      )

      saveBlob(file.blob, file.fileName)

      setNotice(`Downloaded ${file.fileName}.`)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setDownloading(false)
    }
  }

  const tooMany = preview ? preview.total > preview.maxRows : false

  return (
    <div>
      <PageHeader
        title="Export builder"
        subtitle="Download records you can see as Excel, CSV or PDF. Each download is logged."
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {notice && (
        <Alert type="success" className="mb-4">
          {notice}
        </Alert>
      )}

      {loading ? (
        <Card padding="lg">Loading…</Card>
      ) : !report ? (
        <Alert type="info">No reports are available for your role yet.</Alert>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
          <Card padding="md" className="h-fit">
            <Select
              id="exp-report"
              label="Report"
              value={report.key}
              options={reports.map((r) => ({ value: r.key, label: r.label }))}
              onChange={(e) => chooseReport(e.target.value)}
            />
            <p className="-mt-2 mb-4 text-xs text-police-muted">
              {report.description}
            </p>

            {report.filters.map((f) =>
              f.type === "select" ? (
                <Select
                  key={f.key}
                  id={`exp-f-${f.key}`}
                  label={f.label}
                  value={filters[f.key] ?? ""}
                  options={[{ value: "", label: "Any" }, ...(f.options ?? [])]}
                  onChange={(e) =>
                    setFilters((x) => ({ ...x, [f.key]: e.target.value }))
                  }
                />
              ) : (
                <Input
                  key={f.key}
                  id={`exp-f-${f.key}`}
                  label={f.label}
                  type="date"
                  value={filters[f.key] ?? ""}
                  onChange={(e) =>
                    setFilters((x) => ({ ...x, [f.key]: e.target.value }))
                  }
                />
              ),
            )}

            <fieldset className="mb-4">
              <legend className="mb-1 flex w-full items-center justify-between text-sm font-medium text-police-text">
                Columns
                <span className="flex gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setColumns(report.columns.map((c) => c.key))}
                  >
                    All
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setColumns([])}
                  >
                    None
                  </Button>
                </span>
              </legend>
              {report.columns.map((c) => (
                <Checkbox
                  key={c.key}
                  id={`exp-c-${c.key}`}
                  label={c.label}
                  checked={columns.includes(c.key)}
                  onChange={(e) => toggleColumn(c.key, e.target.checked)}
                />
              ))}
            </fieldset>

            <fieldset className="mb-4">
              <legend className="mb-1 text-sm font-medium text-police-text">
                Format
              </legend>
              <div className="grid gap-1">
                {FORMATS.map((f) => (
                  <Button
                    key={f.value}
                    type="button"
                    variant={format === f.value ? "primary" : "secondary"}
                    size="sm"
                    aria-pressed={format === f.value}
                    onClick={() => setFormat(f.value)}
                    className="justify-between!"
                  >
                    <span>{f.label}</span>
                    <span className="text-xs opacity-80">{f.note}</span>
                  </Button>
                ))}
              </div>
            </fieldset>

            <Button
              onClick={download}
              loading={downloading}
              disabled={!columns.length || tooMany || previewing}
              className="w-full gap-2"
            >
              <Download size={16} />
              Download{" "}
              {preview
                ? `${Math.min(preview.total, preview.maxRows)} rows`
                : ""}
            </Button>
            {tooMany && preview && (
              <p className="mt-2 text-xs text-police-danger">
                {preview.total} rows match. Narrow the filters to{" "}
                {preview.maxRows} rows or fewer.
              </p>
            )}
          </Card>

          <Card padding="none" className="min-w-0">
            <div className="flex items-center justify-between border-b border-police-border px-4 py-3">
              <h2 className="font-semibold text-police-text">Preview</h2>
              <span className="text-sm text-police-muted">
                {previewing
                  ? "Updating…"
                  : preview
                    ? `First ${preview.rows.length} of ${preview.total} rows`
                    : "Choose at least one column"}
              </span>
            </div>
            {preview && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-police-light text-left">
                    <tr>
                      {preview.columns.map((c) => (
                        <th
                          key={c.key}
                          className="whitespace-nowrap px-3 py-2 font-semibold"
                        >
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((r, i) => (
                      <tr key={i} className="border-t border-police-border">
                        {preview.columns.map((c) => (
                          <td
                            key={c.key}
                            className="max-w-xs truncate px-3 py-1.5"
                            title={String(r[c.key] ?? "")}
                          >
                            {r[c.key] ?? "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {preview.rows.length === 0 && (
                      <tr>
                        <td
                          colSpan={preview.columns.length}
                          className="px-3 py-6 text-center text-police-muted"
                        >
                          No records match the selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
