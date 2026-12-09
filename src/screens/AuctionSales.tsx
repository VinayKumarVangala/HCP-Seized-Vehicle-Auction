/**
 * SVAMS — auction stage screens (docs/FEATv3.md §5.4–5.5, §11 v3.5)
 * Auction Admin: dashboard, disposal proposals with the CP order, auction
 * events and lots, the approvals inbox. Auction Incharge: desk, lot queues
 * (results, payments, handover), scrap disposal, requests. The server checks
 * scope and every stage rule again.
 */

import { useEffect, useMemo, useState, type ReactNode } from "react"

import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { staffApi } from "../api/service"

import type {
  ApprovalOrder,
  AuctionDashboardData,
  AuctionRequestRow,
  AuctionRequestType,
  CaseStatus,
  LotQueueRow,
  LotQueueView,
  ProposalDetail,
  ProposalEligible,
  ProposalRow,
  ProposalStatus,
  SaleEventDetail,
  SaleEventRow,
  SaleEventStatus,
  SaleLot,
  ScrapDisposalRow,
  ScrapEligible,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  PageHeader,
  Plus,
  Select,
  Table,
  Tabs,
  Textarea,
  type TableColumn,
} from "../shared/ui"

import { formatDate, formatDateTime } from "../shared/format"

import { ApprovalOrderForm } from "../components/ApprovalOrder"

import {
  AuctionVehicleCell,
  CLASSIFICATION,
  DecideRequestModal,
  DownloadButton,
  EVENT_STATUS,
  HandoverModal,
  LOT_STATUS,
  Loading,
  LotResultModal,
  PROPOSAL_STATUS,
  PaymentModal,
  ProofBadges,
  REQUEST_TYPE,
  RequestModal,
  ScrapDisposalModal,
  StatusChip,
  inr,
  useLoad,
  useProofCaution,
  useSave,
  type LotRef,
} from "../components/AuctionStage"

import {
  CASE_STATUS_LABELS,
  FilePicker,
  todayIst,
} from "../components/VehicleCase"

import { Facts, LINK_BTN, Pager } from "./AuctionRto"

import { ImportTypeCard } from "./Imports"

const proposalPath = (id: string) =>
  `/auction/proposals/${encodeURIComponent(id)}`

const eventPath = (id: string) => `/auction/events/${encodeURIComponent(id)}`

/** Confirmation with a busy state and an error line */

