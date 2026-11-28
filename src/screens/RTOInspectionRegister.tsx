/**
 * SVAMS — RTO Inspection Register (Phase 06)
 * RTOInspector records inspection results; AuctionCell/SHO can view.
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
import type { RTOInspection, RTOClassification, CollectionRecord } from "../api/types"
import { useAuth } from "../contexts/AuthContext"

// ── Classification badge ──────────────────────────────────────────────────────

const classBadge = (c: RTOClassification) => (
  <Badge variant={c === "roadworthy" ? "success" : "danger"}>
    {c === "roadworthy" ? "Roadworthy" : "Scrap"}
  </Badge>
)

// ── Record Inspection Modal ───────────────────────────────────────────────────

interface RecordInspectionModalProps {
  onClose: () => void
  onRecorded: () => void
}

const RecordInspectionModal = ({ onClose, onRecorded }: RecordInspectionModalProps) => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const [form, setForm] = useState({
    collectionRecordId: "",
    inspectionDate: new Date().toISOString().slice(0, 10),
    inspectorName: "",
    inspectorDesignation: "",
    inspectionFindings: "",
    classification: "roadworthy" as RTOClassification,
    certificateNumber: "",
    certificateDate: "",
  })

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        const all = await apiService.getCollectionRecords()
        setRecords(all.data.filter((r) => r.status === "rto_pending"))
      } catch {
        setError("Failed to load vehicles")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const submit = async () => {
    if (!form.collectionRecordId || !form.inspectorName || !form.inspectionFindings) {
      setError("Please fill all required fields.")
      return
    }
    setSubmitting(true)
    setError("")
    try {
      await apiService.createRTOInspection({
        collectionRecordId: form.collectionRecordId,
        inspectionDate: new Date(form.inspectionDate).toISOString(),
        inspectorName: form.inspectorName,
        inspectorDesignation: form.inspectorDesignation || undefined,
        inspectionFindings: form.inspectionFindings,
        classification: form.classification,
        certificateNumber: form.certificateNumber || undefined,
        certificateDate: form.certificateDate ? new Date(form.certificateDate).toISOString() : undefined,
      })
      onRecorded()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to record inspection")
    } finally {
      setSubmitting(false)
    }
  }

  const isRoadworthy = form.classification === "roadworthy"

  return (
    <Modal open onClose={onClose} title="Record RTO Inspection">
      <div className="space-y-4 w-full max-w-md">
        {error && <Alert type="danger">{error}</Alert>}

        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Vehicle *</label>
          {loading ? (
            <div className="text-xs text-slate-400">Loading vehicles…</div>
          ) : (
            <Select
              id="collectionRecordId"
              value={form.collectionRecordId}
              onChange={(e) => setForm((p) => ({ ...p, collectionRecordId: e.target.value }))}
              options={[
                { value: "", label: "— Select vehicle —" },
                ...records.map((r) => ({
                  value: r.id,
                  label: r.collectionNumber,
                })),
              ]}
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Inspection Date *</label>
            <Input
              id="inspectionDate"
              type="date"
              value={form.inspectionDate}
              onChange={(e) => setForm((p) => ({ ...p, inspectionDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Classification *</label>
            <Select
              id="classification"
              value={form.classification}
              onChange={(e) => setForm((p) => ({ ...p, classification: e.target.value as RTOClassification }))}
              options={[
                { value: "roadworthy", label: "Roadworthy" },
                { value: "scrap", label: "Scrap" },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Inspector Name *</label>
            <Input
              id="inspectorName"
              placeholder="Inspector's name"
              value={form.inspectorName}
              onChange={(e) => setForm((p) => ({ ...p, inspectorName: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Designation</label>
            <Input
              id="inspectorDesignation"
              placeholder="e.g. MVI"
              value={form.inspectorDesignation}
              onChange={(e) => setForm((p) => ({ ...p, inspectorDesignation: e.target.value }))}
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Inspection Findings *</label>
          <Input
            id="inspectionFindings"
            placeholder="Technical condition and observations…"
            value={form.inspectionFindings}
            onChange={(e) => setForm((p) => ({ ...p, inspectionFindings: e.target.value }))}
          />
        </div>

        {isRoadworthy && (
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Certificate No.</label>
              <Input
                id="certificateNumber"
                placeholder="RWC number"
                value={form.certificateNumber}
                onChange={(e) => setForm((p) => ({ ...p, certificateNumber: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Certificate Date</label>
              <Input
                id="certificateDate"
                type="date"
                value={form.certificateDate}
                onChange={(e) => setForm((p) => ({ ...p, certificateDate: e.target.value }))}
              />
            </div>
          </div>
        )}

        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={submitting} onClick={submit}>
            Record Inspection
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Issue Certificate Modal ───────────────────────────────────────────────────

interface IssueCertModalProps {
  inspection: RTOInspection
  onClose: () => void
  onIssued: () => void
}

const IssueCertModal = ({ inspection, onClose, onIssued }: IssueCertModalProps) => {
  const [form, setForm] = useState({
    certificateNumber: "",
    certificateDate: new Date().toISOString().slice(0, 10),
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const submit = async () => {
    if (!form.certificateNumber || !form.certificateDate) {
      setError("All fields are required.")
      return
    }
    setLoading(true)
    setError("")
    try {
      await apiService.issueRTOCertificate(inspection.id, {
        certificateNumber: form.certificateNumber,
        certificateDate: new Date(form.certificateDate).toISOString(),
      })
      onIssued()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to issue certificate")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Issue Roadworthy Certificate">
      <div className="space-y-4 w-full max-w-sm">
        {error && <Alert type="danger">{error}</Alert>}
        <div className="rounded border border-slate-100 p-3 text-xs text-slate-500">
          Inspection: {inspection.id.slice(0, 8)}… · {inspection.inspectorName}
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Certificate Number *</label>
          <Input
            id="certificateNumber"
            placeholder="RWC-YYYY-NNNN"
            value={form.certificateNumber}
            onChange={(e) => setForm((p) => ({ ...p, certificateNumber: e.target.value }))}
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Certificate Date *</label>
          <Input
            id="certificateDate"
            type="date"
            value={form.certificateDate}
            onChange={(e) => setForm((p) => ({ ...p, certificateDate: e.target.value }))}
          />
        </div>
        <div className="flex justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={loading} onClick={submit}>Issue Certificate</Button>
        </div>
      </div>
    </Modal>
  )
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export const RTOInspectionRegister = () => {
  const { user } = useAuth()
  const isInspector = user?.role === "RTOInspector"

  const [inspections, setInspections] = useState<RTOInspection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [recordOpen, setRecordOpen] = useState(false)
  const [certTarget, setCertTarget] = useState<RTOInspection | null>(null)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      setInspections(await apiService.getRTOInspections())
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load inspections")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const statusBadge = (s: RTOInspection["status"]) => {
    if (s === "certificate_issued") return <Badge variant="success">Certificate Issued</Badge>
    if (s === "inspected") return <Badge variant="warning">Awaiting Certificate</Badge>
    return <Badge variant="default">Pending</Badge>
  }

  const columns: TableColumn<RTOInspection>[] = [
    {
      key: "collectionRecordId",
      label: "Vehicle Record",
      render: (row) => <span className="font-mono text-xs">{row.collectionRecordId.slice(0, 8)}…</span>,
    },
    {
      key: "inspectionDate",
      label: "Date",
      render: (row) => new Date(row.inspectionDate).toLocaleDateString("en-IN"),
    },
    { key: "inspectorName", label: "Inspector" },
    {
      key: "classification",
      label: "Classification",
      render: (row) => classBadge(row.classification),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => statusBadge(row.status),
    },
    {
      key: "certificateNumber",
      label: "Certificate",
      render: (row) => row.certificateNumber ?? <span className="text-slate-400">—</span>,
    },
    ...(isInspector
      ? [
          {
            key: "actions" as keyof RTOInspection,
            label: "",
            render: (row: RTOInspection) =>
              row.classification === "roadworthy" && row.status === "inspected" ? (
                <Button variant="secondary" size="sm" onClick={() => setCertTarget(row)}>
                  Issue Cert
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  return (
    <div>
      <PageHeader
        title="RTO Inspection Register"
        subtitle="Vehicle roadworthy / scrap classification by RTO inspector"
        actions={
          isInspector
            ? [
                <Button key="record" variant="primary" size="sm" onClick={() => setRecordOpen(true)}>
                  + Record Inspection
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
        ) : inspections.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">No inspections on record.</div>
        ) : (
          <Table columns={columns} data={inspections} />
        )}
      </Card>

      {recordOpen && (
        <RecordInspectionModal
          onClose={() => setRecordOpen(false)}
          onRecorded={load}
        />
      )}

      {certTarget && (
        <IssueCertModal
          inspection={certTarget}
          onClose={() => setCertTarget(null)}
          onIssued={load}
        />
      )}
    </div>
  )
}
