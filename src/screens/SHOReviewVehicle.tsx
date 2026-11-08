/**
 * SVAMS — SHO Review Vehicle (Redesigned)
 * Station House Officer vehicle review before approve/reject decision
 *
 * Modern enterprise aesthetics: light-mode, card elevation, refined borders,
 * professional typography, Lucide icons, sticky action bar.
 */

import { useState, useEffect } from "react"
import { useParams, useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Textarea } from "../shared/ui"
import { apiService } from "../api/service"
import type { VehicleConditionRecord } from "../api/types"
import {
  FileText,
  ChevronRight,
  X,
  CheckCircle2,
  AlertTriangle,
  Search,
  Truck as TruckIcon,
  Building2,
  ClipboardList,
} from "lucide-react"

interface SeizureDetail {
  id: string
  seizureNumber: string
  registrationNumber: string
  chassisNumber: string
  engineNumber: string
  vehicleType: string
  make: string
  model: string
  year: number
  color: string
  fuelType: string
  ownerName: string
  ownerAddress: string
  rcNumber: string
  rcExpiry: string
  insuranceNumber: string
  insuranceExpiry: string
  seizureDate: string
  seizureLocation: string
  seizureReason: string
  firNumber: string
  firDate: string
  courtCaseNumber?: string
  courtStay: boolean
  courtStayDetails?: string
  status: "pending_approval" | "approved" | "rejected"
  documents: Array<{
    id: string
    fileName: string
    fileUrl: string
    mimeType: string
    uploadedAt: string
  }>
  notices: Array<{
    id: string
    noticeType: string
    noticeNumber: string
    issueDate: string
    dueDate: string
    status: "pending" | "sent" | "delivered" | "returned"
  }>
  complianceNoticeCount: number
  createdAt: string
  seizedByName: string
  conditionRecord?: VehicleConditionRecord
}

const MOCK_SEIZURE: SeizureRow = {
  id: "s1",
  seizureNumber: "SEZ-2026-0101",
  registrationNumber: "TS09AB1234",
  chassisNumber: "MH123456789012",
  engineNumber: "EN123456789",
  vehicleType: "4-Wheeler",
  make: "Maruti Suzuki",
  model: "Swift Dzire",
  year: 2019,
  color: "White",
  fuelType: "Petrol",
  ownerName: "Ramesh Gupta",
  ownerAddress: "Banjara Hills, Hyderabad",
  rcNumber: "RC091234",
  rcExpiry: "2028-05-15",
  insuranceNumber: "INS098765",
  insuranceExpiry: "2027-03-10",
  seizureDate: "01 Mar 2026",
  seizureLocation: "Banjara Hills, Hyderabad",
  seizureReason: "Involved in theft case — recovered during checkpoint",
  firNumber: "FIR-2026-0101",
  firDate: "28 Feb 2026",
  courtCaseNumber: "CC-2026-001",
  courtStay: false,
  status: "pending_approval",
  documents: [
    {
      id: "d1",
      fileName: "Seizure Memo.pdf",
      fileUrl: "#",
      mimeType: "application/pdf",
      uploadedAt: "01 Mar 2026",
    },
    {
      id: "d2",
      fileName: "RC Copy.pdf",
      fileUrl: "#",
      mimeType: "application/pdf",
      uploadedAt: "01 Mar 2026",
    },
    {
      id: "d3",
      fileName: "Insurance Certificate.pdf",
      fileUrl: "#",
      mimeType: "application/pdf",
      uploadedAt: "01 Mar 2026",
    },
    {
      id: "d4",
      fileName: "FIR Copy.pdf",
      fileUrl: "#",
      mimeType: "application/pdf",
      uploadedAt: "01 Mar 2026",
    },
  ],
  notices: [
    {
      id: "n1",
      noticeType: "Registered Post",
      noticeNumber: "NP-001",
      issueDate: "03 Mar 2026",
      dueDate: "10 Mar 2026",
      status: "delivered",
    },
    {
      id: "n2",
      noticeType: "Speed Post",
      noticeNumber: "SP-001",
      issueDate: "11 Mar 2026",
      dueDate: "18 Mar 2026",
      status: "sent",
    },
    {
      id: "n3",
      noticeType: "Newspaper",
      noticeNumber: "NW-001",
      issueDate: "19 Mar 2026",
      dueDate: "26 Mar 2026",
      status: "pending",
    },
  ],
  complianceNoticeCount: 2,
  createdAt: "01 Mar 2026",
  seizedByName: "Ravi Kumar (PS Officer)",
}

type SeizureRow = SeizureDetail

const STATUS_STYLES: Record<string, string> = {
  pending_approval: "bg-amber-50 text-amber-700 border-amber-100",
  approved: "bg-green-50 text-green-700 border-green-100",
  rejected: "bg-red-50 text-red-700 border-red-100",
}

const STATUS_LABELS: Record<string, string> = {
  pending_approval: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
}

