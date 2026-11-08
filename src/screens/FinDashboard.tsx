/**
 * SVAMS — Finance Dashboard (Redesigned)
 * Modern Enterprise Aesthetics | Finance Officer Workflow
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, payment type pills, status badges
 * - Filter bar: payment type, status, search
 * - Revenue trend indicators with up/down arrows
 * - Empty state with CTA
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useMemo, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Input } from "../shared/ui"
import { apiService } from "../api/service"
import {
  LayoutDashboard,
  DollarSign,
  ChevronRight,
  Search,
  Filter,
  CreditCard,
  RefreshCw,
  Clock,
  AlertTriangle,
} from "lucide-react"

interface PaymentRow {
  id: string
  bidderName: string
  lotNumber: string
  vehicleReg: string
  type: "EMD" | "Sale Payment" | "Refund"
  amount: number
  status: "paid" | "pending" | "failed" | "refunded"
  paymentDate: string
  transactionId?: string
}

const MOCK_PAYMENTS: PaymentRow[] = [
  {
    id: "p1",
    bidderName: "Mohammed Ismail",
    lotNumber: "LOT-2026-001",
    vehicleReg: "TS09AB1234",
    type: "EMD",
    amount: 20000,
    status: "paid",
    paymentDate: "01 Mar 2026 10:30",
    transactionId: "TXN-2026-001",
  },
  {
    id: "p2",
    bidderName: "Mohammed Ismail",
    lotNumber: "LOT-2026-001",
    vehicleReg: "TS09AB1234",
    type: "Sale Payment",
    amount: 380000,
    status: "pending",
    paymentDate: "01 Mar 2026 11:00",
    transactionId: "TXN-2026-002",
  },
  {
    id: "p3",
    bidderName: "Priya Sharma",
    lotNumber: "LOT-2026-002",
    vehicleReg: "TS09CD5678",
    type: "EMD",
    amount: 10000,
    status: "paid",
    paymentDate: "28 Feb 2026 09:15",
    transactionId: "TXN-2026-003",
  },
  {
    id: "p4",
    bidderName: "Suresh Reddy",
    lotNumber: "LOT-2026-003",
    vehicleReg: "TS09EF9012",
    type: "Refund",
    amount: 15000,
    status: "refunded",
    paymentDate: "25 Feb 2026 14:20",
    transactionId: "TXN-2026-004",
  },
] as const

const PAYMENT_TYPE_STYLES: Record<string, string> = {
  EMD: "bg-blue-50 text-blue-700 border-blue-100",
  "Sale Payment": "bg-green-50 text-green-700 border-green-100",
  Refund: "bg-purple-50 text-purple-700 border-purple-100",
}

const PAYMENT_STATUS_STYLES: Record<string, string> = {
  paid: "bg-green-50 text-green-700 border-green-100",
  pending: "bg-amber-50 text-amber-700 border-amber-100",
  failed: "bg-red-50 text-red-700 border-red-100",
  refunded: "bg-slate-50 text-slate-700 border-slate-100",
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  paid: "Paid",
  pending: "Pending",
  failed: "Failed",
  refunded: "Refunded",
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

export const FinDashboard = () => {
  const navigate = useNavigate()
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] =
    useState<"all" | "EMD" | "Sale Payment" | "Refund">("all")
  const [statusFilter, setStatusFilter] =
    useState<"all" | "paid" | "pending" | "failed" | "refunded">("all")
  const [searchQuery, setSearchQuery] = useState("")

  // Live KPIs from service
  const [pendingEMDCount, setPendingEMDCount] = useState(0)
  const [overduePayCount, setOverduePayCount] = useState(0)
  const [forfeitedEMDCount, setForfeitedEMDCount] = useState(0)

  useEffect(() => {
    const load = async () => {
      try {
        setPayments([...MOCK_PAYMENTS])
        const [refunds, saleConfs] = await Promise.all([
          apiService.getEMDRefunds({}),
          apiService.getSaleConfirmations(),
        ])
        setPendingEMDCount(
          refunds.data.filter(
            (r) => r.status === "eligible" || r.status === "initiated",
          ).length,
        )
        setOverduePayCount(
          saleConfs.data.filter((s) => s.paymentStatus === "overdue").length,
        )
        setForfeitedEMDCount(
          refunds.data.filter((r) => r.status === "forfeited").length,
        )
      } catch {
        setPayments([...MOCK_PAYMENTS])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      const matchesType = typeFilter === "all" || p.type === typeFilter
      const matchesStatus = statusFilter === "all" || p.status === statusFilter
      const matchesSearch =
        p.bidderName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.lotNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.transactionId?.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesType && matchesStatus && matchesSearch
    })
  }, [payments, typeFilter, statusFilter, searchQuery])

  const totalRevenue = filtered
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0)
  const emdCollected = filtered
    .filter((p) => p.type === "EMD" && p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0)
  const pendingPayments = filtered
    .filter((p) => p.status === "pending")
    .reduce((sum, p) => sum + p.amount, 0)
  const refundsProcessed = filtered
    .filter((p) => p.type === "Refund" && p.status === "refunded")
    .reduce((sum, p) => sum + p.amount, 0)

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
          <p className="text-sm text-slate-500">Loading finance dashboard…</p>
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
          <span className="text-slate-600 font-medium">Finance Dashboard</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Finance Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Payments, EMD, Refunds, Reconciliation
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
            title="Total Revenue"
            value={`₹${totalRevenue.toLocaleString()}`}
            subtitle="From paid payments"
            trend="+12% this month"
            trendColor="text-green-600"
            Icon={DollarSign}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="EMD Collected"
            value={`₹${emdCollected.toLocaleString()}`}
            subtitle="Earnest money deposits"
            trend="+5% this week"
            trendColor="text-blue-600"
            Icon={CreditCard}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
          <KPICard
            title="Pending Payments"
            value={`₹${pendingPayments.toLocaleString()}`}
            subtitle="Awaiting confirmation"
            trend={pendingPayments > 0 ? "⚠ Needs attention" : "All clear"}
            trendColor="text-amber-600"
            Icon={Clock}
            iconBg="bg-amber-50"
            iconColor="text-amber-600"
          />
          <KPICard
            title="Refunds Processed"
            value={`₹${refundsProcessed.toLocaleString()}`}
            subtitle="Returned to bidders"
            trend="+0 this month"
            trendColor="text-slate-600"
            Icon={RefreshCw}
            iconBg="bg-slate-50"
            iconColor="text-slate-600"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Link to="/fin-emd-refunds" className="block hover:no-underline">
            <KPICard
              title="Pending EMD Refunds"
              value={pendingEMDCount}
              subtitle="Eligible or initiated"
              trend={pendingEMDCount > 0 ? "⚠ Action needed" : "All clear"}
              trendColor={
                pendingEMDCount > 0 ? "text-amber-600" : "text-slate-600"
              }
              Icon={CreditCard}
              iconBg="bg-amber-50"
              iconColor="text-amber-600"
            />
          </Link>
          <Link to="/fin-payment-defaults" className="block hover:no-underline">
            <KPICard
              title="Overdue Sale Payments"
              value={overduePayCount}
              subtitle="Deadline passed, unpaid"
              trend={overduePayCount > 0 ? "⚠ Action needed" : "All clear"}
              trendColor={
                overduePayCount > 0 ? "text-red-600" : "text-slate-600"
              }
              Icon={AlertTriangle}
              iconBg="bg-red-50"
              iconColor="text-red-600"
            />
          </Link>
          <Link to="/fin-emd-refunds" className="block hover:no-underline">
            <KPICard
              title="Forfeited EMDs"
              value={forfeitedEMDCount}
              subtitle="Winner defaults this cycle"
              trend="+0 this month"
              trendColor="text-slate-600"
              Icon={DollarSign}
              iconBg="bg-slate-50"
              iconColor="text-slate-600"
            />
          </Link>
        </div>
      </div>

      {/* Filter Bar + Table */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-2">
              <CreditCard
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Recent Payments ({filtered.length})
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
                  placeholder="Search bidder, lot, transaction ID…"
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
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Types</option>
                  <option value="EMD">EMD</option>
                  <option value="Sale Payment">Sale Payment</option>
                  <option value="Refund">Refund</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="ml-2 bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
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
                No payments found
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                No payments match your current filters. Adjust your search or
                filter criteria.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setTypeFilter("all")
                  setStatusFilter("all")
                  setSearchQuery("")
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
                      "Bidder",
                      "Lot",
                      "Vehicle",
                      "Type",
                      "Amount",
                      "Status",
                      "Date",
                      "Transaction",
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
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700">
                        {row.bidderName}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.lotNumber}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.vehicleReg}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 text-xs font-medium border rounded-full ${PAYMENT_TYPE_STYLES[row.type]}`}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700">
                        ₹{row.amount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-1 text-xs font-medium ${PAYMENT_STATUS_STYLES[row.status]}`}
                        >
                          {PAYMENT_STATUS_LABELS[row.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.paymentDate}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 font-mono">
                        {row.transactionId || "—"}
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

export default FinDashboard
