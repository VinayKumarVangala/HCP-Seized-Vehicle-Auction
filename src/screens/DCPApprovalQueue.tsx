/**
 * SVAMS — DCP Approval Queue (Phase 05)
 * DCP sees claims forwarded for approval and records their decision.
 * Also serves CommitteeMember who reviews committee-forwarded claims.
 */

import { useState, useEffect } from "react"
import {
  Card,
  PageHeader,
  Badge,
  Table,
  Button,
  Input,
  Select,
  Modal,
  Alert,
} from "../shared/ui"
import type { TableColumn } from "../shared/ui"
import { apiService } from "../api/service"
import type { OwnershipClaim, ClaimStatus } from "../api/types"
import { useAuth } from "../contexts/AuthContext"

// ── Shared claim badge ────────────────────────────────────────────────────────

const statusBadge = (status: ClaimStatus) => {
  const variant =
    status.includes("approved") || status === "return_authorized" || status === "vehicle_returned"
      ? "success"
      : status.includes("rejected")
        ? "danger"
        : "warning"
  return <Badge variant={variant}>{status.replace(/_/g, " ")}</Badge>
}

// ── DCP Decision Modal ────────────────────────────────────────────────────────

interface DCPModalProps {
  claim: OwnershipClaim
  onClose: () => void
  onDecision: () => void
}

