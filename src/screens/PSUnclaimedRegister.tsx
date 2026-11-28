/**
 * SVAMS — Unclaimed Register (Phase 04)
 * Shows collection records that have completed the 3-notice sequence with no
 * blocking owner response. Officers can classify them as unclaimed here.
 */

import { useState, useEffect } from "react"
import {
  Card,
  PageHeader,
  Badge,
  Table,
  Button,
  Modal,
  Input,
  Alert,
} from "../shared/ui"
import type { TableColumn } from "../shared/ui"
import { apiService } from "../api/service"
import type { CollectionRecord, UnclaimedClassification } from "../api/types"

// ── Helpers ───────────────────────────────────────────────────────────────────

const statusBadge = (status: string) => {
  const map: Record<string, { variant: "success" | "warning" | "danger" | "default"; label: string }> = {
    notice_3_sent: { variant: "warning", label: "Notices Complete" },
    notices_complete: { variant: "warning", label: "Notices Complete" },
    unclaimed: { variant: "success", label: "Unclaimed" },
    claim_period_active: { variant: "danger", label: "Claim Active" },
    tgpau_cleared: { variant: "default", label: "TGPAU Cleared" },
  }
  const entry = map[status]
  if (!entry) return <Badge variant="default">{status.replace(/_/g, " ")}</Badge>
  return <Badge variant={entry.variant}>{entry.label}</Badge>
}

// ── Main screen ───────────────────────────────────────────────────────────────

export const PSUnclaimedRegister = () => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [classifications, setClassifications] = useState<UnclaimedClassification[]>([])
  const [loading, setLoading] = useState(true)
  const [classifying, setClassifying] = useState<CollectionRecord | null>(null)
  const [form, setForm] = useState({
    classificationDate: new Date().toISOString().slice(0, 10),
    eligibilityCheckNotes: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [revoking, setRevoking] = useState<UnclaimedClassification | null>(null)
  const [revokeReason, setRevokeReason] = useState("")

  const load = async () => {
    setLoading(true)
    try {
      const [recs, cls] = await Promise.all([
        apiService.getCollectionRecords({ limit: 100 }),
        apiService.getUnclaimedClassifications(),
      ])
      // Show records that have reached notice completion or are already unclaimed
      const eligible = recs.data.filter((r) =>
        ["notice_3_sent", "notices_complete", "unclaimed", "claim_period_active"].includes(r.status),
      )
      setRecords(eligible)
      setClassifications(cls)
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const getClassification = (recordId: string) =>
    classifications.find((c) => c.collectionRecordId === recordId && c.status === "classified")

  const handleClassify = async () => {
    if (!classifying) return
    setSubmitting(true)
    setError("")
    try {
      await apiService.createUnclaimedClassification({
        collectionRecordId: classifying.id,
        classificationDate: form.classificationDate,
        eligibilityCheckNotes: form.eligibilityCheckNotes || undefined,
      })
      setClassifying(null)
      load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to classify")
    } finally {
      setSubmitting(false)
    }
  }

  const handleRevoke = async () => {
    if (!revoking) return
    setSubmitting(true)
    setError("")
    try {
      await apiService.revokeUnclaimedClassification(revoking.id, revokeReason)
      setRevoking(null)
      setRevokeReason("")
      load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to revoke")
    } finally {
      setSubmitting(false)
    }
  }

  const columns: TableColumn<CollectionRecord>[] = [
    { key: "collectionNumber", label: "Collection No.", sortable: true },
    {
      key: "vehicle",
      label: "Vehicle / Reg",
      render: (row) => (
        <div>
          <div className="font-medium text-xs">{row.vehicle?.registrationNumber ?? "—"}</div>
          <div className="text-slate-400 text-xs">
            {row.vehicle?.make} {row.vehicle?.model}
          </div>
        </div>
      ),
    },
    { key: "sourceDepartment", label: "Department" },
    {
      key: "status",
      label: "Record Status",
      render: (row) => statusBadge(row.status),
    },
    {
      key: "classification",
      label: "Classification",
      render: (row) => {
        const cls = getClassification(row.id)
        if (cls) {
          return (
            <div className="flex items-center gap-2">
              <Badge variant="success">Unclaimed</Badge>
              <span className="text-xs text-slate-400">
                {new Date(cls.classificationDate).toLocaleDateString("en-IN")}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setRevoking(cls); setRevokeReason("") }}
              >
                Revoke
              </Button>
            </div>
          )
        }
        if (row.status === "claim_period_active") {
          return <Badge variant="danger">Claim Active</Badge>
        }
        return (
          <Button
            variant="primary"
            size="sm"
            onClick={() => { setClassifying(row); setForm({ classificationDate: new Date().toISOString().slice(0, 10), eligibilityCheckNotes: "" }) }}
            disabled={row.status === "unclaimed"}
          >
            Classify Unclaimed
          </Button>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Unclaimed Register"
        subtitle="Vehicles that have completed 3 notices without an owner claim"
      />

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading…</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No vehicles ready for unclaimed classification. Vehicles appear here after all 3 notices are issued.
          </div>
        ) : (
          <Table columns={columns} data={records} />
        )}
      </Card>

      {/* Classify modal */}
      <Modal open={!!classifying} onClose={() => setClassifying(null)} title="Classify as Unclaimed">
        <div className="space-y-4 w-full max-w-sm">
          <p className="text-sm text-slate-600">
            Confirm that{" "}
            <strong>{classifying?.vehicle?.registrationNumber ?? classifying?.collectionNumber}</strong>{" "}
            is unclaimed. This will advance the record to the proclamation queue.
          </p>
          {error && <Alert type="danger">{error}</Alert>}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Classification Date *</label>
            <Input
              id="classificationDate"
              type="date"
              value={form.classificationDate}
              onChange={(e) => setForm((p) => ({ ...p, classificationDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Eligibility Notes</label>
            <Input
              id="eligibilityCheckNotes"
              placeholder="Optional observations…"
              value={form.eligibilityCheckNotes}
              onChange={(e) => setForm((p) => ({ ...p, eligibilityCheckNotes: e.target.value }))}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setClassifying(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={handleClassify}
              loading={submitting}
              disabled={!form.classificationDate}
            >
              Confirm
            </Button>
          </div>
        </div>
      </Modal>

      {/* Revoke modal */}
      <Modal open={!!revoking} onClose={() => setRevoking(null)} title="Revoke Classification">
        <div className="space-y-4 w-full max-w-sm">
          <Alert type="warning">
            Revoking this classification will remove the vehicle from the proclamation queue.
          </Alert>
          {error && <Alert type="danger">{error}</Alert>}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Reason *</label>
            <Input
              id="revokeReason"
              placeholder="Reason for revocation…"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setRevoking(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={handleRevoke}
              loading={submitting}
              disabled={!revokeReason}
            >
              Revoke
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
