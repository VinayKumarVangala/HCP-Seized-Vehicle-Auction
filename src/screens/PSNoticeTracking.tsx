/**
 * SVAMS — PS Notice Tracking (Phase 03)
 * Shows TGPAU verification status and 3-notice sequence per collection record.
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
import type {
  CollectionRecord,
  TGPAUVerification,
  Notice,
} from "../api/types"
import { CheckCircle, Clock, AlertCircle, XCircle } from "lucide-react"

// ── Helpers ──────────────────────────────────────────────────────────────────

const statusBadge = (status: string) => {
  const map: Record<string, { variant: "success" | "warning" | "danger" | "default"; label: string }> = {
    sho_approved: { variant: "success", label: "SHO Approved" },
    pending_tgpau: { variant: "warning", label: "TGPAU Pending" },
    tgpau_cleared: { variant: "success", label: "TGPAU Cleared" },
    notice_1_sent: { variant: "warning", label: "Notice 1 Sent" },
    notice_2_sent: { variant: "warning", label: "Notice 2 Sent" },
    notice_3_sent: { variant: "warning", label: "Notice 3 Sent" },
    notices_complete: { variant: "success", label: "Notices Complete" },
    unclaimed: { variant: "default", label: "Unclaimed" },
  }
  const entry = map[status]
  if (!entry) return <Badge variant="default">{status}</Badge>
  return <Badge variant={entry.variant}>{entry.label}</Badge>
}

const serviceIcon = (status?: string) => {
  if (status === "service_confirmed") return <CheckCircle size={14} className="text-green-500" />
  if (status === "service_failed" || status === "returned_undelivered") return <XCircle size={14} className="text-red-500" />
  if (status === "sent") return <Clock size={14} className="text-amber-500" />
  return <AlertCircle size={14} className="text-slate-300" />
}

// ── TGPAU Panel ───────────────────────────────────────────────────────────────

interface TGPAUPanelProps {
  record: CollectionRecord
  verifications: TGPAUVerification[]
  loading: boolean
  onRefresh: () => void
}

const TGPAUPanel = ({ record, verifications, loading, onRefresh }: TGPAUPanelProps) => {
  const [initiating, setInitiating] = useState(false)
  const [form, setForm] = useState({ verifiedByName: "", verificationDate: new Date().toISOString().slice(0, 10) })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const latest = verifications[verifications.length - 1]

  const handleInitiate = async () => {
    if (!form.verifiedByName) return
    setSubmitting(true)
    setError("")
    try {
      await apiService.createTGPAUVerification({
        collectionRecordId: record.id,
        searchedRegistrationNumber: record.vehicle?.registrationNumber,
        searchedChassisNumber: record.vehicle?.chassisNumber,
        searchedEngineNumber: record.vehicle?.engineNumber,
        searchedOwnerName: record.vehicle?.ownerName,
        verifiedByName: form.verifiedByName,
        verificationDate: form.verificationDate,
      })
      setInitiating(false)
      onRefresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">TGPAU Verification</h4>
        {!latest && record.status === "sho_approved" && (
          <Button variant="primary" size="sm" onClick={() => setInitiating(true)}>
            Initiate Search
          </Button>
        )}
      </div>

      {loading && <p className="text-xs text-slate-400">Loading…</p>}

      {!loading && !latest && (
        <Alert type="warning">
          TGPAU search not yet initiated. The vehicle cannot proceed to notice issuance until TGPAU is cleared.
        </Alert>
      )}

      {latest && (
        <div className="rounded border border-slate-200 p-3 space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-slate-500">Searched by</span>
              <p className="font-medium">{latest.verifiedByName}</p>
            </div>
            <div>
              <span className="text-slate-500">Date</span>
              <p className="font-medium">{new Date(latest.verificationDate).toLocaleDateString("en-IN")}</p>
            </div>
            <div>
              <span className="text-slate-500">Result</span>
              <p className="font-medium">{latest.verificationResult ?? "Pending"}</p>
            </div>
            <div>
              <span className="text-slate-500">Clearance</span>
              <Badge
                variant={
                  latest.clearanceStatus === "cleared"
                    ? "success"
                    : latest.clearanceStatus === "blocked"
                      ? "danger"
                      : "warning"
                }
              >
                {latest.clearanceStatus}
              </Badge>
            </div>
          </div>
          {latest.clearanceNotes && (
            <p className="text-slate-500 italic">"{latest.clearanceNotes}"</p>
          )}
        </div>
      )}

      <Modal open={initiating} onClose={() => setInitiating(false)} title="Initiate TGPAU Search">
        <div className="space-y-4 w-full max-w-sm">
          <p className="text-sm text-slate-600">
            Record the TGPAU/CCTNS search for this vehicle. The system will auto-populate the
            searched identifiers from the vehicle record.
          </p>
          {error && <Alert type="danger">{error}</Alert>}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Verified By *</label>
            <Input
              id="verifiedByName"
              placeholder="Officer name"
              value={form.verifiedByName}
              onChange={(e) => setForm((p) => ({ ...p, verifiedByName: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Verification Date *</label>
            <Input
              id="verificationDate"
              type="date"
              value={form.verificationDate}
              onChange={(e) => setForm((p) => ({ ...p, verificationDate: e.target.value }))}
            />
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setInitiating(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={handleInitiate}
              loading={submitting}
              disabled={!form.verifiedByName}
            >
              Submit
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ── Notice Sequence Panel ─────────────────────────────────────────────────────

const DELIVERY_OPTIONS = [
  { value: "registered_post", label: "Registered Post" },
  { value: "speed_post", label: "Speed Post" },
  { value: "newspaper", label: "Newspaper" },
  { value: "hand_delivery", label: "Hand Delivery" },
]

interface NoticePanelProps {
  record: CollectionRecord
  notices: Notice[]
  onRefresh: () => void
}

const NoticePanel = ({ record, notices, onRefresh }: NoticePanelProps) => {
  const [issuing, setIssuing] = useState<number | null>(null)
  const [form, setForm] = useState({
    deliveryMethod: "registered_post",
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: "",
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [schedule, setSchedule] = useState<{ sequence: number; issueDate: string; dueDate: string }[]>([])

  // Load schedule when TGPAU is cleared and vehicle type is known
  useEffect(() => {
    if (record.vehicle?.vehicleType && record.status === "tgpau_cleared" && notices.length === 0) {
      apiService
        .calculateNoticeSchedule(
          record.vehicle.vehicleType as "2W" | "4W" | "Commercial",
          "general",
          new Date().toISOString(),
        )
        .then((s) => setSchedule(s.schedule))
        .catch(() => {})
    }
  }, [record.id, record.status])

  const getNoticeBySeq = (seq: number) => notices.find((n) => n.noticeSequence === seq)

  const canIssue = (seq: number) => {
    if (seq === 1) return record.status === "tgpau_cleared"
    return !!getNoticeBySeq(seq - 1)
  }

  const handleIssue = async (seq: number) => {
    if (!form.issueDate || !form.dueDate) return
    setSubmitting(true)
    setError("")
    try {
      await apiService.createNoticeForRecord({
        collectionRecordId: record.id,
        noticeSequence: seq,
        deliveryMethod: form.deliveryMethod,
        issueDate: form.issueDate,
        dueDate: form.dueDate,
      })
      setIssuing(null)
      onRefresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed")
    } finally {
      setSubmitting(false)
    }
  }

  const scheduledEntry = (seq: number) => schedule.find((s) => s.sequence === seq)

  return (
    <div className="space-y-3">
      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">3-Notice Sequence</h4>

      {record.status === "sho_approved" && (
        <Alert type="warning">TGPAU verification required before notices can be issued.</Alert>
      )}

      <div className="space-y-2">
        {[1, 2, 3].map((seq) => {
          const notice = getNoticeBySeq(seq)
          const sched = scheduledEntry(seq)
          return (
            <div
              key={seq}
              className={`rounded border p-3 text-xs ${
                notice
                  ? "border-green-200 bg-green-50"
                  : canIssue(seq)
                    ? "border-amber-200 bg-amber-50"
                    : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {serviceIcon(notice?.serviceStatus ?? (notice ? "sent" : undefined))}
                  <span className="font-semibold">Notice {seq}</span>
                  {notice && (
                    <span className="text-slate-500 font-mono">{notice.noticeNumber}</span>
                  )}
                </div>
                {notice ? (
                  <Badge
                    variant={
                      notice.serviceStatus === "service_confirmed"
                        ? "success"
                        : notice.serviceStatus === "returned_undelivered"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {notice.serviceStatus ?? "Issued"}
                  </Badge>
                ) : canIssue(seq) ? (
                  <Button variant="primary" size="sm" onClick={() => setIssuing(seq)}>
                    Issue
                  </Button>
                ) : (
                  <span className="text-slate-400">Locked</span>
                )}
              </div>

              {notice && (
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-slate-600">
                  <span>Issued: {new Date(notice.issueDate).toLocaleDateString("en-IN")}</span>
                  <span>Due: {new Date(notice.dueDate).toLocaleDateString("en-IN")}</span>
                  {notice.deliveryMethod && <span>Method: {notice.deliveryMethod.replace("_", " ")}</span>}
                  {notice.ownerResponseStatus && notice.ownerResponseStatus !== "no_response" && (
                    <span className="col-span-2 text-orange-700 font-medium">
                      Owner response: {notice.ownerResponseStatus.replace("_", " ")}
                    </span>
                  )}
                </div>
              )}

              {!notice && sched && (
                <div className="mt-1 text-slate-400">
                  Suggested issue: {new Date(sched.issueDate).toLocaleDateString("en-IN")} |
                  Due: {new Date(sched.dueDate).toLocaleDateString("en-IN")}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Issue notice modal */}
      <Modal
        open={issuing !== null}
        onClose={() => setIssuing(null)}
        title={`Issue Notice ${issuing}`}
      >
        <div className="space-y-4 w-full max-w-sm">
          {error && <Alert type="danger">{error}</Alert>}
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">Delivery Method *</label>
            <Select
              id="deliveryMethod"
              value={form.deliveryMethod}
              onChange={(e) => setForm((p) => ({ ...p, deliveryMethod: e.target.value }))}
              options={DELIVERY_OPTIONS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Issue Date *</label>
              <Input
                id="issueDate"
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm((p) => ({ ...p, issueDate: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Due Date *</label>
              <Input
                id="dueDate"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setIssuing(null)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => issuing !== null && handleIssue(issuing)}
              loading={submitting}
              disabled={!form.issueDate || !form.dueDate}
            >
              Issue Notice {issuing}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ── Main screen ───────────────────────────────────────────────────────────────

export const PSNoticeTracking = () => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [selected, setSelected] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [verifications, setVerifications] = useState<TGPAUVerification[]>([])
  const [verLoading, setVerLoading] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])

  const load = async () => {
    setLoading(true)
    try {
      const res = await apiService.getCollectionRecords({ limit: 50 })
      setRecords(res.data)
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const loadDetail = async (id: string) => {
    setVerLoading(true)
    try {
      const [v, n] = await Promise.all([
        apiService.getTGPAUVerifications(id),
        apiService.getNoticesForRecord(id),
      ])
      setVerifications(v)
      setNotices(n)
    } catch {
      /* ignore */
    } finally {
      setVerLoading(false)
    }
  }

  const handleSelect = (id: string) => {
    setSelected(id)
    loadDetail(id)
  }

  const sel = records.find((r) => r.id === selected)

  const columns: TableColumn<CollectionRecord>[] = [
    { key: "collectionNumber", label: "Collection No.", sortable: true },
    {
      key: "vehicle",
      label: "Vehicle",
      render: (row) => <span>{row.vehicle?.registrationNumber ?? row.vehicleId.slice(0, 8)}</span>,
    },
    { key: "sourceDepartment", label: "Department" },
    {
      key: "status",
      label: "Status",
      render: (row) => statusBadge(row.status),
    },
    {
      key: "actions",
      label: "",
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => handleSelect(row.id)}>
          Track
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Notice Tracking"
        subtitle="TGPAU verification and 3-notice compliance per collection record"
      />

      <Card padding="md">
        {loading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Loading collection records…</div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No collection records found. Records become visible here after SHO approval.
          </div>
        ) : (
          <Table columns={columns} data={records} />
        )}
      </Card>

      {sel && (
        <Card padding="md" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{sel.collectionNumber}</h3>
              <p className="text-xs text-slate-500">
                {sel.vehicle?.registrationNumber ?? sel.vehicleId} · {sel.sourceDepartment}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSelected("")}>Close</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TGPAUPanel
              record={sel}
              verifications={verifications}
              loading={verLoading}
              onRefresh={() => loadDetail(sel.id)}
            />
            <NoticePanel
              record={sel}
              notices={notices}
              onRefresh={() => loadDetail(sel.id)}
            />
          </div>
        </Card>
      )}
    </div>
  )
}
