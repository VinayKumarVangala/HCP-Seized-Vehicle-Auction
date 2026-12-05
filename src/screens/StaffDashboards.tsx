/**
 * SVAMS — Super Admin dashboard (v3.1)
 * Users, stations, failed sign-ins and all activity. The other roles have
 * their own dashboards with their work queues (docs/FEATv3.md §5, §11).
 */

import { useCallback, useEffect, useState } from "react"

import { Link } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { ROLE_SHORT_LABELS } from "../nav"

import { errorMessage, staffApi } from "../api/service"

import type {
  ActivityRecord,
  ManagedUser,
  RoleCode,
  StationRecord,
} from "../api/types"

import { ROLE_CODES } from "../api/types"

import { Alert, Button, Card, KPICard, PageHeader, Spinner } from "../shared/ui"

import { formatDateTime, formatRelative } from "../shared/format"

/* ------------------------------------------------------------------ */

/* Building blocks                                                    */

/* ------------------------------------------------------------------ */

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
