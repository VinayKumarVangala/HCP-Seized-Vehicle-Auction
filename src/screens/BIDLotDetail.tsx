/**
 * SVAMS — Bidder Lot Detail (Redesigned)
 * Modern Enterprise Aesthetics | Lot Detail & Vehicle Specs
 *
 * Redesign directives applied:
 * - Clean card-based layout with dual-column grids
 * - Vehicle specs with label/value pairs
 * - Auction details: reserve price, starting bid, current bid, terms
 * - EMD info alert
 * - Prominent Place Bid action + Back button
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useEffect } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import {
  Card,
  Button,
  Badge,
  Alert,
  StarIcon,
  StarFilledIcon,
} from "../shared/ui"
import { apiService } from "../api/service"
import { useAuth } from "../contexts/AuthContext"
import {
  FileText,
  Truck,
  ChevronRight,
  Search,
  DollarSign,
  Building2,
  Info,
  X,
  ClipboardList,
  TrendingUp,
} from "lucide-react"

// -------------------------------------------------------------------
// Bid History Data
// -------------------------------------------------------------------

const MOCK_BID_HISTORY = [
  { time: "10:05", amount: 350000, bidder: "B***01" },
  { time: "10:12", amount: 355000, bidder: "B***07" },
  { time: "10:18", amount: 360000, bidder: "B***01" },
  { time: "10:25", amount: 365000, bidder: "B***15" },
  { time: "10:31", amount: 370000, bidder: "B***07" },
  { time: "10:38", amount: 375000, bidder: "B***01" },
  { time: "10:44", amount: 380000, bidder: "B***23" },
]

// -------------------------------------------------------------------
// Bid History Chart (SVG polyline)
// -------------------------------------------------------------------

const BidHistoryChart = () => {
  const bids = MOCK_BID_HISTORY
  const W = 480
  const H = 160
  const PAD = { top: 16, right: 16, bottom: 32, left: 60 }
  const chartW = W - PAD.left - PAD.right
  const chartH = H - PAD.top - PAD.bottom

  const amounts = bids.map((b) => b.amount)
  const minAmt = Math.min(...amounts) - 5000
  const maxAmt = Math.max(...amounts) + 5000

  const xScale = (i: number) => PAD.left + (i / (bids.length - 1)) * chartW
  const yScale = (v: number) =>
    PAD.top + chartH - ((v - minAmt) / (maxAmt - minAmt)) * chartH

  const points = bids
    .map((b, i) => `${xScale(i)},${yScale(b.amount)}`)
    .join(" ")
  const fillPts = `${PAD.left},${PAD.top + chartH} ${points} ${xScale(bids.length - 1)},${PAD.top + chartH}`

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      style={{ height: 160 }}
      role="img"
      aria-label="Bid history chart"
    >
      {/* Grid lines */}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
        const y = PAD.top + chartH * (1 - t)
        const v = minAmt + (maxAmt - minAmt) * t
        return (
          <g key={t}>
            <line
              x1={PAD.left}
              y1={y}
              x2={W - PAD.right}
              y2={y}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 4}
              y={y + 4}
              textAnchor="end"
              fontSize="10"
              fill="#94a3b8"
            >
              ₹{(v / 1000).toFixed(0)}K
            </text>
          </g>
        )
      })}
      {/* Area fill */}
      <polygon points={fillPts} fill="#16a34a" fillOpacity="0.07" />
      {/* Polyline */}
      <polyline
        points={points}
        fill="none"
        stroke="#16a34a"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Dots + X-axis time labels */}
      {bids.map((b, i) => (
        <g key={i}>
          <circle
            cx={xScale(i)}
            cy={yScale(b.amount)}
            r="4"
            fill="#16a34a"
            stroke="white"
            strokeWidth="2"
          />
          <text
            x={xScale(i)}
            y={H - 6}
            textAnchor="middle"
            fontSize="9"
            fill="#94a3b8"
          >
            {b.time}
          </text>
        </g>
      ))}
    </svg>
  )
}

interface LotDetail {
  id: string
  lotNumber: string
  title: string
  description: string
  status: "draft" | "published" | "live" | "paused" | "closed" | "sold" | "cancelled"
  reservePrice: number
  startingBid: number
  currentBid: number
  bidIncrement: number
  vehicleCount: number
  vehicles: Array<{
    id: string
    registrationNumber: string
    make: string
    model: string
    year: number
    color: string
    fuelType: string
    vehicleType: string
  }>
  startDate: string
  endDate: string
  autoExtendMinutes: number
  terms: string
  location: string
  emdAmount: number
}

const LOT_STATUS_STYLES: Record<string, string> = {
  draft: "bg-slate-50 text-slate-700 border-slate-100",
  published: "bg-blue-50 text-blue-700 border-blue-100",
  live: "bg-green-50 text-green-700 border-green-100",
  paused: "bg-amber-50 text-amber-700 border-amber-100",
  closed: "bg-slate-50 text-slate-700 border-slate-100",
  sold: "bg-purple-50 text-purple-700 border-purple-100",
  cancelled: "bg-red-50 text-red-700 border-red-100",
}

