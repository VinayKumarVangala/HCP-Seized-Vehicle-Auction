/**
 * SVAMS — Admin Notice Rules (Redesigned)
 * Modern Enterprise Aesthetics | Notice Compliance Rule Configuration
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, status badges, vehicle type pills
 * - Inline editable escalation days with save action
 * - Active/inactive toggle per rule
 * - Filter bar: vehicle type, active status
 * - Empty state with CTA
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useMemo, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Input } from "../shared/ui"
import { apiService } from "../api/service"
import {
  LayoutDashboard,
  FileText,
  ChevronRight,
  Search,
  Filter,
  Clock,
  Truck,
  AlertTriangle,
  CheckCircle2,
  Building2,
  RefreshCw,
  X,
} from "lucide-react"

interface NoticeRuleRow {
  id: string
  vehicleType: "2-Wheeler" | "4-Wheeler" | "Commercial"
  crimeType: string
  noticesRequired: number
  intervals: number[]
  deliveryMethods: string[]
  escalationDays: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

const MOCK_RULES: NoticeRuleRow[] = [
  {
    id: "nr1",
    vehicleType: "4-Wheeler",
    crimeType: "Theft",
    noticesRequired: 3,
    intervals: [7, 7],
    deliveryMethods: ["registered_post", "speed_post", "newspaper"],
    escalationDays: 14,
    isActive: true,
    createdAt: "01 Jan 2026",
    updatedAt: "01 Jan 2026",
  },
  {
    id: "nr2",
    vehicleType: "2-Wheeler",
    crimeType: "Theft",
    noticesRequired: 3,
    intervals: [7, 7],
    deliveryMethods: ["registered_post", "speed_post", "newspaper"],
    escalationDays: 10,
    isActive: true,
    createdAt: "01 Jan 2026",
    updatedAt: "01 Jan 2026",
  },
  {
    id: "nr3",
    vehicleType: "Commercial",
    crimeType: "Smuggling",
    noticesRequired: 3,
    intervals: [14, 14],
    deliveryMethods: ["registered_post", "newspaper"],
    escalationDays: 21,
    isActive: false,
    createdAt: "01 Jan 2026",
    updatedAt: "01 Jan 2026",
  },
] as const

const VEHICLE_TYPE_STYLES: Record<string, string> = {
  "2-Wheeler": "bg-indigo-50 text-indigo-700 border-indigo-100",
  "4-Wheeler": "bg-blue-50 text-blue-700 border-blue-100",
  Commercial: "bg-purple-50 text-purple-700 border-purple-100",
}

const DELIVERY_LABELS: Record<string, string> = {
  registered_post: "Registered Post",
  speed_post: "Speed Post",
  newspaper: "Newspaper",
}

interface KPICardProps {
  title: string
  value: number | string
  subtitle: string
  trend: string
  trendColor: "text-green-600" | "text-red-600" | "text-blue-600" | "text-amber-600" | "text-slate-600"
  Icon: React.ElementType
  iconBg: string
  iconColor: string
}

const KPICard = ({
  title,
  value,
  subtitle,
  trend,
  trendColor,
  Icon,
  iconBg,
  iconColor,
}: KPICardProps) => (
  <div className="relative rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-hidden">
    <div className="absolute top-0 left-0 w-full h-1 bg-slate-100" />
    <div className="flex justify-between items-start mb-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${iconBg} ${iconColor}`}>
          <Icon size={20} strokeWidth={2.5} />
        </div>
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </span>
      </div>
      <div className={`text-sm font-medium ${trendColor}`}>{trend}</div>
    </div>
    <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
    <p className="text-sm text-slate-500">{subtitle}</p>
  </div>
)

export const ADMNoticeRules = () => {
  const navigate = useNavigate()
  const [rules, setRules] = useState<NoticeRuleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [vehicleTypeFilter, setVehicleTypeFilter] =
    useState<"all" | "2-Wheeler" | "4-Wheeler" | "Commercial">("all")
  const [activeFilter, setActiveFilter] =
    useState<"all" | "active" | "inactive">("all")
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState("")
  const [claimPeriodDays, setClaimPeriodDays] = useState<number | null>(null)
  const [claimPeriodDraft, setClaimPeriodDraft] = useState("")
  const [savingClaim, setSavingClaim] = useState(false)
  const [claimSaved, setClaimSaved] = useState(false)

  useEffect(() => {
    apiService
      .getSystemConfig()
      .then((cfg) => {
        setClaimPeriodDays(cfg.claimPeriodDays)
        setClaimPeriodDraft(String(cfg.claimPeriodDays))
      })
      .catch(() => {})
  }, [])

  const saveClaimPeriod = async () => {
    const days = Number(claimPeriodDraft)
    if (!days || days < 1) return
    setSavingClaim(true)
    try {
      await apiService.updateSystemConfig({ claimPeriodDays: days })
      setClaimPeriodDays(days)
      setClaimSaved(true)
      setTimeout(() => setClaimSaved(false), 2000)
    } finally {
      setSavingClaim(false)
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiService.getNoticeRules()
        setRules(
          res.data.map(
            (r: any) =>
              ({
                id: r.id,
                vehicleType: r.vehicleType,
                crimeType: r.crimeType,
                noticesRequired: r.noticesRequired,
                intervals: r.intervals,
                deliveryMethods: r.deliveryMethods,
                escalationDays: r.escalationDays,
                isActive: r.isActive,
                createdAt: r.createdAt,
                updatedAt: r.updatedAt,
              }) as NoticeRuleRow,
          ),
        )
      } catch {
        setRules([...MOCK_RULES])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    return rules.filter((r) => {
      const matchesVehicle =
        vehicleTypeFilter === "all" || r.vehicleType === vehicleTypeFilter
      const matchesActive =
        activeFilter === "all" ||
        (activeFilter === "active" && r.isActive) ||
        (activeFilter === "inactive" && !r.isActive)
      return matchesVehicle && matchesActive
    })
  }, [rules, vehicleTypeFilter, activeFilter])

  const activeCount = rules.filter((r) => r.isActive).length
  const totalEscalation = rules.reduce((sum, r) => sum + r.escalationDays, 0)
  const avgEscalation =
    rules.length > 0 ? Math.round(totalEscalation / rules.length) : 0

  const updateRule = async (id: string, field: string, value: any) => {
    try {
      await apiService.updateNoticeRule(id, { [field]: value })
      setRules((prev) =>
        prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
      )
      setEditingRuleId(null)
      setEditingValue("")
    } catch {
      // eslint-disable-next-line no-console
      console.error("Rule update failed")
    }
  }

  const toggleRule = async (id: string, currentActive: boolean) => {
    try {
      await apiService.updateNoticeRule(id, { isActive: !currentActive })
      setRules((prev) =>
        prev.map((r) => (r.id === id ? { ...r, isActive: !currentActive } : r)),
      )
    } catch {
      // eslint-disable-next-line no-console
      console.error("Rule toggle failed")
    }
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
          <p className="text-sm text-slate-500">Loading notice rules…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Breadcrumb */}
      <nav className="mx-auto max-w-5xl px-6 py-3">
        <ol className="flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-600 transition-colors">
            Home
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <Link
            to="/adm-dashboard"
            className="hover:text-slate-600 transition-colors"
          >
            Admin
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">Notice Rules</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Notice Rules</h1>
            <p className="text-sm text-slate-500">
              Configure notice intervals, delivery methods, escalation rules
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/adm-dashboard")}
            >
              <LayoutDashboard size={16} strokeWidth={2} className="mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </div>
      </header>

      {/* KPI Row */}
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <KPICard
            title="Total Rules"
            value={rules.length}
            subtitle="Configured notice rules"
            trend="+0 vs yesterday"
            trendColor="text-blue-600"
            Icon={FileText}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
          <KPICard
            title="Active Rules"
            value={activeCount}
            subtitle="Currently enforced"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={CheckCircle2}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="Vehicle Types"
            value={new Set(rules.map((r) => r.vehicleType)).size}
            subtitle="Covered by rules"
            trend="+0 vs yesterday"
            trendColor="text-blue-600"
            Icon={Truck}
            iconBg="bg-indigo-50"
            iconColor="text-indigo-600"
          />
          <KPICard
            title="Avg Escalation"
            value={`${avgEscalation} days`}
            subtitle="Average escalation window"
            trend="+0 vs yesterday"
            trendColor="text-amber-600"
            Icon={Clock}
            iconBg="bg-amber-50"
            iconColor="text-amber-600"
          />
        </div>
      </div>

      {/* Filter Bar + Table */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-2">
              <Building2
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Notice Compliance Rules ({filtered.length})
              </h3>
            </div>
            <div className="flex items-center gap-3 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-64">
                <Search
                  size={16}
                  strokeWidth={2}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="search"
                  placeholder="Search crime type, vehicle type…"
                  value={""}
                  onChange={() => {}}
                  className="pl-10"
                />
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <Filter
                  size={14}
                  strokeWidth={2}
                  className="text-slate-400 mr-2"
                />
                <select
                  value={vehicleTypeFilter}
                  onChange={(e) => setVehicleTypeFilter(e.target.value as any)}
                  className="bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Vehicle Types</option>
                  <option value="2-Wheeler">2-Wheeler</option>
                  <option value="4-Wheeler">4-Wheeler</option>
                  <option value="Commercial">Commercial</option>
                </select>
                <select
                  value={activeFilter}
                  onChange={(e) => setActiveFilter(e.target.value as any)}
                  className="ml-2 bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Rules</option>
                  <option value="inactive">Inactive Rules</option>
                </select>
                <ChevronRight
                  size={14}
                  strokeWidth={2}
                  className="ml-auto text-slate-400"
                />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle
                  size={32}
                  strokeWidth={2}
                  className="text-slate-400"
                />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                No notice rules found
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                No rules match your current filters. Adjust your search or
                filter criteria.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setVehicleTypeFilter("all")
                  setActiveFilter("all")
                }}
              >
                <RefreshCw size={16} strokeWidth={2} className="mr-2" />
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    {[
                      "Vehicle Type",
                      "Crime Type",
                      "Notices Required",
                      "Intervals (days)",
                      "Delivery Methods",
                      "Escalation (days)",
                      "Status",
                      "Actions",
                    ].map((col) => (
                      <th
                        key={col}
                        className="px-4 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row, idx) => (
                    <tr
                      key={row.id}
                      className={`border-b border-slate-100 hover:bg-slate-50/50 transition-colors ${
                        idx % 2 === 1 ? "bg-white" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        <span
                          className={`px-2 py-1 text-xs font-medium border rounded-full ${VEHICLE_TYPE_STYLES[row.vehicleType]}`}
                        >
                          {row.vehicleType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.crimeType}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.noticesRequired}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.intervals.join(", ")}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {row.deliveryMethods.map((m) => (
                            <span
                              key={m}
                              className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600"
                            >
                              {DELIVERY_LABELS[m] || m}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {editingRuleId === row.id ? (
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                              className="w-20 text-sm border border-slate-300 rounded-lg px-2 py-1.5 focus:border-police-green focus:ring-1 focus:ring-police-green"
                            />
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() =>
                                updateRule(
                                  row.id,
                                  "escalationDays",
                                  Number(editingValue),
                                )
                              }
                            >
                              Save
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingRuleId(null)
                                setEditingValue("")
                              }}
                            >
                              <X size={14} strokeWidth={2} />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-sm font-medium text-slate-700">
                            {row.escalationDays}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-1 text-xs font-medium ${
                            row.isActive
                              ? "bg-green-50 text-green-700 border-green-100"
                              : "bg-slate-50 text-slate-700 border-slate-100"
                          }`}
                        >
                          {row.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          {editingRuleId === row.id ? null : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingRuleId(row.id)
                                setEditingValue(String(row.escalationDays))
                              }}
                            >
                              <Clock
                                size={14}
                                strokeWidth={2}
                                className="mr-1.5"
                              />
                              Edit
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleRule(row.id, row.isActive)}
                          >
                            {row.isActive ? (
                              <AlertTriangle
                                size={16}
                                strokeWidth={2}
                                className="text-amber-600"
                              />
                            ) : (
                              <CheckCircle2
                                size={16}
                                strokeWidth={2}
                                className="text-green-600"
                              />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        {/* Claim Period Configuration */}
        <Card className="overflow-hidden mt-6">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <Clock size={16} strokeWidth={2} className="text-police-green" />
            <h3 className="text-sm font-bold text-slate-900">
              Claim Period Configuration (Rule 448-A)
            </h3>
          </div>
          <div className="p-5">
            <p className="text-sm text-slate-500 mb-4">
              Set the number of days the registered owner has to claim their
              vehicle after the final notice. After expiry, the vehicle becomes
              eligible for auction.
            </p>
            <div className="flex items-end gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Claim Period (days)
                </label>
                <Input
                  id="claimPeriodDays"
                  type="number"
                  value={claimPeriodDraft}
                  onChange={(e) => setClaimPeriodDraft(e.target.value)}
                  className="w-32"
                />
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={saveClaimPeriod}
                disabled={savingClaim || !claimPeriodDraft}
              >
                {savingClaim ? "Saving…" : claimSaved ? "Saved ✓" : "Save"}
              </Button>
              {claimPeriodDays !== null && (
                <p className="text-xs text-slate-400 mb-1">
                  Current: <strong>{claimPeriodDays} days</strong>
                </p>
              )}
            </div>
          </div>
        </Card>
      </main>
    </div>
  )
}

export default ADMNoticeRules
