/**
 * SVAMS — Bidder Bidding Screen (Redesigned)
 * Modern Enterprise Aesthetics | Real-time Bidder Interface
 *
 * Redesign directives applied:
 * - Current Bid (H1) card: large bid amount, bid input + Place Bid button
 * - Auto-Bid card: toggle + max bid input
 * - Your Status card: winning bidder badge, your last bid, reserve price
 * - Timer countdown with auto-extend indicator
 * - WebSocket real-time bid updates
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useEffect } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { Card, Button, Input, Badge } from "../shared/ui"
import { wsService } from "../api/websocket"
import { apiService } from "../api/service"
import { useAuth } from "../contexts/AuthContext"
import type { WebSocketMessageType, BidResult } from "../api/types"
import {
  DollarSign,
  ChevronRight,
  Search,
  Clock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Activity,
  Gavel,
} from "lucide-react"

// -------------------------------------------------------------------
// Timer
// -------------------------------------------------------------------

const Timer = ({ endDate }: { endDate: string }) => {
  const [timeLeft, setTimeLeft] = useState("00:00:00")

  useEffect(() => {
    const interval = setInterval(() => {
      const end = new Date(endDate).getTime()
      const now = new Date().getTime()
      const diff = end - now
      if (diff <= 0) {
        setTimeLeft("00:00:00")
        clearInterval(interval)
        return
      }
      const h = Math.floor(diff / (1000 * 60 * 60))
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const s = Math.floor((diff % (1000 * 60)) / 1000)
      setTimeLeft(
        `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
      )
    }, 1000)
    return () => clearInterval(interval)
  }, [endDate])

  return (
    <div className="flex flex-col items-center">
      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
        Time Remaining
      </span>
      <span className="text-3xl font-mono font-bold text-police-green">
        {timeLeft}
      </span>
    </div>
  )
}

// -------------------------------------------------------------------
// Main Screen
// -------------------------------------------------------------------

export const BIDBiddingScreen = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [currentBid, setCurrentBid] = useState(380000)
  const [myBid, setMyBid] = useState("")
  const [maxBid, setMaxBid] = useState("")
  const [autoBid, setAutoBid] = useState(false)
  const [autoBidSaving, setAutoBidSaving] = useState(false)
  const [isWinning, setIsWinning] = useState(true)
  const [lastBid, setLastBid] = useState(380000)
  const [bidResult, setBidResult] = useState<BidResult | null>(null)
  const [bidding, setBidding] = useState(false)
  const [courtHold] = useState(false)
  const [extensionCount, setExtensionCount] = useState(0)
  const [maxExtensions] = useState(3)
  const [minIncrement] = useState(5000)

  useEffect(() => {
    const unsub = wsService.subscribe(
      "auction:bid_placed" as WebSocketMessageType,
      (msg: any) => {
        setCurrentBid(msg.payload.amount)
        if (msg.payload.bidderId !== user?.employeeId) {
          setIsWinning(false)
        }
      },
    )
    // Load existing auto-bid config
    if (id && user) {
      apiService
        .getAutoBid(id, user.employeeId)
        .then((ab) => {
          if (ab && ab.isActive) {
            setAutoBid(true)
            setMaxBid(String(ab.maxAmount))
          }
        })
        .catch(() => {})
    }
    return () => unsub()
  }, [id, user])

  const placeBid = async () => {
    if (!id || !user) return
    const amount = Number(myBid)
    if (!amount) return
    setBidding(true)
    setBidResult(null)
    try {
      const result = await apiService.placeBidAtomic(
        id,
        user.employeeId,
        amount,
      )
      setBidResult(result)
      if (result.success) {
        setCurrentBid(amount)
        setMyBid("")
        setIsWinning(true)
        setLastBid(amount)
        if (result.extensionApplied) setExtensionCount((c) => c + 1)
      }
    } catch {
      setBidResult({ success: false, reason: "LOT_NOT_FOUND" })
    } finally {
      setBidding(false)
    }
  }

  const saveAutoBid = async () => {
    if (!id || !user) return
    setAutoBidSaving(true)
    try {
      if (autoBid && maxBid) {
        await apiService.setAutoBid(id, user.employeeId, Number(maxBid))
      } else {
        await apiService.cancelAutoBid(id, user.employeeId)
      }
    } finally {
      setAutoBidSaving(false)
    }
  }

  const goBack = () => {
    navigate(`/bid-lot-detail/${id}`)
  }

  const bidResultMsg: Record<string, string> = {
    LOT_NOT_FOUND: "Lot not found.",
    LOT_NOT_LIVE: "This lot is not currently live.",
    COURT_HOLD: "This lot is under a court stay and cannot receive bids.",
    HARD_CLOSED: "This lot has reached its hard close time.",
    BELOW_MIN_INCREMENT: `Bid must be at least ₹${bidResult?.minimumRequired?.toLocaleString("en-IN") ?? "—"}.`,
    EMD_NOT_PAID: "You must pay the EMD before placing a bid.",
    SELF_OUTBID: "You are already the highest bidder.",
    RATE_LIMITED: "You are placing bids too quickly. Please wait.",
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
          <Link
            to={`/bid-lot-detail/${id}`}
            className="hover:text-slate-600 transition-colors"
          >
            Lot Detail
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">Place Bid</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h1 className="text-xl font-bold text-slate-900">Place Bid</h1>
              {/* Real-time status indicator */}
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-green-700 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                LIVE
              </span>
            </div>
            <p className="text-sm text-slate-500">
              Lot {id} — Real-time bidder interface
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={goBack}>
              <Search size={16} strokeWidth={2} className="mr-2" />
              Back to Lot
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        {/* Court Hold Banner */}
        {courtHold && (
          <div className="mb-4 flex items-start gap-3 p-4 bg-red-50 border border-red-300 rounded-xl text-red-800 text-sm">
            <Gavel size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Court Stay Active</p>
              <p className="text-xs mt-0.5">
                This lot is under a court order and cannot accept bids until the
                stay is vacated.
              </p>
            </div>
          </div>
        )}

        {/* Bid Result Feedback */}
        {bidResult && (
          <div
            className={`mb-4 p-3 rounded-xl border text-sm flex items-start gap-2 ${
              bidResult.success
                ? "bg-green-50 border-green-300 text-green-800"
                : "bg-red-50 border-red-300 text-red-800"
            }`}
          >
            {bidResult.success ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            )}
            <span>
              {bidResult.success
                ? `Bid placed successfully!${
                    bidResult.extensionApplied ? " Auction extended." : ""
                  }`
                : bidResult.reason
                  ? (bidResultMsg[bidResult.reason] ?? bidResult.reason)
                  : "Bid rejected."}
            </span>
          </div>
        )}

        {/* Current Bid Card */}
        <Card className="overflow-hidden mb-6">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <DollarSign
              size={16}
              strokeWidth={2}
              className="text-police-green"
            />
            <h2 className="text-sm font-bold text-slate-900">
              Current Bid (H1)
            </h2>
          </div>
          <div className="p-6">
            <div className="flex flex-col items-center justify-center">
              <span className="text-5xl font-mono font-bold text-police-green">
                ₹{currentBid.toLocaleString()}
              </span>
              <p className="text-sm text-slate-500 mt-2">
                Highest bid —{" "}
                {isWinning ? (
                  <span className="text-green-600 font-medium">
                    you are winning
                  </span>
                ) : (
                  <span className="text-amber-600 font-medium">
                    you have been outbid
                  </span>
                )}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <Input
                id="bidAmount"
                placeholder={`Min ₹${(currentBid + minIncrement).toLocaleString()}`}
                type="number"
                value={myBid}
                onChange={(e) => setMyBid(e.target.value)}
                className="flex-1"
              />
              <Button
                variant="primary"
                onClick={placeBid}
                disabled={courtHold || bidding}
                className="whitespace-nowrap px-6"
              >
                {bidding ? "Placing…" : "Place Bid"}
              </Button>
            </div>
            <p className="text-xs text-slate-400 mt-2 text-center">
              Minimum increment: ₹{minIncrement.toLocaleString()}
            </p>
          </div>
        </Card>

        {/* Auto-Bid + Your Status */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Auto-Bid */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <Activity
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Auto-Bid (Proxy)
              </h3>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={autoBid}
                    onChange={() => setAutoBid((v) => !v)}
                    className="rounded border-slate-300 text-police-green focus:ring-police-green"
                  />
                  <label className="text-sm text-slate-700">
                    Enable auto-bidding
                  </label>
                </div>
                <Badge
                  variant={autoBid ? "success" : "default"}
                  className="px-2 py-1 text-xs"
                >
                  {autoBid ? "Active" : "Inactive"}
                </Badge>
              </div>
              <Input
                id="maxBid"
                placeholder="Maximum bid (₹)"
                type="number"
                value={maxBid}
                onChange={(e) => setMaxBid(e.target.value)}
                disabled={!autoBid}
                className="bg-slate-50"
              />
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">
                  System bids on your behalf up to your maximum.
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={saveAutoBid}
                  disabled={autoBidSaving}
                >
                  {autoBidSaving ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
          </Card>

          {/* Your Status */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <CheckCircle2
                size={16}
                strokeWidth={2}
                className="text-green-600"
              />
              <h3 className="text-sm font-bold text-slate-900">Your Status</h3>
            </div>
            <div className="p-4">
              <Badge
                variant={isWinning ? "success" : "danger"}
                className="mb-4"
              >
                {isWinning ? "Winning Bidder" : "Outbid"}
              </Badge>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-slate-500">Your Last Bid</span>
                  <span className="font-medium text-slate-700">
                    ₹{lastBid.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-slate-500">Reserve Price</span>
                  <span className="font-medium text-slate-700">₹400,000</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-100">
                  <span className="text-sm text-slate-500">Next Min. Bid</span>
                  <span className="font-medium text-slate-700">
                    ₹{(currentBid + 5000).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Timer + EMD Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <Clock size={16} strokeWidth={2} className="text-police-green" />
              <h3 className="text-sm font-bold text-slate-900">
                Auction Timer
              </h3>
            </div>
            <div className="p-6">
              <Timer endDate="2026-03-01T12:00:00" />
              <div className="mt-3 text-center space-y-1">
                <p className="text-xs text-slate-500">
                  Timer auto-extends if a bid lands in the last few minutes.
                </p>
                <p className="text-xs font-medium text-slate-600">
                  Extensions: {extensionCount} / {maxExtensions}
                </p>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <AlertTriangle
                size={16}
                strokeWidth={2}
                className="text-amber-600"
              />
              <h3 className="text-sm font-bold text-slate-900">EMD Required</h3>
            </div>
            <div className="p-4">
              <div className="flex items-start gap-3">
                <RefreshCw
                  size={18}
                  strokeWidth={2}
                  className="mt-0.5 text-slate-400 flex-shrink-0"
                />
                <div>
                  <p className="text-sm text-slate-700">
                    Earnest Money Deposit of ₹20,000 required before bidding.
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    Refunded to non-winning bidders after auction closes.
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </main>

      {/* Mobile sticky bid bar — only on small screens */}
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white border-t border-slate-200 px-4 py-3 flex items-center gap-3 shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] text-slate-500 leading-none">Current Bid</p>
          <p className="text-lg font-bold font-mono text-police-green leading-tight">
            ₹{currentBid.toLocaleString()}
          </p>
        </div>
        <Input
          id="mobileBidAmount"
          placeholder={`Min ₹${(currentBid + minIncrement).toLocaleString()}`}
          type="number"
          value={myBid}
          onChange={(e) => setMyBid(e.target.value)}
          className="w-36 text-sm"
        />
        <Button
          variant="primary"
          onClick={placeBid}
          disabled={courtHold || bidding}
          className="shrink-0 px-4"
        >
          {bidding ? "Placing…" : "Bid"}
        </Button>
      </div>
    </div>
  )
}

export default BIDBiddingScreen
