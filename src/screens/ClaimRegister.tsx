/**
 * SVAMS — Claim Register (Phase 05)
 * PS/SHO/Legal can file and manage ownership claims through the full workflow:
 * filed → PS verify → committee → DCP → return authorization → handover.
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
import type { OwnershipClaim, ClaimStatus, ClaimType } from "../api/types"

// ── Helpers ───────────────────────────────────────────────────────────────────

const CLAIM_STATUS_LABEL: Record<ClaimStatus, string> = {
  filed: "Filed",
  documents_pending: "Docs Pending",
  ps_verified: "PS Verified",
  ps_rejected: "PS Rejected",
  forwarded_to_committee: "→ Committee",
  committee_approved: "Committee ✓",
  committee_rejected: "Committee ✗",
  forwarded_to_dcp: "→ DCP",
  dcp_approved: "DCP ✓",
  dcp_rejected: "DCP ✗",
  return_authorized: "Return Auth.",
  vehicle_returned: "Returned",
  closed: "Closed",
}

const CLAIM_STATUS_VARIANT: Record<ClaimStatus, "default" | "warning" | "success" | "danger"> = {
  filed: "default",
  documents_pending: "warning",
  ps_verified: "success",
  ps_rejected: "danger",
  forwarded_to_committee: "warning",
  committee_approved: "success",
  committee_rejected: "danger",
  forwarded_to_dcp: "warning",
  dcp_approved: "success",
  dcp_rejected: "danger",
  return_authorized: "success",
  vehicle_returned: "success",
  closed: "default",
}

const CLAIM_TYPE_OPTIONS: { value: ClaimType; label: string }[] = [
  { value: "owner", label: "Owner" },
  { value: "legal_heir", label: "Legal Heir" },
  { value: "financier", label: "Financier / Hypothecation" },
  { value: "insurance", label: "Insurance Company" },
  { value: "other", label: "Other" },
]

const ID_TYPE_OPTIONS = [
  { value: "aadhaar", label: "Aadhaar" },
  { value: "pan", label: "PAN Card" },
  { value: "passport", label: "Passport" },
  { value: "driving_licence", label: "Driving Licence" },
  { value: "voter_id", label: "Voter ID" },
]

// ── Workflow step buttons ─────────────────────────────────────────────────────

interface WorkflowProps {
  claim: OwnershipClaim
  onRefresh: () => void
}

const WorkflowActions = ({ claim, onRefresh }: WorkflowProps) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [modal, setModal] = useState<string>("")
  const [form, setForm] = useState({
    psVerificationStatus: "approved" as "approved" | "rejected",
    psVerificationNotes: "",
    committeeDecision: "approved" as "approved" | "rejected",
    committeeDecisionBy: "",
    committeeNotes: "",
    dcpApprovalStatus: "approved" as "approved" | "rejected",
    dcpApprovedBy: "",
    dcpApprovalReferenceNumber: "",
    dcpNotes: "",
    vehicleHandoverDate: new Date().toISOString().slice(0, 10),
    handoverAcknowledgmentRef: "",
  })

  const act = async (fn: () => Promise<unknown>) => {
    setLoading(true)
    setError("")
    try {
      await fn()
      setModal("")
      onRefresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed")
    } finally {
      setLoading(false)
    }
  }

  const steps: { status: ClaimStatus; label: string; action: () => void }[] = [
    {
      status: "filed",
      label: "PS Verify",
      action: () => setModal("ps-verify"),
    },
    {
      status: "ps_verified",
      label: "→ Committee",
      action: () => act(() => apiService.forwardToCommittee(claim.id)),
    },
    {
      status: "forwarded_to_committee",
      label: "Record Committee Decision",
      action: () => setModal("committee"),
    },
    {
      status: "committee_approved",
      label: "→ DCP",
      action: () => act(() => apiService.forwardToDCP(claim.id)),
    },
    {
      status: "forwarded_to_dcp",
      label: "Record DCP Decision",
      action: () => setModal("dcp"),
    },
    {
      status: "dcp_approved",
      label: "Authorize Return",
      action: () => act(() => apiService.authorizeReturn(claim.id)),
    },
    {
      status: "return_authorized",
      label: "Record Handover",
      action: () => setModal("handover"),
    },
  ]

  const currentStep = steps.find((s) => s.status === claim.status)

  return (
    <div className="space-y-3">
      {error && <Alert type="danger">{error}</Alert>}

      {currentStep && (
        <Button variant="primary" size="sm" onClick={currentStep.action} loading={loading && modal === ""}>
          {currentStep.label}
        </Button>
      )}

      {/* PS Verify Modal */}
      <Modal open={modal === "ps-verify"} onClose={() => setModal("")} title="PS Verification">
        <div className="space-y-4 w-full max-w-sm">
          {error && <Alert type="danger">{error}</Alert>}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Decision *</label>
            <Select
              id="psVerificationStatus"
              value={form.psVerificationStatus}
              onChange={(e) => setForm((p) => ({ ...p, psVerificationStatus: e.target.value as "approved" | "rejected" }))}
              options={[{ value: "approved", label: "Approve" }, { value: "rejected", label: "Reject" }]}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Notes</label>
            <Input
              id="psVerificationNotes"
              placeholder="Verification notes…"
              value={form.psVerificationNotes}
              onChange={(e) => setForm((p) => ({ ...p, psVerificationNotes: e.target.value }))}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setModal("")}>Cancel</Button>
            <Button variant="primary" loading={loading} onClick={() => act(() => apiService.psVerifyClaim(claim.id, {
              psVerificationStatus: form.psVerificationStatus,
              psVerificationNotes: form.psVerificationNotes || undefined,
            }))}>
              Submit
            </Button>
          </div>
        </div>
      </Modal>

      {/* Committee Decision Modal */}
      <Modal open={modal === "committee"} onClose={() => setModal("")} title="Committee Decision">
        <div className="space-y-4 w-full max-w-sm">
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
              placeholder="Committee observations…"
              value={form.committeeNotes}
              onChange={(e) => setForm((p) => ({ ...p, committeeNotes: e.target.value }))}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setModal("")}>Cancel</Button>
            <Button variant="primary" loading={loading} disabled={!form.committeeDecisionBy} onClick={() => act(() => apiService.recordCommitteeDecision(claim.id, {
              committeeDecision: form.committeeDecision,
              committeeDecisionBy: form.committeeDecisionBy,
              committeeNotes: form.committeeNotes || undefined,
            }))}>
              Record
            </Button>
          </div>
        </div>
      </Modal>

      {/* DCP Decision Modal */}
      <Modal open={modal === "dcp"} onClose={() => setModal("")} title="DCP Decision">
        <div className="space-y-4 w-full max-w-sm">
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
                placeholder="DCP name"
                value={form.dcpApprovedBy}
                onChange={(e) => setForm((p) => ({ ...p, dcpApprovedBy: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Reference No.</label>
              <Input
                id="dcpApprovalReferenceNumber"
                placeholder="Approval ref."
                value={form.dcpApprovalReferenceNumber}
                onChange={(e) => setForm((p) => ({ ...p, dcpApprovalReferenceNumber: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Notes</label>
            <Input
              id="dcpNotes"
              placeholder="DCP observations…"
              value={form.dcpNotes}
              onChange={(e) => setForm((p) => ({ ...p, dcpNotes: e.target.value }))}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setModal("")}>Cancel</Button>
            <Button variant="primary" loading={loading} disabled={!form.dcpApprovedBy} onClick={() => act(() => apiService.recordDCPDecision(claim.id, {
              dcpApprovalStatus: form.dcpApprovalStatus,
              dcpApprovedBy: form.dcpApprovedBy,
              dcpApprovalReferenceNumber: form.dcpApprovalReferenceNumber || undefined,
              dcpNotes: form.dcpNotes || undefined,
            }))}>
              Record
            </Button>
          </div>
        </div>
      </Modal>

      {/* Handover Modal */}
      <Modal open={modal === "handover"} onClose={() => setModal("")} title="Record Vehicle Handover">
        <div className="space-y-4 w-full max-w-sm">
          {error && <Alert type="danger">{error}</Alert>}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Handover Date *</label>
            <Input
              id="vehicleHandoverDate"
              type="date"
              value={form.vehicleHandoverDate}
              onChange={(e) => setForm((p) => ({ ...p, vehicleHandoverDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Acknowledgment Ref. *</label>
            <Input
              id="handoverAcknowledgmentRef"
              placeholder="Acknowledgment reference"
              value={form.handoverAcknowledgmentRef}
              onChange={(e) => setForm((p) => ({ ...p, handoverAcknowledgmentRef: e.target.value }))}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setModal("")}>Cancel</Button>
            <Button
              variant="primary"
              loading={loading}
              disabled={!form.vehicleHandoverDate || !form.handoverAcknowledgmentRef}
              onClick={() => act(() => apiService.recordHandover(claim.id, {
                vehicleHandoverDate: form.vehicleHandoverDate,
                handoverAcknowledgmentRef: form.handoverAcknowledgmentRef,
              }))}
            >
              Confirm Handover
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ── Claim Detail Panel ────────────────────────────────────────────────────────

interface ClaimDetailProps {
  claim: OwnershipClaim
  onRefresh: () => void
  onClose: () => void
}

const ClaimDetailPanel = ({ claim, onRefresh, onClose }: ClaimDetailProps) => (
  <Card padding="md" className="mt-4">
    <div className="flex items-start justify-between mb-4">
      <div>
        <h3 className="text-sm font-bold text-slate-900">{claim.claimNumber}</h3>
        <p className="text-xs text-slate-500">
          {claim.claimType.replace("_", " ")} · {claim.claimantName}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={CLAIM_STATUS_VARIANT[claim.status]}>{CLAIM_STATUS_LABEL[claim.status]}</Badge>
        <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Claimant details */}
      <div className="space-y-2 text-xs">
        <p className="font-semibold text-slate-500 uppercase tracking-wide text-xs">Claimant</p>
        <div className="rounded border border-slate-100 p-3 space-y-1">
          <p><span className="text-slate-500">Name:</span> <span className="font-medium">{claim.claimantName}</span></p>
          <p><span className="text-slate-500">Phone:</span> {claim.claimantPhone}</p>
          <p><span className="text-slate-500">ID:</span> {claim.claimantIdType} — {claim.claimantIdNumber}</p>
          <p><span className="text-slate-500">Address:</span> {claim.claimantAddress}</p>
          <p className="text-slate-600 italic">"{claim.claimDescription}"</p>
        </div>

        {/* Workflow history */}
        <p className="font-semibold text-slate-500 uppercase tracking-wide text-xs mt-3">Workflow History</p>
        <div className="space-y-1">
          <p className="text-slate-600">Filed: {new Date(claim.filedAt).toLocaleDateString("en-IN")}</p>
          {claim.psVerifiedAt && (
            <p className="text-slate-600">
              PS {claim.psVerificationStatus}: {new Date(claim.psVerifiedAt).toLocaleDateString("en-IN")}
              {claim.psVerificationNotes && <span className="italic"> — {claim.psVerificationNotes}</span>}
            </p>
          )}
          {claim.committeeDecisionDate && (
            <p className="text-slate-600">
              Committee {claim.committeeDecision} by {claim.committeeDecisionBy}
            </p>
          )}
          {claim.dcpApprovedAt && (
            <p className="text-slate-600">
              DCP {claim.dcpApprovalStatus} by {claim.dcpApprovedBy}
              {claim.dcpApprovalReferenceNumber && <span> (Ref: {claim.dcpApprovalReferenceNumber})</span>}
            </p>
          )}
          {claim.returnAuthorizationNumber && (
            <p className="text-slate-600 font-medium">
              Return Auth: {claim.returnAuthorizationNumber}
            </p>
          )}
          {claim.vehicleHandoverDate && (
            <p className="text-green-700 font-medium">
              Handed over: {new Date(claim.vehicleHandoverDate).toLocaleDateString("en-IN")} · {claim.handoverAcknowledgmentRef}
            </p>
          )}
        </div>
      </div>

      {/* Next action */}
      <div>
        <p className="font-semibold text-slate-500 uppercase tracking-wide text-xs mb-2">Next Action</p>
        <WorkflowActions claim={claim} onRefresh={onRefresh} />
      </div>
    </div>
  </Card>
)

// ── File Claim Modal ──────────────────────────────────────────────────────────

interface FileClaimModalProps {
  open: boolean
  onClose: () => void
  onFiled: () => void
}

const FileClaimModal = ({ open, onClose, onFiled }: FileClaimModalProps) => {
  const EMPTY = {
    collectionRecordId: "",
    claimType: "owner" as ClaimType,
    claimantName: "",
    claimantAddress: "",
    claimantPhone: "",
    claimantIdType: "aadhaar",
    claimantIdNumber: "",
    claimDescription: "",
    filedAt: new Date().toISOString().slice(0, 10),
  }
  const [form, setForm] = useState(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async () => {
    setSubmitting(true)
    setError("")
    try {
      await apiService.fileOwnershipClaim({ ...form })
      setForm(EMPTY)
      onFiled()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to file claim")
    } finally {
      setSubmitting(false)
    }
  }

  const valid = form.collectionRecordId && form.claimantName && form.claimantPhone &&
    form.claimantIdNumber && form.claimDescription && form.filedAt

  return (
    <Modal open={open} onClose={onClose} title="File Ownership Claim">
      <div className="space-y-3 w-full max-w-lg">
        {error && <Alert type="danger">{error}</Alert>}
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Collection Record ID *</label>
          <Input
            id="collectionRecordId"
            placeholder="UUID of the collection record"
            value={form.collectionRecordId}
            onChange={(e) => setForm((p) => ({ ...p, collectionRecordId: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Claim Type *</label>
            <Select
              id="claimType"
              value={form.claimType}
              onChange={(e) => setForm((p) => ({ ...p, claimType: e.target.value as ClaimType }))}
              options={CLAIM_TYPE_OPTIONS}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Filed Date *</label>
            <Input
              id="filedAt"
              type="date"
              value={form.filedAt}
              onChange={(e) => setForm((p) => ({ ...p, filedAt: e.target.value }))}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Claimant Name *</label>
            <Input
              id="claimantName"
              value={form.claimantName}
              onChange={(e) => setForm((p) => ({ ...p, claimantName: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Phone *</label>
            <Input
              id="claimantPhone"
              value={form.claimantPhone}
              onChange={(e) => setForm((p) => ({ ...p, claimantPhone: e.target.value }))}
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Address *</label>
          <Input
            id="claimantAddress"
            value={form.claimantAddress}
            onChange={(e) => setForm((p) => ({ ...p, claimantAddress: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">ID Type *</label>
            <Select
              id="claimantIdType"
              value={form.claimantIdType}
              onChange={(e) => setForm((p) => ({ ...p, claimantIdType: e.target.value }))}
              options={ID_TYPE_OPTIONS}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">ID Number *</label>
            <Input
              id="claimantIdNumber"
              value={form.claimantIdNumber}
              onChange={(e) => setForm((p) => ({ ...p, claimantIdNumber: e.target.value }))}
            />
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Claim Description *</label>
          <Input
            id="claimDescription"
            placeholder="Basis for the claim…"
            value={form.claimDescription}
            onChange={(e) => setForm((p) => ({ ...p, claimDescription: e.target.value }))}
          />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={submitting} disabled={!valid} onClick={handleSubmit}>
            File Claim
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Main screen ───────────────────────────────────────────────────────────────

export const ClaimRegister = () => {
  const [claims, setClaims] = useState<OwnershipClaim[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string>("")
  const [filing, setFiling] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      setClaims(await apiService.getOwnershipClaims())
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const sel = claims.find((c) => c.id === selected)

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
      render: (row) => (
        <Badge variant={CLAIM_STATUS_VARIANT[row.status]}>{CLAIM_STATUS_LABEL[row.status]}</Badge>
      ),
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
        <Button variant="ghost" size="sm" onClick={() => setSelected(row.id)}>
          View
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Claim Register"
        subtitle="Ownership claims filed during the proclamation claim period"
        actions={[
          <Button key="file" variant="primary" onClick={() => setFiling(true)}>
            File Claim
          </Button>,
        ]}
      />

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : claims.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No claims filed. Claims are recorded during the proclamation claim period.
          </div>
        ) : (
          <Table columns={columns} data={claims} />
        )}
      </Card>

      {sel && (
        <ClaimDetailPanel
          claim={sel}
          onRefresh={load}
          onClose={() => setSelected("")}
        />
      )}

      <FileClaimModal
        open={filing}
        onClose={() => setFiling(false)}
        onFiled={load}
      />
    </div>
  )
}