const DCPModal = ({ claim, onClose, onDecision }: DCPModalProps) => {
  const [form, setForm] = useState({
    dcpApprovalStatus: "approved" as "approved" | "rejected",
    dcpApprovedBy: "",
    dcpApprovalReferenceNumber: "",
    dcpNotes: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async () => {
    setLoading(true)
    setError("")
    try {
      await apiService.recordDCPDecision(claim.id, {
        dcpApprovalStatus: form.dcpApprovalStatus,
        dcpApprovedBy: form.dcpApprovedBy,
        dcpApprovalReferenceNumber: form.dcpApprovalReferenceNumber || undefined,
        dcpNotes: form.dcpNotes || undefined,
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
    <Modal open onClose={onClose} title={`DCP Decision — ${claim.claimNumber}`}>
      <div className="space-y-4 w-full max-w-sm">
        <div className="rounded border border-slate-100 p-3 text-xs space-y-1">
          <p><span className="text-slate-500">Claimant:</span> <strong>{claim.claimantName}</strong></p>
          <p><span className="text-slate-500">Type:</span> {claim.claimType.replace("_", " ")}</p>
          <p><span className="text-slate-500">Committee:</span> {claim.committeeDecision ?? "—"} by {claim.committeeDecisionBy ?? "—"}</p>
        </div>
        {error && <Alert type="danger">{error}</Alert>}
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Decision *</label>
          <Select
            id="dcpApprovalStatus"
            value={form.dcpApprovalStatus}
            onChange={(e) => setForm((p) => ({ ...p, dcpApprovalStatus: e.target.value as "approved" | "rejected" }))}
            options={[{ value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }]}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">DCP Name *</label>
            <Input
              id="dcpApprovedBy"
              placeholder="Your name"
              value={form.dcpApprovedBy}
              onChange={(e) => setForm((p) => ({ ...p, dcpApprovedBy: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Reference No.</label>
            <Input
              id="dcpApprovalReferenceNumber"
              placeholder="Order/file ref."
              value={form.dcpApprovalReferenceNumber}
              onChange={(e) => setForm((p) => ({ ...p, dcpApprovalReferenceNumber: e.target.value }))}
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Notes</label>
          <Input
            id="dcpNotes"
            placeholder="Remarks…"
            value={form.dcpNotes}
            onChange={(e) => setForm((p) => ({ ...p, dcpNotes: e.target.value }))}
          />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={loading} disabled={!form.dcpApprovedBy} onClick={submit}>
            Record Decision
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Committee Decision Modal ──────────────────────────────────────────────────

interface CommitteeModalProps {
  claim: OwnershipClaim
  onClose: () => void
  onDecision: () => void
}

const CommitteeModal = ({ claim, onClose, onDecision }: CommitteeModalProps) => {
  const [form, setForm] = useState({
    committeeDecision: "approved" as "approved" | "rejected",
    committeeDecisionBy: "",
    committeeNotes: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async () => {
    setLoading(true)
    setError("")
    try {
      await apiService.recordCommitteeDecision(claim.id, {
        committeeDecision: form.committeeDecision,
        committeeDecisionBy: form.committeeDecisionBy,
        committeeNotes: form.committeeNotes || undefined,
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
    <Modal open onClose={onClose} title={`Committee Decision — ${claim.claimNumber}`}>
      <div className="space-y-4 w-full max-w-sm">
        <div className="rounded border border-slate-100 p-3 text-xs space-y-1">
          <p><span className="text-slate-500">Claimant:</span> <strong>{claim.claimantName}</strong></p>
          <p><span className="text-slate-500">Type:</span> {claim.claimType.replace("_", " ")}</p>
          <p><span className="text-slate-500">PS Verified:</span> {claim.psVerificationStatus ?? "—"}</p>
        </div>
        {error && <Alert type="danger">{error}</Alert>}
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Decision *</label>
          <Select
            id="committeeDecision"
            value={form.committeeDecision}
            onChange={(e) => setForm((p) => ({ ...p, committeeDecision: e.target.value as "approved" | "rejected" }))}
            options={[{ value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }]}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Decided By *</label>
          <Input
            id="committeeDecisionBy"
            placeholder="Committee member name"
            value={form.committeeDecisionBy}
            onChange={(e) => setForm((p) => ({ ...p, committeeDecisionBy: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Notes</label>
          <Input
            id="committeeNotes"
            placeholder="Committee remarks…"
            value={form.committeeNotes}
            onChange={(e) => setForm((p) => ({ ...p, committeeNotes: e.target.value }))}
          />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={loading} disabled={!form.committeeDecisionBy} onClick={submit}>
            Record Decision
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Main screen ───────────────────────────────────────────────────────────────

export const DCPApprovalQueue = () => {
  const { user } = useAuth()
  const isDCP = user?.role === "PoliceAdmin"
  const queueStatus: ClaimStatus = isDCP ? "forwarded_to_dcp" : "forwarded_to_committee"

  const [claims, setClaims] = useState<OwnershipClaim[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<OwnershipClaim | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      setClaims(await apiService.getOwnershipClaims({ status: queueStatus }))
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [queueStatus])

  const columns: TableColumn<OwnershipClaim>[] = [
    { key: "claimNumber", label: "Claim No.", sortable: true },
    {
      key: "claimantName",
      label: "Claimant",
      render: (row) => (
        <div>
          <div className="font-medium text-xs">{row.claimantName}</div>
          <div className="text-slate-400 text-xs">{row.claimType.replace("_", " ")}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => statusBadge(row.status),
    },
    {
      key: "filedAt",
      label: "Filed",
      render: (row) => new Date(row.filedAt).toLocaleDateString("en-IN"),
    },
    {
      key: "actions",
      label: "",
      render: (row) => (
        <Button variant="primary" size="sm" onClick={() => setSelected(row)}>
          Decide
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title={isDCP ? "DCP Approval Queue" : "Committee Review Queue"}
        subtitle={
          isDCP
            ? "Claims forwarded by Legal/SHO for DCP final approval"
            : "Claims forwarded by PS for committee review"
        }
      />

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : claims.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            Queue is empty.
          </div>
        ) : (
          <Table columns={columns} data={claims} />
        )}
      </Card>

      {selected && isDCP && (
        <DCPModal
          claim={selected}
          onClose={() => setSelected(null)}
          onDecision={load}
        />
      )}

      {selected && !isDCP && (
        <CommitteeModal
          claim={selected}
          onClose={() => setSelected(null)}
          onDecision={load}
        />
      )}
    </div>
  )
}
