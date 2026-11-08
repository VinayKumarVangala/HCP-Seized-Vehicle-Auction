import { useCallback, useEffect, useState } from "react"
import { useAuth } from "../contexts/AuthContext"
import { apiService } from "../api/service"
import type { EMDRefund, RefundStatus } from "../api/types"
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
  Textarea,
  Checkbox,
} from "../shared/ui"

type TabFilter = RefundStatus | "all"

const TAB_LABELS: { key: TabFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "eligible", label: "Eligible" },
  { key: "initiated", label: "Initiated" },
  { key: "completed", label: "Completed" },
  { key: "failed", label: "Failed" },
  { key: "forfeited", label: "Forfeited" },
]

const STATUS_BADGE: Record<RefundStatus, {
  label: string
  variant: "warning" | "info" | "success" | "danger" | "default"
}> = {
  not_eligible: { label: "Not Eligible", variant: "default" },
  eligible: { label: "Eligible", variant: "warning" },
  initiated: { label: "Initiated", variant: "info" },
  completed: { label: "Completed", variant: "success" },
  failed: { label: "Failed", variant: "danger" },
  forfeited: { label: "Forfeited", variant: "danger" },
}

function fmt(n: number) {
  return `₹${n.toLocaleString("en-IN")}`
}

export const FinEMDRefundQueue = () => {
  const { user } = useAuth()
  const [refunds, setRefunds] = useState<EMDRefund[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<TabFilter>("all")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState("")

  // Modal states
  const [initiateModal, setInitiateModal] = useState<EMDRefund | null>(null)
  const [completeModal, setCompleteModal] = useState<EMDRefund | null>(null)
  const [failModal, setFailModal] = useState<EMDRefund | null>(null)
  const [forfeitModal, setForfeitModal] = useState<EMDRefund | null>(null)
  const [bulkModal, setBulkModal] = useState(false)
  const [utrInput, setUtrInput] = useState("")
  const [reasonInput, setReasonInput] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiService.getEMDRefunds({
        status: tab === "all" ? undefined : tab,
        search: search || undefined,
      })
      setRefunds(res.data)
      setSelected(new Set())
    } catch {
      setError("Failed to load EMD refunds.")
    } finally {
      setLoading(false)
    }
  }, [tab, search])

  useEffect(() => {
    load()
  }, [load])

  const counts = {
    eligible: refunds.filter((r) => r.status === "eligible"),
    initiated: refunds.filter((r) => r.status === "initiated"),
    completed: refunds.filter((r) => r.status === "completed"),
    forfeited: refunds.filter((r) => r.status === "forfeited"),
  }
  const totalEligible = counts.eligible.reduce((s, r) => s + r.emdAmount, 0)
  const totalInitiated = counts.initiated.reduce((s, r) => s + r.emdAmount, 0)
  const totalCompleted = counts.completed.reduce((s, r) => s + r.emdAmount, 0)
  const totalForfeited = counts.forfeited.reduce((s, r) => s + r.emdAmount, 0)

  const eligibleRows = refunds.filter((r) => r.status === "eligible")
  const selectedEligible = eligibleRows.filter((r) => selected.has(r.id))

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  const toggleAll = () => {
    if (selected.size === eligibleRows.length) setSelected(new Set())
    else setSelected(new Set(eligibleRows.map((r) => r.id)))
  }

  const handleInitiate = async (refundId: string) => {
    setSaving(true)
    setActionError("")
    try {
      await apiService.initiateRefund(refundId, user?.employeeId ?? "")
      setInitiateModal(null)
      load()
    } catch {
      setActionError("Failed to initiate refund.")
    } finally {
      setSaving(false)
    }
  }

  const handleComplete = async () => {
    if (!completeModal || !utrInput) return
    setSaving(true)
    setActionError("")
    try {
      await apiService.completeRefund(completeModal.id, utrInput)
      setCompleteModal(null)
      setUtrInput("")
      load()
    } catch {
      setActionError("Failed to complete refund.")
    } finally {
      setSaving(false)
    }
  }

  const handleFail = async () => {
    if (!failModal || !reasonInput) return
    setSaving(true)
    setActionError("")
    try {
      await apiService.failRefund(failModal.id, reasonInput)
      setFailModal(null)
      setReasonInput("")
      load()
    } catch {
      setActionError("Failed to mark refund as failed.")
    } finally {
      setSaving(false)
    }
  }

  const handleForfeit = async () => {
    if (!forfeitModal || reasonInput.length < 20) {
      setActionError("Reason must be at least 20 characters.")
      return
    }
    setSaving(true)
    setActionError("")
    try {
      await apiService.forfeitEMD(forfeitModal.id, reasonInput)
      setForfeitModal(null)
      setReasonInput("")
      load()
    } catch {
      setActionError("Failed to forfeit EMD.")
    } finally {
      setSaving(false)
    }
  }

  const handleBulkInitiate = async () => {
    setSaving(true)
    setActionError("")
    try {
      await Promise.all(
        selectedEligible.map((r) =>
          apiService.initiateRefund(r.id, user?.employeeId ?? ""),
        ),
      )
      setBulkModal(false)
      load()
    } catch {
      setActionError("Some initiations failed. Please retry.")
    } finally {
      setSaving(false)
    }
  }

  const columns: TableColumn<EMDRefund>[] = [
    {
      key: "id",
      label: "",
      render: (r) =>
        r.status === "eligible" ? (
          <Checkbox
            id={`sel-${r.id}`}
            checked={selected.has(r.id)}
            onChange={() => toggleSelect(r.id)}
            label=""
          />
        ) : null,
    },
    { key: "bidderName", label: "Bidder Name" },
    {
      key: "lotId",
      label: "Lot ID",
      render: (r) => <span className="font-mono text-xs">{r.lotId}</span>,
    },
    {
      key: "emdAmount",
      label: "EMD Amount",
      render: (r) => <span className="font-semibold">{fmt(r.emdAmount)}</span>,
    },
    {
      key: "eligibleAt",
      label: "Eligible Since",
      render: (r) =>
        r.eligibleAt ? new Date(r.eligibleAt).toLocaleDateString("en-IN") : "—",
    },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <Badge variant={STATUS_BADGE[r.status].variant}>
          {STATUS_BADGE[r.status].label}
        </Badge>
      ),
    },
    {
      key: "utrNumber",
      label: "UTR / Reason",
      render: (r) => (
        <span className="text-xs text-slate-500 font-mono">
          {r.utrNumber ?? r.failureReason ?? r.forfeitReason ?? "—"}
        </span>
      ),
    },
    {
      key: "initiatedAt",
      label: "Actions",
      render: (r) => (
        <div className="flex gap-1 flex-wrap">
          {r.status === "eligible" && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setActionError("")
                setInitiateModal(r)
              }}
            >
              Initiate
            </Button>
          )}
          {r.status === "initiated" && (
            <>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setActionError("")
                  setUtrInput("")
                  setCompleteModal(r)
                }}
              >
                Complete
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setActionError("")
                  setReasonInput("")
                  setFailModal(r)
                }}
              >
                Mark Failed
              </Button>
            </>
          )}
          {(r.status === "eligible" || r.status === "initiated") && (
            <Button
              size="sm"
              variant="ghost"
              className="text-police-danger!"
              onClick={() => {
                setActionError("")
                setReasonInput("")
                setForfeitModal(r)
              }}
            >
              Forfeit
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="EMD Refund Queue"
        subtitle="Manage refunds to unsuccessful bidders"
        actions={
          selected.size > 0 ? (
            <Button
              variant="primary"
              onClick={() => {
                setActionError("")
                setBulkModal(true)
              }}
            >
              Bulk Initiate ({selected.size})
            </Button>
          ) : undefined
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Eligible",
            count: counts.eligible.length,
            total: totalEligible,
            color: "border-t-amber-500 text-amber-600",
          },
          {
            label: "Initiated",
            count: counts.initiated.length,
            total: totalInitiated,
            color: "border-t-blue-500 text-blue-600",
          },
          {
            label: "Completed",
            count: counts.completed.length,
            total: totalCompleted,
            color: "border-t-green-500 text-green-600",
          },
          {
            label: "Forfeited",
            count: counts.forfeited.length,
            total: totalForfeited,
            color: "border-t-red-500 text-red-600",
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

      {/* Tabs + search */}
      <Card padding="none">
        <div className="flex border-b border-slate-100 overflow-x-auto">
          {TAB_LABELS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-4 py-2.5 text-xs font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${
                tab === t.key
                  ? "border-police-green text-police-green"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="p-3">
          <Input
            id="emd-search"
            placeholder="Search bidder name, lot ID, UTR…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {error && <Alert type="danger">{error}</Alert>}

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : refunds.length === 0 ? (
        <Card padding="lg" className="text-center">
          <p className="text-slate-500">No refunds in this category.</p>
        </Card>
      ) : (
        <Card padding="none">
          {tab === "eligible" || tab === "all" ? (
            <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-2">
              <Checkbox
                id="sel-all"
                checked={
                  selected.size === eligibleRows.length &&
                  eligibleRows.length > 0
                }
                onChange={toggleAll}
                label={`Select all eligible (${eligibleRows.length})`}
              />
            </div>
          ) : null}
          <Table columns={columns} data={refunds} />
        </Card>
      )}

      {/* Initiate Refund Modal */}
      <Modal
        open={!!initiateModal}
        onClose={() => setInitiateModal(null)}
        title="Initiate Refund"
      >
        {initiateModal && (
          <div className="space-y-3 w-full max-w-sm">
            {actionError && <Alert type="danger">{actionError}</Alert>}
            <div className="text-sm space-y-1">
              <p>
                <span className="text-slate-500">Bidder:</span>{" "}
                <strong>{initiateModal.bidderName}</strong>
              </p>
              <p>
                <span className="text-slate-500">Lot:</span>{" "}
                <strong>{initiateModal.lotId}</strong>
              </p>
              <p>
                <span className="text-slate-500">EMD Amount:</span>{" "}
                <strong>{fmt(initiateModal.emdAmount)}</strong>
              </p>
              <p className="text-xs text-slate-400">
                Bank details will be fetched from KYC records. (Mock: showing
                masked account ****1234)
              </p>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setInitiateModal(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={saving}
                onClick={() => handleInitiate(initiateModal.id)}
              >
                Confirm Initiate
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Complete Refund Modal */}
      <Modal
        open={!!completeModal}
        onClose={() => setCompleteModal(null)}
        title="Complete Refund"
      >
        {completeModal && (
          <div className="space-y-3 w-full max-w-sm">
            {actionError && <Alert type="danger">{actionError}</Alert>}
            <p className="text-sm">
              <span className="text-slate-500">Bidder:</span>{" "}
              <strong>{completeModal.bidderName}</strong> —{" "}
              {fmt(completeModal.emdAmount)}
            </p>
            <Input
              id="utr-input"
              label="UTR Number *"
              value={utrInput}
              onChange={(e) => setUtrInput(e.target.value)}
              placeholder="e.g. UTR2026030300999"
            />
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setCompleteModal(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={saving}
                disabled={!utrInput}
                onClick={handleComplete}
              >
                Mark Completed
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Fail Refund Modal */}
      <Modal
        open={!!failModal}
        onClose={() => setFailModal(null)}
        title="Mark Refund as Failed"
      >
        {failModal && (
          <div className="space-y-3 w-full max-w-sm">
            {actionError && <Alert type="danger">{actionError}</Alert>}
            <Textarea
              id="fail-reason"
              label="Failure Reason *"
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              rows={3}
            />
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setFailModal(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                loading={saving}
                disabled={!reasonInput}
                onClick={handleFail}
              >
                Mark Failed
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Forfeit EMD Modal */}
      <Modal
        open={!!forfeitModal}
        onClose={() => setForfeitModal(null)}
        title="Forfeit EMD"
      >
        {forfeitModal && (
          <div className="space-y-3 w-full max-w-sm">
            {actionError && <Alert type="danger">{actionError}</Alert>}
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              Forfeiting will permanently mark {fmt(forfeitModal.emdAmount)} as
              forfeited for {forfeitModal.bidderName}.
            </div>
            <Textarea
              id="forfeit-reason"
              label="Forfeit Reason * (min 20 chars)"
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              rows={3}
            />
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setForfeitModal(null)}>
                Cancel
              </Button>
              <Button
                variant="ghost"
                className="text-police-danger! border-police-danger! border!"
                loading={saving}
                onClick={handleForfeit}
              >
                Confirm Forfeit
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bulk Initiate Modal */}
      <Modal
        open={bulkModal}
        onClose={() => setBulkModal(false)}
        title={`Bulk Initiate (${selectedEligible.length})`}
      >
        <div className="space-y-3 w-full max-w-sm">
          {actionError && <Alert type="danger">{actionError}</Alert>}
          <p className="text-sm text-slate-600">
            The following refunds will be initiated:
          </p>
          <ul className="space-y-1 max-h-48 overflow-y-auto">
            {selectedEligible.map((r) => (
              <li key={r.id} className="text-sm flex justify-between">
                <span>{r.bidderName}</span>
                <span className="font-semibold">{fmt(r.emdAmount)}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm font-semibold text-slate-700 border-t border-slate-100 pt-2">
            Total: {fmt(selectedEligible.reduce((s, r) => s + r.emdAmount, 0))}
          </p>
          <div className="flex justify-between">
            <Button variant="ghost" onClick={() => setBulkModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={saving}
              onClick={handleBulkInitiate}
            >
              Initiate All
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