const Confirm = ({
  open,

  title,

  confirm,

  danger,

  onClose,

  onConfirm,

  children,
}: {
  open: boolean

  title: string

  confirm: string

  danger?: boolean

  onClose: () => void

  onConfirm: () => Promise<void>

  children: ReactNode
}) => {
  const s = useSave()

  return (
    <Modal
      open={open}
      onClose={s.saving ? () => undefined : onClose}
      title={title}
    >
      <div className="text-sm text-police-text">{children}</div>
      {s.error && (
        <Alert type="danger" className="mt-3">
          {s.error}
        </Alert>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={s.saving}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          loading={s.saving}
          onClick={() => s.run(onConfirm)}
        >
          {confirm}
        </Button>
      </div>
    </Modal>
  )
}

const StatusFilter = <K extends string,>({
  map,

  value,

  onChange,
}: {
  map: Record<K, { label: string }>

  value: string

  onChange: (v: string) => void
}) => (
  <Select
    label="Stage"
    value={value}
    options={[
      { value: "", label: "All stages" },

      ...(Object.keys(map) as K[]).map((k) => ({
        value: k,
        label: map[k].label,
      })),
    ]}
    onChange={(e) => onChange(e.target.value)}
  />
)

/** Reads ?status and ?page and writes them back */

const useListParams = () => {
  const [params, setParams] = useSearchParams()

  const status = params.get("status") ?? ""

  const page = Number(params.get("page") ?? "1") || 1

  const setStatus = (v: string) => {
    const next = new URLSearchParams(params)

    if (v) next.set("status", v)
    else next.delete("status")

    next.delete("page")

    setParams(next, { replace: true })
  }

  const setPage = (p: number) =>
    setParams({ ...Object.fromEntries(params), page: String(p) })

  return { status, page, setStatus, setPage }
}

/* ── Dashboards ──────────────────────────────────────────────────────────── */

type TaskKey = keyof AuctionDashboardData["tasks"]

const AA_TILES: {
  key: TaskKey
  label: string
  to: string
  variant: "primary" | "warning" | "danger" | "info"
}[] = [
  {
    key: "requestsPending",
    label: "Incharge requests to decide",
    to: "/auction/inbox",
    variant: "warning",
  },

  {
    key: "reclaimsToDecide",
    label: "Re-claims to decide",
    to: "/auction/inbox",
    variant: "warning",
  },

  {
    key: "proposalsAwaitingOrder",
    label: "Proposals awaiting the CP order",
    to: "/auction/proposals?status=submitted",
    variant: "warning",
  },

  {
    key: "paymentsToVerify",
    label: "Payments to verify",
    to: "/auction/lots?view=to_verify",
    variant: "danger",
  },

  {
    key: "rtoInProgress",
    label: "RTO batches with the inspector",
    to: "/auction/rto-batches?status=forwarded",
    variant: "info",
  },

  {
    key: "eventsDraft",
    label: "Draft auction events",
    to: "/auction/events?status=draft",
    variant: "primary",
  },

  {
    key: "eventsToClose",
    label: "Scheduled events",
    to: "/auction/events?status=scheduled",
    variant: "info",
  },

  {
    key: "paymentsOverdue",
    label: "Payments overdue",
    to: "/auction/lots?view=payments_pending",
    variant: "danger",
  },
]

const AI_TILES: typeof AA_TILES = [
  {
    key: "lotsAwaitingResults",
    label: "Lots awaiting results",
    to: "/auction/lots?view=awaiting_results",
    variant: "warning",
  },

  {
    key: "paymentsPending",
    label: "Sold, payment not recorded",
    to: "/auction/lots?view=payments_pending",
    variant: "warning",
  },

  {
    key: "paymentsOverdue",
    label: "Payments overdue",
    to: "/auction/lots?view=payments_pending",
    variant: "danger",
  },

  {
    key: "handoversPending",
    label: "Verified, to hand over",
    to: "/auction/lots?view=handover_pending",
    variant: "primary",
  },

  {
    key: "paymentsToVerify",
    label: "Payments with the Auction Admin",
    to: "/auction/lots?view=to_verify",
    variant: "info",
  },

  {
    key: "requestsPending",
    label: "Your requests pending",
    to: "/auction/requests",
    variant: "info",
  },

  {
    key: "reclaimsOpen",
    label: "Open re-claims",
    to: "/auction/claims",
    variant: "info",
  },
]

/** Vehicle stages on the auction side, in order */

const FUNNEL: CaseStatus[] = [
  "claim_period_expired",

  "rto_forwarded",

  "roadworthy",

  "scrap",

  "proposal_pending",

  "auction_approved",

  "in_auction",

  "sold",

  "unsold",

  "handed_over",

  "scrap_disposed",

  "on_hold_reclaim",

  "court_hold",
]

const Funnel = ({ data }: { data: AuctionDashboardData }) => {
  const rows = FUNNEL.map((status) => {
    const of = data.byStatus.filter((r) => r.status === status)

    const sum = (f: (r: typeof of[number]) => boolean) =>
      of.filter(f).reduce((a, r) => a + r.n, 0)

    return {
      status,

      total: sum(() => true),

      trf: sum((r) => r.source === "Traffic"),

      lo: sum((r) => r.source === "LawAndOrder"),

      scrap: sum((r) => r.category === "scrap"),

      road: sum((r) => r.category === "roadworthy"),
    }
  })

  const max = Math.max(1, ...rows.map((r) => r.total))

  return (
    <Card
      padding="md"
      header={<span className="font-semibold">Vehicles by stage</span>}
    >
      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.status}
            className="grid grid-cols-[11rem_1fr_auto] items-center gap-3 text-sm"
          >
            <Link
              to={`/auction/vehicles?status=${r.status}`}
              className="truncate text-police-green hover:underline"
            >
              {CASE_STATUS_LABELS[r.status]}
            </Link>
            <div className="h-3 rounded bg-police-light">
              <div
                className="h-3 rounded bg-police-green"
                style={{ width: `${(r.total / max) * 100}%` }}
              />
            </div>
            <span className="w-40 text-right text-xs text-police-muted">
              <strong className="text-sm text-police-text">{r.total}</strong> ·
              TRF {r.trf} · L&amp;O {r.lo}
              {r.status === "auction_approved" && r.total > 0 && (
                <span className="block">
                  {r.road} to auction · {r.scrap} to scrap
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

const Tiles = ({
  tiles,
  data,
}: {
  tiles: typeof AA_TILES
  data: AuctionDashboardData
}) => (
  <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {tiles.map((t) => {
      const n = data.tasks[t.key]

      return (
        <Link key={`${t.key}-${t.label}`} to={t.to} className="block">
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
)

const UpcomingEvents = ({ data }: { data: AuctionDashboardData }) => (
  <Card
    padding="none"
    header={<span className="font-semibold">Auction events</span>}
  >
    {data.events.length === 0 ? (
      <p className="p-6 text-center text-sm text-police-muted">
        No open auction events.
      </p>
    ) : (
      <ul className="divide-y divide-police-border">
        {data.events.map((e) => (
          <li
            key={e.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
          >
            <div>
              <Link
                to={eventPath(e.id)}
                className="font-medium text-police-green hover:underline"
              >
                {e.eventNumber} · {e.title}
              </Link>
              <p className="text-xs text-police-muted">
                {formatDate(e.eventDate)} · {e.venue} · {e.lots} lot(s)
              </p>
            </div>
            <StatusChip map={EVENT_STATUS} value={e.status} />
          </li>
        ))}
      </ul>
    )}
  </Card>
)

export const AuctionAdminDashboard = () => {
  const { user } = useAuth()

  const { data, loading, error } = useLoad(
    () => staffApi.auctionDashboard(),
    [],
  )

  if (!user) return null

  return (
    <div>
      <PageHeader
        title="Auction cell"
        subtitle={`Auction Admin · ${user.name}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/auction/rto-batches/new" className={LINK_BTN}>
              <Plus size={14} /> RTO batch
            </Link>
            <Link to="/auction/proposals/new" className={LINK_BTN}>
              <Plus size={14} /> Proposal
            </Link>
            <Link to="/auction/events/new" className={LINK_BTN}>
              <Plus size={14} /> Event
            </Link>
          </div>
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
        data && (
          <>
            <Tiles tiles={AA_TILES} data={data} />
            <div className="grid gap-4 xl:grid-cols-2">
              <Funnel data={data} />
              <div className="space-y-4">
                <UpcomingEvents data={data} />
                <Card
                  padding="none"
                  header={
                    <span className="font-semibold">Auction Inspectors</span>
                  }
                >
                  {data.inspectors.length === 0 ? (
                    <p className="p-6 text-center text-sm text-police-muted">
                      No vehicles with Auction Inspectors.
                    </p>
                  ) : (
                    <ul className="divide-y divide-police-border">
                      {data.inspectors.map((i) => (
                        <li key={i.id} className="px-4 py-3 text-sm">
                          <div className="flex justify-between">
                            <span>{i.name}</span>
                            <span className="text-police-muted">
                              {i.inspected} of {i.assigned} inspected
                            </span>
                          </div>
                          <div className="mt-1 h-2 rounded bg-police-light">
                            <div
                              className="h-2 rounded bg-police-green"
                              style={{
                                width: `${(i.inspected / Math.max(1, i.assigned)) * 100}%`,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          </>
        )
      )}
    </div>
  )
}

export const AuctionInchargeDashboard = () => {
  const { user } = useAuth()

  const { data, loading, error } = useLoad(
    () => staffApi.auctionDashboard(),
    [],
  )

  if (!user) return null

  return (
    <div>
      <PageHeader
        title="Auction desk"
        subtitle={`Auction Incharge · ${user.name}`}
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {loading && !data ? (
        <Loading />
      ) : (
        data && (
          <>
            <Tiles tiles={AI_TILES} data={data} />
            <div className="grid gap-4 xl:grid-cols-2">
              <UpcomingEvents data={data} />
              <Funnel data={data} />
            </div>
          </>
        )
      )}
    </div>
  )
}

/* ── Disposal proposals ──────────────────────────────────────────────────── */

export const ProposalList = () => {
  const { user } = useAuth()

  const l = useListParams()

  const { data, loading, error } = useLoad(
    () =>
      staffApi.proposals({
        ...(l.status && { status: l.status as ProposalStatus }),
        page: l.page,
        limit: 25,
      }),

    [l.status, l.page],
  )

  const columns: TableColumn<ProposalRow>[] = [
    {
      key: "no",

      label: "Proposal",

      render: (p) => (
        <Link
          to={proposalPath(p.id)}
          className="font-medium text-police-green hover:underline"
        >
          {p.proposalNumber}
        </Link>
      ),
    },

    {
      key: "status",
      label: "Stage",
      render: (p) => <StatusChip map={PROPOSAL_STATUS} value={p.status} />,
    },

    {
      key: "vehicles",

      label: "Vehicles",

      render: (p) =>
        `${p.vehicleCount} (${p.roadworthyCount} roadworthy · ${p.scrapCount} scrap)`,
    },

    {
      key: "reserve",
      label: "Reserve total",
      render: (p) => inr(p.reserveTotal),
    },

    {
      key: "order",
      label: "CP order",
      render: (p) =>
        p.orderNumber ? `${p.orderNumber} · ${formatDate(p.orderDate)}` : "—",
    },

    {
      key: "created",
      label: "Created",
      render: (p) => `${formatDate(p.createdAt)} · ${p.createdByName}`,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Disposal proposals"
        subtitle="Classified vehicles with reserve prices, sent to the Commissioner for the disposal order"
        actions={
          user?.role === "AuctionAdmin" && (
            <Link to="/auction/proposals/new" className={LINK_BTN}>
              <Plus size={14} /> New proposal
            </Link>
          )
        }
      />
      <Card padding="md" className="mb-4">
        <StatusFilter
          map={PROPOSAL_STATUS}
          value={l.status}
          onChange={l.setStatus}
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
          emptyMessage="No proposals yet."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          onPage={l.setPage}
        />
      )}
    </div>
  )
}

/** Picks classified vehicles with a reserve price each */

const ProposalPicker = ({
  busy,

  submitLabel,

  onSubmit,

  refreshKey,
}: {
  busy: boolean

  submitLabel: string

  onSubmit: (items: { caseId: string, reservePrice: number }[]) => void

  refreshKey: number
}) => {
  const [category, setCategory] = useState<"" | "scrap" | "roadworthy">("")

  const [q, setQ] = useState("")

  const [query, setQuery] = useState("")

  const [picked, setPicked] = useState<Record<string, string>>({})

  const eligible = useLoad(
    () =>
      staffApi.proposalEligible({
        ...(category && { category }),
        ...(query && { q: query }),
        limit: 100,
      }),

    [category, query, refreshKey],
  )

  useEffect(() => setPicked({}), [refreshKey])

  const rows = eligible.data?.data ?? []

  const toggle = (v: ProposalEligible) =>
    setPicked((p) => {
      const next = { ...p }

      if (v.caseId in next) delete next[v.caseId]
      else
        next[v.caseId] = v.lastReserve
          ? String(Number(v.lastReserve))
          : v.status === "scrap"
            ? "0"
            : ""

      return next
    })

  const count = Object.keys(picked).length

  return (
    <Card
      padding="none"
      header={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            Classified vehicles ({eligible.data?.total ?? 0})
          </span>
          <Button
            size="sm"
            disabled={!count}
            loading={busy}
            onClick={() =>
              onSubmit(
                Object.entries(picked).map(([caseId, r]) => ({
                  caseId,
                  reservePrice: Number(r || 0),
                })),
              )
            }
          >
            {submitLabel} {count || ""}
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
          placeholder="Number, registration or chassis"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="sm:col-span-2"
        />
        <Select
          label="Classification"
          value={category}
          options={[
            { value: "", label: "Both" },

            { value: "roadworthy", label: "Roadworthy" },

            { value: "scrap", label: "Scrap" },
          ]}
          onChange={(e) =>
            setCategory(e.target.value as "" | "scrap" | "roadworthy")
          }
        />
      </form>
      {eligible.error && (
        <Alert type="danger" className="m-3">
          {eligible.error}
        </Alert>
      )}
      {eligible.loading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-police-muted">
          No classified vehicles are waiting for a proposal.
        </p>
      ) : (
        <ul className="max-h-[36rem] divide-y divide-police-border overflow-y-auto">
          {rows.map((v) => {
            const on = v.caseId in picked

            return (
              <li
                key={v.caseId}
                className="flex flex-wrap items-start gap-3 px-3 py-2"
              >
                <Checkbox checked={on} onChange={() => toggle(v)} />
                <div className="min-w-0 flex-1">
                  <AuctionVehicleCell row={v} />
                  <p className="text-xs text-police-muted">
                    {v.status === "scrap" || v.status === "roadworthy"
                      ? CLASSIFICATION[v.status].label
                      : v.status}
                    {v.certificateNumber
                      ? ` · certificate ${v.certificateNumber}`
                      : ""}
                    {v.assessedValue ? ` · valued ${inr(v.assessedValue)}` : ""}
                  </p>
                  <ProofBadges missing={v.missing} />
                </div>
                {on && (
                  <Input
                    label="Reserve (₹)"
                    type="number"
                    className="w-36"
                    value={picked[v.caseId] ?? ""}
                    onChange={(e) =>
                      setPicked((p) => ({ ...p, [v.caseId]: e.target.value }))
                    }
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export const ProposalNew = () => {
  const navigate = useNavigate()

  const s = useSave()

  const [notes, setNotes] = useState("")

  return (
    <div>
      <PageHeader
        title="New disposal proposal"
        subtitle="Pick classified vehicles and set a reserve price for each. Roadworthy vehicles need a reserve above zero."
      />
      {s.error && (
        <Alert type="danger" className="mb-4">
          {s.error}
        </Alert>
      )}
      <Card padding="md" className="mb-4">
        <Textarea
          label="Notes (optional)"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Card>
      <ProposalPicker
        busy={s.saving}
        refreshKey={0}
        submitLabel="Create proposal with"
        onSubmit={(items) =>
          s.run(async () => {
            const p = await staffApi.createProposal({
              items,
              ...(notes && { notes }),
            })

            navigate(proposalPath(p.id), { replace: true })
          })
        }
      />
    </div>
  )
}

const ReserveCell = ({
  proposal,
  row,
  onChange,
}: {
  proposal: ProposalDetail
  row: ProposalDetail["vehicles"][number]
  onChange: (p: ProposalDetail) => void
}) => {
  const s = useSave()

  const [value, setValue] = useState(String(Number(row.reservePrice)))

  const dirty = Number(value) !== Number(row.reservePrice)

  return (
    <div className="flex items-start gap-1">
      <Input
        aria-label={`Reserve price of ${row.collectionNumber}`}
        type="number"
        className="w-32"
        value={value}
        error={s.error ?? undefined}
        onChange={(e) => setValue(e.target.value)}
      />
      {dirty && (
        <Button
          size="sm"
          loading={s.saving}
          onClick={() =>
            s.run(async () =>
              onChange(
                await staffApi.setReservePrice(
                  proposal.id,
                  row.caseId,
                  Number(value),
                ),
              ),
            )
          }
        >
          Save
        </Button>
      )}
    </div>
  )
}

export const ProposalScreen = () => {
  const { id = "" } = useParams()

  const navigate = useNavigate()

  const {
    data: p,
    setData,
    loading,
    error,
  } = useLoad(() => staffApi.proposal(id), [id])

  const [modal, setModal] =
    useState<"submit" | "reopen" | "order" | "delete" | "add" | null>(null)

  const [removing, setRemoving] = useState<Set<string>>(new Set())

  const [notes, setNotes] = useState<string | null>(null)

  const s = useSave()

  const caution = useProofCaution()

  const [addKey, setAddKey] = useState(0)

  if (loading && !p) return <Loading />

  if (!p) return <Alert type="danger">{error ?? "Proposal not found"}</Alert>

  const editable = p.actions.edit

  const columns: TableColumn<ProposalDetail["vehicles"][number]>[] = [
    ...(editable
      ? [
          {
            key: "pick",

            label: "",

            render: (v: ProposalDetail["vehicles"][number]) => (
              <Checkbox
                aria-label={`Select ${v.collectionNumber}`}
                checked={removing.has(v.caseId)}
                onChange={() =>
                  setRemoving((r) => {
                    const n = new Set(r)

                    if (n.has(v.caseId)) n.delete(v.caseId)
                    else n.add(v.caseId)

                    return n
                  })
                }
              />
            ),
          },
        ]
      : []),

    {
      key: "vehicle",
      label: "Vehicle",
      render: (v) => <AuctionVehicleCell row={v} />,
    },

    {
      key: "cat",
      label: "Classification",
      render: (v) => <StatusChip map={CLASSIFICATION} value={v.category} />,
    },

    {
      key: "cert",
      label: "Certificate",
      render: (v) => v.certificateNumber ?? "—",
    },

    {
      key: "valued",
      label: "Valuation",
      render: (v) => (v.category === "roadworthy" ? inr(v.assessedValue) : "—"),
    },

    {
      key: "proofs",
      label: "Proofs",
      render: (v) => <ProofBadges missing={v.missing} complete="Uploaded" />,
    },

    {
      key: "reserve",

      label: "Reserve price",

      render: (v) =>
        editable ? (
          <ReserveCell
            key={`${v.caseId}-${v.reservePrice}`}
            proposal={p}
            row={v}
            onChange={setData}
          />
        ) : (
          inr(v.reservePrice)
        ),
    },
  ]

  return (
    <div>
      <PageHeader
        title={`Proposal ${p.proposalNumber}`}
        subtitle={`Created ${formatDate(p.createdAt)} by ${p.createdByName} · ${p.summary.vehicles} vehicle(s)`}
        breadcrumbs={
          <Link
            to="/auction/proposals"
            className="text-sm text-police-green hover:underline"
          >
            ← Proposals
          </Link>
        }
        actions={<StatusChip map={PROPOSAL_STATUS} value={p.status} />}
      />
      {(error ?? s.error) && (
        <Alert type="danger" className="mb-4">
          {error ?? s.error}
        </Alert>
      )}
      {p.summary.proofsMissing > 0 && p.status !== "cp_rejected" && (
        <Alert type="warning" className="mb-4">
          {p.summary.proofsMissing} vehicle(s) have no classification
          certificate or valuation report uploaded. The Auction Inspector
          uploads certificates and the Auction Incharge uploads valuation
          reports (Valuations). An auction cannot be scheduled without them.
        </Alert>
      )}
      <Card padding="md" className="mb-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Facts
            rows={[
              [
                "Vehicles",
                `${p.summary.roadworthy} roadworthy · ${p.summary.scrap} scrap`,
              ],

              ["Reserve total", inr(p.summary.reserveTotal)],

              [
                "Proofs missing",
                p.summary.proofsMissing
                  ? `${p.summary.certificateMissing} certificate(s) · ${p.summary.valuationMissing} valuation report(s)`
                  : "None",
              ],
            ]}
          />
          <Facts
            rows={[
              [
                "Submitted",
                p.submittedAt
                  ? `${formatDateTime(p.submittedAt)} · ${p.submittedByName ?? ""}`
                  : "Not yet",
              ],

              [
                "CP order",
                p.orderNumber
                  ? `${p.orderNumber} of ${formatDate(p.orderDate)}`
                  : "Not recorded",
              ],

              ["Notes", p.notes ?? "—"],
            ]}
          />
        </div>
        {editable && (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Textarea
              label="Notes"
              rows={2}
              className="min-w-[16rem] flex-1"
              value={notes ?? p.notes ?? ""}
              onChange={(e) => setNotes(e.target.value)}
            />
            {notes !== null && notes !== (p.notes ?? "") && (
              <Button
                size="sm"
                loading={s.saving}
                onClick={() =>
                  s.run(async () => {
                    setData(await staffApi.updateProposalNotes(p.id, notes))

                    setNotes(null)
                  })
                }
              >
                Save notes
              </Button>
            )}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-police-border pt-4">
          <DownloadButton
            label={
              p.reportPdfFileId
                ? "Submitted report (PDF)"
                : "Preview report (PDF)"
            }
            fetchFile={() =>
              p.reportPdfFileId
                ? staffApi.downloadFile(
                    p.reportPdfFileId,
                    `${p.proposalNumber}.pdf`,
                  )
                : staffApi.proposalReport(p.id, "pdf")
            }
          />
          <DownloadButton
            label={
              p.reportXlsxFileId
                ? "Submitted report (XLSX)"
                : "Preview report (XLSX)"
            }
            fetchFile={() =>
              p.reportXlsxFileId
                ? staffApi.downloadFile(
                    p.reportXlsxFileId,
                    `${p.proposalNumber}.xlsx`,
                  )
                : staffApi.proposalReport(p.id, "xlsx")
            }
          />
          {p.actions.submit && (
            <Button
              size="sm"
              disabled={!p.summary.vehicles}
              onClick={() => setModal("submit")}
            >
              Submit to the CP
            </Button>
          )}
          {p.actions.reopen && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setModal("reopen")}
            >
              Reopen for changes
            </Button>
          )}
          {p.actions.recordOrder && (
            <Button size="sm" onClick={() => setModal("order")}>
              Record CP order
            </Button>
          )}
          {p.actions.delete && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setModal("delete")}
            >
              Delete draft
            </Button>
          )}
        </div>
      </Card>

      <Card
        padding="none"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">Vehicles</span>
            {editable && (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!removing.size}
                  loading={s.saving}
                  onClick={() =>
                    s.run(async () => {
                      setData(
                        await staffApi.removeFromProposal(p.id, [...removing]),
                      )

                      setRemoving(new Set())
                    })
                  }
                >
                  Remove {removing.size || ""}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setModal(modal === "add" ? null : "add")}
                >
                  {modal === "add" ? "Close picker" : "Add vehicles"}
                </Button>
              </div>
            )}
          </div>
        }
      >
        <Table
          columns={columns}
          data={p.vehicles}
          pageSize={50}
          emptyMessage="No vehicles yet. Add some."
        />
      </Card>

      {modal === "add" && editable && (
        <div className="mt-4">
          <ProposalPicker
            busy={s.saving}
            refreshKey={addKey}
            submitLabel="Add to proposal"
            onSubmit={(items) =>
              s.run(async () => {
                setData(await staffApi.addToProposal(p.id, items))

                setAddKey((k) => k + 1)
              })
            }
          />
        </div>
      )}

      <Confirm
        open={modal === "submit"}
        title="Submit to the Commissioner of Police"
        confirm="Submit"
        onClose={() => setModal(null)}
        onConfirm={async () => {
          await caution.guard(async (ack) => {
            setData(await staffApi.submitProposal(p.id, ack))
          })

          setModal(null)
        }}
      >
        The proposal report (PDF and XLSX) of {p.summary.vehicles} vehicle(s) is
        stored with the proposal and it is locked. You can reopen it until the
        CP order is recorded.
      </Confirm>
      <Confirm
        open={modal === "reopen"}
        title="Reopen the proposal"
        confirm="Reopen"
        onClose={() => setModal(null)}
        onConfirm={async () => {
          setData(await staffApi.reopenProposal(p.id))

          setModal(null)
        }}
      >
        The proposal goes back to draft so vehicles and reserve prices can
        change. Submit it again afterwards.
      </Confirm>
      <Confirm
        open={modal === "delete"}
        title="Delete draft proposal"
        confirm="Delete"
        danger
        onClose={() => setModal(null)}
        onConfirm={async () => {
          await staffApi.deleteProposal(p.id)

          navigate("/auction/proposals", { replace: true })
        }}
      >
        The vehicles go back to their classification and can go into another
        proposal.
      </Confirm>
      <Modal
        open={modal === "order"}
        onClose={() => setModal(null)}
        title={`CP order for ${p.proposalNumber}`}
      >
        <p className="mb-3 text-sm text-police-text">
          Record the Commissioner's order with its scanned copy.{" "}
          <strong>Approved</strong> clears roadworthy vehicles for auction and
          scrap vehicles for disposal; <strong>Rejected</strong> returns them to
          their classification.
        </p>
        {s.error && (
          <Alert type="danger" className="mb-3">
            {s.error}
          </Alert>
        )}
        {p.summary.proofsMissing > 0 && (
          <Alert type="warning" className="mb-3">
            {p.summary.proofsMissing} vehicle(s) still lack their certificate or
            valuation report. You will be asked to confirm before an approval is
            applied.
          </Alert>
        )}
        <ApprovalOrderForm
          defaults={{
            orderType: "other",

            authority: "Commissioner of Police, Hyderabad",

            linkedType: "disposal_proposal",

            linkedId: p.id,

            remarks: `Disposal proposal ${p.proposalNumber} (${p.summary.vehicles} vehicles)`,
          }}
          onSaved={(order: ApprovalOrder) =>
            s.run(async () => {
              setModal(null)

              await caution.guard(async (ack) => {
                setData(await staffApi.recordProposalOrder(p.id, order.id, ack))
              })
            })
          }
          onCancel={() => setModal(null)}
        />
      </Modal>
      {caution.modal}
    </div>
  )
}

/* ── Auction events ──────────────────────────────────────────────────────── */

export const EventList = () => {
  const { user } = useAuth()

  const l = useListParams()

  const { data, loading, error } = useLoad(
    () =>
      staffApi.saleEvents({
        ...(l.status && { status: l.status as SaleEventStatus }),
        page: l.page,
        limit: 25,
      }),

    [l.status, l.page],
  )

  const columns: TableColumn<SaleEventRow>[] = [
    {
      key: "no",

      label: "Event",

      render: (e) => (
        <Link
          to={eventPath(e.id)}
          className="font-medium text-police-green hover:underline"
        >
          {e.eventNumber}
          <span className="block text-xs font-normal text-police-muted">
            {e.title}
          </span>
        </Link>
      ),
    },

    {
      key: "status",
      label: "Stage",
      render: (e) => <StatusChip map={EVENT_STATUS} value={e.status} />,
    },

    {
      key: "date",
      label: "Date and venue",
      render: (e) => `${formatDate(e.eventDate)} · ${e.venue}`,
    },

    {
      key: "lots",

      label: "Lots",

      render: (e) =>
        `${e.lotCount} (${e.soldCount} sold · ${e.unsoldCount} unsold · ${e.openCount} open)`,
    },

    { key: "total", label: "Sold for", render: (e) => inr(e.soldTotal) },

    {
      key: "pub",
      label: "Catalogue",
      render: (e) =>
        e.catalogPublished ? <Badge variant="info">Public</Badge> : "—",
    },
  ]

  return (
    <div>
      <PageHeader
        title="Auction events"
        subtitle="Events, their lots and results"
        actions={
          user?.role === "AuctionAdmin" && (
            <Link to="/auction/events/new" className={LINK_BTN}>
              <Plus size={14} /> New event
            </Link>
          )
        }
      />
      <Card padding="md" className="mb-4">
        <StatusFilter
          map={EVENT_STATUS}
          value={l.status}
          onChange={l.setStatus}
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
          emptyMessage="No auction events yet."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          onPage={l.setPage}
        />
      )}
    </div>
  )
}

const EventForm = ({
  initial,

  saving,

  fields,

  submitLabel,

  onSubmit,

  onCancel,
}: {
  initial: {
    title: string
    venue: string
    eventDate: string
    paymentDays: number
    notes: string
  }

  saving: boolean

  fields: Record<string, string>

  submitLabel: string

  onSubmit: (v: {
    title: string
    venue: string
    eventDate: string
    paymentDays: number
    notes: string
  }) => void

  onCancel: () => void
}) => {
  const [f, setF] = useState({
    ...initial,
    paymentDays: String(initial.paymentDays),
  })

  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Title"
          required
          value={f.title}
          error={fields.title}
          onChange={(e) => set("title", e.target.value)}
          className="sm:col-span-2"
        />
        <Input
          label="Venue"
          required
          value={f.venue}
          error={fields.venue}
          onChange={(e) => set("venue", e.target.value)}
          className="sm:col-span-2"
        />
        <Input
          label="Auction date"
          type="date"
          required
          value={f.eventDate}
          error={fields.eventDate}
          onChange={(e) => set("eventDate", e.target.value)}
        />
        <Input
          label="Days to pay after the auction"
          type="number"
          required
          value={f.paymentDays}
          error={fields.paymentDays}
          onChange={(e) => set("paymentDays", e.target.value)}
        />
      </div>
      <Textarea
        label="Notes"
        className="mt-3"
        rows={2}
        value={f.notes}
        onChange={(e) => set("notes", e.target.value)}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          loading={saving}
          onClick={() => onSubmit({ ...f, paymentDays: Number(f.paymentDays) })}
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}

export const EventNew = () => {
  const navigate = useNavigate()

  const s = useSave()

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="New auction event"
        subtitle="Create the event, then add CP-approved roadworthy vehicles as lots"
      />
      <Card padding="md">
        {s.error && (
          <Alert type="danger" className="mb-3">
            {s.error}
          </Alert>
        )}
        <EventForm
          initial={{
            title: "",
            venue: "",
            eventDate: todayIst(),
            paymentDays: 7,
            notes: "",
          }}
          saving={s.saving}
          fields={s.fields}
          submitLabel="Create event"
          onCancel={() => navigate("/auction/events")}
          onSubmit={(v) =>
            s.run(async () => {
              const e = await staffApi.createSaleEvent({
                ...v,
                ...(v.notes ? { notes: v.notes } : {}),
              })

              navigate(eventPath(e.id), { replace: true })
            })
          }
        />
      </Card>
    </div>
  )
}

const lotRef = (e: SaleEventDetail, l: SaleLot): LotRef => ({
  eventId: e.id,

  eventNumber: e.eventNumber,

  lotId: l.lotId,

  lotNo: l.lotNo,

  collectionNumber: l.collectionNumber,

  reservePrice: l.reservePrice,

  amount: l.amount,

  buyerName: l.buyerName,

  lotStatus: l.lotStatus,
})

const paymentState = (l: SaleLot) => {
  if (l.lotStatus !== "sold") return "—"

  if (!l.payment) return <Badge variant="warning">Payment due</Badge>

  if (l.payment.handoverDate)
    return (
      <Badge variant="success">
        Handed over {formatDate(l.payment.handoverDate)}
      </Badge>
    )

  if (l.payment.verifiedAt)
    return <Badge variant="primary">Verified · to hand over</Badge>

  return (
    <Badge variant="info">
      Paid {formatDate(l.payment.paidOn)} · to verify
    </Badge>
  )
}

/** Adds CP-approved roadworthy vehicles to a draft event */

const LotPicker = ({
  event,
  onChange,
}: {
  event: SaleEventDetail
  onChange: (e: SaleEventDetail) => void
}) => {
  const s = useSave()

  const [q, setQ] = useState("")

  const [query, setQuery] = useState("")

  const [picked, setPicked] = useState<Record<string, string>>({})

  const eligible = useLoad(
    () => staffApi.eventEligible({ ...(query && { q: query }), limit: 100 }),
    [query, event.lots.length],
  )

  const rows = eligible.data?.data ?? []

  const count = Object.keys(picked).length

  return (
    <Card
      padding="none"
      className="mt-4"
      header={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">
            Approved for auction ({eligible.data?.total ?? 0})
          </span>
          <Button
            size="sm"
            disabled={!count}
            loading={s.saving}
            onClick={() =>
              s.run(async () => {
                onChange(
                  await staffApi.addLots(
                    event.id,

                    Object.entries(picked).map(([caseId, r]) => ({
                      caseId,
                      ...(r ? { reservePrice: Number(r) } : {}),
                    })),
                  ),
                )

                setPicked({})
              })
            }
          >
            Add {count || ""} as lots
          </Button>
        </div>
      }
    >
      <form
        className="flex flex-wrap items-end gap-2 border-b border-police-border p-3"
        onSubmit={(e) => {
          e.preventDefault()

          setQuery(q.trim())
        }}
      >
        <Input
          label="Search"
          placeholder="Number, registration or chassis"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button type="submit" variant="secondary" size="sm">
          Search
        </Button>
      </form>
      {(s.error ?? eligible.error) && (
        <Alert type="danger" className="m-3">
          {s.error ?? eligible.error}
        </Alert>
      )}
      {eligible.loading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="p-6 text-center text-sm text-police-muted">
          No approved roadworthy vehicles are waiting for an event.
        </p>
      ) : (
        <ul className="max-h-[28rem] divide-y divide-police-border overflow-y-auto">
          {rows.map((v) => {
            const on = v.caseId in picked

            return (
              <li
                key={v.caseId}
                className="flex flex-wrap items-start gap-3 px-3 py-2"
              >
                <Checkbox
                  checked={on}
                  onChange={() =>
                    setPicked((p) => {
                      const n = { ...p }

                      if (on) delete n[v.caseId]
                      else
                        n[v.caseId] = v.reservePrice
                          ? String(Number(v.reservePrice))
                          : ""

                      return n
                    })
                  }
                />
                <div className="min-w-0 flex-1">
                  <AuctionVehicleCell row={v} />
                  <p className="text-xs text-police-muted">
                    Reserve {inr(v.reservePrice)}
                    {v.previousLots > 0 &&
                      ` · ${v.previousLots} earlier lot(s), carried forward`}
                    {v.assessedValue && ` · valued ${inr(v.assessedValue)}`}
                  </p>
                  <ProofBadges missing={v.missing} />
                </div>
                {on && (
                  <Input
                    label="Reserve (₹)"
                    type="number"
                    className="w-36"
                    value={picked[v.caseId] ?? ""}
                    onChange={(e) =>
                      setPicked((p) => ({ ...p, [v.caseId]: e.target.value }))
                    }
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** Lot results from a CSV; the template lists the event's open lots */

const ResultsImport = ({ eventId }: { eventId: string }) => {
  const types = useLoad(() => staffApi.importTypes(), [])

  const type = types.data?.find((t) => t.type === "lot_results")

  if (types.error)
    return (
      <Alert type="danger" className="mt-4">
        {types.error}
      </Alert>
    )

  return type ? (
    <div className="mt-4">
      <ImportTypeCard
        type={type}
        prefill={{ eventId }}
        templateLabel="Download results sheet for this event"
      />
    </div>
  ) : null
}

export const EventScreen = () => {
  const { id = "" } = useParams()

  const navigate = useNavigate()

  const {
    data: e,
    setData,
    loading,
    error,
    reload,
  } = useLoad(() => staffApi.saleEvent(id), [id])

  const [modal, setModal] =
    useState<"edit" | "schedule" | "close" | "delete" | null>(null)

  const [result, setResult] = useState<LotRef | null>(null)

  const [pay, setPay] = useState<LotRef | null>(null)

  const [handover, setHandover] = useState<LotRef | null>(null)

  const [request, setRequest] = useState<{
    type: AuctionRequestType
    lot: LotRef
  } | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const s = useSave()

  const edit = useSave()

  const caution = useProofCaution()

  if (loading && !e) return <Loading />

  if (!e) return <Alert type="danger">{error ?? "Event not found"}</Alert>

  const done = (text: string) => {
    setMessage(text)

    setResult(null)

    setPay(null)

    setHandover(null)

    setRequest(null)

    reload()
  }

  const columns: TableColumn<SaleLot>[] = [
    {
      key: "no",
      label: "Lot",
      render: (l) => <span className="font-semibold">{l.lotNo}</span>,
    },

    {
      key: "vehicle",

      label: "Vehicle",

      render: (l) => (
        <div>
          <AuctionVehicleCell row={l} />
          {l.carriedFromEvent && (
            <p className="text-xs text-police-muted">
              Carried from {l.carriedFromEvent}
            </p>
          )}
        </div>
      ),
    },

    { key: "reserve", label: "Reserve", render: (l) => inr(l.reservePrice) },

    {
      key: "status",

      label: "Result",

      render: (l) => (
        <div>
          <StatusChip map={LOT_STATUS} value={l.lotStatus} />
          {l.carriedForward && (
            <Badge variant="info" className="ml-1">
              Carried forward
            </Badge>
          )}
          {l.lotStatus === "sold" && (
            <p className="text-xs text-police-muted">
              {l.buyerName}
              {l.buyerIdLast4 && ` (ID …${l.buyerIdLast4})`} · {inr(l.amount)}
            </p>
          )}
          {l.pendingRequest && (
            <p className="text-xs text-police-warning">
              {REQUEST_TYPE[l.pendingRequest]} requested
            </p>
          )}
        </div>
      ),
    },

    {
      key: "proofs",

      label: "Proofs",

      render: (l) => (
        <div className="flex min-w-[11rem] flex-col items-start gap-1">
          <ProofBadges
            missing={l.lotStatus === "withdrawn" ? [] : l.missing}
            complete={l.lotStatus === "withdrawn" ? undefined : "Uploaded"}
          />
          {l.saleProofFileId && (
            <DownloadButton
              label="Sale proof"
              variant="ghost"
              fetchFile={() =>
                staffApi.downloadFile(
                  l.saleProofFileId ?? "",
                  `${e.eventNumber}-lot-${l.lotNo}-sale-proof.pdf`,
                )
              }
            />
          )}
          {l.actions.saleProof && (
            <FilePicker
              label={
                l.saleProofFileId ? "Replace sale proof" : "Upload sale proof"
              }
              purpose="auction_document"
              disabled={s.saving}
              onUploaded={(f) =>
                s.run(async () => {
                  setData(await staffApi.attachSaleProof(e.id, l.lotId, f.id))

                  setMessage(`Sale proof of lot ${l.lotNo} saved.`)
                })
              }
            />
          )}
        </div>
      ),
    },

    { key: "pay", label: "Payment", render: paymentState },

    {
      key: "act",

      label: "",

      render: (l) => {
        const ref = lotRef(e, l)

        return (
          <div className="flex flex-wrap gap-1">
            {l.actions.result && (
              <Button
                size="sm"
                variant={l.lotStatus === "open" ? "primary" : "ghost"}
                onClick={() => setResult(ref)}
              >
                {l.lotStatus === "open" ? "Enter result" : "Correct result"}
              </Button>
            )}
            {l.actions.pay && (
              <Button size="sm" onClick={() => setPay(ref)}>
                Record payment
              </Button>
            )}
            {l.actions.verify && (
              <Button
                size="sm"
                loading={s.saving}
                onClick={() =>
                  s.run(async () => {
                    setData(await staffApi.verifyPayment(e.id, l.lotId))

                    setMessage(`Payment for lot ${l.lotNo} verified.`)
                  })
                }
              >
                Verify payment
              </Button>
            )}
            {l.actions.handover && (
              <Button size="sm" onClick={() => setHandover(ref)}>
                Hand over
              </Button>
            )}
            {l.actions.requestCarryForward && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRequest({ type: "carry_forward", lot: ref })}
              >
                Request carry forward
              </Button>
            )}
            {l.actions.requestWithdrawal && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRequest({ type: "withdrawal", lot: ref })}
              >
                Request withdrawal
              </Button>
            )}
            {l.actions.requestReserveChange && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRequest({ type: "reserve_change", lot: ref })}
              >
                Reserve change
              </Button>
            )}
            {l.actions.remove && (
              <Button
                size="sm"
                variant="ghost"
                loading={s.saving}
                onClick={() =>
                  s.run(async () =>
                    setData(await staffApi.removeLot(e.id, l.lotId)),
                  )
                }
              >
                Remove
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  const sm = e.summary

  /** Lots of a draft event whose vehicle lacks its certificate / valuation report */
  const draftLacking = e.lots.filter(
    (l) => l.lotStatus !== "withdrawn" && l.missing.length,
  ).length
  return (
    <div>
      <PageHeader
        title={`${e.eventNumber} · ${e.title}`}
        subtitle={`${formatDate(e.eventDate)} at ${e.venue} · ${sm.lots} lot(s)`}
        breadcrumbs={
          <Link
            to="/auction/events"
            className="text-sm text-police-green hover:underline"
          >
            ← Auction events
          </Link>
        }
        actions={<StatusChip map={EVENT_STATUS} value={e.status} />}
      />
      {(error ?? s.error) && (
        <Alert type="danger" className="mb-4">
          {error ?? s.error}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <Card padding="md" className="mb-4">
        <div className="grid gap-4 md:grid-cols-3">
          <Facts
            rows={[
              [
                "Lots",
                `${sm.open} open · ${sm.sold} sold · ${sm.unsold} unsold · ${sm.withdrawn} withdrawn`,
              ],

              ["Reserve total", inr(sm.reserveTotal)],

              ["Sold for", inr(sm.soldTotal)],
            ]}
          />
          <Facts
            rows={[
              [
                "Payment within",
                `${e.paymentDays} day(s), by ${formatDate(e.paymentDueBy)}`,
              ],

              ["Payments due", String(sm.paymentsPending)],

              ["To hand over", String(sm.handoversPending)],
            ]}
          />
          <Facts
            rows={[
              [
                "Catalogue",
                e.catalogPublished ? "On the public portal" : "Not public",
              ],

              ["Closed", e.closedAt ? formatDateTime(e.closedAt) : "—"],

              [
                "Bid evaluation",
                e.bidEvaluationFileId ? "Uploaded" : "Not uploaded",
              ],

              ["Notes", e.notes ?? "—"],
            ]}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-police-border pt-4">
          {e.actions.edit && (
            <Button size="sm" variant="ghost" onClick={() => setModal("edit")}>
              Edit details
            </Button>
          )}
          {e.bidEvaluationFileId && (
            <DownloadButton
              label="Bid evaluation sheet"
              fetchFile={() =>
                staffApi.downloadFile(
                  e.bidEvaluationFileId ?? "",
                  `${e.eventNumber}-bid-evaluation.pdf`,
                )
              }
            />
          )}
          {e.actions.bidEvaluation && (
            <FilePicker
              label={
                e.bidEvaluationFileId
                  ? "Replace bid evaluation sheet"
                  : "Upload bid evaluation sheet"
              }
              purpose="auction_document"
              disabled={s.saving}
              onUploaded={(f) =>
                s.run(async () => {
                  setData(await staffApi.attachBidEvaluation(e.id, f.id))

                  setMessage("Bid evaluation sheet saved.")
                })
              }
            />
          )}
          {e.actions.schedule && (
            <Button
              size="sm"
              disabled={!sm.lots || draftLacking > 0}
              title={
                draftLacking
                  ? "Every lot needs its certificate and valuation report first"
                  : undefined
              }
              onClick={() => setModal("schedule")}
            >
              Schedule event
            </Button>
          )}
          {e.actions.publish && (
            <Button
              size="sm"
              variant={e.catalogPublished ? "ghost" : "secondary"}
              loading={s.saving}
              onClick={() =>
                s.run(async () =>
                  setData(
                    await staffApi.setCatalogue(e.id, !e.catalogPublished),
                  ),
                )
              }
            >
              {e.catalogPublished
                ? "Remove catalogue from portal"
                : "Publish catalogue on portal"}
            </Button>
          )}
          {e.actions.close && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setModal("close")}
            >
              Close event
            </Button>
          )}
          {e.actions.delete && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setModal("delete")}
            >
              Delete draft
            </Button>
          )}
        </div>
      </Card>

      {e.status === "draft" && draftLacking > 0 && (
        <Alert type="warning" className="mb-4">
          {draftLacking} lot(s) have no classification certificate or valuation
          report uploaded. The event cannot be scheduled until the Auction
          Inspector and the Auction Incharge upload them, or the lots are
          removed.
        </Alert>
      )}
      {e.status !== "draft" && sm.proofsMissing > 0 && (
        <Alert type="warning" className="mb-4">
          {sm.proofsMissing} lot(s) are missing proofs (sale proof, certificate
          or valuation report).
          {!e.bidEvaluationFileId &&
            (e.actions.bidEvaluation || e.status === "closed") &&
            " The bid evaluation sheet is not uploaded either."}
        </Alert>
      )}
      <Card padding="none" header={<span className="font-semibold">Lots</span>}>
        <Table
          columns={columns}
          data={e.lots}
          pageSize={100}
          emptyMessage="No lots yet."
        />
      </Card>

      {e.actions.addLots && <LotPicker event={e} onChange={setData} />}

      {e.actions.enterResults && sm.open > 0 && (
        <ResultsImport eventId={e.id} />
      )}

      <Modal
        open={modal === "edit"}
        onClose={() => setModal(null)}
        title="Edit event"
      >
        {edit.error && (
          <Alert type="danger" className="mb-3">
            {edit.error}
          </Alert>
        )}
        <EventForm
          initial={{
            title: e.title,
            venue: e.venue,
            eventDate: e.eventDate,
            paymentDays: e.paymentDays,
            notes: e.notes ?? "",
          }}
          saving={edit.saving}
          fields={edit.fields}
          submitLabel="Save"
          onCancel={() => setModal(null)}
          onSubmit={(v) =>
            edit.run(async () => {
              setData(await staffApi.updateSaleEvent(e.id, v))

              setModal(null)
            })
          }
        />
      </Modal>
      <Confirm
        open={modal === "schedule"}
        title="Schedule the event"
        confirm="Schedule"
        onClose={() => setModal(null)}
        onConfirm={async () => {
          setData(await staffApi.scheduleEvent(e.id))

          setModal(null)
        }}
      >
        The {sm.lots} lot(s) are fixed and the vehicles move to “In auction”.
        Results can be entered from the auction date. Requests to withdraw a lot
        or change its reserve go through the Approvals Inbox.
      </Confirm>
      <Confirm
        open={modal === "close"}
        title="Close the event"
        confirm="Close event"
        onClose={() => setModal(null)}
        onConfirm={async () => {
          await caution.guard(async (ack) => {
            setData(await staffApi.closeEvent(e.id, ack))
          })

          setModal(null)
        }}
      >
        Every lot needs a result first. Payments and handovers can still be
        recorded after closing. Upload the bid evaluation sheet and the sale
        proof of each sold lot before closing.
      </Confirm>
      <Confirm
        open={modal === "delete"}
        title="Delete draft event"
        confirm="Delete"
        danger
        onClose={() => setModal(null)}
        onConfirm={async () => {
          await staffApi.deleteSaleEvent(e.id)

          navigate("/auction/events", { replace: true })
        }}
      >
        The lots are removed and the vehicles stay approved for auction.
      </Confirm>
      <LotResultModal
        lot={result}
        onClose={() => setResult(null)}
        onDone={() => done(`Result of lot ${result?.lotNo ?? ""} saved.`)}
      />
      {caution.modal}
      <PaymentModal
        lot={pay}
        onClose={() => setPay(null)}
        onDone={() =>
          done(
            `Payment for lot ${pay?.lotNo ?? ""} recorded; the Auction Admin verifies it.`,
          )
        }
      />
      <HandoverModal
        lot={handover}
        onClose={() => setHandover(null)}
        onDone={() =>
          done(
            `${handover?.collectionNumber ?? "The vehicle"} handed over to the buyer.`,
          )
        }
      />
      <RequestModal
        request={request}
        onClose={() => setRequest(null)}
        onDone={() => done("Request sent to the Auction Admin.")}
      />
    </div>
  )
}

/* ── Lot queues (results, payments, handover) ────────────────────────────── */

const QUEUES: { id: LotQueueView, label: string }[] = [
  { id: "awaiting_results", label: "Awaiting results" },

  { id: "payments_pending", label: "Payment due" },

  { id: "to_verify", label: "To verify" },

  { id: "handover_pending", label: "To hand over" },

  { id: "unsold", label: "Unsold" },
]

const queueRef = (r: LotQueueRow): LotRef => ({
  eventId: r.eventId,

  eventNumber: r.eventNumber,

  lotId: r.lotId,

  lotNo: r.lotNo,

  collectionNumber: r.collectionNumber,

  reservePrice: r.reservePrice,

  amount: r.amount,

  buyerName: r.buyerName,

  lotStatus: r.lotStatus,
})

export const LotQueues = () => {
  const { can } = useAuth()

  const [params, setParams] = useSearchParams()

  const view = (QUEUES.find((q) => q.id === params.get("view"))?.id ??
    "awaiting_results") as LotQueueView

  const page = Number(params.get("page") ?? "1") || 1

  const { data, loading, error, reload } = useLoad(
    () => staffApi.lotQueue(view, page),
    [view, page],
  )

  const [result, setResult] = useState<LotRef | null>(null)

  const [pay, setPay] = useState<LotRef | null>(null)

  const [handover, setHandover] = useState<LotRef | null>(null)

  const [request, setRequest] = useState<{
    type: AuctionRequestType
    lot: LotRef
  } | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const s = useSave()

  const done = (text: string) => {
    setMessage(text)

    setResult(null)

    setPay(null)

    setHandover(null)

    setRequest(null)

    reload()
  }

  const today = todayIst()

  const columns = useMemo<TableColumn<LotQueueRow>[]>(
    () => [
      {
        key: "vehicle",
        label: "Vehicle",
        render: (r) => <AuctionVehicleCell row={r} />,
      },

      {
        key: "event",

        label: "Event / lot",

        render: (r) => (
          <Link
            to={eventPath(r.eventId)}
            className="text-police-green hover:underline"
          >
            {r.eventNumber} lot {r.lotNo}
            <span className="block text-xs text-police-muted">
              {formatDate(r.eventDate)}
            </span>
          </Link>
        ),
      },

      {
        key: "money",

        label:
          view === "awaiting_results" || view === "unsold" ? "Reserve" : "Sale",

        render: (r) =>
          view === "awaiting_results" || view === "unsold" ? (
            inr(r.reservePrice)
          ) : (
            <span>
              {inr(r.amount)}
              <span className="block text-xs text-police-muted">
                {r.buyerName}
              </span>
            </span>
          ),
      },

      {
        key: "state",

        label: view === "payments_pending" ? "Pay by" : "Details",

        render: (r) =>
          view === "payments_pending" ? (
            <span
              className={
                r.paymentDueBy < today ? "font-medium text-police-danger" : ""
              }
            >
              {formatDate(r.paymentDueBy)}
              {r.paymentDueBy < today && " · overdue"}
            </span>
          ) : r.receiptNumber ? (
            `Receipt ${r.receiptNumber} · ${formatDate(r.paidOn)}`
          ) : r.pendingRequest ? (
            `${REQUEST_TYPE[r.pendingRequest]} requested`
          ) : (
            "—"
          ),
      },

      {
        key: "act",

        label: "",

        render: (r) => {
          const ref = queueRef(r)

          return (
            <div className="flex flex-wrap gap-1">
              {view === "awaiting_results" &&
                can("lot:record-result") &&
                r.eventDate <= today && (
                  <Button size="sm" onClick={() => setResult(ref)}>
                    Enter result
                  </Button>
                )}
              {view === "payments_pending" && can("payment:record") && (
                <Button size="sm" onClick={() => setPay(ref)}>
                  Record payment
                </Button>
              )}
              {view === "to_verify" && can("payment:verify") && (
                <Button
                  size="sm"
                  loading={s.saving}
                  onClick={() =>
                    s.run(async () => {
                      await staffApi.verifyPayment(r.eventId, r.lotId)

                      done(`Payment for ${r.collectionNumber} verified.`)
                    })
                  }
                >
                  Verify
                </Button>
              )}
              {view === "handover_pending" && can("handover:record") && (
                <Button size="sm" onClick={() => setHandover(ref)}>
                  Hand over
                </Button>
              )}
              {view === "unsold" &&
                can("payment:record") &&
                !r.pendingRequest && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setRequest({ type: "carry_forward", lot: ref })
                    }
                  >
                    Request carry forward
                  </Button>
                )}
            </div>
          )
        },
      },
    ],

    // eslint-disable-next-line react-hooks/exhaustive-deps

    [view, today, s.saving],
  )

  return (
    <div>
      <PageHeader
        title="Lots"
        subtitle="Results, payments and handovers across auction events"
      />
      <Tabs
        tabs={QUEUES}
        activeId={view}
        onChange={(v) => {
          setMessage(null)

          setParams({ view: v })
        }}
        className="mb-4"
      />
      {(error ?? s.error) && (
        <Alert type="danger" className="mb-4">
          {error ?? s.error}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <Card padding="none">
        <Table
          columns={columns}
          data={data?.data ?? []}
          loading={loading}
          emptyMessage="Nothing here."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          onPage={(p) => setParams({ view, page: String(p) })}
        />
      )}
      <LotResultModal
        lot={result}
        onClose={() => setResult(null)}
        onDone={() =>
          done(`Result of ${result?.collectionNumber ?? "the lot"} saved.`)
        }
      />
      <PaymentModal
        lot={pay}
        onClose={() => setPay(null)}
        onDone={() =>
          done(`Payment for ${pay?.collectionNumber ?? "the lot"} recorded.`)
        }
      />
      <HandoverModal
        lot={handover}
        onClose={() => setHandover(null)}
        onDone={() =>
          done(`${handover?.collectionNumber ?? "The vehicle"} handed over.`)
        }
      />
      <RequestModal
        request={request}
        onClose={() => setRequest(null)}
        onDone={() => done("Request sent to the Auction Admin.")}
      />
    </div>
  )
}

/* ── Scrap disposal ──────────────────────────────────────────────────────── */

export const ScrapDisposals = () => {
  const { can } = useAuth()

  const [tab, setTab] = useState<"eligible" | "done">("eligible")

  const [q, setQ] = useState("")

  const [query, setQuery] = useState("")

  const eligible = useLoad(
    () => staffApi.scrapEligible({ ...(query && { q: query }) }),
    [query, tab],
  )

  const records = useLoad(
    () => staffApi.scrapDisposals({ ...(query && { q: query }) }),
    [query, tab],
  )

  const [target, setTarget] = useState<{
    caseId: string
    collectionNumber: string
    record?: ScrapDisposalRow
  } | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const canRecord = can("handover:record")

  const eligibleCols: TableColumn<ScrapEligible>[] = [
    {
      key: "vehicle",
      label: "Vehicle",
      render: (r) => <AuctionVehicleCell row={r} />,
    },

    { key: "order", label: "CP order", render: (r) => r.orderNumber ?? "—" },

    { key: "reserve", label: "Reserve", render: (r) => inr(r.reservePrice) },

    {
      key: "kept",
      label: "Kept at",
      render: (r) =>
        `${r.stationName}${r.storageLocation ? ` · ${r.storageLocation}` : ""}`,
    },

    {
      key: "act",

      label: "",

      render: (r) =>
        canRecord && (
          <Button
            size="sm"
            onClick={() =>
              setTarget({
                caseId: r.caseId,
                collectionNumber: r.collectionNumber,
              })
            }
          >
            Record disposal
          </Button>
        ),
    },
  ]

  const doneCols: TableColumn<ScrapDisposalRow>[] = [
    {
      key: "vehicle",
      label: "Vehicle",
      render: (r) => <AuctionVehicleCell row={r} />,
    },

    {
      key: "on",
      label: "Disposed",
      render: (r) => `${formatDate(r.disposedOn)} · ${r.facility}`,
    },

    {
      key: "receipt",
      label: "Receipt",
      render: (r) => `${r.receiptNumber} · ${inr(r.amount)}`,
    },

    {
      key: "cert",
      label: "Certificate",
      render: (r) => r.certificateNumber ?? "—",
    },

    { key: "by", label: "Recorded by", render: (r) => r.recordedByName },

    {
      key: "act",

      label: "",

      render: (r) =>
        r.actions.edit && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setTarget({
                caseId: r.caseId,
                collectionNumber: r.collectionNumber,
                record: r,
              })
            }
          >
            Correct
          </Button>
        ),
    },
  ]

  const err = tab === "eligible" ? eligible.error : records.error

  return (
    <div>
      <PageHeader
        title="Scrap disposal"
        subtitle="Vehicles the CP approved as scrap, and their disposal records"
      />
      <Tabs
        tabs={[
          {
            id: "eligible",
            label: `To dispose${
              eligible.data ? ` (${eligible.data.total})` : ""
            }`,
          },

          { id: "done", label: "Disposed" },
        ]}
        activeId={tab}
        onChange={(v) => setTab(v as "eligible" | "done")}
        className="mb-4"
      />
      <Card padding="md" className="mb-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()

            setQuery(q.trim())
          }}
        >
          <Input
            label="Search"
            placeholder="Number, registration or chassis"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </Card>
      {err && (
        <Alert type="danger" className="mb-4">
          {err}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <Card padding="none">
        {tab === "eligible" ? (
          <Table
            columns={eligibleCols}
            data={eligible.data?.data ?? []}
            loading={eligible.loading}
            emptyMessage="No vehicles are waiting for scrap disposal."
            pageSize={25}
          />
        ) : (
          <Table
            columns={doneCols}
            data={records.data?.data ?? []}
            loading={records.loading}
            emptyMessage="No disposals recorded yet."
            pageSize={25}
          />
        )}
      </Card>
      <ScrapDisposalModal
        target={target}
        onClose={() => setTarget(null)}
        onDone={() => {
          setMessage(
            `${
              target?.record ? "Corrected" : "Recorded"
            } the scrap disposal of ${target?.collectionNumber ?? "the vehicle"}.`,
          )

          setTarget(null)

          eligible.reload()

          records.reload()
        }}
      />
    </div>
  )
}

/* ── Requests (Incharge raises, Admin decides) ───────────────────────────── */

const requestColumns = (
  onDecide: (r: AuctionRequestRow) => void,
  onCancel: (r: AuctionRequestRow) => void,
): TableColumn<AuctionRequestRow>[] => [
  {
    key: "type",

    label: "Request",

    render: (r) => (
      <div>
        <p className="font-medium">{REQUEST_TYPE[r.type]}</p>
        <p className="text-xs text-police-muted">
          {formatDateTime(r.requestedAt)}
        </p>
      </div>
    ),
  },

  {
    key: "lot",

    label: "Lot",

    render: (r) => (
      <div>
        <Link
          to={eventPath(r.eventId)}
          className="text-police-green hover:underline"
        >
          {r.eventNumber} lot {r.lotNo}
        </Link>
        <p className="text-xs text-police-muted">
          <Link
            to={`/records/${encodeURIComponent(r.caseId)}`}
            className="hover:underline"
          >
            {r.collectionNumber}
          </Link>{" "}
          · reserve {inr(r.reservePrice)}
          {r.newReservePrice && ` → ${inr(r.newReservePrice)}`}
        </p>
      </div>
    ),
  },

  {
    key: "reason",
    label: "Reason",
    render: (r) => <span className="text-sm">{r.reason}</span>,
  },

  {
    key: "status",

    label: "Status",

    render: (r) => (
      <div>
        <Badge
          variant={
            r.status === "approved"
              ? "success"
              : r.status === "pending"
                ? "warning"
                : r.status === "rejected"
                  ? "danger"
                  : "default"
          }
        >
          {r.status}
        </Badge>
        {r.decidedByName && (
          <p className="text-xs text-police-muted">
            {r.decidedByName}: {r.decisionNote}
          </p>
        )}
      </div>
    ),
  },

  {
    key: "act",

    label: "",

    render: (r) => (
      <div className="flex gap-1">
        {r.actions?.decide && (
          <Button size="sm" onClick={() => onDecide(r)}>
            Decide
          </Button>
        )}
        {r.actions?.cancel && (
          <Button size="sm" variant="ghost" onClick={() => onCancel(r)}>
            Cancel
          </Button>
        )}
      </div>
    ),
  },
]

export const AuctionRequests = () => {
  const { user } = useAuth()

  const [status, setStatus] = useState("pending")

  const [page, setPage] = useState(1)

  const { data, loading, error, reload } = useLoad(
    () =>
      staffApi.auctionRequests({ ...(status && { status }), page, limit: 25 }),
    [status, page],
  )

  const [decide, setDecide] = useState<AuctionRequestRow | null>(null)

  const [cancel, setCancel] = useState<AuctionRequestRow | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const isAi = user?.role === "AuctionIncharge"

  return (
    <div>
      <PageHeader
        title={isAi ? "My requests" : "Incharge requests"}
        subtitle={
          isAi
            ? "Carry-forward, withdrawal and reserve-change requests you sent to the Auction Admin. Raise them from a lot."
            : "Requests from the Auction Incharge"
        }
        actions={
          isAi && (
            <Link to="/auction/lots?view=unsold" className={LINK_BTN}>
              Unsold lots to carry forward
            </Link>
          )
        }
      />
      <Card padding="md" className="mb-4">
        <Select
          label="Status"
          value={status}
          options={[
            { value: "pending", label: "Pending" },

            { value: "approved", label: "Approved" },

            { value: "rejected", label: "Rejected" },

            { value: "cancelled", label: "Cancelled" },

            { value: "", label: "All" },
          ]}
          onChange={(e) => {
            setStatus(e.target.value)

            setPage(1)
          }}
        />
      </Card>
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
      <Card padding="none">
        <Table
          columns={requestColumns(setDecide, setCancel)}
          data={data?.data ?? []}
          loading={loading}
          emptyMessage="No requests."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />
      )}
      <DecideRequestModal
        request={decide}
        onClose={() => setDecide(null)}
        onDone={() => {
          setMessage("Decision recorded.")

          setDecide(null)

          reload()
        }}
      />
      <Confirm
        open={Boolean(cancel)}
        title="Cancel the request"
        confirm="Cancel request"
        danger
        onClose={() => setCancel(null)}
        onConfirm={async () => {
          if (!cancel) return

          await staffApi.cancelAuctionRequest(cancel.id)

          setMessage("Request cancelled.")

          setCancel(null)

          reload()
        }}
      >
        The {cancel ? REQUEST_TYPE[cancel.type].toLowerCase() : ""} request for
        lot {cancel?.lotNo} of {cancel?.eventNumber} is withdrawn.
      </Confirm>
    </div>
  )
}

/* ── Approvals inbox (Auction Admin) ─────────────────────────────────────── */

export const AuctionInboxScreen = () => {
  const { data, loading, error, reload } = useLoad(
    () => staffApi.auctionInbox(),
    [],
  )

  const [decide, setDecide] = useState<AuctionRequestRow | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  return (
    <div>
      <PageHeader
        title="Approvals inbox"
        subtitle="Everything waiting for the Auction Admin's decision"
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
      {loading && !data ? (
        <Loading />
      ) : (
        data && (
          <div className="space-y-4">
            <Card
              padding="none"
              header={
                <span className="font-semibold">
                  Incharge requests ({data.requests.length})
                </span>
              }
            >
              <Table
                columns={requestColumns(setDecide, () => undefined)}
                data={data.requests}
                pageSize={50}
                emptyMessage="No requests waiting."
              />
            </Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card
                padding="none"
                header={
                  <span className="font-semibold">
                    Proposals awaiting the CP order ({data.proposals.length})
                  </span>
                }
              >
                {data.proposals.length === 0 ? (
                  <p className="p-6 text-center text-sm text-police-muted">
                    None.
                  </p>
                ) : (
                  <ul className="divide-y divide-police-border">
                    {data.proposals.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <Link
                          to={proposalPath(p.id)}
                          className="font-medium text-police-green hover:underline"
                        >
                          {p.proposalNumber}
                        </Link>
                        <span className="text-police-muted">
                          {p.vehicles} vehicle(s) · submitted{" "}
                          {formatDate(p.submittedAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card
                padding="none"
                header={
                  <span className="font-semibold">
                    Re-claims at the auction stage ({data.reclaims.length})
                  </span>
                }
              >
                {data.reclaims.length === 0 ? (
                  <p className="p-6 text-center text-sm text-police-muted">
                    None.
                  </p>
                ) : (
                  <ul className="divide-y divide-police-border">
                    {data.reclaims.map((c) => (
                      <li
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                      >
                        <div>
                          <Link
                            to={`/records/${encodeURIComponent(c.caseId)}?tab=claims`}
                            className="font-medium text-police-green hover:underline"
                          >
                            {c.claimNumber} · {c.collectionNumber}
                          </Link>
                          <p className="text-xs text-police-muted">
                            {c.claimantName} · filed {formatDate(c.filedAt)}
                          </p>
                        </div>
                        <Badge
                          variant={
                            c.status === "verified" ? "warning" : "default"
                          }
                        >
                          {c.status.replace(/_/g, " ")}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )
      )}
      <DecideRequestModal
        request={decide}
        onClose={() => setDecide(null)}
        onDone={() => {
          setMessage("Decision recorded.")

          setDecide(null)

          reload()
        }}
      />
    </div>
  )
}
