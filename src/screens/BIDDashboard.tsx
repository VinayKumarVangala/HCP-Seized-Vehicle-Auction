/**
 * SVAMS — Bidder Dashboard (Redesigned)
 * Modern Enterprise Aesthetics | Bidder Workflow
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, bid status badges
 * - Filter bar: bid status
 * - Prominent Browse Auctions CTA
 * - Empty state with CTA
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useMemo, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Input, StarFilledIcon } from "../shared/ui"
import { apiService } from "../api/service"
import { useAuth } from "../contexts/AuthContext"
import type { WatchlistItem } from "../api/types"
import {
  FileText,
  DollarSign,
  ChevronRight,
  Search,
  Filter,
  Truck,
  Clock,
  Package,
  AlertTriangle,
} from "lucide-react"

interface BidRow {
  id: string
  lotNumber: string
  lotTitle: string
  vehicleReg: string
  vehicleModel: string
  yourBid: number
  currentBid: number
  status: "winning" | "outbid" | "lost"
  placedAt: string
}

const MOCK_BIDS: BidRow[] = [
  {
    id: "b1",
    lotNumber: "LOT-2026-001",
    lotTitle: "Seized Vehicles Auction Lot 1",
    vehicleReg: "TS09AB1234",
    vehicleModel: "Maruti Swift Dzire",
    yourBid: 380000,
    currentBid: 380000,
    status: "winning",
    placedAt: "01 Mar 2026 10:30",
  },
  {
    id: "b2",
    lotNumber: "LOT-2026-002",
    lotTitle: "Two-Wheeler Auction Lot",
    vehicleReg: "TS09CD5678",
    vehicleModel: "Hero Splendor Plus",
    yourBid: 42000,
    currentBid: 45000,
    status: "outbid",
    placedAt: "28 Feb 2026 16:45",
  },
] as const

const BID_STATUS_STYLES: Record<string, string> = {
  winning: "bg-green-50 text-green-700 border-green-100",
  outbid: "bg-amber-50 text-amber-700 border-amber-100",
  lost: "bg-red-50 text-red-700 border-red-100",
}

const BID_STATUS_LABELS: Record<string, string> = {
  winning: "Winning",
  outbid: "Outbid",
  lost: "Lost",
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

export const BIDDashboard = () => {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [bids, setBids] = useState<BidRow[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] =
    useState<"all" | "winning" | "outbid" | "lost">("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([])

  useEffect(() => {
    const load = async () => {
      try {
        setBids([...MOCK_BIDS])
      } catch {
        setBids([...MOCK_BIDS])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  useEffect(() => {
    if (!user) return
    apiService
      .getWatchlist(user.employeeId)
      .then(setWatchlist)
      .catch(() => {})
  }, [user])

  const filtered = useMemo(() => {
    return bids.filter((b) => {
      const matchesStatus = statusFilter === "all" || b.status === statusFilter
      const matchesSearch =
        b.lotNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.vehicleReg.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.vehicleModel.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesStatus && matchesSearch
    })
  }, [bids, statusFilter, searchQuery])

  const winningCount = bids.filter((b) => b.status === "winning").length
  const browseAuctions = () => {
    navigate("/bid-browse")
  }

  const viewLot = (lotNumber: string) => {
    navigate(`/bid-lot-detail/${lotNumber}`)
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
          <p className="text-sm text-slate-500">Loading bidder dashboard…</p>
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
          <span className="text-slate-600 font-medium">Bidder Dashboard</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Bidder Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Your active lots and bidding activity
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="primary" size="sm" onClick={browseAuctions}>
              <Package size={16} strokeWidth={2} className="mr-2" />
              Browse Auctions
            </Button>
          </div>
        </div>
      </header>

      {/* KPI Row */}
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
          <KPICard
            title="Active Lots"
            value={filtered.filter((b) => b.status === "winning").length}
            subtitle="You're leading on"
            trend={`${winningCount} winning`}
            trendColor="text-green-600"
            Icon={Package}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="My Bids"
            value={filtered.length}
            subtitle="Total bids placed"
            trend="+0 vs yesterday"
            trendColor="text-blue-600"
            Icon={FileText}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
          <KPICard
            title="Wallet Balance"
            value="₹50,000"
            subtitle="Available for bidding"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={DollarSign}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="EMD Deposited"
            value="₹20,000"
            subtitle="Earnest money deposit"
            trend="+0 vs yesterday"
            trendColor="text-amber-600"
            Icon={Clock}
            iconBg="bg-amber-50"
            iconColor="text-amber-600"
          />
          <KPICard
            title="Payment Due"
            value={
              bids.filter((b) => b.status === "winning").length > 0
                ? "7 days"
                : "—"
            }
            subtitle="Balance payment deadline"
            trend={
              bids.filter((b) => b.status === "winning").length > 0
                ? "Action required"
                : "No pending"
            }
            trendColor={
              bids.filter((b) => b.status === "winning").length > 0
                ? "text-red-600"
                : "text-slate-600"
            }
            Icon={AlertTriangle}
            iconBg={
              bids.filter((b) => b.status === "winning").length > 0
                ? "bg-red-50"
                : "bg-slate-50"
            }
            iconColor={
              bids.filter((b) => b.status === "winning").length > 0
                ? "text-red-600"
                : "text-slate-400"
            }
          />
        </div>
      </div>

      {/* Filter Bar + Table */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-2">
              <Clock size={16} strokeWidth={2} className="text-police-green" />
              <h3 className="text-sm font-bold text-slate-900">
                My Bids ({filtered.length})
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
                  placeholder="Search lot number or vehicle…"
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
                  <option value="winning">Winning</option>
                  <option value="outbid">Outbid</option>
                  <option value="lost">Lost</option>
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
                No bids placed yet
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                You haven't placed any bids yet. Browse available auctions and
                place your first bid.
              </p>
              <Button variant="primary" size="sm" onClick={browseAuctions}>
                <Truck size={16} strokeWidth={2} className="mr-2" />
                Browse Auctions
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    {[
                      "Lot",
                      "Vehicle",
                      "Your Bid",
                      "Current Bid",
                      "Status",
                      "Placed",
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
                        <div className="flex flex-col">
                          <span className="font-medium">{row.vehicleReg}</span>
                          <span className="text-[10px] text-slate-400">
                            {row.vehicleModel}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700">
                        ₹{row.yourBid.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        ₹{row.currentBid.toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-1 text-xs font-medium ${BID_STATUS_STYLES[row.status]}`}
                        >
                          {BID_STATUS_LABELS[row.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.placedAt}
                      </td>
                      <td className="px-4 py-3.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => viewLot(row.lotNumber)}
                          className="w-10 h-10 p-0 text-slate-400 hover:text-police-green"
                        >
                          <Search size={16} strokeWidth={2} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Watchlist Section */}
        {watchlist.length > 0 && (
          <Card className="overflow-hidden mt-6">
            <div className="p-5 border-b border-slate-100 flex items-center gap-2">
              <StarFilledIcon size={16} className="text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900">
                My Watchlist ({watchlist.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    {["Lot", "Title", "Current Bid", "End Date", ""].map(
                      (col) => (
                        <th
                          key={col}
                          className="px-4 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50"
                        >
                          {col}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {watchlist.map((item) => (
                    <tr
                      key={item.lotId}
                      className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors"
                    >
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700 font-mono">
                        {item.lotId}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">—</td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        —
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">—</td>
                      <td className="px-4 py-3.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            navigate(`/bid-lot-detail/${item.lotId}`)
                          }
                        >
                          <Search size={14} strokeWidth={2} />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </main>
    </div>
  )
}

export default BIDDashboard
