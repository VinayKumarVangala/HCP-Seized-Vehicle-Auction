/**
 * SVAMS — Auction Cell Dashboard (Redesigned)
 * Modern Enterprise Aesthetics | Auction Cell Officer Workflow
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, status badges
 * - Lot status badges: live (green), published (blue), closed (slate), paused (amber)
 * - Filter bar: status, search
 * - Empty state with CTA to create lot
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useMemo, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Input } from "../shared/ui"
import { apiService } from "../api/service"
import {
  LayoutDashboard,
  FileText,
  Package,
  ChevronRight,
  Search,
  Filter,
  DollarSign,
  Truck,
  Clock,
} from "lucide-react"

interface LotRow {
  id: string
  lotNumber: string
  title: string
  description: string
  status: "draft" | "published" | "live" | "paused" | "closed" | "sold" | "cancelled"
  reservePrice: number
  startingBid: number
  currentBid: number
  vehicleCount: number
  vehicleIds: string[]
  startDate: string
  endDate: string
  autoExtendMinutes: number
  terms: string
  location: string
  createdBy: string
  createdAt: string
  closedAt?: string
}

const MOCK_LOTS: LotRow[] = [
  {
    id: "lot1",
    lotNumber: "LOT-2026-001",
    title: "Seized Vehicles Auction Lot 1",
    description: "Mixed lot of seized vehicles including 4W and 2W.",
    status: "live",
    reservePrice: 400000,
    startingBid: 350000,
    currentBid: 380000,
    vehicleCount: 2,
    vehicleIds: ["v1", "v3"],
    startDate: "01 Mar 2026 10:00",
    endDate: "01 Mar 2026 12:00",
    autoExtendMinutes: 10,
    terms: "As-is where-is basis. EMD required.",
    location: "Hyderabad Auction Yard",
    createdBy: "TS-AUC-0011",
    createdAt: "20 Feb 2026",
  },
  {
    id: "lot2",
    lotNumber: "LOT-2026-002",
    title: "Two-Wheeler Auction Lot",
    description: "Lot of seized two-wheelers.",
    status: "published",
    reservePrice: 50000,
    startingBid: 40000,
    currentBid: 0,
    vehicleCount: 3,
    vehicleIds: ["v2", "v5"],
    startDate: "03 Mar 2026 10:00",
    endDate: "03 Mar 2026 14:00",
    autoExtendMinutes: 10,
    terms: "As-is where-is basis. EMD required.",
    location: "Hyderabad Auction Yard",
    createdBy: "TS-AUC-0011",
    createdAt: "25 Feb 2026",
  },
  {
    id: "lot3",
    lotNumber: "LOT-2026-003",
    title: "Commercial Vehicle Lot",
    description: "Commercial vehicles seized under various cases.",
    status: "closed",
    reservePrice: 500000,
    startingBid: 450000,
    currentBid: 475000,
    vehicleCount: 1,
    vehicleIds: ["v4"],
    startDate: "20 Feb 2026 10:00",
    endDate: "20 Feb 2026 14:00",
    autoExtendMinutes: 10,
    terms: "As-is where-is basis. EMD required.",
    location: "Hyderabad Auction Yard",
    createdBy: "TS-AUC-0011",
    createdAt: "15 Feb 2026",
    closedAt: "20 Feb 2026 14:00",
  },
] as const

const LOT_STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-50 text-slate-700 border-slate-100",
  published: "bg-blue-50 text-blue-700 border-blue-100",
  live: "bg-green-50 text-green-700 border-green-100",
  paused: "bg-amber-50 text-amber-700 border-amber-100",
  closed: "bg-slate-50 text-slate-700 border-slate-100",
  sold: "bg-purple-50 text-purple-700 border-purple-100",
  cancelled: "bg-red-50 text-red-700 border-red-100",
}

const LOT_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  live: "Live",
  paused: "Paused",
  closed: "Closed",
  sold: "Sold",
  cancelled: "Cancelled",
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

export const AuctionDashboard = () => {
  const navigate = useNavigate()
  const [lots, setLots] = useState<LotRow[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] =
    useState<"all" | "live" | "published" | "closed" | "draft">("all")
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiService.getLots({ limit: 50 })
        setLots(
          res.data.map(
            (lot: any) =>
              ({
                id: lot.id,
                lotNumber: lot.lotNumber,
                title: lot.title,
                description: lot.description,
                status: lot.status,
                reservePrice: lot.reservePrice,
                startingBid: lot.startingBid,
                currentBid: lot.currentBid,
                vehicleCount: lot.vehicleIds?.length || 0,
                vehicleIds: lot.vehicleIds || [],
                startDate: new Date(lot.startDate).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }),
                endDate: new Date(lot.endDate).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }),
                autoExtendMinutes: lot.autoExtendMinutes,
                terms: lot.terms,
                location: lot.location,
                createdBy: lot.createdBy,
                createdAt: new Date(lot.createdAt).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }),
              }) as LotRow,
          ),
        )
      } catch {
        setLots([...MOCK_LOTS])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    return lots.filter((l) => {
      const matchesStatus = statusFilter === "all" || l.status === statusFilter
      const matchesSearch =
        l.lotNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.location.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesStatus && matchesSearch
    })
  }, [lots, statusFilter, searchQuery])

  const totalRevenue = filtered
    .filter((l) => l.status === "closed" || l.status === "sold")
    .reduce((sum, l) => sum + l.currentBid, 0)

  const createLot = () => {
    navigate("/auc-create-lot")
  }

  const viewLot = (id: string) => {
    navigate(`/auc-live-auction/${id}`)
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
          <p className="text-sm text-slate-500">Loading auction dashboard…</p>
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
          <span className="text-slate-600 font-medium">Auction Dashboard</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Auction Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Auction overview and active lots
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
            <Button variant="primary" size="sm" onClick={createLot}>
              <Package size={16} strokeWidth={2} className="mr-2" />
              Create Lot
            </Button>
          </div>
        </div>
      </header>

      {/* KPI Row */}
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <KPICard
            title="Active Lots"
            value={filtered.filter((l) => l.status === "live").length}
            subtitle="Currently bidding"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={Package}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="Total Lots"
            value={filtered.length}
            subtitle="All auction lots"
            trend="+0 vs yesterday"
            trendColor="text-blue-600"
            Icon={FileText}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
          <KPICard
            title="Current Highest Bid"
            value={`₹${Math.max(...filtered.map((l) => l.currentBid), 0).toLocaleString()}`}
            subtitle="Leading bid across lots"
            trend="+0 vs yesterday"
            trendColor="text-amber-600"
            Icon={DollarSign}
            iconBg="bg-amber-50"
            iconColor="text-amber-600"
          />
          <KPICard
            title="Total Revenue"
            value={`₹${totalRevenue.toLocaleString()}`}
            subtitle="From closed lots"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={Truck}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
        </div>
      </div>

      {/* Filter Bar + Table */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-2">
              <Package
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Auction Lots ({filtered.length})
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
                  placeholder="Search lot no., title, location…"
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
                  <option value="live">Live</option>
                  <option value="published">Published</option>
                  <option value="closed">Closed</option>
                  <option value="draft">Draft</option>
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
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
                <Package size={32} strokeWidth={2} className="text-blue-600" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                No auction lots
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                No lots match your current filters. Create a new lot to get
                started.
              </p>
              <Button variant="primary" size="sm" onClick={createLot}>
                <Package size={16} strokeWidth={2} className="mr-2" />
                Create Lot
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    {[
                      "Lot No.",
                      "Title",
                      "Status",
                      "Vehicles",
                      "Reserve Price",
                      "Current Bid",
                      "Ends",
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
                        {row.lotNumber}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.title}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-1 text-xs font-medium ${LOT_STATUS_STYLES[row.status]}`}
                        >
                          {LOT_STATUS_LABELS[row.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.vehicleCount}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        ₹{row.reservePrice.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700">
                        ₹{row.currentBid.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.endDate}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          {row.status === "live" ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => viewLot(row.id)}
                              className="w-full"
                            >
                              <Clock
                                size={14}
                                strokeWidth={2}
                                className="mr-1.5"
                              />
                              View Live
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => viewLot(row.id)}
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

export default AuctionDashboard
