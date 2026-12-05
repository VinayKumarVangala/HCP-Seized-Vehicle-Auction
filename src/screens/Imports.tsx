/**
 * SVAMS — Bulk imports (docs/FEATv3.md §7.3)
 * Same flow for every import type, following the station CSV import:
 *   1. download the template (header, example row, column notes)
 *   2. upload the filled CSV → every row is checked and shown
 *   3. fix rows in place, one after another ("Save & next")
 *   4. import the valid rows; each created record links to its edit screen
 *   5. roll back within 24 hours if the file was wrong
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react"

import { Link, useNavigate, useParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { errorMessage, staffApi } from "../api/service"

import type {
  ImportColumn,
  ImportCredential,
  ImportJob,
  ImportJobStatus,
  ImportJobSummary,
  ImportRow,
  ImportRowStatus,
  ImportTypeInfo,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Download,
  Input,
  LifecycleStepper,
  Modal,
  PageHeader,
  Select,
  Table,
  Upload,
  type TableColumn,
} from "../shared/ui"

import { formatDateTime } from "../shared/format"

import { saveBlob, saveCsv } from "../shared/download"

import { entityLink } from "../shared/entityLinks"

const MAX_FILE_BYTES = 4 * 1024 * 1024

export const JOB_STATUS: Record<ImportJobStatus, {
  label: string

  variant: "default" | "success" | "warning" | "danger" | "info"
}> = {
  previewed: { label: "Waiting for review", variant: "info" },

  partially_applied: { label: "Partly imported", variant: "warning" },

  applied: { label: "Imported", variant: "success" },

  rolled_back: { label: "Rolled back", variant: "danger" },

  cancelled: { label: "Discarded", variant: "default" },
}

const ROW_STATUS: Record<ImportRowStatus, {
  label: string

  variant: "default" | "success" | "warning" | "danger" | "info"
}> = {
  ready: { label: "Ready", variant: "info" },

  warning: { label: "Check", variant: "warning" },

  error: { label: "Fix needed", variant: "danger" },

  applying: { label: "Importing", variant: "default" },

  applied: { label: "Imported", variant: "success" },

  rolled_back: { label: "Rolled back", variant: "default" },
}

const isOpen = (r: ImportRow) =>
  r.status === "ready" || r.status === "warning" || r.status === "error"

/* ------------------------------------------------------------------ */

/* Imports home                                                       */

/* ------------------------------------------------------------------ */

/** One import type: columns, template download and CSV upload. `prefill`
 *  asks the server for a template already listing the rows to fill in. */

