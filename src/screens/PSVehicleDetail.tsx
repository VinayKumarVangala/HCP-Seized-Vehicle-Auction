/**
 * SVAMS — PS Vehicle Detail (8 tabs)
 * Overview, Notices, Documents (live edit), Valuation, Compliance, Audit, History, Approval.
 */

import { useParams, useNavigate } from "react-router-dom"
import {
  Card,
  PageHeader,
  Tabs,
  Badge,
  Button,
  Table,
  Alert,
  Input,
} from "../shared/ui"
import { useAuth } from "../contexts/AuthContext"
import { apiService } from "../api/service"
import { useState, useEffect, useRef } from "react"
import { CheckCircle2, AlertCircle, Upload, Clock, Search } from "lucide-react"
import type { SeizureExtended } from "../api/types"

interface DocRecord {
  key: string
  label: string
  required: boolean
  status: "uploaded" | "pending"
  fileName: string
  uploadedAt?: string
  uploadedBy?: string
}

const DEFAULT_DOCS: DocRecord[] = [
  {
    key: "seizureMemo",
    label: "Seizure Memo",
    required: true,
    status: "pending",
    fileName: "",
  },
  {
    key: "rcCopy",
    label: "RC Copy",
    required: true,
    status: "pending",
    fileName: "",
  },
  {
    key: "insurance",
    label: "Insurance Certificate",
    required: false,
    status: "pending",
    fileName: "",
  },
  {
    key: "vehiclePhotos",
    label: "Vehicle Photos (min. 4)",
    required: true,
    status: "pending",
    fileName: "",
  },
  {
    key: "firCopy",
    label: "FIR Copy",
    required: true,
    status: "pending",
    fileName: "",
  },
  {
    key: "permitNoc",
    label: "Permit / NOC",
    required: false,
    status: "pending",
    fileName: "",
  },
  {
    key: "other",
    label: "Other Documents",
    required: false,
    status: "pending",
    fileName: "",
  },
]

const fmtTs = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })

