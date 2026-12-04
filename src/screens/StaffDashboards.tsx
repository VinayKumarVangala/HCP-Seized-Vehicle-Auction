/**
 * SVAMS — Role dashboards (v3.1)
 * Every role lands on its own dashboard with its scope and its recent,
 * server-scoped activity. Work queues are added by the phase that builds them
 * (docs/FEATv3.md §5, §11).
 */

import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import { useOrg } from "../contexts/OrgContext"
import { ROLE_LABELS, ROLE_SHORT_LABELS } from "../nav"
import { errorMessage, staffApi } from "../api/service"
import type {
  ActivityRecord,
  ManagedUser,
  RoleCode,
  StationRecord,
} from "../api/types"
import { ROLE_CODES } from "../api/types"
import {
  Alert,
  Badge,
  Button,
  Card,
  KPICard,
  PageHeader,
  Spinner,
} from "../shared/ui"
import { formatDateTime, formatRelative, WING_LABELS } from "../shared/format"

/* ------------------------------------------------------------------ */
/* Building blocks                                                    */
/* ------------------------------------------------------------------ */

const ScopeCard = () => {
  const { user } = useAuth()
  const { zoneScopeLabel, zones, loading } = useOrg()
  if (!user) return null

  let scope: React.ReactNode
  if (user.role === "SHO") {
    scope = (
      <>
        <p className="text-lg font-semibold text-police-text">
          {user.policeStationName ?? "No station linked"}
        </p>
        <p className="text-sm text-police-muted">
          {user.stationZoneName ?? ""}
          {user.stationWing ? ` · ${WING_LABELS[user.stationWing]} wing` : ""}
        </p>
      </>
    )
  } else if (user.role === "PoliceAdmin" || user.role === "AuctionIncharge") {
    scope = (
      <>
        <p className="text-lg font-semibold text-police-text">
          {loading ? "Loading…" : zoneScopeLabel(user.zoneIds)}
        </p>
        <p className="text-sm text-police-muted">
          {user.zoneIds.length === 0
            ? "All zones of the Commissionerate"
            : `${user.zoneIds.length} of ${zones.length} zones`}
        </p>
      </>
    )
  } else {
    scope = (
      <>
        <p className="text-lg font-semibold text-police-text">City-wide</p>
        <p className="text-sm text-police-muted">
          Hyderabad City Police Commissionerate
        </p>
      </>
    )
  }

  return (
    <Card padding="lg">
      <p className="text-xs font-semibold uppercase tracking-wider text-police-muted">
        Your scope
      </p>
      <div className="mt-1">{scope}</div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs text-police-muted">
        <Badge variant="primary">{ROLE_SHORT_LABELS[user.role]}</Badge>
        <span>Last sign-in {formatDateTime(user.lastLoginAt)}</span>
      </div>
    </Card>
  )
}

