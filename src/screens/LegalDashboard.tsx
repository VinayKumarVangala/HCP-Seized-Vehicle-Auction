/**
 * SVAMS — Legal Dashboard (Redesigned)
 * Modern Enterprise Aesthetics | Legal Officer Workflow
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, status badges
 * - Court stay alerts highlighted in red
 * - Filter bar: status, search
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
  Gavel,
  ChevronRight,
  Search,
  Filter,
  ShieldAlert,
  Truck,
  CheckCircle2,
} from "lucide-react"

interface CaseRow {
  id: string
  seizureNumber: string
  registrationNumber: string
  vehicleType: string
  seizedByName: string
  policeStation: string
  seizureDate: string
  firNo: string
  courtCaseNumber?: string
  courtStay: boolean
  courtStayDetails?: string
  status: "legal_review" | "legally_cleared" | "court_stay" | "rejected"
  notes?: string
}

const MOCK_CASES: CaseRow[] = [
  {
    id: "c1",
    seizureNumber: "SEZ-2026-0101",
    registrationNumber: "TS09AB1234",
    vehicleType: "4-Wheeler",
    seizedByName: "Ravi Kumar (PS Officer)",
    policeStation: "Banjara Hills PS",
    seizureDate: "01 Mar 2026",
    firNo: "FIR-2026-0101",
    courtCaseNumber: "CC-2026-001",
    courtStay: false,
    status: "legal_review",
    notes: "Awaiting document verification",
  },
  {
    id: "c2",
    seizureNumber: "SEZ-2026-0103",
    registrationNumber: "TS09EF9012",
    vehicleType: "Commercial",
    seizedByName: "Anita Rao (PS Officer)",
    policeStation: "Gachibowli PS",
    seizureDate: "25 Feb 2026",
    firNo: "FIR-2026-0103",
    courtCaseNumber: "CC-2026-003",
    courtStay: true,
    courtStayDetails: "Stay order until 15 Apr 2026",
    status: "court_stay",
    notes: "Court stay active — cannot auction",
  },
  {
    id: "c3",
    seizureNumber: "SEZ-2026-0105",
    registrationNumber: "TS09IJ7890",
    vehicleType: "2-Wheeler",
    seizedByName: "Lakshmi Devi (PS Officer)",
    policeStation: "Kukatpally PS",
    seizureDate: "20 Feb 2026",
    firNo: "FIR-2026-0105",
    courtCaseNumber: undefined,
    courtStay: false,
    status: "legally_cleared",
    notes: "Cleared for auction lot",
  },
] as const

const STATUS_STYLES: Record<string, string> = {
  legal_review: "bg-amber-50 text-amber-700 border-amber-100",
  legally_cleared: "bg-green-50 text-green-700 border-green-100",
  court_stay: "bg-red-50 text-red-700 border-red-100",
  rejected: "bg-slate-50 text-slate-700 border-slate-100",
}

const STATUS_LABELS: Record<string, string> = {
  legal_review: "Under Review",
  legally_cleared: "Legally Cleared",
  court_stay: "Court Stay",
  rejected: "Rejected",
}

const CATEGORY_STYLES: Record<string, string> = {
  "4-Wheeler": "bg-blue-50 text-blue-700 border-blue-100",
  "2-Wheeler": "bg-indigo-50 text-indigo-700 border-indigo-100",
  Commercial: "bg-purple-50 text-purple-700 border-purple-100",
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

export const LegalDashboard = () => {
  const navigate = useNavigate()
  const [cases, setCases] = useState<CaseRow[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] =
    useState<"all" | "legal_review" | "court_stay" | "legally_cleared">("all")
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiService.getSeizures({ limit: 50 })
        const data = res.data.filter(
          (s: any) => s.courtStay || s.status === "legal_review",
        )
        setCases(
          data.map(
            (s: any) =>
              ({
                id: s.id,
                seizureNumber: s.seizureNumber,
                registrationNumber: s.vehicle?.registrationNumber || "—",
                vehicleType: s.vehicle?.vehicleType || "4-Wheeler",
                seizedByName: s.seizedByName || "—",
                policeStation: s.policeStation || "—",
                seizureDate: new Date(s.seizureDate).toLocaleDateString(
                  "en-GB",
                  {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  },
                ),
                firNo: s.firNumber || "—",
                courtCaseNumber: s.courtCaseNumber,
                courtStay: s.courtStay || false,
                courtStayDetails: s.courtStayDetails,
                status: s.status as CaseRow["status"],
              }) as CaseRow,
          ),
        )
      } catch {
        setCases([...MOCK_CASES])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    return cases.filter((c) => {
      const matchesStatus = statusFilter === "all" || c.status === statusFilter
      const matchesSearch =
        c.seizureNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.registrationNumber
          .toLowerCase()
          .includes(searchQuery.toLowerCase()) ||
        c.firNo.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesStatus && matchesSearch
    })
  }, [cases, statusFilter, searchQuery])

  const reviewCount = cases.filter((c) => c.status === "legal_review").length
  const stayCount = cases.filter((c) => c.courtStay).length
  const clearedCount = cases.filter(
    (c) => c.status === "legally_cleared",
  ).length

  const grantClearance = async (id: string) => {
    try {
      await apiService.updateSeizure(id, { status: "legally_cleared" })
      setCases((prev) =>
        prev.map((c) =>
          c.id === id ? { ...c, status: "legally_cleared" } : c,
        ),
      )
    } catch {
      // eslint-disable-next-line no-console
      console.error("Clearance failed")
    }
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
          <p className="text-sm text-slate-500">Loading legal dashboard…</p>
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
          <span className="text-slate-600 font-medium">Legal Dashboard</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Legal Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Cases under legal review, court stays, and claims
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/ps-dashboard")}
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
            title="Cases Under Review"
            value={reviewCount}
            subtitle="Awaiting legal decision"
            trend={`${reviewCount} active`}
            trendColor="text-amber-600"
            Icon={ShieldAlert}
            iconBg="bg-amber-50"
            iconColor="text-amber-600"
          />
          <KPICard
            title="Court Stays"
            value={stayCount}
            subtitle="Blocked from auction"
            trend="+0 vs yesterday"
            trendColor="text-red-600"
            Icon={Gavel}
            iconBg="bg-red-50"
            iconColor="text-red-600"
          />
          <KPICard
            title="Legally Cleared"
            value={clearedCount}
            subtitle="Ready for auction"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={Truck}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="Total Cases"
            value={cases.length}
            subtitle="All legal matters"
            trend="+0 vs yesterday"
            trendColor="text-blue-600"
            Icon={FileText}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Link to="/legal-court-stays" className="block hover:no-underline">
            <KPICard
              title="Active Court Stays"
              value={stayCount}
              subtitle="Lots blocked from auction"
              trend={stayCount > 0 ? "⚠ Action needed" : "None active"}
              trendColor={stayCount > 0 ? "text-red-600" : "text-green-600"}
              Icon={Gavel}
              iconBg="bg-red-50"
              iconColor="text-red-600"
            />
          </Link>
          <KPICard
            title="Claim Period Expiring"
            value="4"
            subtitle="Vehicles within 14 days of expiry"
            trend="Needs final notice"
            trendColor="text-amber-600"
            Icon={ShieldAlert}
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
              <Gavel size={16} strokeWidth={2} className="text-police-green" />
              <h3 className="text-sm font-bold text-slate-900">
                Legal Cases ({filtered.length})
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
                  placeholder="Search seizure no., vehicle, FIR, court case…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="legal_review">Under Review</option>
                  <option value="court_stay">Court Stay</option>
                  <option value="legally_cleared">Legally Cleared</option>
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
              <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2
                  size={32}
                  strokeWidth={2}
                  className="text-green-600"
                />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                No legal cases
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                All cases have been reviewed. Check back later for new
                submissions requiring legal clearance.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate("/sho-approval-queue")}
              >
                <Truck size={16} strokeWidth={2} className="mr-2" />
                View Approval Queue
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    {[
                      "Seizure No.",
                      "Vehicle",
                      "Category",
                      "Submitted By",
                      "Date",
                      "FIR No.",
                      "Court Case",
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
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700 font-mono">
                        {row.seizureNumber}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.registrationNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2 py-1 text-xs font-medium border rounded-full ${CATEGORY_STYLES[row.vehicleType]}`}
                        >
                          {row.vehicleType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.seizedByName}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.seizureDate}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.firNo}
                      </td>
                      <td className="px-4 py-3.5">
                        {row.courtCaseNumber ? (
                          <span className="text-sm font-medium text-slate-600 font-mono">
                            {row.courtCaseNumber}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[row.status]}`}
                        >
                          {STATUS_LABELS[row.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          {row.status === "legal_review" ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => grantClearance(row.id)}
                              className="w-full"
                            >
                              <CheckCircle2
                                size={14}
                                strokeWidth={2}
                                className="mr-1.5"
                              />
                              Grant Clearance
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                navigate(`/ps-vehicle-detail/${row.id}`)
                              }
                              className="w-10 h-10 p-0 text-slate-400 hover:text-police-green"
                            >
                              <Search size={16} strokeWidth={2} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}

export default LegalDashboard
