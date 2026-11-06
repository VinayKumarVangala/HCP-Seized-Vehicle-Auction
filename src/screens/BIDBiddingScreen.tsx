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

import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { Card, Button, Input, Badge } from '../shared/ui'
import { wsService } from '../api/websocket'
import type { WebSocketMessageType } from '../api/types'
import {
  DollarSign,
  ChevronRight,
  Search,
  Clock,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Activity,
} from 'lucide-react'



// -------------------------------------------------------------------
// Timer
// -------------------------------------------------------------------

const Timer = ({ endDate }: { endDate: string }) => {
  const [timeLeft, setTimeLeft] = useState('00:00:00')

  useEffect(() => {
    const interval = setInterval(() => {
      const end = new Date(endDate).getTime()
      const now = new Date().getTime()
      const diff = end - now
      if (diff <= 0) {
        setTimeLeft('00:00:00')
        clearInterval(interval)
        return
      }
      const h = Math.floor(diff / (1000 * 60 * 60))
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
      const s = Math.floor((diff % (1000 * 60)) / 1000)
      setTimeLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`)
    }, 1000)
    return () => clearInterval(interval)
  }, [endDate])

  return (
    <div className="flex flex-col items-center">
      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Time Remaining</span>
      <span className="text-3xl font-mono font-bold text-police-green">{timeLeft}</span>
    </div>
  )
}

// -------------------------------------------------------------------
// Main Screen
// -------------------------------------------------------------------

export const BIDBiddingScreen = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [currentBid, setCurrentBid] = useState(380000)
  const [myBid, setMyBid] = useState('')
  const [maxBid, setMaxBid] = useState('')
  const [autoBid, setAutoBid] = useState(false)
  const [isWinning, setIsWinning] = useState(true)
  const [lastBid, setLastBid] = useState(380000)

  useEffect(() => {
    const unsub = wsService.subscribe(
      'auction:bid_placed' as WebSocketMessageType,
      (msg: any) => {
        setCurrentBid(msg.payload.amount)
        if (msg.payload.bidderId !== 'current') {
          setIsWinning(false)
        }
      },
    )
    return () => unsub()
  }, [])

  const placeBid = () => {
    const amount = Number(myBid)
    if (!amount || amount <= currentBid) {
      alert('Bid must be higher than current bid')
      return
    }
    setCurrentBid(amount)
    setMyBid('')
    setIsWinning(true)
    setLastBid(amount)
  }

  const toggleAutoBid = () => {
    setAutoBid(!autoBid)
  }

  const goBack = () => {
    navigate(`/bid-lot-detail/${id}`)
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
          <Link to="/bid-browse" className="hover:text-slate-600 transition-colors">
            Browse Auctions
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <Link to={`/bid-lot-detail/${id}`} className="hover:text-slate-600 transition-colors">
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
            <h1 className="text-xl font-bold text-slate-900">Place Bid</h1>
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
        {/* Current Bid Card */}
        <Card className="overflow-hidden mb-6">
          <div className="p-5 border-b border-slate-100 flex items-center gap-2">
            <DollarSign size={16} strokeWidth={2} className="text-police-green" />
            <h2 className="text-sm font-bold text-slate-900">Current Bid (H1)</h2>
          </div>
          <div className="p-6">
            <div className="flex flex-col items-center justify-center">
              <span className="text-5xl font-mono font-bold text-police-green">
                ₹{currentBid.toLocaleString()}
              </span>
              <p className="text-sm text-slate-500 mt-2">
                Highest bid —{' '}
                {isWinning ? <span className="text-green-600 font-medium">you are winning</span> : <span className="text-amber-600 font-medium">you have been outbid</span>}
              </p>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <Input
                id="bidAmount"
                placeholder="Your bid amount"
                type="number"
                value={myBid}
                onChange={(e) => setMyBid(e.target.value)}
                className="flex-1"
              />
              <Button
                variant="primary"
                onClick={placeBid}
                className="whitespace-nowrap px-6"
              >
                Place Bid
              </Button>
            </div>
          </div>
        </Card>

        {/* Auto-Bid + Your Status */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Auto-Bid */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <Activity size={16} strokeWidth={2} className="text-police-green" />
              <h3 className="text-sm font-bold text-slate-900">Auto-Bid</h3>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={autoBid}
                    onChange={toggleAutoBid}
                    className="rounded border-slate-300 text-police-green focus:ring-police-green"
                  />
                  <label className="text-sm text-slate-700">Enable auto-bidding</label>
                </div>
                <Badge
                  variant={autoBid ? 'success' : 'default'}
                  className="px-2 py-1 text-xs"
                >
                  {autoBid ? 'Active' : 'Inactive'}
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
              <p className="text-xs text-slate-500">
                System will bid on your behalf up to your maximum.
              </p>
            </div>
          </Card>

          {/* Your Status */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <CheckCircle2 size={16} strokeWidth={2} className="text-green-600" />
              <h3 className="text-sm font-bold text-slate-900">Your Status</h3>
            </div>
            <div className="p-4">
              <Badge
                variant={isWinning ? 'success' : 'danger'}
                className="mb-4"
              >
                {isWinning ? 'Winning Bidder' : 'Outbid'}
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
                  <span className="font-medium text-slate-700">
                    ₹400,000
                  </span>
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
              <h3 className="text-sm font-bold text-slate-900">Auction Timer</h3>
            </div>
            <div className="p-6">
              <Timer endDate="2026-03-01T12:00:00" />
              <p className="text-xs text-slate-500 mt-3 text-center">
                Timer auto-extends by 10 minutes if a bid is placed in the
                last 10 minutes.
              </p>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <AlertTriangle size={16} strokeWidth={2} className="text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900">EMD Required</h3>
            </div>
            <div className="p-4">
              <div className="flex items-start gap-3">
                <RefreshCw size={18} strokeWidth={2} className="mt-0.5 text-slate-400 flex-shrink-0" />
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
    </div>
  )
}

export default BIDBiddingScreen
