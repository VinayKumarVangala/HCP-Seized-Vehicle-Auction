/**
 * SVAMS — Police stage screens (docs/FEATv3.md §5.1, §11 v3.3)
 * SHO dashboard, the vehicle register and the work queues: TGPAU checks, the
 * notice board, unclaimed recommendations and claims. Police Admin and Super
 * Admin use the register and the claims list read-only (Police Admin decides
 * claims). All data is scoped by the server.
 */

import { useCallback, useEffect, useMemo, useState } from "react"

import { Link, useNavigate, useSearchParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { useSourceFilter } from "../contexts/SourceFilterContext"

import { errorMessage, staffApi, type Paginated } from "../api/service"

import type {
  CaseStatus,
  CaseStatusGroup,
  ClaimRecord,
  CollectionNature,
  NoticeBoardRow,
  NoticeRecord,
  VehicleCaseRow,
  VehicleSummary,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  KPICard,
  PageHeader,
  Plus,
  Select,
  Spinner,
  Table,
  Upload,
  type TableColumn,
} from "../shared/ui"

import { formatDate } from "../shared/format"

import {
  CASE_STATUS_LABELS,
  CLAIM_STATE_LABELS,
  CLAIM_TYPE_LABELS,
  CaseStatusBadge,
  ClaimDecisionModal,
  ClaimHandoverModal,
  ClaimVerifyModal,
  ClaimWithdrawModal,
  GROUP_LABELS,
  NATURES,
  NoticeIssueModal,
  NoticePdfButton,
  NoticeServiceModal,
  SERVICE_LABELS,
  SOURCE_LABELS,
  TgpauModal,
  UnclaimedModal,
  vehicleTitle,
} from "../components/VehicleCase"

export const recordPath = (id: string) => `/records/${encodeURIComponent(id)}`

const VehicleCell = ({ row }: { row: VehicleCaseRow }) => (
  <div>
    <Link
      to={recordPath(row.id)}
      className="font-medium text-police-green hover:underline"
    >
      {vehicleTitle(row)}
    </Link>
    <p className="text-xs text-police-muted">
      {row.collectionNumber} ·{" "}
      {[row.make, row.model, row.color].filter(Boolean).join(" ")}
    </p>
  </div>
)

/* ── SHO dashboard ───────────────────────────────────────────────────────── */

const TASKS: {
  key: keyof VehicleSummary["tasks"]

  label: string

  to: string

  variant: "primary" | "warning" | "danger" | "info" | "success"
}[] = [
  {
    key: "tgpauPending",

    label: "TGPAU checks to record",

    to: "/sho/tgpau",

    variant: "warning",
  },

  {
    key: "tgpauBlocked",

    label: "TGPAU matches to resolve",

    to: "/sho/tgpau",

    variant: "danger",
  },

  {
    key: "noticeDue",

    label: "Notices due to issue",

    to: "/sho/notices",

    variant: "warning",
  },

  {
    key: "serviceNotConfirmed",

    label: "Notice service to record",

    to: "/sho/notices",

    variant: "info",
  },

  {
    key: "readyToClassify",

    label: "Ready to recommend unclaimed",

    to: "/sho/unclaimed",

    variant: "primary",
  },

  {
    key: "claimsToVerify",

    label: "Claims to verify",

    to: "/sho/claims",

    variant: "warning",
  },

  {
    key: "claimsAwaitingDecision",

    label: "Claims awaiting Police Admin",

    to: "/sho/claims",

    variant: "info",
  },

  {
    key: "handoverPending",

    label: "Approved claims to hand over",

    to: "/sho/claims",

    variant: "success",
  },
]

export const SHODashboard = () => {
  const { user } = useAuth()

  const [summary, setSummary] = useState<VehicleSummary | null>(null)

  const [recent, setRecent] = useState<VehicleCaseRow[]>([])

  const [error, setError] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    Promise.all([staffApi.vehicleSummary(), staffApi.vehicles({ limit: 8 })])

      .then(([s, r]) => {
        if (cancelled) return

        setSummary(s)

        setRecent(r.data)
      })

      .catch((e) => !cancelled && setError(errorMessage(e)))

      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
    }
  }, [])

  if (!user) return null

  const groups: CaseStatusGroup[] = [
    "tgpau",

    "notices",

    "unclaimed",

    "claims",

    "auction",

    "returned",
  ]

  return (
    <div>
      <PageHeader
        title={user.policeStationName ?? "My police station"}
        subtitle={`Station House Officer · ${user.name}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link
              to="/imports"
              className="police-btn border border-police-green bg-white px-4 py-2 text-sm font-medium text-police-green hover:bg-police-light"
            >
              Import vehicles
            </Link>
            <Link
              to="/sho/register"
              className="police-btn bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"
            >
              Register vehicle
            </Link>
          </div>
        }
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : (
        summary && (
          <>
            <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
              <Link to="/sho/vehicles" className="block">
                <KPICard
                  title="In custody"
                  value={summary.total.all}
                  variant="primary"
                />
              </Link>
              {groups.map((g) => (
                <Link key={g} to={`/sho/vehicles?group=${g}`} className="block">
                  <KPICard
                    title={GROUP_LABELS[g]}
                    value={summary.groups[g].all}
                    variant="info"
                  />
                </Link>
              ))}
            </div>
            <h2 className="mb-3 text-lg font-semibold text-police-text">
              Work waiting for you
            </h2>
            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TASKS.map((t) => {
                const n = summary.tasks[t.key]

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
          </>
        )
      )}
      <Card
        padding="none"
        header={
          <div className="flex items-center justify-between">
            <span className="font-semibold">Recently registered</span>
            <Link
              to="/sho/vehicles"
              className="text-sm font-medium text-police-green hover:underline"
            >
              All vehicles →
            </Link>
          </div>
        }
      >
        <Table
          loading={loading}
          data={recent}
          emptyMessage="No vehicles yet. Register one or import a list."
          columns={[
            {
              key: "vehicle",

              label: "Vehicle",

              render: (r) => <VehicleCell row={r} />,
            },

            {
              key: "nature",

              label: "Nature",

              render: (r) => r.collectionNature,
            },

            {
              key: "date",

              label: "Collected",

              render: (r) => formatDate(r.collectionDate),
            },

            {
              key: "status",

              label: "Stage",

              render: (r) => <CaseStatusBadge status={r.status} />,
            },
          ]}
        />
      </Card>
    </div>
  )
}

/* ── Vehicle register (list) ─────────────────────────────────────────────── */

const GROUP_OPTIONS = [
  { value: "", label: "All stages" },

  ...(Object.keys(GROUP_LABELS) as CaseStatusGroup[]).map((g) => ({
    value: g,

    label: GROUP_LABELS[g],
  })),
]

export const VehicleList = () => {
  const { user, can } = useAuth()

  const { source } = useSourceFilter()

  const [params, setParams] = useSearchParams()

  const [q, setQ] = useState(params.get("q") ?? "")

  const group = (params.get("group") ?? "") as CaseStatusGroup | ""

  const nature = (params.get("nature") ?? "") as CollectionNature | ""

  // Set by the UV Cell station heatmap

  const stationId = params.get("stationId") ?? ""

  // Set by the auction dashboard's stage funnel

  const status = (params.get("status") ?? "") as CaseStatus | ""

  const page = Number(params.get("page") ?? "1") || 1

  const [result, setResult] = useState<Paginated<VehicleCaseRow> | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)

    if (value) next.set(key, value)
    else next.delete(key)

    if (key !== "page") next.delete("page")

    setParams(next, { replace: true })
  }

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    setError(null)

    staffApi

      .vehicles({
        q: params.get("q") ?? undefined,

        group: group || undefined,

        nature: nature || undefined,

        source: source || undefined,

        stationId: stationId || undefined,

        status: status || undefined,

        page,

        limit: 25,
      })

      .then((r) => !cancelled && setResult(r))

      .catch((e) => !cancelled && setError(errorMessage(e)))

      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
    }
  }, [params, group, nature, source, stationId, status, page])

  const isSho = user?.role === "SHO"

  const columns: TableColumn<VehicleCaseRow>[] = [
    {
      key: "vehicle",

      label: "Vehicle",

      render: (r) => <VehicleCell row={r} />,
    },

    ...(!isSho
      ? [
          {
            key: "station",

            label: "Police station",

            render: (r: VehicleCaseRow) => r.stationName,
          },
        ]
      : []),

    {
      key: "source",

      label: "Source",

      render: (r) => SOURCE_LABELS[r.sourceDepartment],
    },

    { key: "nature", label: "Nature", render: (r) => r.collectionNature },

    {
      key: "owner",

      label: "Owner",

      render: (r) =>
        r.ownerName ?? <span className="text-police-muted">Unknown</span>,
    },

    {
      key: "date",

      label: "Collected",

      render: (r) => formatDate(r.collectionDate),
    },

    {
      key: "status",

      label: "Stage",

      render: (r) => <CaseStatusBadge status={r.status} />,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle={
          isSho
            ? "Every vehicle registered at your police station"
            : "Vehicles in your scope"
        }
        actions={
          can("vehicle:create") && (
            <div className="flex flex-wrap gap-2">
              <Link
                to="/imports"
                className="police-btn inline-flex items-center gap-1 border border-police-green bg-white px-4 py-2 text-sm font-medium text-police-green hover:bg-police-light"
              >
                <Upload size={14} /> Import
              </Link>
              <Link
                to="/sho/register"
                className="police-btn inline-flex items-center gap-1 bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"
              >
                <Plus size={14} /> Register vehicle
              </Link>
            </div>
          )
        }
      />
      <Card padding="md" className="mb-4">
        <form
          className="grid gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault()

            setParam("q", q.trim())
          }}
        >
          <Input
            label="Search"
            placeholder="Number, chassis, owner, make"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="md:col-span-2"
          />
          <Select
            label="Stage"
            value={group}
            options={GROUP_OPTIONS}
            onChange={(e) => setParam("group", e.target.value)}
          />
          <Select
            label="Nature"
            value={nature}
            options={[
              { value: "", label: "All" },

              ...NATURES.map((n) => ({ value: n, label: n })),
            ]}
            onChange={(e) => setParam("nature", e.target.value)}
          />
        </form>
        {status && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="info">Stage: {CASE_STATUS_LABELS[status]}</Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setParam("status", "")}
            >
              Show all stages
            </Button>
          </div>
        )}
        {stationId && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="info">
              Police station:{" "}
              {params.get("stationName") ??
                result?.data[0]?.stationName ??
                "selected"}
            </Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const next = new URLSearchParams(params)

                next.delete("stationId")

                next.delete("stationName")

                next.delete("page")

                setParams(next, { replace: true })
              }}
            >
              Show all stations
            </Button>
          </div>
        )}
      </Card>
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      <Card padding="none">
        <Table
          columns={columns}
          data={result?.data ?? []}
          loading={loading}
          emptyMessage="No vehicles match."
          pageSize={25}
        />
      </Card>
      {result && result.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-police-muted">
            Page {result.page} of {result.totalPages} · {result.total} vehicles
          </span>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={page <= 1}
              onClick={() => setParam("page", String(page - 1))}
            >
              Previous
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={page >= result.totalPages}
              onClick={() => setParam("page", String(page + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── TGPAU queue ─────────────────────────────────────────────────────────── */

export const TgpauQueue = () => {
  const [rows, setRows] = useState<VehicleCaseRow[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)

  const [target, setTarget] = useState<VehicleCaseRow | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      setRows((await staffApi.vehicles({ group: "tgpau", limit: 100 })).data)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div>
      <PageHeader
        title="TGPAU checks"
        subtitle="Check every vehicle with TGPAU before notices are sent. A cleared vehicle moves to the notice board."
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
      <Card padding="none">
        <Table
          loading={loading}
          data={rows}
          emptyMessage="No vehicles are waiting for a TGPAU check."
          columns={[
            {
              key: "vehicle",

              label: "Vehicle",

              render: (r) => <VehicleCell row={r} />,
            },

            {
              key: "chassis",

              label: "Chassis no.",

              render: (r) => (
                <span className="font-mono text-xs">{r.chassisNumber}</span>
              ),
            },

            {
              key: "date",

              label: "Collected",

              render: (r) => formatDate(r.collectionDate),
            },

            {
              key: "status",

              label: "Stage",

              render: (r) => <CaseStatusBadge status={r.status} />,
            },

            {
              key: "act",

              label: "",

              render: (r) => (
                <Button size="sm" onClick={() => setTarget(r)}>
                  Record result
                </Button>
              ),
            },
          ]}
        />
      </Card>
      <TgpauModal
        target={target}
        onClose={() => setTarget(null)}
        onDone={() => {
          setNotice(
            `TGPAU result saved for ${target?.collectionNumber ?? "the vehicle"}.`,
          )

          setTarget(null)

          void load()
        }}
      />
    </div>
  )
}

/* ── Notice board ────────────────────────────────────────────────────────── */

const NoticeChips = ({
  row,

  onService,
}: {
  row: NoticeBoardRow

  onService: (n: NoticeRecord) => void
}) => (
  <div className="flex flex-wrap gap-2">
    {[1, 2, 3].map((seq) => {
      const n = row.notices.find((x) => x.noticeSequence === seq)

      if (!n) return <Badge key={seq}>N{seq} —</Badge>

      const s = SERVICE_LABELS[n.serviceStatus] ?? {
        label: n.serviceStatus,

        variant: "default" as const,
      }

      return (
        <span key={seq} className="inline-flex flex-col items-start gap-1">
          <Badge variant={s.variant}>
            N{seq} · {formatDate(n.issueDate)} · {s.label}
          </Badge>
          <span className="flex gap-1">
            <NoticePdfButton caseId={row.id} seq={seq} label="PDF" />
            {(n.serviceStatus === "sent" || n.serviceStatus === "pending") && (
              <Button size="sm" variant="ghost" onClick={() => onService(n)}>
                Record service
              </Button>
            )}
          </span>
        </span>
      )
    })}
  </div>
)

export const NoticeBoard = () => {
  const [rows, setRows] = useState<NoticeBoardRow[]>([])

  const [noticeRule, setNoticeRule] = useState<{
    intervalDays: number

    basis: string
  } | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const [filter, setFilter] = useState<"all" | "due" | "service" | "waiting">(
    "all",
  )

  const [issue, setIssue] = useState<NoticeBoardRow | null>(null)

  const [service, setService] = useState<{
    row: NoticeBoardRow

    notice: NoticeRecord
  } | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      const res = await staffApi.noticeBoard()

      setRows(res.data)

      setNoticeRule(res.settings)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const shown = useMemo(
    () =>
      rows.filter((r) =>
        filter === "due"
          ? r.schedule.canIssue
          : filter === "service"
            ? r.schedule.pendingService.length > 0
            : filter === "waiting"
              ? !r.schedule.canIssue && !r.schedule.readyToClassify
              : true,
      ),

    [rows, filter],
  )

  const FILTERS = [
    { key: "all" as const, label: `All (${rows.length})` },

    {
      key: "due" as const,

      label: `Notice due (${rows.filter((r) => r.schedule.canIssue).length})`,
    },

    {
      key: "service" as const,

      label: `Service to record (${rows.filter((r) => r.schedule.pendingService.length).length})`,
    },

    { key: "waiting" as const, label: "Waiting" },
  ]

  return (
    <div>
      <PageHeader
        title="Notice board"
        subtitle={
          noticeRule
            ? `Three notices per vehicle, at least ${noticeRule.intervalDays} days apart (counted from the ${
                noticeRule.basis === "service" ? "service" : "issue"
              } date of the previous notice).`
            : "Three notices per vehicle"
        }
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <div
        className="mb-3 flex flex-wrap gap-1"
        role="group"
        aria-label="Show vehicles"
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
      <Card padding="none">
        <Table
          loading={loading}
          data={shown}
          emptyMessage="No vehicles in the notice stage."
          columns={[
            {
              key: "vehicle",

              label: "Vehicle",

              render: (r) => <VehicleCell row={r} />,
            },

            {
              key: "owner",

              label: "Owner",

              render: (r) =>
                r.ownerName ?? (
                  <span className="text-police-muted">Unknown</span>
                ),
            },

            {
              key: "notices",

              label: "Notices",

              render: (r) => (
                <NoticeChips
                  row={r}
                  onService={(n) => setService({ row: r, notice: n })}
                />
              ),
            },

            {
              key: "next",

              label: "Next step",

              render: (r) =>
                r.schedule.canIssue ? (
                  <Button size="sm" onClick={() => setIssue(r)}>
                    Issue notice {r.schedule.nextSequence}
                  </Button>
                ) : r.schedule.readyToClassify ? (
                  <Link
                    to="/sho/unclaimed"
                    className="text-sm font-medium text-police-green hover:underline"
                  >
                    Recommend unclaimed →
                  </Link>
                ) : (
                  <span className="text-xs text-police-muted">
                    {r.schedule.waitingFor.join(" · ") || "—"}
                  </span>
                ),
            },
          ]}
        />
      </Card>
      <NoticeIssueModal
        target={
          issue && issue.schedule.nextSequence
            ? {
                id: issue.id,

                collectionNumber: issue.collectionNumber,

                sequence: issue.schedule.nextSequence,

                ownerName: issue.ownerName,

                ownerAddress: issue.ownerAddress,

                earliest: issue.schedule.nextAllowedFrom,
              }
            : null
        }
        onClose={() => setIssue(null)}
        onDone={(n) => {
          setMessage(
            `Issued ${n.noticeNumber}. Download the PDF from the board to print it.`,
          )

          setIssue(null)

          void load()
        }}
      />
      <NoticeServiceModal
        target={
          service
            ? {
                id: service.row.id,

                collectionNumber: service.row.collectionNumber,

                notice: service.notice,
              }
            : null
        }
        onClose={() => setService(null)}
        onDone={() => {
          setMessage(
            `Service of ${service?.notice.noticeNumber ?? "the notice"} recorded.`,
          )

          setService(null)

          void load()
        }}
      />
    </div>
  )
}

/* ── Unclaimed recommendations ───────────────────────────────────────────── */

export const UnclaimedQueue = () => {
  const [ready, setReady] = useState<NoticeBoardRow[]>([])

  const [done, setDone] = useState<VehicleCaseRow[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const [target, setTarget] = useState<NoticeBoardRow | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      const [board, list] = await Promise.all([
        staffApi.noticeBoard(),

        staffApi.vehicles({ group: "unclaimed", limit: 100 }),
      ])

      setReady(board.data.filter((r) => r.schedule.readyToClassify))

      setDone(list.data)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div>
      <PageHeader
        title="Unclaimed vehicles"
        subtitle="Recommend vehicles as unclaimed after three notices. The Police Admin (UV Cell) takes them to proclamation."
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <h2 className="mb-2 text-lg font-semibold text-police-text">
        Ready to recommend
      </h2>
      <Card padding="none" className="mb-6">
        <Table
          loading={loading}
          data={ready}
          emptyMessage="No vehicle has completed its three notices yet."
          columns={[
            {
              key: "vehicle",

              label: "Vehicle",

              render: (r) => <VehicleCell row={r} />,
            },

            {
              key: "n3",

              label: "Last notice",

              render: (r) =>
                formatDate(r.notices[r.notices.length - 1]?.issueDate),
            },

            {
              key: "served",

              label: "Served",

              render: (r) =>
                `${r.notices.filter((n) => n.serviceStatus === "service_confirmed").length} of ${r.notices.length}`,
            },

            {
              key: "act",

              label: "",

              render: (r) => (
                <Button size="sm" onClick={() => setTarget(r)}>
                  Recommend unclaimed
                </Button>
              ),
            },
          ]}
        />
      </Card>
      <h2 className="mb-2 text-lg font-semibold text-police-text">
        Recommended
      </h2>
      <Card padding="none">
        <Table
          loading={loading}
          data={done}
          emptyMessage="None yet."
          columns={[
            {
              key: "vehicle",

              label: "Vehicle",

              render: (r) => <VehicleCell row={r} />,
            },

            {
              key: "date",

              label: "Collected",

              render: (r) => formatDate(r.collectionDate),
            },

            {
              key: "status",

              label: "Stage",

              render: (r) => <CaseStatusBadge status={r.status} />,
            },
          ]}
        />
      </Card>
      <UnclaimedModal
        target={target}
        onClose={() => setTarget(null)}
        onDone={() => {
          setMessage(
            `${target?.collectionNumber ?? "The vehicle"} is now recorded as unclaimed.`,
          )

          setTarget(null)

          void load()
        }}
      />
    </div>
  )
}

/* ── Claims ──────────────────────────────────────────────────────────────── */

export const ClaimsScreen = () => {
  const { user, can } = useAuth()

  const navigate = useNavigate()

  const [open, setOpen] = useState(true)

  const [rows, setRows] = useState<ClaimRecord[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const [verify, setVerify] = useState<ClaimRecord | null>(null)

  const [handover, setHandover] = useState<ClaimRecord | null>(null)

  const [withdraw, setWithdraw] = useState<ClaimRecord | null>(null)

  const [decide, setDecide] = useState<ClaimRecord | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      setRows(
        (
          await staffApi.claims({
            ...(open && { open: "true" as const }),

            limit: 100,
          })
        ).data,
      )
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [open])

  useEffect(() => {
    void load()
  }, [load])

  const isSho = user?.role === "SHO"

  const isPa = user?.role === "PoliceAdmin"

  const isAa = user?.role === "AuctionAdmin"

  const isAi = user?.role === "AuctionIncharge"

  // Re-claims raised on the auction side are decided by the Auction Admin

  const decides = (r: ClaimRecord) => (r.stage === "auction" ? isAa : isPa)

  const done = (text: string) => {
    setMessage(text)

    setVerify(null)

    setHandover(null)

    setWithdraw(null)

    setDecide(null)

    void load()
  }

  return (
    <div>
      <PageHeader
        title="Ownership claims"
        subtitle={
          isPa
            ? "Claims verified by the stations wait for your decision, recorded with the order."
            : isAa || isAi
              ? "Re-claims on vehicles at the auction stage. The station verifies the documents, the Auction Admin decides with the CP order, and the station hands the vehicle over."
              : "Register claims on a vehicle's page. Verify the documents here; the Police Admin decides, then you hand the vehicle over."
        }
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <div className="mb-3 flex gap-1" role="group" aria-label="Show claims">
        <Button
          size="sm"
          variant={open ? "primary" : "ghost"}
          aria-pressed={open}
          onClick={() => setOpen(true)}
        >
          Open
        </Button>
        <Button
          size="sm"
          variant={!open ? "primary" : "ghost"}
          aria-pressed={!open}
          onClick={() => setOpen(false)}
        >
          All
        </Button>
      </div>
      <Card padding="none">
        <Table
          loading={loading}
          data={rows}
          emptyMessage="No claims."
          onRowClick={(r) => navigate(recordPath(r.collectionRecordId))}
          columns={[
            {
              key: "claim",

              label: "Claim",

              render: (r) => (
                <div>
                  <p className="font-medium">{r.claimNumber}</p>
                  <p className="text-xs text-police-muted">
                    {formatDate(r.filedAt)}
                  </p>
                </div>
              ),
            },

            {
              key: "vehicle",

              label: "Vehicle",

              render: (r) => (
                <div>
                  <p>
                    {r.registrationNumber ??
                      `…${(r.chassisNumber ?? "").slice(-5)}`}
                  </p>
                  <p className="text-xs text-police-muted">
                    {r.collectionNumber}
                    {!isSho && r.stationName ? ` · ${r.stationName}` : ""}
                  </p>
                </div>
              ),
            },

            {
              key: "claimant",

              label: "Claimant",

              render: (r) => (
                <div>
                  <p>{r.claimantName}</p>
                  <p className="text-xs text-police-muted">
                    {CLAIM_TYPE_LABELS[r.claimType]}
                  </p>
                </div>
              ),
            },

            {
              key: "status",

              label: "Status",

              render: (r) => {
                const s = CLAIM_STATE_LABELS[r.status] ?? {
                  label: r.status,

                  variant: "default" as const,
                }

                return <Badge variant={s.variant}>{s.label}</Badge>
              },
            },

            {
              key: "act",

              label: "",

              render: (r) => (
                // Row clicks open the vehicle; the buttons act on the claim

                <div
                  className="flex flex-wrap gap-1"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  role="presentation"
                >
                  {isSho &&
                    can("claim:verify-documents") &&
                    ["registered", "documents_pending", "discrepancy"].includes(
                      r.status,
                    ) && (
                      <Button size="sm" onClick={() => setVerify(r)}>
                        Verify
                      </Button>
                    )}
                  {isSho && r.status === "approved" && (
                    <Button size="sm" onClick={() => setHandover(r)}>
                      Hand over
                    </Button>
                  )}
                  {decides(r) &&
                    [
                      "verified",

                      "discrepancy",

                      "documents_pending",

                      "registered",
                    ].includes(r.status) && (
                      <Button size="sm" onClick={() => setDecide(r)}>
                        Record decision
                      </Button>
                    )}
                  {(isSho || isPa || (isAi && r.stage === "auction")) &&
                    [
                      "registered",

                      "documents_pending",

                      "verified",

                      "discrepancy",
                    ].includes(r.status) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setWithdraw(r)}
                      >
                        Withdraw
                      </Button>
                    )}
                </div>
              ),
            },
          ]}
        />
      </Card>
      <ClaimVerifyModal
        claim={verify}
        onClose={() => setVerify(null)}
        onDone={() =>
          done(`Verification of ${verify?.claimNumber ?? "the claim"} saved.`)
        }
      />
      <ClaimHandoverModal
        claim={handover}
        onClose={() => setHandover(null)}
        onDone={() =>
          done(
            `Vehicle handed over to ${handover?.claimantName ?? "the claimant"}.`,
          )
        }
      />
      <ClaimWithdrawModal
        claim={withdraw}
        onClose={() => setWithdraw(null)}
        onDone={() =>
          done(`${withdraw?.claimNumber ?? "The claim"} was withdrawn.`)
        }
      />
      <ClaimDecisionModal
        claim={decide}
        onClose={() => setDecide(null)}
        onDone={() =>
          done(`Decision recorded on ${decide?.claimNumber ?? "the claim"}.`)
        }
      />
    </div>
  )
}
