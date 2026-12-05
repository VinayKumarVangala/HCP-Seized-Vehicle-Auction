/**
 * SVAMS — UV Cell screens for the Police Admin (docs/FEATv3.md §5.2, §11 v3.4)
 * Dashboard with the station heatmap, proclamation batches (two-pane builder,
 * consolidated sheet, CP order, publication), the claim period monitor and
 * court holds. The server enforces scope and every stage rule again.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { errorMessage, staffApi, type Paginated } from "../api/service"

import type {
  ApprovalOrder,
  BatchStatus,
  CaseStatusGroup,
  CourtHoldRow,
  EligibleVehicle,
  StationHeatmap,
  UvBatchDetail,
  UvBatchRow,
  UvSummary,
  VehicleSummary,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Download,
  Input,
  KPICard,
  LifecycleStepper,
  Modal,
  PageHeader,
  Plus,
  Select,
  Spinner,
  Table,
  Textarea,
  type TableColumn,
} from "../shared/ui"

import { formatDate } from "../shared/format"

import { saveBlob } from "../shared/download"

import { ApprovalOrderForm } from "../components/ApprovalOrder"

import {
  CaseStatusBadge,
  CourtHoldLiftModal,
  GROUP_LABELS,
  SOURCE_LABELS,
  fieldErrors,
  todayIst,
} from "../components/VehicleCase"

import { recordPath } from "./PoliceStage"

/* ── Shared bits ─────────────────────────────────────────────────────────── */

export const BATCH_STATUS: Record<BatchStatus, {
  label: string
  variant: "default" | "success" | "warning" | "danger" | "info" | "primary"
}> = {
  draft: { label: "Draft", variant: "default" },

  submitted_to_cp: { label: "Awaiting CP order", variant: "warning" },

  cp_approved: { label: "CP approved · to publish", variant: "primary" },

  cp_rejected: { label: "CP rejected", variant: "danger" },

  published: { label: "Published", variant: "info" },

  claim_period_active: { label: "Claim period running", variant: "info" },

  claim_period_expired: { label: "Handed off", variant: "success" },
}

export const BatchStatusBadge = ({ status }: { status: BatchStatus }) => (
  <Badge variant={BATCH_STATUS[status].variant}>
    {BATCH_STATUS[status].label}
  </Badge>
)

const BATCH_STEPS = [
  { key: "draft", label: "Build" },

  { key: "submitted_to_cp", label: "Sent to CP" },

  { key: "cp_approved", label: "CP order" },

  { key: "claim_period_active", label: "Claim period" },

  { key: "claim_period_expired", label: "Handed off" },
]

const batchPath = (id: string) => `/uv/batches/${encodeURIComponent(id)}`

const DAY = 86_400_000

const daysLeft = (end: string | null) =>
  end ? Math.ceil((new Date(end).getTime() - Date.now()) / DAY) : null

const Loading = () => (
  <div className="flex justify-center py-12">
    <Spinner />
  </div>
)

/** Loads data with loading and error state; `reload` refetches */

function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    setError(null)

    load()

      .then((d) => !cancelled && setData(d))

      .catch((e) => !cancelled && setError(errorMessage(e)))

      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return { data, setData, loading, error, reload: () => setTick((t) => t + 1) }
}

/* ── Dashboard ───────────────────────────────────────────────────────────── */

const TILES: {
  key: keyof UvSummary

  label: string

  to: string

  variant: "primary" | "warning" | "danger" | "info" | "success"
}[] = [
  {
    key: "unclaimedNotInBatch",
    label: "Unclaimed, not yet in a batch",
    to: "/uv/batches/new",
    variant: "primary",
  },

  {
    key: "batchesAwaitingOrder",
    label: "Batches awaiting the CP order",
    to: "/uv/batches?status=submitted_to_cp",
    variant: "warning",
  },

  {
    key: "batchesToPublish",
    label: "CP approved, to publish",
    to: "/uv/batches?status=cp_approved",
    variant: "info",
  },

  {
    key: "claimDecisionsPending",
    label: "Claim decisions pending",
    to: "/uv/claims",
    variant: "warning",
  },

  {
    key: "claimPeriodEnding30",
    label: "Vehicles whose claim period ends in 30 days",
    to: "/uv/claim-period",
    variant: "info",
  },

  {
    key: "batchesDueForHandOff",
    label: "Claim periods over, to hand off",
    to: "/uv/claim-period",
    variant: "danger",
  },

  {
    key: "courtHolds",
    label: "Vehicles under court hold",
    to: "/uv/court-holds",
    variant: "danger",
  },

  {
    key: "draftBatches",
    label: "Draft batches",
    to: "/uv/batches?status=draft",
    variant: "primary",
  },
]

const KPI_GROUPS: CaseStatusGroup[] = [
  "tgpau",
  "notices",
  "unclaimed",
  "proclaimed",
  "claims",
  "held",
  "auction",
]

