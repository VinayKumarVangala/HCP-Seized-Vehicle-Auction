/**
 * SVAMS — AUCSaleConfirmation
 * Post-auction sale confirmation & payment flow (AUC-06).
 */

import { useState, useEffect } from "react"
import { Card, PageHeader, Button, Alert } from "../shared/ui"
import { useParams } from "react-router-dom"
import { useNavigate } from "react-router-dom"
import { Clock, AlertTriangle } from "lucide-react"

const PAYMENT_DEADLINE_DAYS = 7

function usePaymentCountdown(closedAt: string, deadlineDays: number) {
  const [daysLeft, setDaysLeft] = useState(0)
  const [hoursLeft, setHoursLeft] = useState(0)
  const [overdue, setOverdue] = useState(false)

  useEffect(() => {
    const deadline = new Date(closedAt).getTime() + deadlineDays * 86400000
    const tick = () => {
      const diff = deadline - Date.now()
      if (diff <= 0) {
        setOverdue(true)
        setDaysLeft(0)
        setHoursLeft(0)
      } else {
        setOverdue(false)
        setDaysLeft(Math.floor(diff / 86400000))
        setHoursLeft(Math.floor((diff % 86400000) / 3600000))
      }
    }
    tick()
    const id = setInterval(tick, 60000)
    return () => clearInterval(id)
  }, [closedAt, deadlineDays])

  return { daysLeft, hoursLeft, overdue }
}

export const AUCSaleConfirmation = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { daysLeft, hoursLeft, overdue } = usePaymentCountdown(
    new Date(Date.now() - 2 * 86400000).toISOString(),
    PAYMENT_DEADLINE_DAYS,
  )

  return (
    <div>
      <PageHeader
        title="Sale Confirmation"
        subtitle={`Lot ${id} — Confirm winner and process payment`}
      />
      <Card padding="md">
        <Alert type="success">
          <strong>Lot {id}</strong> has been closed. Winner:{" "}
          <strong>Mohammed Ismail</strong> — Bid: <strong>₹380,000</strong>.
        </Alert>

        {/* Payment Deadline Countdown */}
        <div
          className={`mt-4 flex items-start gap-3 p-4 rounded-xl border text-sm ${
            overdue
              ? "bg-red-50 border-red-300 text-red-800"
              : daysLeft <= 2
                ? "bg-amber-50 border-amber-300 text-amber-800"
                : "bg-blue-50 border-blue-300 text-blue-800"
          }`}
        >
          {overdue ? (
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          ) : (
            <Clock size={18} className="mt-0.5 shrink-0" />
          )}
          <div>
            <p className="font-semibold">
              {overdue
                ? "Payment Overdue"
                : `Payment Due in ${daysLeft}d ${hoursLeft}h`}
            </p>
            <p className="text-xs mt-0.5">
              {overdue
                ? "The payment deadline has passed. Declare default or contact the winner immediately."
                : `Balance of ₹3,60,000 must be received within ${PAYMENT_DEADLINE_DAYS} days of auction close.`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
          <div>
            <p className="text-sm text-police-muted">Reserve Price</p>
            <p className="font-medium">₹400,000</p>
          </div>
          <div>
            <p className="text-sm text-police-muted">Winning Bid</p>
            <p className="font-medium text-police-green">₹380,000</p>
          </div>
          <div>
            <p className="text-sm text-police-muted">EMD Collected</p>
            <p className="font-medium">₹20,000</p>
          </div>
          <div>
            <p className="text-sm text-police-muted">Balance Due</p>
            <p className="font-medium text-police-danger">₹360,000</p>
          </div>
          <div>
            <p className="text-sm text-police-muted">Payment Deadline</p>
            <p className="font-medium">
              {new Date(
                Date.now() - 2 * 86400000 + PAYMENT_DEADLINE_DAYS * 86400000,
              ).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
          <div>
            <p className="text-sm text-police-muted">Court Hold</p>
            <p className="font-medium text-green-700">None</p>
          </div>
        </div>
        <div className="mt-6 flex gap-2">
          <Button
            variant="primary"
            onClick={() => alert("Sale certificate generated")}
          >
            Generate Sale Certificate
          </Button>
          <Button
            variant="secondary"
            onClick={() => navigate("/auc-dashboard")}
          >
            Back to Dashboard
          </Button>
        </div>
      </Card>
    </div>
  )
}