export const PSVehicleDetail = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [tab, setTab] = useState("overview")
  const [seizure, setSeizure] = useState<SeizureExtended | null>(null)
  const [loading, setLoading] = useState(true)

  // Documents tab state
  const [docs, setDocs] = useState<DocRecord[]>(DEFAULT_DOCS)
  const [docSearch, setDocSearch] = useState("")
  const [savingDoc, setSavingDoc] = useState<string | null>(null)
  const docInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  useEffect(() => {
    const load = async () => {
      if (id) {
        const s = await apiService.getSeizure(id)
        setSeizure((s ?? null) as SeizureExtended | null)
        // Seed docs from seizure.documents if present
        if (
          s?.documents &&
          Array.isArray(s.documents) &&
          s.documents.length > 0
        ) {
          setDocs(
            DEFAULT_DOCS.map((d) => {
              const docList =
                s.documents as unknown as Record<string, unknown>[]
              const existing = docList.find(
                (sd) => sd["type"] === d.key || sd["documentType"] === d.key,
              )
              if (existing) {
                const e = existing
                return {
                  ...d,
                  status: "uploaded",
                  fileName: (e["fileName"] ??
                    e["url"] ??
                    "File on record") as string,
                  uploadedAt: (e["uploadedAt"] ?? s.createdAt) as string,
                  uploadedBy: (e["uploadedBy"] ?? "Officer") as string,
                }
              }
              return d
            }),
          )
        } else if (s) {
          // Pre-populate some docs for demo if seizure exists
          setDocs(
            DEFAULT_DOCS.map((d, i) => {
              if (i < 2) {
                return {
                  ...d,
                  status: "uploaded",
                  fileName: `${d.key}_${s.seizureNumber ?? id}.pdf`,
                  uploadedAt: s.createdAt,
                  uploadedBy: s.seizedByName ?? "Officer",
                }
              }
              return d
            }),
          )
        }
      }
      setLoading(false)
    }
    load()
  }, [id])

  const handleDocUpload = (key: string, file: File) => {
    setSavingDoc(key)
    setTimeout(() => {
      const now = new Date().toISOString()
      setDocs((prev) =>
        prev.map((d) =>
          d.key === key
            ? {
                ...d,
                status: "uploaded",
                fileName: file.name,
                uploadedAt: now,
                uploadedBy: user?.name ?? "Officer",
              }
            : d,
        ),
      )
      if (user && seizure) {
        apiService.addActivityLog({
          type: "doc_upload",
          title: "Document uploaded",
          description: `${DEFAULT_DOCS.find((d) => d.key === key)?.label ?? key} uploaded for ${seizure.vehicle?.registrationNumber ?? id}`,
          seizureId: seizure.id,
          seizureNumber: seizure.seizureNumber,
          registrationNumber: seizure.vehicle?.registrationNumber,
          performedBy: user.name,
          performedByRole: user.role,
          timestamp: now,
          metadata: { fileName: file.name },
        })
      }
      setSavingDoc(null)
    }, 600)
  }

  const filteredDocs = docSearch
    ? docs.filter((d) =>
        d.label.toLowerCase().includes(docSearch.toLowerCase()),
      )
    : docs

  const uploadedCount = docs.filter((d) => d.status === "uploaded").length
  const requiredPendingCount = docs.filter(
    (d) => d.required && d.status === "pending",
  ).length

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "notices", label: "Notices" },
    {
      id: "documents",
      label: `Documents${
        uploadedCount > 0 ? ` (${uploadedCount}/${docs.length})` : ""
      }`,
    },
    { id: "valuation", label: "Valuation" },
    { id: "compliance", label: "Compliance" },
    { id: "audit", label: "Audit" },
    { id: "history", label: "History" },
    { id: "approval", label: "Approval" },
  ]

  if (loading)
    return <div className="police-panel p-12 text-center">Loading…</div>

  return (
    <div>
      <PageHeader
        title="Vehicle Detail"
        subtitle={`Seizure ${seizure?.seizureNumber || id}`}
      />
      <Tabs tabs={tabs} activeId={tab} onChange={setTab} />
      <Card padding="md">
        {tab === "overview" && seizure ? (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <span className="text-police-muted text-sm block">
                  Registration
                </span>
                <span className="font-medium">
                  {seizure.vehicle?.registrationNumber || "—"}
                </span>
              </div>
              <div>
                <span className="text-police-muted text-sm block">Status</span>
                <Badge variant="success">{seizure.status}</Badge>
              </div>
              <div>
                <span className="text-police-muted text-sm block">
                  Seized By
                </span>
                <span className="font-medium">
                  {seizure.seizedByName || "—"}
                </span>
              </div>
              <div>
                <span className="text-police-muted text-sm block">
                  Seizure Date
                </span>
                <span className="font-medium">
                  {seizure.seizureDate
                    ? new Date(seizure.seizureDate).toLocaleDateString("en-IN")
                    : "—"}
                </span>
              </div>
              <div>
                <span className="text-police-muted text-sm block">
                  FIR Number
                </span>
                <span className="font-medium">{seizure.firNumber || "—"}</span>
              </div>
              <div>
                <span className="text-police-muted text-sm block">
                  Police Station
                </span>
                <span className="font-medium">
                  {seizure.policeStation || "—"}
                </span>
              </div>
            </div>
            {seizure.conditionRecord && (
              <div className="mt-6 pt-5 border-t border-slate-100">
                <h4 className="text-sm font-bold text-police-text mb-3">
                  Condition &amp; Inventory
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="text-police-muted text-sm block">
                      Overall Condition
                    </span>
                    <span className="font-medium capitalize">
                      {seizure.conditionRecord.overallCondition}
                    </span>
                  </div>
                  <div>
                    <span className="text-police-muted text-sm block">
                      Recorded By
                    </span>
                    <span className="font-medium">
                      {seizure.conditionRecord.recordedBy}
                    </span>
                  </div>
                  <div className="md:col-span-2">
                    <span className="text-police-muted text-sm block">
                      Parts Present
                    </span>
                    <span className="font-medium text-sm">
                      {seizure.conditionRecord.removablePartsPresent?.length > 0
                        ? seizure.conditionRecord.removablePartsPresent.join(
                            ", ",
                          )
                        : "—"}
                    </span>
                  </div>
                  {seizure.conditionRecord.damageNotes && (
                    <div className="md:col-span-2">
                      <span className="text-police-muted text-sm block">
                        Damage Notes
                      </span>
                      <p className="text-sm text-police-text italic">
                        {seizure.conditionRecord.damageNotes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : tab === "overview" ? (
          <Alert type="info">Seizure not found.</Alert>
        ) : null}

        {tab === "notices" && (
          <Table
            columns={[
              { key: "noticeType", label: "Notice Type" },
              { key: "noticeNumber", label: "Notice No." },
              { key: "status", label: "Status" },
              { key: "dueDate", label: "Due Date" },
            ]}
            data={seizure?.notices || []}
          />
        )}

        {tab === "documents" && (
          <div className="space-y-4">
            {/* Summary bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-4">
                <span className="text-sm text-slate-600">
                  <span className="font-semibold text-slate-900">
                    {uploadedCount}
                  </span>{" "}
                  of {docs.length} documents uploaded
                </span>
                {requiredPendingCount > 0 ? (
                  <span className="text-xs text-amber-600 font-medium flex items-center gap-1">
                    <AlertCircle size={12} strokeWidth={2} />
                    {requiredPendingCount} required pending
                  </span>
                ) : (
                  <span className="text-xs text-green-600 font-medium flex items-center gap-1">
                    <CheckCircle2 size={12} strokeWidth={2.5} />
                    All required uploaded
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    strokeWidth={2}
                  />
                  <Input
                    placeholder="Search documents…"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    className="pl-7 text-xs h-8 w-44"
                  />
                </div>
              </div>
            </div>

            {/* Doc rows */}
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 overflow-hidden">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.key}
                  className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                        doc.status === "uploaded"
                          ? "bg-green-50"
                          : "bg-slate-100"
                      }`}
                    >
                      {doc.status === "uploaded" ? (
                        <CheckCircle2
                          size={14}
                          className="text-green-600"
                          strokeWidth={2.5}
                        />
                      ) : (
                        <AlertCircle
                          size={14}
                          className="text-slate-400"
                          strokeWidth={2}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-700">
                        {doc.label}
                        {doc.required && (
                          <span className="text-red-500 ml-0.5">*</span>
                        )}
                      </p>
                      {doc.fileName ? (
                        <p className="text-xs text-slate-500 truncate">
                          {doc.fileName}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400">
                          No file uploaded
                        </p>
                      )}
                      {doc.uploadedAt && (
                        <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock size={9} strokeWidth={2} />
                          {fmtTs(doc.uploadedAt)}
                          {doc.uploadedBy && <span>· {doc.uploadedBy}</span>}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        doc.status === "uploaded"
                          ? "bg-green-50 text-green-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {doc.status === "uploaded" ? "Uploaded" : "Pending"}
                    </span>
                    <input
                      ref={(el) => {
                        docInputRefs.current[doc.key] = el
                      }}
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) handleDocUpload(doc.key, file)
                        e.target.value = ""
                      }}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs border border-slate-200 px-3 h-7"
                      loading={savingDoc === doc.key}
                      onClick={() => docInputRefs.current[doc.key]?.click()}
                    >
                      <Upload size={12} strokeWidth={2} className="mr-1.5" />
                      {doc.status === "uploaded" ? "Replace" : "Upload"}
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {filteredDocs.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-4">
                No documents match your search.
              </p>
            )}
          </div>
        )}

        {(tab === "valuation" ||
          tab === "compliance" ||
          tab === "audit" ||
          tab === "history" ||
          tab === "approval") && (
          <Alert type="info">
            {tab.charAt(0).toUpperCase() + tab.slice(1)} details will be
            available once the seizure is approved.
          </Alert>
        )}
      </Card>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          Back
        </Button>
        {user && seizure && (
          <>
            <Button
              variant="ghost"
              onClick={() =>
                navigate("/ps-new-seizure", {
                  state: { prefillSeizure: seizure },
                })
              }
            >
              Edit Seizure
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate(`/ps-print-memo/${id}`)}
            >
              Print Memo
            </Button>
            <Button
              variant="primary"
              onClick={() => alert("Submitted for SHO approval")}
            >
              Submit for Approval
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
