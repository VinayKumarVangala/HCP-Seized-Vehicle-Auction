/**
 * SVAMS — Proclamation Batch Management (Phase 04)
 * AuctionCell creates batches, adds unclaimed vehicles, submits to CP, and
 * tracks the proclamation order through to publication and claim period.
 */

import { useState, useEffect } from "react"
import {
  Card,
  PageHeader,
  Badge,
  Table,
  Button,
  Input,
  Alert,
} from "../shared/ui"
import type { TableColumn } from "../shared/ui"
import { apiService } from "../api/service"
import type {
  ProclamationBatch,
  ProclamationBatchVehicle,
  CollectionRecord,
  ProclamationBatchStatus,
} from "../api/types"

// ── Helpers ───────────────────────────────────────────────────────────────────

const BATCH_STATUS_LABELS: Record<ProclamationBatchStatus, string> = {
  draft: "Draft",
  submitted_to_cp: "Submitted to CP",
  cp_approved: "CP Approved",
  cp_rejected: "CP Rejected",
  published: "Published",
  claim_period_active: "Claim Period Active",
  claim_period_expired: "Claim Period Expired",
}

const STATUS_VARIANTS: Record<ProclamationBatchStatus, "default" | "warning" | "success" | "danger"> = {
  draft: "default",
  submitted_to_cp: "warning",
  cp_approved: "success",
  cp_rejected: "danger",
  published: "success",
  claim_period_active: "warning",
  claim_period_expired: "default",
}

const NEXT_STATUS: Partial<Record<ProclamationBatchStatus, ProclamationBatchStatus>> = {
  draft: "submitted_to_cp",
  submitted_to_cp: "cp_approved",
  cp_approved: "published",
}

// ── Add Vehicle Panel ─────────────────────────────────────────────────────────

interface AddVehicleProps {
  batchId: string
  onAdded: () => void
}

const AddVehiclePanel = ({ batchId, onAdded }: AddVehicleProps) => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    apiService
      .getCollectionRecords({ limit: 100 })
      .then((r) => setRecords(r.data.filter((rec) => rec.status === "unclaimed")))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleAdd = async (collectionRecordId: string) => {
    setAdding(collectionRecordId)
    setError("")
    try {
      await apiService.addVehicleToBatch(batchId, collectionRecordId)
      onAdded()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add vehicle")
    } finally {
      setAdding("")
    }
  }

  if (loading) return <p className="text-xs text-slate-400">Loading…</p>
  if (records.length === 0)
    return (
      <Alert type="info">
        No vehicles classified as unclaimed are available. Use the Unclaimed Register to classify vehicles first.
      </Alert>
    )

  return (
    <div className="space-y-2">
      {error && <Alert type="danger">{error}</Alert>}
      {records.map((r) => (
        <div
          key={r.id}
          className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
        >
          <div>
            <span className="font-medium">{r.vehicle?.registrationNumber ?? r.collectionNumber}</span>
            {r.vehicle && (
              <span className="text-slate-400 ml-2">{r.vehicle.make} {r.vehicle.model}</span>
            )}
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => handleAdd(r.id)}
            loading={adding === r.id}
          >
            Add
          </Button>
        </div>
      ))}
    </div>
  )
}

// ── Batch Detail Panel ────────────────────────────────────────────────────────

interface BatchDetailProps {
  batch: ProclamationBatch
  vehicles: ProclamationBatchVehicle[]
  onRefresh: () => void
  onClose: () => void
}

