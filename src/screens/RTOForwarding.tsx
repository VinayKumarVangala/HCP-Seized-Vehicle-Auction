/**
 * SVAMS — RTO Forwarding (Phase 06)
 * AuctionCell/SHO creates RTO forwarding batches and adds eligible vehicles.
 */

import { useState, useEffect } from "react"
import {
  Card,
  PageHeader,
  Table,
  Button,
  Input,
  Modal,
  Alert,
} from "../shared/ui"
import type { TableColumn } from "../shared/ui"
import { apiService } from "../api/service"
import type { RTOForwardingBatch, CollectionRecord } from "../api/types"
import { useAuth } from "../contexts/AuthContext"

// ── New Batch Modal ───────────────────────────────────────────────────────────

interface NewBatchModalProps {
  onClose: () => void
  onCreated: (batch: RTOForwardingBatch) => void
}

const NewBatchModal = ({ onClose, onCreated }: NewBatchModalProps) => {
  const { user } = useAuth()
  const [form, setForm] = useState({
    forwardedTo: "",
    forwardedAt: new Date().toISOString().slice(0, 10),
    forwardedByName: user?.role ?? "",
    notes: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async () => {
    if (!form.forwardedTo || !form.forwardedAt || !form.forwardedByName) {
      setError("All required fields must be filled.")
      return
    }
    setLoading(true)
    setError("")
    try {
      const batch = await apiService.createRTOForwardingBatch({
        forwardedTo: form.forwardedTo,
        forwardedAt: new Date(form.forwardedAt).toISOString(),
        forwardedByName: form.forwardedByName,
        notes: form.notes || undefined,
      })
      onCreated(batch)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create batch")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Create RTO Forwarding Batch">
      <div className="space-y-4 w-full max-w-sm">
        {error && <Alert type="danger">{error}</Alert>}
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">RTO Office *</label>
          <Input
            id="forwardedTo"
            placeholder="e.g. RTO Hyderabad East"
            value={form.forwardedTo}
            onChange={(e) => setForm((p) => ({ ...p, forwardedTo: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Forwarded Date *</label>
            <Input
              id="forwardedAt"
              type="date"
              value={form.forwardedAt}
              onChange={(e) => setForm((p) => ({ ...p, forwardedAt: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Forwarded By *</label>
            <Input
              id="forwardedByName"
              placeholder="Officer name"
              value={form.forwardedByName}
              onChange={(e) => setForm((p) => ({ ...p, forwardedByName: e.target.value }))}
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Notes</label>
          <Input
            id="notes"
            placeholder="Optional remarks…"
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={loading} onClick={submit}>Create Batch</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Add Vehicle Modal ─────────────────────────────────────────────────────────

interface AddVehicleModalProps {
  batchId: string
  onClose: () => void
  onAdded: () => void
}

const AddVehicleModal = ({ batchId, onClose, onAdded }: AddVehicleModalProps) => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState("")

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const all = await apiService.getCollectionRecords()
        const eligible = all.data.filter((r) =>
          ["claim_period_expired", "unclaimed", "proclamation_published",
            "claim_period_active", "notices_complete", "notice_3_sent"].includes(r.status),
        )
        setRecords(eligible)
      } catch {
        setError("Failed to load vehicles")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const submit = async () => {
    if (!selected) return
    setSubmitting(true)
    setError("")
    try {
      await apiService.addVehicleToRTOBatch(batchId, selected)
      onAdded()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add vehicle")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Add Vehicle to Batch">
      <div className="space-y-4 w-full max-w-md">
        {error && <Alert type="danger">{error}</Alert>}
        {loading ? (
          <div className="text-center text-slate-400 text-sm py-4">Loading eligible vehicles…</div>
        ) : records.length === 0 ? (
          <div className="text-center text-slate-400 text-sm py-4">No eligible vehicles found.</div>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-1 border border-slate-200 rounded p-2">
            {records.map((r) => (
              <label
                key={r.id}
                className={`flex items-start gap-2 p-2 rounded cursor-pointer hover:bg-slate-50 ${selected === r.id ? "bg-blue-50 ring-1 ring-blue-200" : ""}`}
              >
                <input
                  type="radio"
                  name="record"
                  value={r.id}
                  checked={selected === r.id}
                  onChange={() => setSelected(r.id)}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <div className="font-semibold">{r.collectionNumber}</div>
                  <div className="text-slate-500">{r.status.replace(/_/g, " ")}</div>
                </div>
              </label>
            ))}
          </div>
        )}
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={submitting} disabled={!selected} onClick={submit}>
            Add Vehicle
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Batch Detail Panel ────────────────────────────────────────────────────────

interface BatchDetailProps {
  batch: RTOForwardingBatch
  onRefresh: () => void
}

const BatchDetail = ({ batch, onRefresh }: BatchDetailProps) => {
  const [addOpen, setAddOpen] = useState(false)

  return (
    <Card padding="md" className="mt-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="font-semibold text-sm">{batch.batchNumber}</div>
          <div className="text-xs text-slate-500">
            Forwarded to: <strong>{batch.forwardedTo}</strong> · {new Date(batch.forwardedAt).toLocaleDateString("en-IN")}
          </div>
          {batch.notes && <div className="text-xs text-slate-400 mt-0.5">{batch.notes}</div>}
        </div>
        <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
          + Add Vehicle
        </Button>
      </div>

      {!batch.vehicles || batch.vehicles.length === 0 ? (
        <div className="text-center text-slate-400 text-sm py-4">No vehicles in this batch yet.</div>
      ) : (
        <div className="space-y-1">
          {batch.vehicles.map((v) => (
            <div key={v.id} className="flex items-center gap-2 text-xs py-1.5 border-b border-slate-50 last:border-0">
              <span className="font-mono text-slate-700">{v.collectionRecordId.slice(0, 8)}…</span>
              <span className="text-slate-400">Added {new Date(v.addedAt).toLocaleDateString("en-IN")}</span>
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <AddVehicleModal
          batchId={batch.id}
          onClose={() => setAddOpen(false)}
          onAdded={onRefresh}
        />
      )}
    </Card>
  )
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export const RTOForwarding = () => {
  const [batches, setBatches] = useState<RTOForwardingBatch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [newOpen, setNewOpen] = useState(false)
  const [selected, setSelected] = useState<RTOForwardingBatch | null>(null)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const list = await apiService.getRTOForwardingBatches()
      setBatches(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load batches")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const refreshSelected = async () => {
    if (!selected) return
    try {
      const updated = await apiService.getRTOForwardingBatch(selected.id)
      setSelected(updated)
    } catch {
      /* ignore */
    }
    load()
  }

  const columns: TableColumn<RTOForwardingBatch>[] = [
    { key: "batchNumber", label: "Batch No.", sortable: true },
    { key: "forwardedTo", label: "RTO Office" },
    {
      key: "forwardedAt",
      label: "Forwarded",
      render: (row) => new Date(row.forwardedAt).toLocaleDateString("en-IN"),
    },
    { key: "forwardedByName", label: "By" },
    {
      key: "actions",
      label: "",
      render: (row) => (
        <Button
          variant={selected?.id === row.id ? "primary" : "secondary"}
          size="sm"
          onClick={() => setSelected(selected?.id === row.id ? null : row)}
        >
          {selected?.id === row.id ? "Close" : "View"}
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="RTO Forwarding"
        subtitle="Forward unclaimed vehicles to RTO for roadworthy / scrap classification"
        actions={[
          <Button key="new" variant="primary" size="sm" onClick={() => setNewOpen(true)}>
            + New Batch
          </Button>,
        ]}
      />

      {error && (
        <div className="mb-4">
          <Alert type="danger">{error}</Alert>
        </div>
      )}

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : batches.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No forwarding batches yet.</div>
        ) : (
          <Table columns={columns} data={batches} />
        )}
      </Card>

      {selected && (
        <BatchDetail batch={selected} onRefresh={refreshSelected} />
      )}

      {newOpen && (
        <NewBatchModal
          onClose={() => setNewOpen(false)}
          onCreated={(batch) => {
            setBatches((prev) => [batch, ...prev])
            setSelected(batch)
          }}
        />
      )}
    </div>
  )
}