const MOCK_LOT: LotDetail = {
  id: "lot1",
  lotNumber: "LOT-2026-001",
  title: "Seized Vehicles Auction Lot 1",
  description: "Mixed lot of seized vehicles including 4W and 2W.",
  status: "live",
  reservePrice: 400000,
  startingBid: 350000,
  currentBid: 380000,
  bidIncrement: 5000,
  vehicleCount: 2,
  vehicles: [
    {
      id: "v1",
      registrationNumber: "TS09AB1234",
      make: "Maruti Suzuki",
      model: "Swift Dzire",
      year: 2019,
      color: "White",
      fuelType: "Petrol",
      vehicleType: "4-Wheeler",
    },
    {
      id: "v3",
      registrationNumber: "TS09EF9012",
      make: "Tata",
      model: "Ace",
      year: 2018,
      color: "Blue",
      fuelType: "Diesel",
      vehicleType: "Commercial",
    },
  ],
  startDate: "01 Mar 2026 10:00",
  endDate: "01 Mar 2026 12:00",
  autoExtendMinutes: 10,
  terms:
    "As-is where-is basis. EMD required before bidding. Payment due within 7 days of winning.",
  location: "Hyderabad Auction Yard",
  emdAmount: 20000,
}

// -------------------------------------------------------------------
// Info Row
// -------------------------------------------------------------------

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-start gap-3 py-2 border-b border-slate-50 last:border-0">
    <span className="w-24 text-xs font-semibold text-slate-500 uppercase tracking-wider flex-shrink-0">
      {label}
    </span>
    <span className="text-sm text-slate-700">{value}</span>
  </div>
)

// -------------------------------------------------------------------
// Main Screen
// -------------------------------------------------------------------