const BatchDetailPanel = ({ batch, vehicles, onRefresh, onClose }: BatchDetailProps) => {
  const [addingVehicles, setAddingVehicles] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [advanceError, setAdvanceError] = useState("")
  const [statusForm, setStatusForm] = useState({
    cpApprovedBy: "",
    proclamationOrderNumber: "",
    orderDate: "",
    pressNoteReference: "",
    publicationDate: new Date().toISOString().slice(0, 10),
    claimPeriodDays: "180",
    notes: "",
  })

  const nextStatus = NEXT_STATUS[batch.status]

  const handleAdvance = async () => {
    if (!nextStatus) return
    setAdvancing(true)
    setAdvanceError("")
    try {
      await apiService.updateProclamationStatus(batch.id, {
        status: nextStatus as Exclude<import("../api/types").ProclamationBatchStatus, "draft">,
        cpApprovedBy: statusForm.cpApprovedBy || undefined,
        proclamationOrderNumber: statusForm.proclamationOrderNumber || undefined,
        orderDate: statusForm.orderDate || undefined,
        pressNoteReference: statusForm.pressNoteReference || undefined,
        publicationDate: statusForm.publicationDate || undefined,
        claimPeriodDays: statusForm.claimPeriodDays ? parseInt(statusForm.claimPeriodDays, 10) : undefined,
        notes: statusForm.notes || undefined,
      })
      onRefresh()
    } catch (e) {
      setAdvanceError(e instanceof Error ? e.message : "Failed to advance status")
    } finally {
      setAdvancing(false)
    }
  }

  const handleRemove = async (collectionRecordId: string) => {
    try {
      await apiService.removeVehicleFromBatch(batch.id, collectionRecordId)
      onRefresh()
    } catch {
      /* ignore */
    }
  }

  return (
    <Card padding="md" className="mt-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{batch.batchNumber}</h3>
          <p className="text-xs text-slate-500">
            {vehicles.length} vehicle{vehicles.length !== 1 ? "s" : ""} · Created {new Date(batch.createdAt).toLocaleDateString("en-IN")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={STATUS_VARIANTS[batch.status]}>{BATCH_STATUS_LABELS[batch.status]}</Badge>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
      </div>

      {/* Claim period info */}
      {batch.claimPeriodStartDate && batch.claimPeriodEndDate && (
        <div className="rounded border border-blue-100 bg-blue-50 p-3 mb-4 text-xs text-blue-800 grid grid-cols-2 gap-2">
          <div>
            <span className="font-semibold">Claim period start:</span>{" "}
            {new Date(batch.claimPeriodStartDate).toLocaleDateString("en-IN")}
          </div>
          <div>
            <span className="font-semibold">Claim period end:</span>{" "}
            {new Date(batch.claimPeriodEndDate).toLocaleDateString("en-IN")}
          </div>
          <div>
            <span className="font-semibold">Days:</span> {batch.claimPeriodDays}
          </div>
          {batch.proclamationOrderNumber && (
            <div>
              <span className="font-semibold">Order No.:</span> {batch.proclamationOrderNumber}
            </div>
          )}
        </div>
      )}

      {/* Vehicle list */}
      <div className="space-y-1 mb-4">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Vehicles in Batch</div>
        {vehicles.length === 0 ? (
          <p className="text-xs text-slate-400 italic">No vehicles added yet.</p>
        ) : (
          vehicles.map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-xs"
            >
              <span className="font-mono text-slate-700">{v.collectionRecordId.slice(0, 8)}…</span>
              {batch.status === "draft" && (
                <Button variant="ghost" size="sm" onClick={() => handleRemove(v.collectionRecordId)}>
                  Remove
                </Button>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add vehicles (draft only) */}
      {batch.status === "draft" && (
        <div className="mb-4">
          <Button variant="secondary" size="sm" onClick={() => setAddingVehicles((p) => !p)}>
            {addingVehicles ? "Done Adding" : "+ Add Vehicle"}
          </Button>
          {addingVehicles && (
            <div className="mt-3">
              <AddVehiclePanel batchId={batch.id} onAdded={onRefresh} />
            </div>
          )}
        </div>
      )}

      {/* Status advancement */}
      {nextStatus && (
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <p className="text-xs font-semibold text-slate-700">
            Advance to: {BATCH_STATUS_LABELS[nextStatus]}
          </p>
          {advanceError && <Alert type="danger">{advanceError}</Alert>}

          {nextStatus === "cp_approved" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Approved By</label>
                <Input
                  id="cpApprovedBy"
                  placeholder="CP officer name"
                  value={statusForm.cpApprovedBy}
                  onChange={(e) => setStatusForm((p) => ({ ...p, cpApprovedBy: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Order No.</label>
                <Input
                  id="proclamationOrderNumber"
                  placeholder="e.g. HYD/PROC/2026/001"
                  value={statusForm.proclamationOrderNumber}
                  onChange={(e) => setStatusForm((p) => ({ ...p, proclamationOrderNumber: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Order Date</label>
                <Input
                  id="orderDate"
                  type="date"
                  value={statusForm.orderDate}
                  onChange={(e) => setStatusForm((p) => ({ ...p, orderDate: e.target.value }))}
                />
              </div>
            </div>
          )}

          {nextStatus === "published" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Publication Date *</label>
                <Input
                  id="publicationDate"
                  type="date"
                  value={statusForm.publicationDate}
                  onChange={(e) => setStatusForm((p) => ({ ...p, publicationDate: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Press Note Ref.</label>
                <Input
                  id="pressNoteReference"
                  placeholder="Newspaper reference"
                  value={statusForm.pressNoteReference}
                  onChange={(e) => setStatusForm((p) => ({ ...p, pressNoteReference: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Claim Period (days)</label>
                <Input
                  id="claimPeriodDays"
                  type="number"
                  value={statusForm.claimPeriodDays}
                  onChange={(e) => setStatusForm((p) => ({ ...p, claimPeriodDays: e.target.value }))}
                />
              </div>
            </div>
          )}

          <Button
            variant="primary"
            onClick={handleAdvance}
            loading={advancing}
          >
            Advance to {BATCH_STATUS_LABELS[nextStatus]}
          </Button>
        </div>
      )}
    </Card>
  )
}

// ── Main screen ───────────────────────────────────────────────────────────────

export const AUCProclamationMgmt = () => {
  const [batches, setBatches] = useState<ProclamationBatch[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState<string>("")
  const [vehicles, setVehicles] = useState<ProclamationBatchVehicle[]>([])

  const load = async () => {
    setLoading(true)
    try {
      setBatches(await apiService.getProclamationBatches())
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const loadBatch = async (id: string) => {
    try {
      const full = await apiService.getProclamationBatch(id)
      setSelected(id)
      setVehicles(full.vehicles ?? [])
      setBatches((prev) => prev.map((b) => (b.id === id ? { ...full } : b)))
    } catch {
      /* ignore */
    }
  }

  const handleCreate = async () => {
    setCreating(true)
    try {
      const batch = await apiService.createProclamationBatch()
      setBatches((prev) => [batch, ...prev])
      loadBatch(batch.id)
    } catch {
      /* ignore */
    } finally {
      setCreating(false)
    }
  }

  const sel = batches.find((b) => b.id === selected)

  const columns: TableColumn<ProclamationBatch>[] = [
    { key: "batchNumber", label: "Batch No.", sortable: true },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <Badge variant={STATUS_VARIANTS[row.status]}>{BATCH_STATUS_LABELS[row.status]}</Badge>
      ),
    },
    {
      key: "claimPeriodEndDate",
      label: "Claim Deadline",
      render: (row) =>
        row.claimPeriodEndDate
          ? new Date(row.claimPeriodEndDate).toLocaleDateString("en-IN")
          : "—",
    },
    {
      key: "createdAt",
      label: "Created",
      render: (row) => new Date(row.createdAt).toLocaleDateString("en-IN"),
    },
    {
      key: "actions",
      label: "",
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => loadBatch(row.id)}>
          Manage
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Proclamation Management"
        subtitle="Create and track proclamation batches through CP approval to publication"
        actions={[
          <Button key="new" variant="primary" onClick={handleCreate} loading={creating}>
            New Batch
          </Button>,
        ]}
      />

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : batches.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No proclamation batches yet. Click "New Batch" to begin.
          </div>
        ) : (
          <Table columns={columns} data={batches} />
        )}
      </Card>

      {sel && (
        <BatchDetailPanel
          batch={sel}
          vehicles={vehicles}
          onRefresh={() => loadBatch(sel.id)}
          onClose={() => setSelected("")}
        />
      )}
    </div>
  )
}
