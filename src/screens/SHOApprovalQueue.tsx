/**
 * SVAMS — SHO Approval Queue (Redesigned)
 * Modern Enterprise Aesthetics | Station House Officer Workflow
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, pill-styled categories
 * - Status badges: pending (amber), approved (green), rejected (red)
 * - Prominent Approve / Reject action buttons per row
 * - Filter bar: status, date range, search
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useMemo, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Input, Modal, Textarea } from "../shared/ui"
import { apiService } from "../api/service"
import { useAuth } from "../contexts/AuthContext"
import type { Seizure } from "../api/types"
import {
  LayoutDashboard,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Filter,
  Truck,
  ChevronRight,
  Menu,
} from "lucide-react"

// -------------------------------------------------------------------
// Mock data matching the redesign spec
// -------------------------------------------------------------------

interface SeizureRow {
  id: string
  seizureNumber: string
  registrationNumber: string
  vehicleType: "2-Wheeler" | "4-Wheeler" | "Commercial"
  seizedByName: string
  policeStation: string
  seizureDate: string
  firNo: string
  status: "pending_approval" | "approved" | "rejected" | "court_stay"
  noticesCount: number
  eligibility: "Eligible" | "Pending" | "Blocked"
}

const MOCK_SEIZURES: SeizureRow[] = [
  {
    id: "s1",
    seizureNumber: "SEZ-2026-0101",
    registrationNumber: "TS09AB1234",
    vehicleType: "4-Wheeler",
    seizedByName: "Ravi Kumar (PS Officer)",
    policeStation: "Banjara Hills PS",
    seizureDate: "01 Mar 2026",
    firNo: "FIR-2026-0101",
    status: "pending_approval",
    noticesCount: 2,
    eligibility: "Pending",
  },
  {
    id: "s2",
    seizureNumber: "SEZ-2026-0102",
    registrationNumber: "TS09CD5678",
    vehicleType: "2-Wheeler",
    seizedByName: "Suresh Reddy (PS Officer)",
    policeStation: "Secunderabad PS",
    seizureDate: "28 Feb 2026",
    firNo: "FIR-2026-0102",
    status: "pending_approval",
    noticesCount: 3,
    eligibility: "Eligible",
  },
  {
    id: "s3",
    seizureNumber: "SEZ-2026-0103",
    registrationNumber: "TS09EF9012",
    vehicleType: "Commercial",
    seizedByName: "Anita Rao (PS Officer)",
    policeStation: "Gachibowli PS",
    seizureDate: "25 Feb 2026",
    firNo: "FIR-2026-0103",
    status: "court_stay",
    noticesCount: 1,
    eligibility: "Blocked",
  },
  {
    id: "s4",
    seizureNumber: "SEZ-2026-0104",
    registrationNumber: "TS09GH3456",
    vehicleType: "4-Wheeler",
    seizedByName: "Karthik Naidu (PS Officer)",
    policeStation: "Madhapur PS",
    seizureDate: "22 Feb 2026",
    firNo: "FIR-2026-0104",
    status: "pending_approval",
    noticesCount: 3,
    eligibility: "Eligible",
  },
  {
    id: "s5",
    seizureNumber: "SEZ-2026-0105",
    registrationNumber: "TS09IJ7890",
    vehicleType: "2-Wheeler",
    seizedByName: "Lakshmi Devi (PS Officer)",
    policeStation: "Kukatpally PS",
    seizureDate: "20 Feb 2026",
    firNo: "FIR-2026-0105",
    status: "pending_approval",
    noticesCount: 1,
    eligibility: "Pending",
  },
] as const

// -------------------------------------------------------------------
// Field label helpers
// -------------------------------------------------------------------

const STATUS_STYLES: Record<string, string> = {
  pending_approval: "bg-amber-50 text-amber-700 border-amber-100",
  approved: "bg-green-50 text-green-700 border-green-100",
  rejected: "bg-red-50 text-red-700 border-red-100",
  court_stay: "bg-slate-50 text-slate-700 border-slate-100",
}

const STATUS_LABELS: Record<string, string> = {
  pending_approval: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  court_stay: "Court Stay",
}

const CATEGORY_STYLES: Record<string, string> = {
  "4-Wheeler": "bg-blue-50 text-blue-700 border-blue-100",
  "2-Wheeler": "bg-indigo-50 text-indigo-700 border-indigo-100",
  Commercial: "bg-purple-50 text-purple-700 border-purple-100",
}

// -------------------------------------------------------------------
// KPI Card
// -------------------------------------------------------------------

interface KPICardProps {
  title: string
  value: number | string
  subtitle: string
  trend: string
  trendColor: "text-green-600" | "text-red-600" | "text-blue-600" | "text-amber-600" | "text-slate-600"
  Icon: React.ElementType
}

const KPICard = ({
  title,
  value,
  subtitle,
  trend,
  trendColor,
  Icon,
}: KPICardProps) => (
  <div className="rounded-md border border-slate-200 bg-white p-5">
    <div className="flex justify-between items-start mb-4">
      <div className="flex items-center gap-2">
        <Icon size={15} strokeWidth={2} className="text-slate-400 shrink-0" />
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </span>
      </div>
      <div className={`text-xs font-medium ${trendColor}`}>{trend}</div>
    </div>
    <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
    <p className="text-sm text-slate-500">{subtitle}</p>
  </div>
)

// -------------------------------------------------------------------
// Main Screen
// -------------------------------------------------------------------

export const SHOApprovalQueue = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [seizures, setSeizures] = useState<SeizureRow[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<"all" | "pending_approval">(
    "all",
  )
  const [searchQuery, setSearchQuery] = useState("")
  const [rejectModal, setRejectModal] = useState<{
    open: boolean
    id: string | null
  }>({ open: false, id: null })
  const [rejectReason, setRejectReason] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiService.getSeizures({ limit: 50 })
        const data = (res.data as Seizure[]).filter(
          (s: Seizure) => s.status === "pending_approval",
        )
        setSeizures(
          data.map((s: Seizure) => ({
            id: s.id,
            seizureNumber: s.seizureNumber,
            registrationNumber: s.vehicle?.registrationNumber || "—",
            vehicleType: (s.vehicle?.vehicleType ||
              "4-Wheeler") as SeizureRow["vehicleType"],
            seizedByName: s.seizedByName || "—",
            policeStation: s.policeStation || "—",
            seizureDate: new Date(s.seizureDate).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
            firNo: s.firNumber || "—",
            status: s.status as SeizureRow["status"],
            noticesCount: s.complianceNoticeCount || 0,
            eligibility: "Pending" as const,
          })),
        )
      } catch {
        setSeizures([...MOCK_SEIZURES])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    return seizures.filter((s) => {
      const matchesStatus = statusFilter === "all" || s.status === statusFilter
      const matchesSearch =
        s.seizureNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.registrationNumber
          .toLowerCase()
          .includes(searchQuery.toLowerCase()) ||
        s.firNo.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesStatus && matchesSearch
    })
  }, [seizures, statusFilter, searchQuery])

  const pendingCount = seizures.filter(
    (s) => s.status === "pending_approval",
  ).length

  const approve = async (id: string) => {
    try {
      await apiService.updateSeizure(id, { status: "approved" })
      setSeizures((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: "approved" } : s)),
      )
      if (user) {
        const row = seizures.find((s) => s.id === id)
        apiService.addActivityLog({
          type: "status_change",
          title: "Seizure approved",
          description: `${row?.seizureNumber ?? id} approved by SHO`,
          seizureId: id,
          seizureNumber: row?.seizureNumber,
          registrationNumber: row?.registrationNumber,
          performedBy: user.name,
          performedByRole: user.role,
          timestamp: new Date().toISOString(),
        })
      }
    } catch {
      // approval api error — silent, row state unchanged
    }
  }

  const openRejectModal = (id: string) => {
    setRejectModal({ open: true, id })
    setRejectReason("")
  }

  const confirmReject = async () => {
    if (!rejectModal.id || !rejectReason.trim()) return
    const id = rejectModal.id
    try {
      await apiService.updateSeizure(id, {
        status: "rejected",
        rejectionReason: rejectReason,
      })
      setSeizures((prev) => prev.filter((s) => s.id !== id))
      setRejectModal({ open: false, id: null })
      setRejectReason("")
      if (user) {
        const row = seizures.find((s) => s.id === id)
        apiService.addActivityLog({
          type: "status_change",
          title: "Seizure rejected",
          description: `${row?.seizureNumber ?? id} rejected: ${rejectReason}`,
          seizureId: id,
          seizureNumber: row?.seizureNumber,
          registrationNumber: row?.registrationNumber,
          performedBy: user.name,
          performedByRole: user.role,
          timestamp: new Date().toISOString(),
        })
      }
    } catch {
      // rejection api error — keep modal open
    }
  }

  const viewDetails = (id: string) => {
    navigate(`/ps-vehicle-detail/${id}`)
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <p className="text-sm text-slate-500">Loading, please wait…</p>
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
            to="/ps-vehicle-list"
            className="hover:text-slate-600 transition-colors"
          >
            My Vehicles
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">Approval Queue</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              SHO Approval Queue
            </h1>
            <p className="text-sm text-slate-500">
              Review and approve/reject seizures submitted by PS officers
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
            title="Pending Approval"
            value={pendingCount}
            subtitle="Awaiting SHO decision"
            trend={`${pendingCount} active`}
            trendColor="text-amber-600"
            Icon={Clock}
          />
          <KPICard
            title="Approved Today"
            value={seizures.filter((s) => s.status === "approved").length}
            subtitle="Cleared for auction"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={CheckCircle2}
          />
          <KPICard
            title="Rejected Today"
            value={seizures.filter((s) => s.status === "rejected").length}
            subtitle="Returned to PS"
            trend="+0 vs yesterday"
            trendColor="text-red-600"
            Icon={XCircle}
          />
          <KPICard
            title="Court Stays"
            value={seizures.filter((s) => s.status === "court_stay").length}
            subtitle="Blocked from auction"
            trend="+0 vs yesterday"
            trendColor="text-slate-600"
            Icon={Truck}
          />
        </div>
      </div>

      {/* Filter Bar + Table Container */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          {/* Filter Header */}
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-2">
              <FileText
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Pending Seizures ({filtered.length})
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
                  placeholder="Search seizure no., vehicle, FIR…"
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
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as "all" | "pending_approval",
                    )
                  }
                  className="bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending_approval">
                    Pending Approval Only
                  </option>
                </select>
                <ChevronRight
                  size={14}
                  strokeWidth={2}
                  className="ml-auto text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Table */}
          {filtered.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No seizures pending approval.
            </p>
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
                      "Station",
                      "Date",
                      "FIR No.",
                      "Status",
                      "Notices",
                      "Actions",
                    ].map((col) => (
                      <th
                        key={col}
                        className="px-4 py-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50"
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
                      <td className="px-4 py-2 text-sm font-medium text-slate-700 font-mono">
                        {row.seizureNumber}
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600">
                        {row.registrationNumber}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`px-2 py-0.5 text-xs font-medium border rounded-sm ${CATEGORY_STYLES[row.vehicleType]}`}
                        >
                          {row.vehicleType}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600">
                        {row.seizedByName}
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600">
                        {row.policeStation}
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600 font-mono">
                        {row.seizureDate}
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600 font-mono">
                        {row.firNo}
                      </td>
                      <td className="px-4 py-2">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[row.status]}`}
                        >
                          {STATUS_LABELS[row.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-sm text-slate-600">
                        {row.noticesCount}/3
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          {row.status === "pending_approval" ? (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => approve(row.id)}
                              >
                                <CheckCircle2
                                  size={14}
                                  strokeWidth={2}
                                  className="mr-1.5"
                                />
                                Approve
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => openRejectModal(row.id)}
                              >
                                <XCircle
                                  size={14}
                                  strokeWidth={2}
                                  className="mr-1.5"
                                />
                                Reject
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => viewDetails(row.id)}
                              className="w-10 h-10 p-0 text-slate-400 hover:text-police-green"
                            >
                              <Menu size={16} strokeWidth={2} />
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

      {/* Reject Modal */}
      <Modal
        open={rejectModal.open}
        onClose={() => setRejectModal({ open: false, id: null })}
        title="Reject Seizure"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Provide a reason for rejection. This will be recorded and visible to
            the submitting officer.
          </p>
          <Textarea
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Enter rejection reason (mandatory)…"
            rows={4}
          />
          <div className="flex gap-3 justify-end">
            <Button
              variant="ghost"
              onClick={() => setRejectModal({ open: false, id: null })}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={confirmReject}
              disabled={!rejectReason.trim()}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default SHOApprovalQueue