export const BIDLotDetail = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [lot, setLot] = useState<LotDetail | null>(null)
  const [watchlisted, setWatchlisted] = useState(false)
  const [watchlistSaving, setWatchlistSaving] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (id) {
        try {
          const res = await apiService.getLot(id)
          setLot(res as LotDetail)
        } catch {
          setLot(MOCK_LOT)
        }
      } else {
        setLot(MOCK_LOT)
      }
    }
    load()
  }, [id])

  useEffect(() => {
    if (!user || !id) return
    apiService
      .getWatchlist(user.employeeId)
      .then((items) => {
        setWatchlisted(items.some((w) => w.lotId === id))
      })
      .catch(() => {})
  }, [id, user])

  const toggleWatchlist = async () => {
    if (!user || !id) return
    const prev = watchlisted
    setWatchlisted(!prev)
    setWatchlistSaving(true)
    try {
      if (prev) {
        await apiService.removeFromWatchlist(id, user.employeeId)
      } else {
        await apiService.addToWatchlist(id, user.employeeId)
      }
    } catch {
      setWatchlisted(prev)
    } finally {
      setWatchlistSaving(false)
    }
  }

  const placeBid = () => {
    navigate(`/bid-bidding/${lot?.id || id}`)
  }

  const goBack = () => {
    navigate("/bid-browse")
  }

  if (!lot) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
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
            to="/bid-browse"
            className="hover:text-slate-600 transition-colors"
          >
            Browse Auctions
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">Lot Detail</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Lot Detail</h1>
            <p className="text-sm text-slate-500">
              {lot.lotNumber} — Vehicle specs, inspection, terms
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleWatchlist}
              disabled={watchlistSaving}
              className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 transition-colors disabled:opacity-50"
              title={watchlisted ? "Remove from watchlist" : "Add to watchlist"}
            >
              {watchlisted ? (
                <StarFilledIcon size={18} className="text-amber-500" />
              ) : (
                <StarIcon size={18} className="text-slate-400" />
              )}
            </button>
            <Button variant="ghost" size="sm" onClick={goBack}>
              <Search size={16} strokeWidth={2} className="mr-2" />
              Back to Browse
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        {/* Lot Header */}
        <Card className="overflow-hidden mb-6">
          <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-police-green/10 text-police-green">
                <Truck size={20} strokeWidth={2} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1">
                  {lot.lotNumber}
                  <Badge
                    variant="default"
                    className={`px-2 py-0.5 text-xs ml-2 ${LOT_STATUS_STYLES[lot.status]}`}
                  >
                    {lot.status.charAt(0).toUpperCase() + lot.status.slice(1)}
                  </Badge>
                </h2>
                <p className="text-sm text-slate-500">{lot.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-sm font-medium text-slate-700">
                  ₹{lot.currentBid.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Current Bid</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-medium text-slate-700">
                  ₹{lot.reservePrice.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Reserve Price</div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={placeBid}
                className="whitespace-nowrap"
              >
                <DollarSign size={16} strokeWidth={2} className="mr-2" />
                Place Bid
              </Button>
            </div>
          </div>
        </Card>

        {/* Vehicle Details + Auction Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Vehicle Details */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <Building2
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Vehicle Details
              </h3>
            </div>
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {lot.vehicles.map((v) => (
                <div
                  key={v.id}
                  className="p-4 rounded-lg border border-slate-100 bg-white"
                >
                  <div className="flex items-start gap-2 mb-2">
                    <InfoRow
                      label="Registration"
                      value={v.registrationNumber}
                    />
                    <InfoRow
                      label="Make / Model"
                      value={`${v.make} ${v.model}`}
                    />
                    <InfoRow label="Year" value={String(v.year)} />
                    <InfoRow label="Color" value={v.color} />
                    <InfoRow label="Fuel Type" value={v.fuelType} />
                    <InfoRow label="Vehicle Type" value={v.vehicleType} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Auction Details */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <DollarSign
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Auction Details
              </h3>
            </div>
            <div className="p-4">
              <InfoRow
                label="Starting Bid"
                value={`₹${lot.startingBid.toLocaleString()}`}
              />
              <InfoRow
                label="Bid Increment"
                value={`₹${lot.bidIncrement.toLocaleString()}`}
              />
              <InfoRow
                label="EMD Required"
                value={`₹${lot.emdAmount.toLocaleString()}`}
              />
              <InfoRow label="Location" value={lot.location} />
              <InfoRow label="Starts" value={lot.startDate} />
              <InfoRow label="Ends" value={lot.endDate} />
              <InfoRow
                label="Auto-Extend"
                value={`${lot.autoExtendMinutes} min`}
              />
            </div>
          </Card>
        </div>

        {/* Terms & EMD */}
        <Card className="overflow-hidden mb-6">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <FileText size={16} strokeWidth={2} className="text-police-green" />
            <h3 className="text-sm font-bold text-slate-900">
              Terms & Conditions
            </h3>
          </div>
          <div className="p-4">
            <Alert type="info">
              <div className="flex items-start gap-3">
                <Info
                  size={18}
                  strokeWidth={2}
                  className="mt-0.5 flex-shrink-0"
                />
                <div>
                  <p className="text-sm text-slate-700 font-medium">
                    EMD of ₹{lot.emdAmount.toLocaleString()} required before
                    bidding.
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    Payment due within 7 days of winning. As-is where-is basis.
                  </p>
                </div>
              </div>
            </Alert>
            <div className="mt-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Lot Terms
              </p>
              <p className="text-sm text-slate-600 italic">{lot.terms}</p>
            </div>
          </div>
        </Card>

        {/* Condition Assessment */}
        <Card className="overflow-hidden mb-6">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <ClipboardList
              size={16}
              strokeWidth={2}
              className="text-police-green"
            />
            <h3 className="text-sm font-bold text-slate-900">
              Condition Assessment
            </h3>
          </div>
          <div className="p-4">
            <Alert type="info">
              <p className="text-sm text-slate-600">
                Vehicles are sold on an <strong>as-is where-is</strong> basis.
                Condition reports are filed at the time of seizure and may be
                inspected at the auction yard.
              </p>
            </Alert>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Overall Condition
                </p>
                <p className="font-medium text-slate-700">Fair</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Inspection Date
                </p>
                <p className="font-medium text-slate-700">01 Mar 2026</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Parts Present
                </p>
                <p className="font-medium text-slate-700">Spare tyre, jack</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Bid History Chart */}
        <Card className="overflow-hidden mb-6">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <TrendingUp
              size={16}
              strokeWidth={2}
              className="text-police-green"
            />
            <h3 className="text-sm font-bold text-slate-900">Bid History</h3>
            <span className="ml-auto text-xs text-slate-400">
              {MOCK_BID_HISTORY.length} bids
            </span>
          </div>
          <div className="p-4">
            <BidHistoryChart />
            <div className="mt-4 border-t border-slate-100 pt-3 space-y-0">
              {MOCK_BID_HISTORY.slice()
                .reverse()
                .map((b, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          i === 0 ? "bg-green-500" : "bg-slate-300"
                        }`}
                      />
                      <span className="text-xs text-slate-400 font-mono w-10">
                        {b.time}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        {b.bidder}
                      </span>
                    </div>
                    <span
                      className={`text-sm font-semibold ${
                        i === 0 ? "text-police-green" : "text-slate-700"
                      }`}
                    >
                      ₹{b.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        </Card>

        {/* Action Bar */}
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="lg"
            onClick={placeBid}
            className="flex-1"
          >
            <DollarSign size={18} strokeWidth={2} className="mr-2" />
            Place Bid
          </Button>
          <Button variant="ghost" size="lg" onClick={goBack} className="flex-1">
            <X size={18} strokeWidth={2} className="mr-2" />
            Back to Browse
          </Button>
        </div>
      </main>
    </div>
  )
}

export default BIDLotDetail
