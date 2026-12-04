/**
 * SVAMS — Auction Proposal Management (Phase 07)
 * AuctionCell creates proposals, adds cp_approved vehicles, submits to CP.
 * Admin/DCP sees submitted proposals and records CP decision.
 */

import { useState, useEffect } from "react"
import {
  Card,
  PageHeader,
  Badge,
  Table,
  Button,
  Input,
  Modal,
  Alert,
} from "../shared/ui"
import type { TableColumn } from "../shared/ui"
import { apiService } from "../api/service"
import type {
  AuctionProposal,
  AuctionProposalStatus,
  CollectionRecord,
} from "../api/types"
import { useAuth } from "../contexts/AuthContext"

// ── Status badge ──────────────────────────────────────────────────────────────

const statusBadge = (s: AuctionProposalStatus) => {
  const variant =
    s === "cp_approved"
      ? "success"
      : s === "cp_rejected"
        ? "danger"
        : s === "returned_for_correction"
          ? "warning"
          : "default"
  return <Badge variant={variant}>{s.replace(/_/g, " ")}</Badge>
}

// ── New Proposal Modal ────────────────────────────────────────────────────────

interface NewProposalModalProps {
  onClose: () => void
  onCreated: (p: AuctionProposal) => void
}

const NewProposalModal = ({ onClose, onCreated }: NewProposalModalProps) => {
  const [form, setForm] = useState({
    proposedAuctionDate: "",
    proposedVenue: "",
    notes: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async () => {
    setLoading(true)
    setError("")
    try {
      const p = await apiService.createAuctionProposal({
        proposedAuctionDate: form.proposedAuctionDate ? new Date(form.proposedAuctionDate).toISOString() : undefined,
        proposedVenue: form.proposedVenue || undefined,
        notes: form.notes || undefined,
      })
      onCreated(p)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create proposal")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="New Auction Proposal">
      <div className="space-y-4 w-full max-w-sm">
        {error && <Alert type="danger">{error}</Alert>}
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Proposed Auction Date</label>
          <Input
            id="proposedAuctionDate"
            type="date"
            value={form.proposedAuctionDate}
            onChange={(e) => setForm((p) => ({ ...p, proposedAuctionDate: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Proposed Venue</label>
          <Input
            id="proposedVenue"
            placeholder="e.g. Police Headquarters Grounds"
            value={form.proposedVenue}
            onChange={(e) => setForm((p) => ({ ...p, proposedVenue: e.target.value }))}
          />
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
          <Button variant="primary" loading={loading} onClick={submit}>Create</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Add Vehicle Modal ─────────────────────────────────────────────────────────

interface AddVehicleModalProps {
  proposalId: string
  onClose: () => void
  onAdded: () => void
}

const AddVehicleModal = ({ proposalId, onClose, onAdded }: AddVehicleModalProps) => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [selectedId, setSelectedId] = useState("")
  const [reservePrice, setReservePrice] = useState("")

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const all = await apiService.getCollectionRecords()
        setRecords(all.data.filter((r) => r.status === "rto_inspected"))
      } catch {
        setError("Failed to load vehicles")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const submit = async () => {
    if (!selectedId || !reservePrice) {
      setError("Select a vehicle and enter a reserve price.")
      return
    }
    const price = Number(reservePrice)
    if (isNaN(price) || price <= 0) {
      setError("Reserve price must be a positive number.")
      return
    }
    setSubmitting(true)
    setError("")
    try {
      await apiService.addVehicleToProposal(proposalId, selectedId, price)
      onAdded()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add vehicle")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Add Vehicle to Proposal">
      <div className="space-y-4 w-full max-w-md">
        {error && <Alert type="danger">{error}</Alert>}
        {loading ? (
          <div className="text-center text-slate-400 text-sm py-4">Loading eligible vehicles…</div>
        ) : records.length === 0 ? (
          <div className="text-center text-slate-400 text-sm py-4">
            No vehicles in <em>rto_inspected</em> status. Ensure RTO certificate is issued first.
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-1 border border-slate-200 rounded p-2">
            {records.map((r) => (
              <label
                key={r.id}
                className={`flex items-start gap-2 p-2 rounded cursor-pointer hover:bg-slate-50 ${selectedId === r.id ? "bg-blue-50 ring-1 ring-blue-200" : ""}`}
              >
                <input
                  type="radio"
                  name="record"
                  value={r.id}
                  checked={selectedId === r.id}
                  onChange={() => setSelectedId(r.id)}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <div className="font-semibold">{r.collectionNumber}</div>
                  <div className="text-slate-500">{r.storageLocation}</div>
                </div>
              </label>
            ))}
          </div>
        )}
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Reserve Price (₹) *</label>
          <Input
            id="reservePrice"
            placeholder="e.g. 50000"
            value={reservePrice}
            onChange={(e) => setReservePrice(e.target.value)}
          />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={submitting} disabled={!selectedId} onClick={submit}>
            Add Vehicle
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── CP Decision Modal ─────────────────────────────────────────────────────────

interface CPDecisionModalProps {
  proposal: AuctionProposal
  onClose: () => void
  onDecision: () => void
}

const CPDecisionModal = ({ proposal, onClose, onDecision }: CPDecisionModalProps) => {
  const [form, setForm] = useState({
    status: "cp_approved" as "cp_approved" | "cp_rejected" | "returned_for_correction",
    cpOrderNumber: "",
    cpDecisionBy: "",
    rejectionReason: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async () => {
    if (!form.cpDecisionBy) {
      setError("Decision by field is required.")
      return
    }
    setLoading(true)
    setError("")
    try {
      await apiService.updateAuctionProposalStatus(proposal.id, {
        status: form.status,
        cpDecisionBy: form.cpDecisionBy,
        cpOrderNumber: form.cpOrderNumber || undefined,
        rejectionReason: form.rejectionReason || undefined,
      })
      onDecision()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to record decision")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`CP Decision — ${proposal.proposalNumber}`}>
      <div className="space-y-4 w-full max-w-sm">
        {error && <Alert type="danger">{error}</Alert>}
        <div className="rounded border border-slate-100 p-3 text-xs text-slate-500 space-y-1">
          <p>Proposal: <strong>{proposal.proposalNumber}</strong></p>
          {proposal.proposedAuctionDate && (
            <p>Proposed date: {new Date(proposal.proposedAuctionDate).toLocaleDateString("en-IN")}</p>
          )}
          {proposal.proposedVenue && <p>Venue: {proposal.proposedVenue}</p>}
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Decision *</label>
          <div className="flex gap-2">
            {(["cp_approved", "cp_rejected", "returned_for_correction"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setForm((p) => ({ ...p, status: s }))}
                className={`flex-1 text-xs py-1.5 px-2 rounded border transition-colors ${
                  form.status === s
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-600 border-slate-200 hover:border-blue-300"
                }`}
              >
                {s.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Decided By *</label>
          <Input
            id="cpDecisionBy"
            placeholder="CP / Officer name"
            value={form.cpDecisionBy}
            onChange={(e) => setForm((p) => ({ ...p, cpDecisionBy: e.target.value }))}
          />
        </div>
        {form.status === "cp_approved" && (
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">CP Order Number</label>
            <Input
              id="cpOrderNumber"
              placeholder="Order/file ref."
              value={form.cpOrderNumber}
              onChange={(e) => setForm((p) => ({ ...p, cpOrderNumber: e.target.value }))}
            />
          </div>
        )}
        {(form.status === "cp_rejected" || form.status === "returned_for_correction") && (
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Reason</label>
            <Input
              id="rejectionReason"
              placeholder="Reason for rejection / correction…"
              value={form.rejectionReason}
              onChange={(e) => setForm((p) => ({ ...p, rejectionReason: e.target.value }))}
            />
          </div>
        )}
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={loading} disabled={!form.cpDecisionBy} onClick={submit}>
            Record Decision
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Proposal Detail Panel ─────────────────────────────────────────────────────

interface ProposalDetailProps {
  proposal: AuctionProposal
  canEdit: boolean
  canDecide: boolean
  onRefresh: () => void
}

const ProposalDetail = ({ proposal, canEdit, canDecide, onRefresh }: ProposalDetailProps) => {
  const [addOpen, setAddOpen] = useState(false)
  const [decideOpen, setDecideOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const submitToCP = async () => {
    setSubmitting(true)
    setError("")
    try {
      await apiService.updateAuctionProposalStatus(proposal.id, { status: "submitted_to_cp" })
      onRefresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card padding="md" className="mt-4">
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="font-semibold text-sm">{proposal.proposalNumber}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            Status: {statusBadge(proposal.status)}
            {proposal.proposedAuctionDate && (
              <span className="ml-2">· {new Date(proposal.proposedAuctionDate).toLocaleDateString("en-IN")}</span>
            )}
          </div>
          {proposal.proposedVenue && (
            <div className="text-xs text-slate-400 mt-0.5">{proposal.proposedVenue}</div>
          )}
        </div>
        <div className="flex gap-2">
          {canEdit && proposal.status === "draft" && (
            <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
              + Add Vehicle
            </Button>
          )}
          {canEdit && proposal.status === "draft" && (proposal.vehicles?.length ?? 0) > 0 && (
            <Button variant="primary" size="sm" loading={submitting} onClick={submitToCP}>
              Submit to CP
            </Button>
          )}
          {canDecide && proposal.status === "submitted_to_cp" && (
            <Button variant="primary" size="sm" onClick={() => setDecideOpen(true)}>
              Record Decision
            </Button>
          )}
        </div>
      </div>

      {error && <Alert type="danger" className="mb-3">{error}</Alert>}

      {!proposal.vehicles || proposal.vehicles.length === 0 ? (
        <div className="text-center text-slate-400 text-sm py-4">No vehicles added yet.</div>
      ) : (
        <div className="space-y-1">
          {proposal.vehicles.map((v) => (
            <div key={v.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50 last:border-0">
              <span className="font-mono text-slate-700">{v.collectionRecordId.slice(0, 8)}…</span>
              <span className="text-slate-500">Reserve: ₹{Number(v.reservePrice).toLocaleString("en-IN")}</span>
              {canEdit && proposal.status === "draft" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await apiService.removeVehicleFromProposal(proposal.id, v.collectionRecordId)
                    onRefresh()
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <AddVehicleModal
          proposalId={proposal.id}
          onClose={() => setAddOpen(false)}
          onAdded={onRefresh}
        />
      )}
      {decideOpen && (
        <CPDecisionModal
          proposal={proposal}
          onClose={() => setDecideOpen(false)}
          onDecision={onRefresh}
        />
      )}
    </Card>
  )
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export const AUCAuctionProposal = () => {
  const { user } = useAuth()
  const isAdmin = user?.role === "AuctionAdmin"
  const isAuctionCell = user?.role === "AuctionAdmin" || user?.role === "AuctionIncharge"

  const [proposals, setProposals] = useState<AuctionProposal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [newOpen, setNewOpen] = useState(false)
  const [selected, setSelected] = useState<AuctionProposal | null>(null)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      setProposals(await apiService.getAuctionProposals())
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load proposals")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const refreshSelected = async () => {
    if (selected) {
      try {
        const updated = await apiService.getAuctionProposal(selected.id)
        setSelected(updated)
      } catch {
        /* ignore */
      }
    }
    load()
  }

  const columns: TableColumn<AuctionProposal>[] = [
    { key: "proposalNumber", label: "Proposal No.", sortable: true },
    {
      key: "proposedAuctionDate",
      label: "Proposed Date",
      render: (row) => row.proposedAuctionDate
        ? new Date(row.proposedAuctionDate).toLocaleDateString("en-IN")
        : <span className="text-slate-400">—</span>,
    },
    {
      key: "proposedVenue",
      label: "Venue",
      render: (row) => row.proposedVenue ?? <span className="text-slate-400">—</span>,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => statusBadge(row.status),
    },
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
        title="Auction Proposals"
        subtitle="Manage auction proposals for CP approval"
        actions={
          isAuctionCell
            ? [
                <Button key="new" variant="primary" size="sm" onClick={() => setNewOpen(true)}>
                  + New Proposal
                </Button>,
              ]
            : undefined
        }
      />

      {error && (
        <div className="mb-4">
          <Alert type="danger">{error}</Alert>
        </div>
      )}

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : proposals.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No auction proposals yet.</div>
        ) : (
          <Table columns={columns} data={proposals} />
        )}
      </Card>

      {selected && (
        <ProposalDetail
          proposal={selected}
          canEdit={isAuctionCell}
          canDecide={isAdmin}
          onRefresh={refreshSelected}
        />
      )}

      {newOpen && (
        <NewProposalModal
          onClose={() => setNewOpen(false)}
          onCreated={(p) => {
            setProposals((prev) => [p, ...prev])
            setSelected(p)
          }}
        />
      )}
    </div>
  )
}
