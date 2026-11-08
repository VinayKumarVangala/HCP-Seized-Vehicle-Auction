import { useCallback, useEffect, useState } from "react"
import { apiService } from "../api/service"
import type { SaleConfirmation, SalePaymentStatus } from "../api/types"
import {
  Alert,
  Badge,
  Button,
  Card,
  PageHeader,
  Spinner,
  Table,
  type TableColumn,
  Modal,
  Input,
} from "../shared/ui"
import { AlertTriangle } from "../shared/ui"

type TabFilter = "overdue" | "defaulted" | "resolved"

const STATUS_BADGE: Record<SalePaymentStatus, {
  label: string
  variant: "warning" | "danger" | "success" | "default" | "info"
}> = {
  pending: { label: "Pending", variant: "info" },
  paid: { label: "Paid", variant: "success" },
  overdue: { label: "Overdue", variant: "warning" },
  defaulted: { label: "Defaulted", variant: "danger" },
  refunded: { label: "Refunded", variant: "default" },
}

function fmt(n: number) {
  return `₹${n.toLocaleString("en-IN")}`
}

function daysOverdue(deadline: string) {
  const diff = Date.now() - new Date(deadline).getTime()
  return Math.max(0, Math.floor(diff / 86400000))
}

export const FinPaymentDefaults = () => {
  const [confirmations, setConfirmations] = useState<SaleConfirmation[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<TabFilter>("overdue")
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState("")

  const [payModal, setPayModal] = useState<SaleConfirmation | null>(null)
  const [defaultModal, setDefaultModal] = useState<SaleConfirmation | null>(
    null,
  )
  const [detailModal, setDetailModal] = useState<SaleConfirmation | null>(null)
  const [utrInput, setUtrInput] = useState("")
  const [payAmount, setPayAmount] = useState("")
  const [defaultAction, setDefaultAction] =
    useState<"offered_to_h2" | "relisted" | "cancelled">("offered_to_h2")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiService.getSaleConfirmations()
      setConfirmations(res.data)
    } catch {
      setError("Failed to load sale confirmations.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = confirmations.filter((c) => {
    if (tab === "overdue") return c.paymentStatus === "overdue"
    if (tab === "defaulted") return c.paymentStatus === "defaulted"
    return c.paymentStatus === "paid" || c.paymentStatus === "refunded"
  })

  const overdueCnt = confirmations.filter((c) => c.paymentStatus === "overdue")
  const defaultedCnt = confirmations.filter(
    (c) => c.paymentStatus === "defaulted",
  )
  const resolvedCnt = confirmations.filter(
    (c) => c.paymentStatus === "paid" || c.paymentStatus === "refunded",
  )

  const handleMarkPaid = async () => {
    if (!payModal || !utrInput || !payAmount) return
    setSaving(true)
    setActionError("")
    try {
      await apiService.markSalePaid(payModal.id, utrInput, Number(payAmount))
      setPayModal(null)
      setUtrInput("")
      setPayAmount("")
      load()
    } catch {
      setActionError("Failed to mark payment.")
    } finally {
      setSaving(false)
    }
  }

  const handleDeclareDefault = async () => {
    if (!defaultModal) return
    setSaving(true)
    setActionError("")
    try {
      await apiService.handleDefault(defaultModal.id, defaultAction)
      setDefaultModal(null)
      load()
    } catch {
      setActionError("Failed to declare default.")
    } finally {
      setSaving(false)
    }
  }

  const columns: TableColumn<SaleConfirmation>[] = [
    {
      key: "lotNumber",
      label: "Lot ID",
      render: (c) => <span className="font-mono text-sm">{c.lotNumber}</span>,
    },
    { key: "winnerBidderName", label: "Winner" },
    {
      key: "winningAmount",
      label: "Amount",
      render: (c) => (
        <span className="font-semibold">{fmt(c.winningAmount)}</span>
      ),
    },
    {
      key: "paymentDeadline",
      label: "Deadline",
      render: (c) => new Date(c.paymentDeadline).toLocaleDateString("en-IN"),
    },
    {
      key: "paymentStatus",
      label: "Days Overdue",
      render: (c) => {
        const d = daysOverdue(c.paymentDeadline)
        return d > 0 ? (
          <span className="text-red-600 font-semibold">{d}d</span>
        ) : (
          <span className="text-slate-400">—</span>
        )
      },
    },
    {
      key: "id",
      label: "Status",
      render: (c) => (
        <Badge variant={STATUS_BADGE[c.paymentStatus].variant}>
          {STATUS_BADGE[c.paymentStatus].label}
        </Badge>
      ),
    },
    {
      key: "confirmedAt",
      label: "Actions",
      render: (c) => (
        <div className="flex gap-1 flex-wrap">
          <Button size="sm" variant="ghost" onClick={() => setDetailModal(c)}>
            Details
          </Button>
          {c.paymentStatus === "overdue" && (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setActionError("")
                  setUtrInput("")
                  setPayAmount(String(c.winningAmount))
                  setPayModal(c)
                }}
              >
                Mark Paid
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-police-danger!"
                onClick={() => {
                  setActionError("")
                  setDefaultModal(c)
                }}
              >
                Declare Default
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Defaults"
        subtitle="Winning bidders who failed to pay within the deadline"
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: "Overdue",
            count: overdueCnt.length,
            total: overdueCnt.reduce((s, c) => s + c.winningAmount, 0),
            color: "border-t-amber-500 text-amber-600",
          },
          {
            label: "Defaulted",
            count: defaultedCnt.length,
            total: defaultedCnt.reduce((s, c) => s + c.winningAmount, 0),
            color: "border-t-red-500 text-red-600",
          },
          {
            label: "Resolved",
            count: resolvedCnt.length,
            total: resolvedCnt.reduce((s, c) => s + c.winningAmount, 0),
            color: "border-t-green-500 text-green-600",
          },
        ].map((c) => (
          <Card
            key={c.label}
            padding="md"
            className={`border-t-4 ${c.color.split(" ")[0]}`}
          >
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {c.label}
            </p>
            <p className={`text-2xl font-bold mt-1 ${c.color.split(" ")[1]}`}>
              {c.count}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">{fmt(c.total)}</p>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <Card padding="none">
        <div className="flex border-b border-slate-100">
          {(["overdue", "defaulted", "resolved"] as TabFilter[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 -mb-px capitalize transition-colors ${
                tab === t
                  ? "border-police-green text-police-green"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </Card>

      {error && <Alert type="danger">{error}</Alert>}

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : filtered.length === 0 ? (
        <Card padding="lg" className="text-center">
          <p className="text-slate-500">No records in this category.</p>
        </Card>
      ) : (
        <Card padding="none">
          <Table columns={columns} data={filtered} />
        </Card>
      )}

      {/* Mark Paid Modal */}
      <Modal
        open={!!payModal}
        onClose={() => setPayModal(null)}
        title="Mark Payment Received"
      >
        {payModal && (
          <div className="space-y-3 w-full max-w-sm">
            {actionError && <Alert type="danger">{actionError}</Alert>}
            <p className="text-sm">
              <span className="text-slate-500">Winner:</span>{" "}
              <strong>{payModal.winnerBidderName}</strong>
            </p>
            <p className="text-sm">
              <span className="text-slate-500">Expected:</span>{" "}
              <strong>{fmt(payModal.winningAmount)}</strong>
            </p>
            <Input
              id="pd-utr"
              label="UTR Number *"
              value={utrInput}
              onChange={(e) => setUtrInput(e.target.value)}
            />
            <Input
              id="pd-amount"
              type="number"
              label="Amount Received (₹) *"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setPayModal(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={saving}
                onClick={handleMarkPaid}
              >
                Mark Paid
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Declare Default Modal */}
      <Modal
        open={!!defaultModal}
        onClose={() => setDefaultModal(null)}
        title="Declare Payment Default"
      >
        {defaultModal && (
          <div className="space-y-3 w-full max-w-sm">
            {actionError && <Alert type="danger">{actionError}</Alert>}
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              <AlertTriangle size={14} className="inline mr-1" />
              Winner's EMD of approx.{" "}
              <strong>
                {fmt(Math.round(defaultModal.winningAmount * 0.1))}
              </strong>{" "}
              will be forfeited.
            </div>
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                Default Resolution
              </legend>
              {([
                {
                  v: "offered_to_h2",
                  label: `Offer to H2 bidder${
                    defaultModal.h2BidderName
                      ? ` (${defaultModal.h2BidderName} @ ${
                          defaultModal.h2Amount
                            ? fmt(defaultModal.h2Amount)
                            : "—"
                        })`
                      : ""
                  }`,
                },
                { v: "relisted", label: "Relist lot" },
                { v: "cancelled", label: "Cancel lot" },
              ] as const).map(({ v, label }) => (
                <label
                  key={v}
                  className="flex items-start gap-2 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="default-action"
                    value={v}
                    checked={defaultAction === v}
                    onChange={() => setDefaultAction(v)}
                    className="mt-0.5"
                  />
                  <span className="text-sm">{label}</span>
                </label>
              ))}
            </fieldset>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setDefaultModal(null)}>
                Cancel
              </Button>
              <Button
                variant="ghost"
                className="text-police-danger! border! border-police-danger!"
                loading={saving}
                onClick={handleDeclareDefault}
              >
                Confirm Default
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Details Modal */}
      <Modal
        open={!!detailModal}
        onClose={() => setDetailModal(null)}
        title="Sale Confirmation Details"
      >
        {detailModal && (
          <div className="space-y-2 w-full max-w-sm text-sm">
            {[
              ["Lot", detailModal.lotNumber],
              ["Winner", detailModal.winnerBidderName],
              ["Winning Amount", fmt(detailModal.winningAmount)],
              [
                "Payment Deadline",
                new Date(detailModal.paymentDeadline).toLocaleDateString(
                  "en-IN",
                ),
              ],
              ["Status", detailModal.paymentStatus],
              [
                "Confirmed At",
                new Date(detailModal.confirmedAt).toLocaleDateString("en-IN"),
              ],
              ["Confirmed By", detailModal.confirmedBy],
              ...(detailModal.utrNumber
                ? [["UTR", detailModal.utrNumber]]
                : []),
              ...(detailModal.paidAt
                ? [
                    [
                      "Paid At",
                      new Date(detailModal.paidAt).toLocaleDateString("en-IN"),
                    ],
                  ]
                : []),
              ...(detailModal.defaultAction
                ? [["Default Action", detailModal.defaultAction]]
                : []),
            ].map(([k, v]) => (
              <div key={k} className="flex gap-2 py-1 border-b border-slate-50">
                <span className="text-slate-500 w-32 shrink-0">{k}</span>
                <span className="font-medium">{v}</span>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
