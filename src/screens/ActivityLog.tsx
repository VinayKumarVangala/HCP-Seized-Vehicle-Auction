/**
 * SVAMS — Activity log (docs/FEATv3.md §7.6, decision D4)
 * Everyone sees their own actions. Police Admin also sees SHOs in their zones,
 * Auction Admin sees Auction Incharge and Auction Inspectors, Super Admin sees all.
 * The server applies that scope; this screen only filters within it.
 * Each entry links to the screen that edits the record.
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import { errorMessage, staffApi, type Paginated } from "../api/service"
import type { ActivityFilters, ActivityRecord, RoleCode } from "../api/types"
import { ROLE_CODES } from "../api/types"
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
  Table,
  type TableColumn,
} from "../shared/ui"
import { formatDateTime } from "../shared/format"
import { ENTITY_LABELS, entityLink } from "../shared/entityLinks"
import { ROLE_SHORT_LABELS } from "../nav"

const PAGE_SIZE = 50

const ACTION_GROUPS = [
  { value: "", label: "All actions" },
  { value: "auth.", label: "Sign-in and password" },
  { value: "user.", label: "User accounts" },
  { value: "station.", label: "Police stations" },
  { value: "police_station.", label: "Imported stations" },
  { value: "config.", label: "Workflow settings" },
  { value: "import.", label: "Bulk imports" },
  { value: "approval_order.", label: "Approval orders" },
  { value: "export.", label: "Exports" },
]

const roleLabel = (role: string) =>
  (ROLE_CODES as readonly string[]).includes(role)
    ? ROLE_SHORT_LABELS[(role as RoleCode)]
    : role

/** IST calendar day → ISO range bounds */
const dayStart = (d: string) => new Date(`${d}T00:00:00+05:30`).toISOString()
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999+05:30`).toISOString()

const display = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—"
  if (Array.isArray(v)) return v.length ? v.map(display).join(", ") : "—"
  if (typeof v === "object") return JSON.stringify(v)
  return String(v)
}

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? v as Record<string, unknown>
    : {}

/** Before / after table, changed fields first */
const ChangeTable = ({ before, after }: { before: unknown, after: unknown }) => {
  const b = asRecord(before)
  const a = asRecord(after)
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) => !/password|hash|token/i.test(k),
  )
  if (!keys.length) return null
  const changed = (k: string) => JSON.stringify(b[k]) !== JSON.stringify(a[k])
  const sorted = [...keys].sort(
    (x, y) => Number(changed(y)) - Number(changed(x)),
  )
  const hasBefore = Object.keys(b).length > 0
  return (
    <div className="overflow-x-auto rounded border border-police-border">
      <table className="w-full text-sm">
        <thead className="bg-police-light text-left">
          <tr>
            <th className="px-3 py-2">Field</th>
            {hasBefore && <th className="px-3 py-2">Before</th>}
            <th className="px-3 py-2">{hasBefore ? "After" : "Value"}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((k) => (
            <tr
              key={k}
              className={`border-t border-police-border ${
                hasBefore && changed(k) ? "bg-yellow-50" : ""
              }`}
            >
              <td className="px-3 py-1.5 font-medium">{k}</td>
              {hasBefore && (
                <td className="px-3 py-1.5 break-all">{display(b[k])}</td>
              )}
              <td className="px-3 py-1.5 break-all">{display(a[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const ActivityLog = () => {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [result, setResult] = useState<Paginated<ActivityRecord> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<ActivityRecord | null>(null)

  const action = params.get("action") ?? ""
  const entityType = params.get("entityType") ?? ""
  const from = params.get("from") ?? ""
  const to = params.get("to") ?? ""
  const importJobId = params.get("importJobId") ?? ""
  const page = Math.max(1, Number(params.get("page")) || 1)

  const setParam = (key: string, value: string) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== "page") next.delete("page")
        return next
      },
      { replace: true },
    )
  }

  const filters = useMemo<ActivityFilters>(
    () => ({
      action: action || undefined,
      entityType: entityType || undefined,
      importJobId: importJobId || undefined,
      from: from ? dayStart(from) : undefined,
      to: to ? dayEnd(to) : undefined,
      page,
      limit: PAGE_SIZE,
    }),
    [action, entityType, importJobId, from, to, page],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setResult(await staffApi.activity(filters))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    void load()
  }, [load])

  const scopeNote =
    user?.role === "SuperAdmin"
      ? "All staff activity."
      : user?.role === "PoliceAdmin"
        ? "Your actions and those of SHOs in your zones."
        : user?.role === "AuctionAdmin"
          ? "Your actions and those of Auction Incharge and Auction Inspector accounts."
          : "Your own actions."

  const columns: TableColumn<ActivityRecord>[] = [
    {
      key: "createdAt",
      label: "When",
      render: (r) => (
        <span className="whitespace-nowrap">{formatDateTime(r.createdAt)}</span>
      ),
    },
    {
      key: "actorName",
      label: "By",
      render: (r) => (
        <span>
          {r.actorName}
          <span className="block text-xs text-police-muted">
            {roleLabel(r.actorRole)}
          </span>
        </span>
      ),
    },
    {
      key: "summary",
      label: "What happened",
      render: (r) => (
        <span>
          {r.summary}
          {r.importJobId && r.entityType !== "import_job" && (
            <Badge variant="info" className="ml-2">
              Import
            </Badge>
          )}
        </span>
      ),
    },
    {
      key: "entityRef",
      label: "Record",
      render: (r) => {
        const link = user
          ? entityLink(user.role, r.entityType, r.entityId)
          : null
        return (
          <span className="flex flex-col gap-0.5">
            <span className="text-xs text-police-muted">
              {r.entityType
                ? (ENTITY_LABELS[r.entityType] ?? r.entityType)
                : "—"}
              {r.entityRef ? ` · ${r.entityRef}` : ""}
            </span>
            {link && (
              <Link
                to={link.to}
                className="text-sm font-medium text-police-green hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {link.label}
              </Link>
            )}
          </span>
        )
      },
    },
  ]

  const totalPages = result?.totalPages ?? 1

  return (
    <div>
      <PageHeader title="Activity log" subtitle={scopeNote} />

      <Card padding="md" className="mb-4">
        <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            id="act-action"
            label="Action"
            value={action}
            options={ACTION_GROUPS}
            onChange={(e) => setParam("action", e.target.value)}
          />
          <Select
            id="act-entity"
            label="Record type"
            value={entityType}
            options={[
              { value: "", label: "All records" },
              ...Object.entries(ENTITY_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
            onChange={(e) => setParam("entityType", e.target.value)}
          />
          <Input
            id="act-from"
            label="From"
            type="date"
            value={from}
            onChange={(e) => setParam("from", e.target.value)}
          />
          <Input
            id="act-to"
            label="To"
            type="date"
            value={to}
            onChange={(e) => setParam("to", e.target.value)}
          />
        </div>
        {importJobId && (
          <p className="text-sm text-police-muted">
            Showing one bulk import only.{" "}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setParam("importJobId", "")}
            >
              Show all
            </Button>
          </p>
        )}
      </Card>

      {error && (
        <Alert type="danger" className="mb-4">
          {error}{" "}
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </Alert>
      )}

      <Card padding="none">
        <Table
          columns={columns}
          data={result?.data ?? []}
          loading={loading}
          emptyMessage="No activity matches these filters."
          onRowClick={setOpen}
        />
      </Card>

      <div className="mt-3 flex items-center justify-between text-sm text-police-muted">
        <span>{result ? `${result.total} entries` : ""}</span>
        <span className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => setParam("page", String(page - 1))}
          >
            ← Newer
          </Button>
          Page {page} of {Math.max(1, totalPages)}
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= totalPages || loading}
            onClick={() => setParam("page", String(page + 1))}
          >
            Older →
          </Button>
        </span>
      </div>

      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title="Activity detail"
      >
        {open && (
          <div className="space-y-3 text-sm">
            <p className="font-medium text-police-text">{open.summary}</p>
            <dl className="grid grid-cols-[8rem_1fr] gap-y-1">
              <dt className="text-police-muted">When</dt>
              <dd>{formatDateTime(open.createdAt)}</dd>
              <dt className="text-police-muted">By</dt>
              <dd>
                {open.actorName} ({roleLabel(open.actorRole)})
              </dd>
              <dt className="text-police-muted">Action</dt>
              <dd className="font-mono text-xs">{open.action}</dd>
              {open.entityRef && (
                <>
                  <dt className="text-police-muted">Record</dt>
                  <dd>{open.entityRef}</dd>
                </>
              )}
              {open.ipAddress && (
                <>
                  <dt className="text-police-muted">From address</dt>
                  <dd className="font-mono text-xs">{open.ipAddress}</dd>
                </>
              )}
            </dl>
            <ChangeTable before={open.beforeValue} after={open.afterValue} />
            <div className="flex flex-wrap gap-3 pt-2">
              {(() => {
                const link = user
                  ? entityLink(user.role, open.entityType, open.entityId)
                  : null
                return link ? (
                  <Link
                    to={link.to}
                    className="font-medium text-police-green hover:underline"
                  >
                    {link.label} →
                  </Link>
                ) : null
              })()}
              {open.importJobId &&
                user &&
                entityLink(user.role, "import_job", open.importJobId) && (
                  <Link
                    to={`/imports/${encodeURIComponent(open.importJobId)}`}
                    className="font-medium text-police-green hover:underline"
                  >
                    Open the import →
                  </Link>
                )}
              {open.approvalOrderId && open.entityType !== "approval_order" && (
                <Link
                  to={`/orders?open=${encodeURIComponent(open.approvalOrderId)}`}
                  className="font-medium text-police-green hover:underline"
                >
                  Open the approval order →
                </Link>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