export const PoliceAdminDashboard = () => {
  const { user } = useAuth()

  const { data, loading, error } = useLoad(
    () =>
      Promise.all([
        staffApi.vehicleSummary(),
        staffApi.uvSummary(),
        staffApi.stationHeatmap(),
      ]),

    [],
  )

  if (!user) return null

  const [summary, uv, heat] = data ?? [null, null, null]

  return (
    <div>
      <PageHeader
        title="UV Cell"
        subtitle={`Police Admin · ${user.name}`}
        actions={
          <Link
            to="/uv/batches/new"
            className="police-btn inline-flex items-center gap-1 bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"
          >
            <Plus size={14} /> New proclamation batch
          </Link>
        }
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {loading && !data ? (
        <Loading />
      ) : (
        summary &&
        uv &&
        heat && (
          <>
            <KpiStrip summary={summary} />
            <h2 className="mb-3 text-lg font-semibold text-police-text">
              Work waiting for the UV Cell
            </h2>
            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TILES.map((t) => {
                const n = uv[t.key]

                return (
                  <Link key={t.key} to={t.to} className="block">
                    <Card
                      padding="md"
                      className={`h-full transition-shadow hover:shadow-md ${
                        n ? "" : "opacity-70"
                      }`}
                    >
                      <p className="text-3xl font-bold text-police-text">{n}</p>
                      <p className="text-sm text-police-muted">{t.label}</p>
                      {n > 0 && (
                        <Badge variant={t.variant} className="mt-2">
                          Open
                        </Badge>
                      )}
                    </Card>
                  </Link>
                )
              })}
            </div>
            <Heatmap heat={heat} />
          </>
        )
      )}
    </div>
  )
}

const split = (s: { Traffic: number, LawAndOrder: number }) =>
  `TRF ${s.Traffic} · L&O ${s.LawAndOrder}`

const KpiStrip = ({ summary }: { summary: VehicleSummary }) => (
  <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
    <Link to="/uv/vehicles" className="block">
      <KPICard title="In custody" value={summary.total.all} variant="primary" />
      <p className="mt-1 text-center text-xs text-police-muted">
        {split(summary.total)}
      </p>
    </Link>
    {KPI_GROUPS.map((g) => (
      <Link key={g} to={`/uv/vehicles?group=${g}`} className="block">
        <KPICard
          title={GROUP_LABELS[g]}
          value={summary.groups[g].all}
          variant={g === "held" ? "danger" : "info"}
        />
        <p className="mt-1 text-center text-xs text-police-muted">
          {split(summary.groups[g])}
        </p>
      </Link>
    ))}
  </div>
)

const HEAT_GROUPS: CaseStatusGroup[] = [
  "tgpau",
  "notices",
  "unclaimed",
  "proclaimed",
  "claims",
  "held",
  "auction",
  "returned",
]

const heatClass = (n: number, max: number) => {
  if (!n) return "bg-transparent text-police-muted"

  const r = n / Math.max(max, 1)

  if (r > 0.66) return "bg-police-green text-white font-semibold"

  if (r > 0.33) return "bg-police-green/60 text-white font-medium"

  return "bg-police-green/20 text-police-text"
}