const RecentActivity = ({
  title = "Recent activity",
  limit = 8,
}: {
  title?: string
  limit?: number
}) => {
  const [rows, setRows] = useState<ActivityRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await staffApi.activity({ limit })
      setRows(res.data)
    } catch (err) {
      setError(errorMessage(err, "Could not load activity."))
    } finally {
      setLoading(false)
    }
  }, [limit])

  useEffect(() => {
    load()
  }, [load])

  return (
    <Card
      padding="lg"
      header={
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-police-text">{title}</h2>
          <Button variant="ghost" size="sm" onClick={load} disabled={loading}>
            Refresh
          </Button>
        </div>
      }
    >
      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : error ? (
        <Alert type="danger">
          {error}{" "}
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </Alert>
      ) : rows.length === 0 ? (
        <p className="py-4 text-sm text-police-muted">No activity yet.</p>
      ) : (
        <ul className="divide-y divide-police-border">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-police-text">{r.summary}</p>
                <p className="text-xs text-police-muted">
                  {r.actorName}
                  {ROLE_CODES.includes(r.actorRole as RoleCode)
                    ? ` · ${ROLE_SHORT_LABELS[(r.actorRole as RoleCode)]}`
                    : ""}
                </p>
              </div>
              <time
                className="shrink-0 text-xs text-police-muted"
                dateTime={r.createdAt}
                title={formatDateTime(r.createdAt)}
              >
                {formatRelative(r.createdAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

const UpcomingWork = ({
  items,
}: {
  items: { label: string, phase: string }[]
}) => (
  <Card
    padding="lg"
    header={
      <h2 className="font-semibold text-police-text">Your work queues</h2>
    }
  >
    <p className="mb-3 text-sm text-police-muted">
      These queues open on this dashboard as each stage of the workflow goes
      live.
    </p>
    <ul className="space-y-2">
      {items.map((i) => (
        <li
          key={i.label}
          className="flex items-center justify-between gap-3 rounded-md border border-police-border px-3 py-2"
        >
          <span className="text-sm text-police-text">{i.label}</span>
          <Badge variant="default">{i.phase}</Badge>
        </li>
      ))}
    </ul>
  </Card>
)

const RoleDashboard = ({
  queues,
}: {
  queues: { label: string, phase: string }[]
}) => {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name}`}
        subtitle={ROLE_LABELS[user.role]}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <ScopeCard />
          <UpcomingWork items={queues} />
        </div>
        <div className="lg:col-span-2">
          <RecentActivity />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Role dashboards                                                    */
/* ------------------------------------------------------------------ */

export const SHODashboard = () => (
  <RoleDashboard
    queues={[
      { label: "Register vehicles and station imports", phase: "Police stage" },
      { label: "TGPAU checks and three notices", phase: "Police stage" },
      { label: "Unclaimed recommendations", phase: "Police stage" },
      { label: "Claims to verify and hand over", phase: "Police stage" },
    ]}
  />
)

export const PoliceAdminDashboard = () => (
  <RoleDashboard
    queues={[
      { label: "Station heatmap and city register", phase: "UV Cell" },
      { label: "Proclamation batches and CP orders", phase: "UV Cell" },
      { label: "Claim period monitor and decisions", phase: "UV Cell" },
      { label: "Court holds", phase: "UV Cell" },
    ]}
  />
)

export const RTODashboard = () => (
  <RoleDashboard
    queues={[
      { label: "Assigned inspection batches", phase: "Auction stage" },
      { label: "Scrap / Roadworthy classification", phase: "Auction stage" },
      { label: "Scrap and Roadworthy CSV imports", phase: "Auction stage" },
    ]}
  />
)

export const AuctionInchargeDashboard = () => (
  <RoleDashboard
    queues={[
      { label: "Re-claims after proclamation", phase: "Auction stage" },
      { label: "Lot results entry", phase: "Auction stage" },
      { label: "Payments and handover", phase: "Auction stage" },
      { label: "Scrap disposal", phase: "Auction stage" },
    ]}
  />
)

export const AuctionAdminDashboard = () => {
  const { user } = useAuth()
  if (!user) return null
  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name}`}
        subtitle={ROLE_LABELS[user.role]}
        actions={
          <Link
            to="/auction/users"
            className="police-btn px-4 py-2 text-sm font-medium bg-police-green text-white hover:bg-police-green-hover"
          >
            Manage staff accounts
          </Link>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4">
          <ScopeCard />
          <UpcomingWork
            items={[
              { label: "RTO forwarding batches", phase: "Auction stage" },
              {
                label: "Auction proposals and CP approval",
                phase: "Auction stage",
              },
              { label: "Auction events and catalogue", phase: "Auction stage" },
              { label: "Payment verification", phase: "Auction stage" },
            ]}
          />
        </div>
        <div className="lg:col-span-2">
          <RecentActivity title="Activity (you, Auction Incharge and RTO Inspectors)" />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Super Admin                                                        */
/* ------------------------------------------------------------------ */

interface AdminStats {
  users: ManagedUser[]
  totalUsers: number
  stations: StationRecord[]
  failedLogins: number
}

export const SuperAdminDashboard = () => {
  const { user } = useAuth()
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const since = new Date(Date.now() - 24 * 3600_000).toISOString()
      const [users, stations, failed] = await Promise.all([
        staffApi.listUsers({ limit: 200 }),
        staffApi.listStations({ includeInactive: true }),
        staffApi.activity({
          action: "auth.login.failed",
          limit: 1,
          from: since,
        }),
      ])
      setStats({
        users: users.data,
        totalUsers: users.total,
        stations,
        failedLogins: failed.total,
      })
    } catch (err) {
      setError(errorMessage(err, "Could not load dashboard figures."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (!user) return null

  const now = Date.now()
  const active = stats?.users.filter((u) => u.status === "active") ?? []
  const locked =
    stats?.users.filter(
      (u) => u.lockedUntil && new Date(u.lockedUntil).getTime() > now,
    ) ?? []
  const inactive = stats?.users.filter((u) => u.status !== "active") ?? []
  const activeStations = stats?.stations.filter((s) => s.isActive) ?? []
  const traffic = activeStations.filter((s) => s.wing === "Traffic").length

  return (
    <div>
      <PageHeader
        title="Super Admin"
        subtitle="Users, masters, settings and the full audit trail"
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
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : (
        stats && (
          <>
            <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KPICard title="Active users" value={active.length} />
              <KPICard
                title="Locked or inactive"
                value={locked.length + inactive.length}
              />
              <KPICard
                title="Failed sign-ins (24 h)"
                value={stats.failedLogins}
              />
              <KPICard
                title="Police stations"
                value={`${activeStations.length - traffic} L&O · ${traffic} TRF`}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card
                padding="lg"
                header={
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold text-police-text">
                      Active users by role
                    </h2>
                    <Link
                      to="/admin/users"
                      className="text-sm font-medium text-police-green hover:underline"
                    >
                      Manage
                    </Link>
                  </div>
                }
              >
                <ul className="space-y-2">
                  {ROLE_CODES.map((r) => (
                    <li
                      key={r}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-police-text">
                        {ROLE_SHORT_LABELS[r]}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {active.filter((u) => u.role === r).length}
                      </span>
                    </li>
                  ))}
                </ul>
                {traffic === 0 && (
                  <Alert type="info" className="mt-4">
                    No Traffic police stations yet.{" "}
                    <Link
                      to="/admin/stations"
                      className="font-medium underline"
                    >
                      Add them under Police Stations
                    </Link>
                    .
                  </Alert>
                )}
              </Card>
              <div className="lg:col-span-2">
                <RecentActivity title="All activity" limit={12} />
              </div>
            </div>
          </>
        )
      )}
    </div>
  )
}