export const ImportTypeCard = ({
  type,

  prefill,

  templateLabel = "Download template",
}: {
  type: ImportTypeInfo

  prefill?: Record<string, string>

  templateLabel?: string
}) => {
  const navigate = useNavigate()

  const fileRef = useRef<HTMLInputElement>(null)

  const [busy, setBusy] = useState<"template" | "upload" | null>(null)

  const [error, setError] = useState<string | null>(null)

  const downloadTemplate = async () => {
    setBusy("template")

    setError(null)

    try {
      const file = await staffApi.importTemplate(type.type, prefill)

      saveBlob(file.blob, file.fileName)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]

    e.target.value = ""

    if (!file) return

    setError(null)

    if (!/\.csv$/i.test(file.name)) {
      setError("Choose a .csv file. In Excel use File → Save As → CSV UTF-8.")

      return
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("The file is larger than 4 MB. Split it and import in parts.")

      return
    }

    setBusy("upload")

    try {
      const job = await staffApi.previewImport(
        type.type,

        file.name,

        await file.text(),
      )

      navigate(`/imports/${job.id}`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Card padding="lg">
      <h2 className="text-lg font-semibold text-police-text">{type.label}</h2>
      <p className="mt-1 text-sm text-police-muted">{type.description}</p>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-medium text-police-green">
          Accepted columns ({type.columns.length})
        </summary>
        <ul className="mt-2 space-y-1">
          {type.columns.map((c) => (
            <li key={c.key}>
              <code className="rounded bg-police-light px-1 text-xs">
                {c.key}
              </code>{" "}
              {c.required && (
                <span className="text-xs font-semibold text-police-danger">
                  required
                </span>
              )}{" "}
              <span className="text-police-muted">— {c.help}</span>
            </li>
          ))}
        </ul>
      </details>

      {error && (
        <Alert type="danger" className="mt-3">
          {error}
        </Alert>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={downloadTemplate}
          loading={busy === "template"}
          className="gap-2"
        >
          <Download size={16} />
          {templateLabel}
        </Button>
        <Button
          onClick={() => fileRef.current?.click()}
          loading={busy === "upload"}
          disabled={busy !== null}
          className="gap-2"
        >
          <Upload size={16} />
          Upload filled CSV
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={onFile}
          aria-label={`Upload ${type.label} CSV`}
        />
      </div>
    </Card>
  )
}

export const ImportsHome = () => {
  const [types, setTypes] = useState<ImportTypeInfo[]>([])

  const [jobs, setJobs] = useState<ImportJobSummary[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      const [t, j] = await Promise.all([
        staffApi.importTypes(),

        staffApi.importJobs({ limit: 50 }),
      ])

      setTypes(t)

      setJobs(j.data)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const columns: TableColumn<ImportJobSummary>[] = [
    {
      key: "fileName",

      label: "File",

      render: (j) => (
        <Link
          to={`/imports/${j.id}`}
          className="font-medium text-police-green hover:underline"
        >
          {j.fileName}
        </Link>
      ),
    },

    { key: "typeLabel", label: "Type" },

    {
      key: "status",

      label: "Status",

      render: (j) => (
        <Badge variant={JOB_STATUS[j.status].variant}>
          {JOB_STATUS[j.status].label}
        </Badge>
      ),
    },

    {
      key: "totalRows",

      label: "Imported",

      render: (j) => `${j.appliedRows} of ${j.totalRows}`,
    },

    { key: "createdByName", label: "Uploaded by" },

    {
      key: "createdAt",

      label: "Uploaded",

      render: (j) => formatDateTime(j.createdAt),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Bulk imports"
        subtitle="Add many records at once from a CSV file. Every row is checked before anything is saved."
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}{" "}
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </Alert>
      )}
      {loading ? (
        <Card padding="lg">Loading…</Card>
      ) : (
        <>
          {types.length === 0 && !error && (
            <Alert type="info">
              There are no imports available for your role.
            </Alert>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            {types.map((t) => (
              <ImportTypeCard key={t.type} type={t} />
            ))}
          </div>
          <h2 className="mb-2 mt-8 text-lg font-semibold text-police-text">
            Import history
          </h2>
          <Card padding="none">
            <Table
              columns={columns}
              data={jobs}
              emptyMessage="No files uploaded yet."
            />
          </Card>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */

/* Row editor ("Save & next", like the station CSV flow)              */

/* ------------------------------------------------------------------ */

const RowEditor = ({
  job,

  rowNo,

  queue,

  onClose,

  onJump,

  onSaved,

  /** Row numbers the editor steps through */
}: {
  job: ImportJob

  rowNo: number

  queue: number[]

  onClose: () => void

  onJump: (rowNo: number) => void

  onSaved: (job: ImportJob) => void
}) => {
  const row = job.rows.find((r) => r.rowNo === rowNo)

  const [form, setForm] = useState<Record<string, string>>(row?.data ?? {})

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setForm(row?.data ?? {})

    setError(null)
  }, [row])

  if (!row) return null

  const pos = queue.indexOf(rowNo)

  const nextNo = pos >= 0 && pos < queue.length - 1 ? queue[pos + 1] : undefined

  const prevNo = pos > 0 ? queue[pos - 1] : undefined

  const fieldMessage = (key: string) =>
    row.messages.find((m) => m.field === key)

  const general = row.messages.filter((m) => !m.field)

  const save = async (goNext: boolean) => {
    setSaving(true)

    setError(null)

    try {
      const updated = await staffApi.updateImportRow(job.id, rowNo, form)

      onSaved(updated)

      const after = updated.rows.find((r) => r.rowNo === rowNo)

      if (goNext && nextNo !== undefined) onJump(nextNo)
      else if (goNext && after && after.status !== "error") onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()

    void save(true)
  }

  const fieldFor = (c: ImportColumn) => {
    const msg = fieldMessage(c.key)

    const common = {
      id: `row-${c.key}`,

      label: `${c.label}${c.required ? " *" : ""}`,

      value: form[c.key] ?? "",

      helper: msg?.level === "warning" ? msg.message : c.help,

      error: msg?.level === "error" ? msg.message : undefined,
    }

    if (c.options) {
      return (
        <Select
          key={c.key}
          {...common}
          options={[
            { value: "", label: "Choose…" },

            ...c.options.map((o) => ({ value: o, label: o })),
          ]}
          onChange={(e) => setForm((f) => ({ ...f, [c.key]: e.target.value }))}
        />
      )
    }

    return (
      <Input
        key={c.key}
        {...common}
        onChange={(e) => setForm((f) => ({ ...f, [c.key]: e.target.value }))}
      />
    )
  }

  return (
    <Modal open onClose={onClose} title={`Row ${rowNo} of ${job.totalRows}`}>
      {queue.length > 1 && (
        <div
          className="mb-4 flex flex-wrap gap-1"
          role="group"
          aria-label="Jump to row"
        >
          {queue.map((n) => {
            const r = job.rows.find((x) => x.rowNo === n)

            const tone =
              r?.status === "error"
                ? "border-police-danger text-police-danger"
                : r?.status === "warning"
                  ? "border-police-warning text-police-warning"
                  : "border-police-border text-police-muted"

            return (
              <Button
                key={n}
                type="button"
                size="sm"
                variant={n === rowNo ? "primary" : "ghost"}
                onClick={() => onJump(n)}
                aria-current={n === rowNo ? "true" : undefined}
                className={`min-w-9 border px-2! py-0.5! text-xs ${
                  n === rowNo ? "" : tone
                }`}
              >
                {n}
              </Button>
            )
          })}
        </div>
      )}

      {general.map((m) => (
        <Alert
          key={m.message}
          type={m.level === "error" ? "danger" : "warning"}
          className="mb-3"
        >
          {m.message}
        </Alert>
      ))}
      {error && (
        <Alert type="danger" className="mb-3">
          {error}
        </Alert>
      )}

      <form onSubmit={submit} noValidate>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {job.columns.map(fieldFor)}
        </div>
        <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-police-border pt-4">
          <Button
            type="button"
            variant="ghost"
            disabled={prevNo === undefined || saving}
            onClick={() => prevNo !== undefined && onJump(prevNo)}
          >
            ← Previous
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              loading={saving}
              onClick={() => void save(false)}
            >
              Save
            </Button>
            <Button type="submit" loading={saving}>
              {nextNo !== undefined
                ? `Save & next (row ${nextNo})`
                : "Save & finish"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */

/* One-time credentials after a users import                          */

/* ------------------------------------------------------------------ */

const CredentialsModal = ({
  credentials,

  fileName,

  onClose,
}: {
  credentials: ImportCredential[]

  fileName: string

  onClose: () => void
}) => {
  const download = () => {
    saveCsv(
      [
        ["Row", "Employee ID", "Name", "Temporary password"],

        ...credentials.map((c) => [
          String(c.rowNo),

          c.entityRef,

          c.name,

          c.secret,
        ]),
      ],

      `${fileName.replace(/\.csv$/i, "")}-passwords.csv`,
    )
  }

  // Closing needs a deliberate click: the passwords cannot be shown again

  return (
    <Modal open onClose={() => undefined} title="Temporary passwords">
      <Alert type="warning" className="mb-4">
        These passwords are shown only once and are not stored. Download them
        now and hand each one over in person. Everyone must set a new password
        when they first sign in.
      </Alert>
      <div className="max-h-72 overflow-y-auto rounded border border-police-border">
        <table className="w-full text-sm">
          <thead className="bg-police-light text-left">
            <tr>
              <th className="px-3 py-2">Employee ID</th>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Temporary password</th>
            </tr>
          </thead>
          <tbody>
            {credentials.map((c) => (
              <tr key={c.rowNo} className="border-t border-police-border">
                <td className="px-3 py-1.5 font-mono">{c.entityRef}</td>
                <td className="px-3 py-1.5">{c.name}</td>
                <td className="px-3 py-1.5 font-mono">{c.secret}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={download} className="gap-2">
          <Download size={16} />
          Download passwords (CSV)
        </Button>
        <Button onClick={onClose}>I have saved them</Button>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */

/* Import job page                                                    */

/* ------------------------------------------------------------------ */

type RowFilter = "all" | "open" | "error" | "warning" | "applied"

const FILTERS: { key: RowFilter, label: string }[] = [
  { key: "all", label: "All rows" },

  { key: "open", label: "Not imported" },

  { key: "error", label: "Fix needed" },

  { key: "warning", label: "Check" },

  { key: "applied", label: "Imported" },
]

const matches = (r: ImportRow, f: RowFilter) =>
  f === "all"
    ? true
    : f === "open"
      ? isOpen(r)
      : f === "applied"
        ? r.status === "applied" || r.status === "rolled_back"
        : r.status === f

export const ImportJobScreen = () => {
  const { id = "" } = useParams()

  const { user } = useAuth()

  const [job, setJob] = useState<ImportJob | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)

  const [filter, setFilter] = useState<RowFilter>("all")

  const [editing, setEditing] = useState<number | null>(null)

  const [editQueue, setEditQueue] = useState<number[]>([])

  const [includeWarnings, setIncludeWarnings] = useState(true)

  const [busy, setBusy] = useState<"apply" | "rollback" | "cancel" | null>(null)

  const [confirmRollback, setConfirmRollback] = useState(false)

  const [credentials, setCredentials] = useState<ImportCredential[]>([])

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      setJob(await staffApi.importJob(id))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const rows = useMemo(
    () => (job ? job.rows.filter((r) => matches(r, filter)) : []),

    [job, filter],
  )

  // The editor walks through rows that can still change, errors first

  const queue = useMemo(() => {
    if (!job) return []

    const open = job.rows.filter(isOpen)

    const errs = open.filter((r) => r.status === "error")

    return (errs.length ? errs : open).map((r) => r.rowNo)
  }, [job])

  // The row strip stays fixed while the editor is open, so fixed rows remain reachable

  const openEditor = (rowNo: number | undefined) => {
    if (rowNo === undefined || !job) return

    setEditQueue(
      queue.includes(rowNo)
        ? queue
        : job.rows.filter(isOpen).map((r) => r.rowNo),
    )

    setEditing(rowNo)
  }

  if (loading && !job) return <Card padding="lg">Loading…</Card>

  if (!job) {
    return (
      <div>
        <PageHeader title="Import" />
        <Alert type="danger">
          {error ?? "This import could not be found."}{" "}
          <Link to="/imports" className="font-medium underline">
            Back to bulk imports
          </Link>
        </Alert>
      </div>
    )
  }

  const closed = job.status === "rolled_back" || job.status === "cancelled"

  const importable =
    job.counts.ready + (includeWarnings ? job.counts.warning : 0)

  const stage =
    job.status === "previewed" || job.status === "cancelled"
      ? "review"
      : job.status === "partially_applied"
        ? "import"
        : "done"

  const apply = async () => {
    setBusy("apply")

    setError(null)

    setNotice(null)

    try {
      const res = await staffApi.applyImport(job.id, includeWarnings)

      setJob(res.job)

      setNotice(
        `${res.applied} record${res.applied === 1 ? "" : "s"} imported${
          res.failed
            ? `; ${res.failed} row${res.failed === 1 ? "" : "s"} need fixing`
            : ""
        }.`,
      )

      if (res.credentials.length) setCredentials(res.credentials)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const rollback = async () => {
    setBusy("rollback")

    setError(null)

    try {
      const res = await staffApi.rollbackImport(job.id)

      setJob(res)

      const kept = res.kept ?? []

      setNotice(
        kept.length
          ? `Rolled back the rest; ${kept.length} record${
              kept.length === 1 ? " was" : "s were"
            } kept because work has already been done on them: ${kept

              .map((k) => `row ${k.rowNo} (${k.reason})`)

              .join("; ")}.`
          : "The import was rolled back.",
      )

      setConfirmRollback(false)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const discard = async () => {
    setBusy("cancel")

    setError(null)

    try {
      setJob(await staffApi.cancelImport(job.id))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const downloadReport = () => {
    const keys = job.columns.map((c) => c.key)

    saveCsv(
      [
        ["row", "status", ...keys, "messages"],

        ...job.rows.map((r) => [
          String(r.rowNo),

          ROW_STATUS[r.status].label,

          ...keys.map((k) => r.data[k] ?? ""),

          r.messages.map((m) => m.message).join("; "),
        ]),
      ],

      `${job.fileName.replace(/\.csv$/i, "")}-check-report.csv`,
    )
  }

  const keyCols = job.columns.slice(0, 4)

  const tableColumns: TableColumn<ImportRow>[] = [
    { key: "rowNo", label: "Row", width: "4rem" },

    {
      key: "status",

      label: "Status",

      render: (r) => (
        <Badge variant={ROW_STATUS[r.status].variant}>
          {ROW_STATUS[r.status].label}
        </Badge>
      ),
    },

    ...keyCols.map(
      (c): TableColumn<ImportRow> => ({
        key: c.key,

        label: c.label,

        render: (r) => (
          <span
            className={
              r.messages.some((m) => m.field === c.key && m.level === "error")
                ? "font-medium text-police-danger"
                : ""
            }
          >
            {r.data[c.key] || "—"}
          </span>
        ),
      }),
    ),

    {
      key: "messages",

      label: "Notes",

      render: (r) =>
        r.messages.length ? (
          <ul className="space-y-0.5 text-xs">
            {r.messages.map((m) => (
              <li
                key={`${m.field}-${m.message}`}
                className={
                  m.level === "error"
                    ? "text-police-danger"
                    : "text-police-warning"
                }
              >
                {m.message}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-xs text-police-muted">—</span>
        ),
    },

    {
      key: "action",

      label: "",

      render: (r) => {
        if (isOpen(r) && !closed) {
          return (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openEditor(r.rowNo)}
            >
              Edit
            </Button>
          )
        }

        const link =
          user && r.entityId && r.status === "applied"
            ? entityLink(user.role, job.entityType, r.entityId)
            : null

        return link ? (
          <Link
            to={link.to}
            className="text-sm font-medium text-police-green hover:underline"
          >
            {link.label}
          </Link>
        ) : (
          (r.entityRef ?? null)
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title={job.fileName}
        subtitle={`${job.typeLabel} · uploaded by ${job.createdByName} on ${formatDateTime(job.createdAt)}`}
        breadcrumbs={
          <Link
            to="/imports"
            className="text-sm text-police-green hover:underline"
          >
            ← Bulk imports
          </Link>
        }
        actions={
          <Badge variant={JOB_STATUS[job.status].variant}>
            {JOB_STATUS[job.status].label}
          </Badge>
        }
      />

      <Card padding="md" className="mb-4">
        <LifecycleStepper
          ariaLabel="Import progress"
          steps={[
            {
              key: "upload",

              label: "Uploaded",

              detail: `${job.totalRows} rows`,
            },

            {
              key: "review",

              label:
                job.status === "cancelled" ? "Discarded" : "Review and fix",

              detail: `${job.counts.error} need fixing`,
            },

            {
              key: "import",

              label: "Import",

              detail: `${job.counts.applied} imported`,
            },

            {
              key: "done",

              label: job.status === "rolled_back" ? "Rolled back" : "Done",

              detail: job.rolledBackAt
                ? formatDateTime(job.rolledBackAt)
                : job.firstAppliedAt
                  ? formatDateTime(job.firstAppliedAt)
                  : undefined,
            },
          ]}
          current={stage}
          stopped={closed}
          complete={job.status === "applied"}
        />
      </Card>

      {notice && (
        <Alert type="success" className="mb-4">
          {notice}
        </Alert>
      )}
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {!closed && (
        <Card padding="md" className="mb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="text-sm text-police-text">
              <strong>{job.counts.ready}</strong> ready ·{" "}
              <strong>{job.counts.warning}</strong> to check ·{" "}
              <strong className={job.counts.error ? "text-police-danger" : ""}>
                {job.counts.error}
              </strong>{" "}
              need fixing · <strong>{job.counts.applied}</strong> imported
              {job.counts.warning > 0 && (
                <Checkbox
                  id="include-warnings"
                  label="Also import rows marked “Check”"
                  checked={includeWarnings}
                  onChange={(e) => setIncludeWarnings(e.target.checked)}
                  className="mt-2"
                />
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {job.counts.error > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => openEditor(queue[0])}
                >
                  Fix rows one by one
                </Button>
              )}
              <Button
                onClick={apply}
                loading={busy === "apply"}
                disabled={importable === 0 || busy !== null}
              >
                Import {importable} row{importable === 1 ? "" : "s"}
              </Button>
              {job.status === "previewed" && (
                <Button
                  variant="ghost"
                  onClick={discard}
                  loading={busy === "cancel"}
                  disabled={busy !== null}
                >
                  Discard file
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {job.canRollback && (
        <Alert type="info" className="mb-4">
          Imported the wrong file? You can roll this import back until{" "}
          {formatDateTime(job.rollbackUntil)}. The records it created will be
          undone.{" "}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmRollback(true)}
          >
            Roll back import
          </Button>
        </Alert>
      )}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-1"
          role="group"
          aria-label="Show rows"
        >
          {FILTERS.map((f) => (
            <Button
              key={f.key}
              size="sm"
              variant={filter === f.key ? "primary" : "ghost"}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={downloadReport}
          className="gap-1"
        >
          <Download size={14} />
          Download check report
        </Button>
      </div>
      <Card padding="none">
        <Table
          columns={tableColumns}
          data={rows}
          pageSize={50}
          emptyMessage="No rows match this filter."
        />
      </Card>
      <p className="mt-3 text-sm">
        <Link
          to={`/activity?importJobId=${encodeURIComponent(job.id)}`}
          className="font-medium text-police-green hover:underline"
        >
          View the activity log for this import →
        </Link>
      </p>

      {editing !== null && (
        <RowEditor
          job={job}
          rowNo={editing}
          queue={editQueue}
          onClose={() => setEditing(null)}
          onJump={setEditing}
          onSaved={setJob}
        />
      )}

      <Modal
        open={confirmRollback}
        onClose={() => setConfirmRollback(false)}
        title="Roll back this import?"
      >
        <p className="text-sm text-police-text">
          {job.counts.applied} record{job.counts.applied === 1 ? "" : "s"}{" "}
          created by <strong>{job.fileName}</strong> will be undone: stations
          and user accounts are made inactive (accounts are signed out), and
          vehicles or notice results that nobody has worked on since are
          removed. Records already worked on are kept and listed.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmRollback(false)}>
            Keep import
          </Button>
          <Button
            variant="danger"
            onClick={rollback}
            loading={busy === "rollback"}
          >
            Roll back
          </Button>
        </div>
      </Modal>

      {credentials.length > 0 && (
        <CredentialsModal
          credentials={credentials}
          fileName={job.fileName}
          onClose={() => setCredentials([])}
        />
      )}
    </div>
  )
}