const Heatmap = ({ heat }: { heat: StationHeatmap }) => {
  const [showEmpty, setShowEmpty] = useState(false)

  const [sort, setSort] = useState<"lag" | "name" | "total">("lag")

  const rows = useMemo(() => {
    const list = heat.data.filter((r) => showEmpty || r.total > 0)

    return [...list].sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "total"
          ? b.total - a.total
          : b.lag - a.lag || b.total - a.total,
    )
  }, [heat, showEmpty, sort])

  const max = Math.max(
    0,
    ...heat.data.flatMap((r) => HEAT_GROUPS.map((g) => r.groups[g])),
  )

  const href = (
    stationId: string,
    stationName: string,
    group?: CaseStatusGroup,
  ) => {
    const p = new URLSearchParams({ stationId, stationName })

    if (group) p.set("group", group)

    return `/uv/vehicles?${p.toString()}`
  }

  return (
    <Card
      padding="none"
      header={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold">Stations by stage</span>
            <p className="text-xs text-police-muted">
              Click a cell to open those vehicles. “Lagging” counts TGPAU checks
              older than {heat.tgpauOverdueDays} days and notice steps that are
              due.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Select
              label="Sort"
              value={sort}
              options={[
                { value: "lag", label: "Most lagging" },

                { value: "total", label: "Most vehicles" },

                { value: "name", label: "Name" },
              ]}
              onChange={(e) =>
                setSort(e.target.value as "lag" | "name" | "total")
              }
            />
            <Checkbox
              label="Show stations with no vehicles"
              checked={showEmpty}
              onChange={(e) => setShowEmpty(e.target.checked)}
            />
          </div>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-police-border text-left text-xs uppercase tracking-wider text-police-muted">
              <th className="px-3 py-2">Police station</th>
              {HEAT_GROUPS.map((g) => (
                <th key={g} className="px-2 py-2 text-center">
                  {GROUP_LABELS[g]}
                </th>
              ))}
              <th className="px-2 py-2 text-center">Lagging</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={HEAT_GROUPS.length + 2}
                  className="px-3 py-6 text-center text-police-muted"
                >
                  No vehicles in your zones yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={r.id}
                className="border-b border-police-border last:border-0"
              >
                <td className="px-3 py-1.5">
                  <Link
                    to={href(r.id, r.name)}
                    className="block hover:underline"
                  >
                    <span className="block font-medium text-police-green">
                      {r.name}
                    </span>
                    <span className="block text-xs text-police-muted">
                      {[r.divisionName, r.zoneName].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                </td>
                {HEAT_GROUPS.map((g) => {
                  const n = r.groups[g]

                  return (
                    <td key={g} className="px-1 py-1 text-center">
                      {n ? (
                        <Link
                          to={href(r.id, r.name, g)}
                          aria-label={`${r.name}: ${n} ${GROUP_LABELS[g]}`}
                          className={`block rounded px-2 py-1.5 text-sm hover:ring-2 hover:ring-police-green/40 ${heatClass(n, max)}`}
                        >
                          {n}
                        </Link>
                      ) : (
                        <span className="text-police-muted">·</span>
                      )}
                    </td>
                  )
                })}
                <td className="px-2 py-1 text-center">
                  {r.lag ? (
                    <Badge variant={r.lag > 5 ? "danger" : "warning"}>
                      {r.lag}
                    </Badge>
                  ) : (
                    <span className="text-police-muted">0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

/* ── Batch list ──────────────────────────────────────────────────────────── */

export const BatchList = () => {
  const [params, setParams] = useSearchParams()

  const status = (params.get("status") ?? "") as BatchStatus | ""

  const page = Number(params.get("page") ?? "1") || 1

  const { data, loading, error } = useLoad<Paginated<UvBatchRow>>(
    () => staffApi.batches({ status: status || undefined, page, limit: 25 }),

    [status, page],
  )

  const columns: TableColumn<UvBatchRow>[] = [
    {
      key: "batch",

      label: "Batch",

      render: (b) => (
        <Link
          to={batchPath(b.id)}
          className="font-medium text-police-green hover:underline"
        >
          {b.batchNumber}
        </Link>
      ),
    },

    {
      key: "status",
      label: "Stage",
      render: (b) => <BatchStatusBadge status={b.status} />,
    },

    {
      key: "vehicles",
      label: "Vehicles",
      render: (b) => `${b.vehicleCount} from ${b.stationCount} station(s)`,
    },

    {
      key: "order",
      label: "CP order",
      render: (b) => b.proclamationOrderNumber ?? "—",
    },

    {
      key: "claim",

      label: "Claim period",

      render: (b) =>
        b.claimPeriodEndDate
          ? `${formatDate(b.claimPeriodStartDate)} – ${formatDate(b.claimPeriodEndDate)}`
          : "—",
    },

    {
      key: "created",
      label: "Created",
      render: (b) => `${formatDate(b.createdAt)} · ${b.createdByName ?? ""}`,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Proclamation batches"
        subtitle="Unclaimed vehicles grouped for the Commissioner's proclamation order"
        actions={
          <Link
            to="/uv/batches/new"
            className="police-btn inline-flex items-center gap-1 bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"
          >
            <Plus size={14} /> New batch
          </Link>
        }
      />
      <Card padding="md" className="mb-4">
        <Select
          label="Stage"
          value={status}
          options={[
            { value: "", label: "All stages" },

            ...(Object.keys(BATCH_STATUS) as BatchStatus[])

              .filter((s) => s !== "published")

              .map((s) => ({ value: s, label: BATCH_STATUS[s].label })),
          ]}
          onChange={(e) => {
            const next = new URLSearchParams(params)

            if (e.target.value) next.set("status", e.target.value)
            else next.delete("status")

            next.delete("page")

            setParams(next, { replace: true })
          }}
        />
      </Card>
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      <Card padding="none">
        <Table
          columns={columns}
          data={data?.data ?? []}
          loading={loading}
          emptyMessage="No batches yet."
          pageSize={25}
        />
      </Card>
      {data && data.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-police-muted">
            Page {data.page} of {data.totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={page <= 1}
              onClick={() =>
                setParams({
                  ...Object.fromEntries(params),
                  page: String(page - 1),
                })
              }
            >
              Previous
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= data.totalPages}
              onClick={() =>
                setParams({
                  ...Object.fromEntries(params),
                  page: String(page + 1),
                })
              }
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── New batch: creates a draft, then opens the builder ──────────────────── */

export const BatchNew = () => {
  const navigate = useNavigate()

  const [error, setError] = useState<string | null>(null)

  const [notes, setNotes] = useState("")

  const [saving, setSaving] = useState(false)

  const create = async () => {
    setSaving(true)

    setError(null)

    try {
      const b = await staffApi.createBatch({ notes })

      navigate(batchPath(b.id), { replace: true })
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader
        title="New proclamation batch"
        subtitle="Start a draft, then pick the unclaimed vehicles to include"
      />
      <Card padding="md">
        {error && (
          <Alert type="danger" className="mb-3">
            {error}
          </Alert>
        )}
        <Textarea
          label="Notes (optional)"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate("/uv/batches")}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="button" loading={saving} onClick={create}>
            Create draft
          </Button>
        </div>
      </Card>
    </div>
  )
}

/* ── Batch detail and two-pane builder ───────────────────────────────────── */

const Tick = ({ ok, label }: { ok: boolean, label: string }) => (
  <span
    className={`inline-flex items-center gap-0.5 text-xs ${
      ok ? "text-police-green" : "text-police-danger"
    }`}
  >
    {ok ? "✓" : "✗"} {label}
  </span>
)

const SheetButton = ({
  batch,
  format,
  children,
}: {
  batch: UvBatchDetail
  format: "pdf" | "xlsx"
  children: ReactNode
}) => {
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  return (
    <span className="inline-flex flex-col">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1"
        loading={busy}
        onClick={async () => {
          setBusy(true)

          setError(null)

          try {
            const res = await staffApi.batchSheet(batch.id, format)

            saveBlob(res.blob, res.fileName)
          } catch (e) {
            setError(errorMessage(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Download size={14} /> {children}
      </Button>
      {error && <span className="text-xs text-police-danger">{error}</span>}
    </span>
  )
}

export const BatchDetail = () => {
  const { id = "" } = useParams()

  const navigate = useNavigate()

  const {
    data: batch,
    setData,
    loading,
    error,
  } = useLoad(() => staffApi.batch(id), [id])

  const [busy, setBusy] = useState<string | null>(null)

  const [actionError, setActionError] = useState<string | null>(null)

  const [modal, setModal] =
    useState<"order" | "publish" | "submit" | "delete" | "handoff" | null>(null)

  const act = async (name: string, fn: () => Promise<UvBatchDetail | null>) => {
    setBusy(name)

    setActionError(null)

    try {
      const next = await fn()

      if (next) setData(next)

      setModal(null)
    } catch (e) {
      setActionError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  if (loading && !batch) return <Loading />

  if (!batch) return <Alert type="danger">{error ?? "Batch not found"}</Alert>

  const stepKey =
    batch.status === "cp_rejected"
      ? "cp_approved"
      : batch.status === "published"
        ? "claim_period_active"
        : batch.status

  const left = daysLeft(batch.claimPeriodEndDate)

  return (
    <div>
      <PageHeader
        title={`Batch ${batch.batchNumber}`}
        subtitle={`Created ${formatDate(batch.createdAt)} by ${batch.createdByName ?? "—"} · ${batch.vehicles.length} vehicle(s)`}
        actions={<BatchStatusBadge status={batch.status} />}
      />
      <Card padding="md" className="mb-4">
        <LifecycleStepper
          steps={BATCH_STEPS}
          current={stepKey}
          stopped={batch.status === "cp_rejected"}
          complete={batch.status === "claim_period_expired"}
          ariaLabel="Batch progress"
        />
      </Card>
      {(actionError ?? error) && (
        <Alert type="danger" className="mb-4">
          {actionError ?? error}
        </Alert>
      )}

      <Card padding="md" className="mb-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Facts
            rows={[
              [
                "Sent to CP",
                batch.submittedToCpAt
                  ? `${formatDate(batch.submittedToCpAt)} · ${batch.exportedByName ?? ""}`
                  : "Not yet",
              ],

              [
                "CP order",
                batch.order
                  ? `${batch.order.referenceNo} of ${formatDate(batch.order.orderDate)} (${batch.order.outcome})`
                  : "Not recorded",
              ],

              ["Authority", batch.cpApprovedBy ?? "—"],
            ]}
          />
          <Facts
            rows={[
              [
                "Published",
                batch.publicationDate
                  ? `${formatDate(batch.publicationDate)} · ${batch.pressNoteReference ?? ""}`
                  : "Not yet",
              ],

              [
                "Claim period",

                batch.claimPeriodEndDate
                  ? `${formatDate(batch.claimPeriodStartDate)} – ${formatDate(batch.claimPeriodEndDate)} (${batch.claimPeriodDays} days)`
                  : `${batch.claimPeriodDays} days from publication`,
              ],

              [
                "Public portal",
                batch.portalPublished
                  ? `Listed since ${formatDate(batch.portalPublishedAt)}`
                  : "Not listed",
              ],
            ]}
          />
          <Facts
            rows={[
              ["Notes", batch.notes ?? "—"],
              [
                "Handed off",
                batch.expiredAt ? formatDate(batch.expiredAt) : "—",
              ],
            ]}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-police-border pt-4">
          <SheetButton batch={batch} format="pdf">
            {batch.exportPdf ? "Submitted sheet (PDF)" : "Preview sheet (PDF)"}
          </SheetButton>
          <SheetButton batch={batch} format="xlsx">
            {batch.exportXlsx
              ? "Submitted sheet (XLSX)"
              : "Preview sheet (XLSX)"}
          </SheetButton>
          {batch.actions.submit && (
            <Button type="button" size="sm" onClick={() => setModal("submit")}>
              Submit to the CP
            </Button>
          )}
          {batch.actions.reopen && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              loading={busy === "reopen"}
              onClick={() =>
                act("reopen", () => staffApi.reopenBatch(batch.id))
              }
            >
              Reopen for changes
            </Button>
          )}
          {batch.actions.recordOrder && (
            <Button type="button" size="sm" onClick={() => setModal("order")}>
              Record CP order
            </Button>
          )}
          {batch.actions.publish && (
            <Button type="button" size="sm" onClick={() => setModal("publish")}>
              Record publication
            </Button>
          )}
          {batch.actions.portal && (
            <Button
              type="button"
              size="sm"
              variant={batch.portalPublished ? "ghost" : "secondary"}
              loading={busy === "portal"}
              onClick={() =>
                act("portal", () =>
                  staffApi.setBatchPortal(batch.id, !batch.portalPublished),
                )
              }
            >
              {batch.portalPublished
                ? "Remove from public portal"
                : "List on public portal"}
            </Button>
          )}
          {batch.actions.handOff && (
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => setModal("handoff")}
            >
              Hand off to auction side
            </Button>
          )}
          {batch.actions.remove && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setModal("delete")}
            >
              Delete draft
            </Button>
          )}
        </div>
        {batch.status === "claim_period_active" && left !== null && (
          <p className="mt-3 text-sm text-police-muted">
            {left > 0
              ? `${left} day(s) of the claim period left.`
              : "The claim period is over; vehicles are handed off within the hour, or now with the button above."}
          </p>
        )}
      </Card>

      {batch.status === "draft" && batch.actions.edit ? (
        <Builder batch={batch} onChange={setData} />
      ) : (
        <BatchVehicles batch={batch} />
      )}

      <ConfirmModal
        open={modal === "submit"}
        title="Submit to the Commissioner of Police"
        confirm="Submit"
        busy={busy === "submit"}
        onClose={() => setModal(null)}
        onConfirm={() => act("submit", () => staffApi.submitBatch(batch.id))}
      >
        The consolidated sheet (PDF and XLSX) of {batch.vehicles.length}{" "}
        vehicle(s) is stamped and stored against the batch, and the batch is
        locked. You can reopen it until the CP order is recorded.
      </ConfirmModal>
      <ConfirmModal
        open={modal === "delete"}
        title="Delete draft"
        confirm="Delete"
        danger
        busy={busy === "delete"}
        onClose={() => setModal(null)}
        onConfirm={() =>
          act("delete", async () => {
            await staffApi.deleteBatch(batch.id)

            navigate("/uv/batches", { replace: true })

            return null
          })
        }
      >
        The vehicles go back to the unclaimed list.
      </ConfirmModal>
      <ConfirmModal
        open={modal === "handoff"}
        title="Hand off to the auction side"
        confirm="Hand off"
        danger
        busy={busy === "handoff"}
        onClose={() => setModal(null)}
        onConfirm={() => act("handoff", () => staffApi.handOffBatch(batch.id))}
      >
        Vehicles still proclaimed move to “Claim period over” and become visible
        to the auction side. Vehicles under claim or court hold follow once that
        is resolved.
      </ConfirmModal>
      <Modal
        open={modal === "order"}
        onClose={() => setModal(null)}
        title={`CP order for ${batch.batchNumber}`}
      >
        <p className="mb-3 text-sm text-police-text">
          Record the Commissioner's order with its scanned copy.{" "}
          <strong>Approved</strong> proclaims the vehicles;
          <strong> Rejected</strong> returns them to the unclaimed list.
        </p>
        <ApprovalOrderForm
          defaults={{
            orderType: "proclamation",

            authority: "Commissioner of Police, Hyderabad",

            linkedType: "proclamation_batch",

            linkedId: batch.id,

            remarks: `Proclamation batch ${batch.batchNumber} (${batch.vehicles.length} vehicles)`,
          }}
          onSaved={(order: ApprovalOrder) =>
            act("order", () => staffApi.recordBatchOrder(batch.id, order.id))
          }
          onCancel={() => setModal(null)}
        />
      </Modal>
      <PublishModal
        batch={batch}
        open={modal === "publish"}
        onClose={() => setModal(null)}
        onDone={(b) => {
          setData(b)
          setModal(null)
        }}
      />
    </div>
  )
}

const Facts = ({ rows }: { rows: [string, string][] }) => (
  <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-1 text-sm">
    {rows.map(([k, v]) => (
      <div key={k} className="contents">
        <dt className="text-police-muted">{k}</dt>
        <dd className="text-police-text">{v}</dd>
      </div>
    ))}
  </dl>
)

const ConfirmModal = ({
  open,

  title,

  confirm,

  danger,

  busy,

  onClose,

  onConfirm,

  children,
}: {
  open: boolean

  title: string

  confirm: string

  danger?: boolean

  busy: boolean

  onClose: () => void

  onConfirm: () => void

  children: ReactNode
}) => (
  <Modal open={open} onClose={busy ? () => undefined : onClose} title={title}>
    <p className="text-sm text-police-text">{children}</p>
    <div className="mt-4 flex justify-end gap-2">
      <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
        Cancel
      </Button>
      <Button
        type="button"
        variant={danger ? "danger" : "primary"}
        loading={busy}
        onClick={onConfirm}
      >
        {confirm}
      </Button>
    </div>
  </Modal>
)

const PublishModal = ({
  batch,

  open,

  onClose,

  onDone,
}: {
  batch: UvBatchDetail

  open: boolean

  onClose: () => void

  onDone: (b: UvBatchDetail) => void
}) => {
  const [form, setForm] = useState({
    publicationDate: "",
    pressNoteReference: "",
    claimPeriodDays: "",
  })

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const [fields, setFields] = useState<Record<string, string>>({})

  useEffect(() => {
    if (open)
      setForm({
        publicationDate: todayIst(),
        pressNoteReference: "",
        claimPeriodDays: String(batch.claimPeriodDays),
      })
  }, [open, batch.claimPeriodDays])

  const days = Number(form.claimPeriodDays) || batch.claimPeriodDays

  const end = form.publicationDate
    ? new Date(
        new Date(`${form.publicationDate}T00:00:00+05:30`).getTime() +
          days * DAY,
      )
    : null

  const submit = async () => {
    setSaving(true)

    setError(null)

    setFields({})

    try {
      onDone(
        await staffApi.publishBatch(batch.id, {
          publicationDate: form.publicationDate,

          pressNoteReference: form.pressNoteReference,

          claimPeriodDays: days,
        }),
      )
    } catch (e) {
      const parsed = fieldErrors(e)

      setFields(parsed.fields)

      setError(parsed.form)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={`Publication of ${batch.batchNumber}`}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()

          void submit()
        }}
      >
        {error && (
          <Alert type="danger" className="mb-3">
            {error}
          </Alert>
        )}
        <p className="mb-3 text-sm text-police-text">
          The claim period starts on the publication date. When it ends,
          vehicles nobody claimed are handed off to the auction side
          automatically.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Publication date"
            type="date"
            required
            value={form.publicationDate}
            error={fields.publicationDate}
            onChange={(e) =>
              setForm((f) => ({ ...f, publicationDate: e.target.value }))
            }
          />
          <Input
            label="Claim period (days)"
            type="number"
            required
            value={form.claimPeriodDays}
            error={fields.claimPeriodDays}
            onChange={(e) =>
              setForm((f) => ({ ...f, claimPeriodDays: e.target.value }))
            }
          />
        </div>
        <Input
          label="Press note / gazette reference"
          required
          className="mt-3"
          value={form.pressNoteReference}
          error={fields.pressNoteReference}
          onChange={(e) =>
            setForm((f) => ({ ...f, pressNoteReference: e.target.value }))
          }
        />
        {end && !Number.isNaN(end.getTime()) && (
          <p className="mt-2 text-sm text-police-muted">
            Claim period ends on {formatDate(end.toISOString())}.
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Record publication
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/** Read-only list of the vehicles in a submitted / decided batch */

const BatchVehicles = ({ batch }: { batch: UvBatchDetail }) => (
  <Card
    padding="none"
    header={<span className="font-semibold">Vehicles in this batch</span>}
  >
    <Table
      data={batch.vehicles}
      emptyMessage="No vehicles."
      pageSize={50}
      columns={[
        {
          key: "vehicle",

          label: "Vehicle",

          render: (v) =>
            v.inScope ? (
              <Link
                to={recordPath(v.id)}
                className="font-medium text-police-green hover:underline"
              >
                {v.registrationNumber ?? v.collectionNumber}
              </Link>
            ) : (
              <span className="text-police-muted">
                {v.collectionNumber} (outside your zones)
              </span>
            ),
        },

        {
          key: "station",
          label: "Police station",
          render: (v) => v.stationName,
        },

        {
          key: "desc",
          label: "Details",
          render: (v) =>
            v.inScope
              ? [v.make, v.model, v.chassisNumber].filter(Boolean).join(" · ")
              : "—",
        },

        {
          key: "status",
          label: "Stage",
          render: (v) => <CaseStatusBadge status={v.status} />,
        },

        {
          key: "claim",

          label: "Open claim",

          render: (v) =>
            v.openClaim ? (
              <Badge variant="warning">{v.openClaim.claimNumber}</Badge>
            ) : (
              "—"
            ),
        },
      ]}
    />
  </Card>
)

const Builder = ({
  batch,
  onChange,
}: {
  batch: UvBatchDetail
  onChange: (b: UvBatchDetail) => void
}) => {
  const [q, setQ] = useState("")

  const [query, setQuery] = useState("")

  const [wing, setWing] = useState<"" | "Traffic" | "LawAndOrder">("")

  const [picked, setPicked] = useState<Set<string>>(new Set())

  const [removing, setRemoving] = useState<Set<string>>(new Set())

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const eligible = useLoad(
    () =>
      staffApi.eligibleForBatch({
        q: query || undefined,
        wing: wing || undefined,
      }),
    [query, wing, batch.vehicles.length],
  )

  const rows = eligible.data?.data ?? []

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set)

    if (next.has(id)) next.delete(id)
    else next.add(id)

    return next
  }

  const run = async (fn: () => Promise<UvBatchDetail>) => {
    setSaving(true)

    setError(null)

    try {
      onChange(await fn())

      setPicked(new Set())

      setRemoving(new Set())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const ready = (v: EligibleVehicle) => v.tgpauClear && v.noticesIssued >= 3

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card
        padding="none"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Eligible unclaimed vehicles ({rows.length})
            </span>
            <Button
              type="button"
              size="sm"
              disabled={!picked.size}
              loading={saving}
              onClick={() =>
                run(() => staffApi.addToBatch(batch.id, [...picked]))
              }
            >
              Add {picked.size || ""} to batch →
            </Button>
          </div>
        }
      >
        <form
          className="grid gap-2 border-b border-police-border p-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()

            setQuery(q.trim())
          }}
        >
          <Input
            label="Search"
            placeholder="Number or chassis"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="sm:col-span-2"
          />
          <Select
            label="Source"
            value={wing}
            options={[
              { value: "", label: "All" },

              { value: "Traffic", label: SOURCE_LABELS.Traffic },

              { value: "LawAndOrder", label: SOURCE_LABELS.LawAndOrder },
            ]}
            onChange={(e) =>
              setWing(e.target.value as "" | "Traffic" | "LawAndOrder")
            }
          />
        </form>
        {(error ?? eligible.error) && (
          <Alert type="danger" className="m-3">
            {error ?? eligible.error}
          </Alert>
        )}
        {eligible.loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-police-muted">
            No unclaimed vehicles are waiting for a batch.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-police-border px-3 py-2 text-sm">
              <Checkbox
                label="Select all ready"
                checked={
                  rows.filter(ready).length > 0 &&
                  rows.filter(ready).every((r) => picked.has(r.id))
                }
                onChange={(e) =>
                  setPicked(
                    e.target.checked
                      ? new Set(rows.filter(ready).map((r) => r.id))
                      : new Set(),
                  )
                }
              />
            </div>
            <ul className="max-h-[32rem] divide-y divide-police-border overflow-y-auto">
              {rows.map((v) => (
                <li key={v.id} className="flex items-start gap-3 px-3 py-2">
                  <Checkbox
                    checked={picked.has(v.id)}
                    onChange={() => setPicked((p) => toggle(p, v.id))}
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={recordPath(v.id)}
                      className="font-medium text-police-green hover:underline"
                    >
                      {v.registrationNumber ?? v.collectionNumber}
                    </Link>
                    <p className="truncate text-xs text-police-muted">
                      {v.collectionNumber} · {v.stationName} ·{" "}
                      {SOURCE_LABELS[v.sourceDepartment]} ·{" "}
                      {[v.make, v.model].filter(Boolean).join(" ")}
                    </p>
                    <div className="mt-0.5 flex flex-wrap gap-3">
                      <Tick ok={v.tgpauClear} label="TGPAU clear" />
                      <Tick
                        ok={v.noticesIssued >= 3}
                        label={`${v.noticesIssued}/3 notices`}
                      />
                      <Tick
                        ok={
                          v.noticesServed >= v.noticesIssued &&
                          v.noticesIssued > 0
                        }
                        label={`${v.noticesServed} served`}
                      />
                      {v.unclaimedSince && (
                        <span className="text-xs text-police-muted">
                          Unclaimed since {formatDate(v.unclaimedSince)}
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <Card
        padding="none"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              In this batch ({batch.vehicles.length})
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!removing.size}
              loading={saving}
              onClick={() =>
                run(() => staffApi.removeFromBatch(batch.id, [...removing]))
              }
            >
              ← Remove {removing.size || ""}
            </Button>
          </div>
        }
      >
        {batch.vehicles.length === 0 ? (
          <p className="p-6 text-center text-sm text-police-muted">
            Pick vehicles on the left to add them.
          </p>
        ) : (
          <ul className="max-h-[36rem] divide-y divide-police-border overflow-y-auto">
            {batch.vehicles.map((v) => (
              <li key={v.id} className="flex items-start gap-3 px-3 py-2">
                <Checkbox
                  checked={removing.has(v.id)}
                  onChange={() => setRemoving((p) => toggle(p, v.id))}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-police-text">
                    {v.registrationNumber ?? v.collectionNumber}
                  </p>
                  <p className="truncate text-xs text-police-muted">
                    {v.collectionNumber} · {v.stationName}
                  </p>
                </div>
                <CaseStatusBadge status={v.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

/* ── Claim period monitor ────────────────────────────────────────────────── */

export const ClaimPeriodMonitor = () => {
  const { can } = useAuth()

  const active = useLoad(
    () => staffApi.batches({ status: "claim_period_active", limit: 100 }),
    [],
  )

  const toPublish = useLoad(
    () => staffApi.batches({ status: "cp_approved", limit: 100 }),
    [],
  )

  const done = useLoad(
    () => staffApi.batches({ status: "claim_period_expired", limit: 10 }),
    [],
  )

  const [busy, setBusy] = useState<string | null>(null)

  const [error, setError] = useState<string | null>(null)

  const run = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id)

    setError(null)

    try {
      await fn()

      active.reload()

      toPublish.reload()

      done.reload()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const rows = [...(active.data?.data ?? [])].sort(
    (a, b) =>
      new Date(a.claimPeriodEndDate ?? 0).getTime() -
      new Date(b.claimPeriodEndDate ?? 0).getTime(),
  )

  const PortalButton = ({ b }: { b: UvBatchRow }) =>
    can("public:publish") ? (
      <Button
        type="button"
        size="sm"
        variant={b.portalPublished ? "ghost" : "secondary"}
        loading={busy === `portal-${b.id}`}
        onClick={() =>
          run(`portal-${b.id}`, () =>
            staffApi.setBatchPortal(b.id, !b.portalPublished),
          )
        }
      >
        {b.portalPublished ? "Unlist from portal" : "List on portal"}
      </Button>
    ) : null

  return (
    <div>
      <PageHeader
        title="Claim period monitor"
        subtitle="Proclaimed batches, their claim periods and their public portal listing"
      />
      {(error ?? active.error) && (
        <Alert type="danger" className="mb-4">
          {error ?? active.error}
        </Alert>
      )}
      <Card
        padding="md"
        className="mb-4"
        header={<span className="font-semibold">Running claim periods</span>}
      >
        {active.loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="text-sm text-police-muted">
            No claim period is running.
          </p>
        ) : (
          <ul className="space-y-4">
            {rows.map((b) => {
              const start = new Date(
                b.claimPeriodStartDate ?? b.createdAt,
              ).getTime()

              const end = new Date(
                b.claimPeriodEndDate ?? b.createdAt,
              ).getTime()

              const pct = Math.min(
                100,
                Math.max(
                  0,
                  ((Date.now() - start) / Math.max(end - start, 1)) * 100,
                ),
              )

              const left = daysLeft(b.claimPeriodEndDate) ?? 0

              return (
                <li key={b.id}>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>
                      <Link
                        to={batchPath(b.id)}
                        className="font-medium text-police-green hover:underline"
                      >
                        {b.batchNumber}
                      </Link>{" "}
                      · {b.vehicleCount} vehicle(s) · order{" "}
                      {b.proclamationOrderNumber ?? "—"}
                      {b.openClaims > 0 && (
                        <Badge variant="warning" className="ml-2">
                          {b.openClaims} open claim(s)
                        </Badge>
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      {b.portalPublished && (
                        <Badge variant="info">On portal</Badge>
                      )}
                      <PortalButton b={b} />
                      {left <= 0 && can("proclamation:manage") && (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          loading={busy === b.id}
                          onClick={() =>
                            run(b.id, () => staffApi.handOffBatch(b.id))
                          }
                        >
                          Hand off now
                        </Button>
                      )}
                    </span>
                  </div>
                  <div
                    className="h-3 w-full overflow-hidden rounded-full bg-police-light"
                    role="progressbar"
                    aria-valuenow={Math.round(pct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${b.batchNumber} claim period`}
                  >
                    <div
                      className={`h-full ${
                        left <= 30 ? "bg-police-warning" : "bg-police-green"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-0.5 flex justify-between text-xs text-police-muted">
                    <span>{formatDate(b.claimPeriodStartDate)}</span>
                    <span>{left > 0 ? `${left} day(s) left` : "Ended"}</span>
                    <span>{formatDate(b.claimPeriodEndDate)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          padding="none"
          header={
            <span className="font-semibold">
              CP approved, publication to record
            </span>
          }
        >
          <Table
            loading={toPublish.loading}
            data={toPublish.data?.data ?? []}
            emptyMessage="Nothing waiting for publication."
            columns={[
              {
                key: "b",

                label: "Batch",

                render: (b) => (
                  <Link
                    to={batchPath(b.id)}
                    className="font-medium text-police-green hover:underline"
                  >
                    {b.batchNumber}
                  </Link>
                ),
              },

              {
                key: "o",
                label: "CP order",
                render: (b) =>
                  `${b.proclamationOrderNumber ?? "—"} · ${formatDate(b.orderDate)}`,
              },

              {
                key: "p",
                label: "Portal",
                render: (b) => <PortalButton b={b} />,
              },
            ]}
          />
        </Card>
        <Card
          padding="none"
          header={<span className="font-semibold">Recently handed off</span>}
        >
          <Table
            loading={done.loading}
            data={done.data?.data ?? []}
            emptyMessage="No batch handed off yet."
            columns={[
              {
                key: "b",

                label: "Batch",

                render: (b) => (
                  <Link
                    to={batchPath(b.id)}
                    className="font-medium text-police-green hover:underline"
                  >
                    {b.batchNumber}
                  </Link>
                ),
              },

              { key: "v", label: "Vehicles", render: (b) => b.vehicleCount },

              {
                key: "e",
                label: "Handed off",
                render: (b) => formatDate(b.expiredAt),
              },
            ]}
          />
        </Card>
      </div>
    </div>
  )
}

/* ── Court holds (Police Admin and SHO) ──────────────────────────────────── */

export const CourtHolds = () => {
  const [status, setStatus] = useState<"" | "active" | "vacated">("active")

  const [q, setQ] = useState("")

  const [query, setQuery] = useState("")

  const [lifting, setLifting] = useState<CourtHoldRow | null>(null)

  const list = useLoad(
    () =>
      staffApi.courtHolds({
        status: status || undefined,
        q: query || undefined,
        limit: 100,
      }),
    [status, query],
  )

  const reload = useCallback(() => list.reload(), [list])

  return (
    <div>
      <PageHeader
        title="Court holds"
        subtitle="Vehicles frozen by a court order. Place a hold from the vehicle's page; the Police Admin lifts it."
      />
      <Card padding="md" className="mb-4">
        <form
          className="grid gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault()

            setQuery(q.trim())
          }}
        >
          <Input
            label="Search"
            placeholder="Case no., court, vehicle"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="md:col-span-3"
          />
          <Select
            label="Status"
            value={status}
            options={[
              { value: "active", label: "Active" },

              { value: "vacated", label: "Lifted" },

              { value: "", label: "All" },
            ]}
            onChange={(e) =>
              setStatus(e.target.value as "" | "active" | "vacated")
            }
          />
        </form>
      </Card>
      {list.error && (
        <Alert type="danger" className="mb-4">
          {list.error}
        </Alert>
      )}
      <Card padding="none">
        <Table
          loading={list.loading}
          data={list.data?.data ?? []}
          emptyMessage="No court holds."
          pageSize={25}
          columns={[
            {
              key: "v",

              label: "Vehicle",

              render: (h) => (
                <div>
                  <Link
                    to={recordPath(h.caseId)}
                    className="font-medium text-police-green hover:underline"
                  >
                    {h.registrationNumber ?? h.collectionNumber}
                  </Link>
                  <p className="text-xs text-police-muted">
                    {h.collectionNumber} · {h.stationName}
                  </p>
                </div>
              ),
            },

            {
              key: "c",

              label: "Court order",

              render: (h) => (
                <div>
                  <p>{h.caseNumber}</p>
                  <p className="text-xs text-police-muted">
                    {h.courtName} · {formatDate(h.stayOrderDate)}
                  </p>
                </div>
              ),
            },

            {
              key: "n",
              label: "Next hearing",
              render: (h) =>
                h.nextHearingDate ? formatDate(h.nextHearingDate) : "—",
            },

            {
              key: "s",

              label: "Status",

              render: (h) =>
                h.status === "active" ? (
                  <Badge variant="danger">Active</Badge>
                ) : (
                  <span className="text-sm">
                    Lifted {formatDate(h.vacatedAt)}
                    <span className="block text-xs text-police-muted">
                      {h.vacatedByName}
                    </span>
                  </span>
                ),
            },

            {
              key: "a",

              label: "",

              render: (h) =>
                h.actions?.lift ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setLifting(h)}
                  >
                    Lift
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>
      <CourtHoldLiftModal
        hold={lifting}
        onClose={() => setLifting(null)}
        onDone={() => {
          setLifting(null)

          reload()
        }}
      />
    </div>
  )
}