// -------------------------------------------------------------------
// Info Row (label + value pair)
// -------------------------------------------------------------------

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-start gap-3 py-2 border-b border-slate-50 last:border-0">
    <span className="w-24 text-xs font-semibold text-slate-500 uppercase tracking-wider flex-shrink-0">
      {label}
    </span>
    <span className="text-sm text-slate-700">{value}</span>
  </div>
)

// -------------------------------------------------------------------
// Main Screen
// -------------------------------------------------------------------

export const SHOReviewVehicle = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [seizure, setSeizure] = useState<SeizureDetail | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [rejectReason, setRejectReason] = useState("")

  useEffect(() => {
    const load = async () => {
      if (id) {
        try {
          const res = await apiService.getSeizure(id)
          setSeizure(res as SeizureDetail)
        } catch {
          setSeizure(MOCK_SEIZURE)
        }
      } else {
        setSeizure(MOCK_SEIZURE)
      }
    }
    load()
  }, [id])

  const handleApprove = async () => {
    setSubmitting(true)
    try {
      await apiService.updateSeizure(id!, { status: "approved" })
      setSeizure((prev) => (prev ? { ...prev, status: "approved" } : prev))
      setTimeout(() => navigate("/sho-approval-queue"), 800)
    } catch {
      setSubmitting(false)
    }
  }

  const handleReject = async () => {
    if (!rejectReason.trim()) return
    setSubmitting(true)
    try {
      await apiService.updateSeizure(id!, {
        status: "rejected",
        rejectionReason: rejectReason,
      })
      setSeizure((prev) => (prev ? { ...prev, status: "rejected" } : prev))
      setTimeout(() => navigate("/sho-approval-queue"), 800)
    } catch {
      setSubmitting(false)
    }
  }

  if (!seizure) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Breadcrumb */}
      <nav className="mx-auto max-w-5xl px-6 py-3">
        <ol className="flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-600 transition-colors">
            Home
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <Link
            to="/sho-approval-queue"
            className="hover:text-slate-600 transition-colors"
          >
            Approval Queue
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">Review Vehicle</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Review Vehicle</h1>
            <p className="text-sm text-slate-500">
              Vehicle review before approval decision
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/sho-approval-queue")}
            >
              <X size={16} strokeWidth={2} className="mr-2" />
              Back to Queue
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 pb-24">
        {/* Seizure Header Card */}
        <Card className="overflow-hidden mb-6">
          <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-police-green/10 text-police-green">
                <TruckIcon size={20} strokeWidth={2} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1">
                  {seizure.seizureNumber}
                  <Badge
                    variant="default"
                    className={`px-2 py-0.5 text-xs ml-2 ${STATUS_STYLES[seizure.status]}`}
                  >
                    {STATUS_LABELS[seizure.status]}
                  </Badge>
                </h2>
                <p className="text-xs text-slate-500">
                  {seizure.registrationNumber} • {seizure.make} {seizure.model}(
                  {seizure.year})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate(`/ps-vehicle-detail/${seizure.id}`)}
              >
                <Search size={16} strokeWidth={2} className="mr-2" />
                View Full Record
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={submitting}
                onClick={handleApprove}
                loading={submitting}
              >
                <CheckCircle2 size={16} strokeWidth={2} className="mr-2" />
                Approve Seizure
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  // Open reject dialog via state
                }}
              >
                <X size={16} strokeWidth={2} className="mr-2" />
                Reject
              </Button>
            </div>
          </div>

          {/* Vehicle Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-5">
            <InfoRow
              label="Registration No."
              value={seizure.registrationNumber}
            />
            <InfoRow label="Chassis Number" value={seizure.chassisNumber} />
            <InfoRow label="Engine Number" value={seizure.engineNumber} />
            <InfoRow label="Vehicle Type" value={seizure.vehicleType} />
            <InfoRow
              label="Make / Model"
              value={`${seizure.make} ${seizure.model}`}
            />
            <InfoRow label="Year" value={String(seizure.year)} />
            <InfoRow label="Color" value={seizure.color} />
            <InfoRow label="Fuel Type" value={seizure.fuelType} />
            <InfoRow label="Owner Name" value={seizure.ownerName} />
            <InfoRow label="Owner Address" value={seizure.ownerAddress} />
            <InfoRow label="RC Number" value={seizure.rcNumber} />
            <InfoRow label="RC Expiry" value={seizure.rcExpiry} />
            <InfoRow label="Insurance No." value={seizure.insuranceNumber} />
            <InfoRow label="Insurance Expiry" value={seizure.insuranceExpiry} />
          </div>
        </Card>

        {/* Seizure & Legal Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <FileText
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Seizure Details
              </h3>
            </div>
            <div className="p-5">
              <InfoRow label="Seizure Date" value={seizure.seizureDate} />
              <InfoRow
                label="Seizure Location"
                value={seizure.seizureLocation}
              />
              <InfoRow label="FIR Number" value={seizure.firNumber} />
              <InfoRow label="FIR Date" value={seizure.firDate} />
              {seizure.courtCaseNumber && (
                <InfoRow
                  label="Court Case No."
                  value={seizure.courtCaseNumber}
                />
              )}
              {seizure.courtStay && (
                <InfoRow
                  label="Court Stay"
                  value={`Active — ${seizure.courtStayDetails || "Details on file"}`}
                />
              )}
              <InfoRow label="Seized By" value={seizure.seizedByName} />
              <InfoRow label="Police Station" value="Banjara Hills PS" />
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Seizure Reason
                </p>
                <p className="text-sm text-slate-600 italic">
                  {seizure.seizureReason}
                </p>
              </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <AlertTriangle
                size={16}
                strokeWidth={2}
                className="text-amber-600"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Notice Compliance
              </h3>
            </div>
            <div className="p-5">
              <div className="space-y-3">
                {seizure.notices.map((notice) => (
                  <div
                    key={notice.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-100 bg-white"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border">
                        {notice.status === "delivered" ? (
                          <span className="bg-green-500 text-white border-green-500">
                            ✓
                          </span>
                        ) : notice.status === "sent" ? (
                          <span className="bg-amber-500 text-white border-amber-500">
                            →
                          </span>
                        ) : notice.status === "returned" ? (
                          <span className="bg-red-500 text-white border-red-500">
                            ↺
                          </span>
                        ) : (
                          <span className="bg-slate-200 text-slate-500 border-slate-200">
                            ○
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-700">
                          {notice.noticeType}
                        </p>
                        <p className="text-xs text-slate-500">
                          {notice.noticeNumber} • Due {notice.dueDate}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="default"
                      className={`px-2 py-1 text-xs ${
                        notice.status === "delivered"
                          ? "bg-green-50 text-green-700 border-green-100"
                          : notice.status === "sent"
                            ? "bg-amber-50 text-amber-700 border-amber-100"
                            : notice.status === "returned"
                              ? "bg-red-50 text-red-700 border-red-100"
                              : "bg-slate-50 text-slate-500 border-slate-100"
                      }`}
                    >
                      {notice.status.charAt(0).toUpperCase() +
                        notice.status.slice(1)}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Compliance Status
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-police-green rounded-full"
                      style={{
                        width: `${(seizure.complianceNoticeCount / 3) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-sm font-medium text-slate-700">
                    {seizure.complianceNoticeCount}/3 notices
                  </span>
                </div>
                {seizure.complianceNoticeCount < 3 && (
                  <p className="text-xs text-red-600 mt-1">
                    ⚠ Minimum 3 notices required before auction eligibility
                  </p>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Documents */}
        <Card className="overflow-hidden mb-6">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <Building2
              size={16}
              strokeWidth={2}
              className="text-police-green"
            />
            <h3 className="text-sm font-bold text-slate-900">
              Uploaded Documents
            </h3>
          </div>
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {seizure.documents.map((doc) => (
              <div
                key={doc.id}
                className="p-3 rounded-lg border border-slate-100 bg-white hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-600">
                    <FileText size={14} strokeWidth={2} />
                  </div>
                  <span className="text-xs text-slate-600 truncate">
                    {doc.fileName}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {doc.uploadedAt}
                </p>
              </div>
            ))}
          </div>
        </Card>

        {/* Condition Assessment (read-only) */}
        {seizure.conditionRecord && (
          <Card className="overflow-hidden mb-6">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <ClipboardList
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Condition Assessment
              </h3>
              <span className="ml-auto text-xs text-slate-400">Read-only</span>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Overall Condition
                </p>
                <p className="text-sm font-medium text-slate-700 capitalize">
                  {seizure.conditionRecord.overallCondition}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Recorded By
                </p>
                <p className="text-sm font-medium text-slate-700">
                  {seizure.conditionRecord.recordedBy}
                </p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Parts Present
                </p>
                <p className="text-sm text-slate-700">
                  {seizure.conditionRecord.removablePartsPresent.length > 0
                    ? seizure.conditionRecord.removablePartsPresent.join(", ")
                    : "—"}
                </p>
              </div>
              {seizure.conditionRecord.damageNotes && (
                <div className="md:col-span-2">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Damage Notes
                  </p>
                  <p className="text-sm text-slate-600 italic">
                    {seizure.conditionRecord.damageNotes}
                  </p>
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Reject Dialog (inline) */}
        {seizure.status === "pending_approval" && (
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center gap-2">
              <X size={16} strokeWidth={2} className="text-red-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Reject Seizure
              </h3>
            </div>
            <div className="p-4">
              <div className="mb-4">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                  Rejection Reason *
                </label>
                <Textarea
                  id="rejectReason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  rows={3}
                  placeholder="Enter reason for rejection…"
                />
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleApprove}
                  disabled={submitting}
                  loading={submitting}
                >
                  <CheckCircle2 size={16} strokeWidth={2} className="mr-2" />
                  Approve Seizure
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={!rejectReason.trim() || submitting}
                  onClick={handleReject}
                  loading={submitting}
                >
                  <X size={16} strokeWidth={2} className="mr-2" />
                  Confirm Reject
                </Button>
              </div>
            </div>
          </Card>
        )}
      </main>
    </div>
  )
}

export default SHOReviewVehicle
