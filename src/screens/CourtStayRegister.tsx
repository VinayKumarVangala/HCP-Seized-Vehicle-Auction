import { useCallback, useEffect, useState } from "react"
import { useAuth } from "../contexts/AuthContext"
import { apiService } from "../api/service"
import type { CourtStay, CourtStayStatus } from "../api/types"
import {
  Alert,
  Badge,
  Button,
  Card,
  PageHeader,
  Spinner,
  Table,
  type TableColumn,
  Modal,
  Input,
  Textarea,
} from "../shared/ui"
import { AlertTriangle, Sliders } from "../shared/ui"

type StatusFilter = "all" | CourtStayStatus

const STATUS_BADGE: Record<CourtStayStatus, {
  label: string
  variant: "danger" | "default" | "warning"
}> = {
  active: { label: "Active", variant: "danger" },
  vacated: { label: "Vacated", variant: "default" },
  expired: { label: "Expired", variant: "warning" },
}

export const CourtStayRegister = () => {
  const { user } = useAuth()
  const [stays, setStays] = useState<CourtStay[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [search, setSearch] = useState("")
  const [recordModalOpen, setRecordModalOpen] = useState(false)
  const [vacateModal, setVacateModal] = useState<CourtStay | null>(null)
  const [releaseModal, setReleaseModal] = useState<CourtStay | null>(null)
  const [detailDrawer, setDetailDrawer] = useState<CourtStay | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState("")

  // Record form state
  const [form, setForm] = useState({
    courtName: "",
    caseNumber: "",
    stayOrderDate: "",
    nextHearingDate: "",
    stayReason: "",
    seizureId: "",
  })
  const [vacateReason, setVacateReason] = useState("")
  const [releaseAction, setReleaseAction] =
    useState<"confirm_winner" | "cancel_and_relist">("confirm_winner")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiService.getCourtStays({
        status: statusFilter === "all" ? undefined : statusFilter,
        search: search || undefined,
      })
      setStays(res.data)
    } catch {
      setError("Failed to load court stays.")
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    load()
  }, [load])

  const activeCnt = stays.filter((s) => s.status === "active").length
  const lotsOnHold = stays.filter(
    (s) => s.status === "active" && s.lotId,
  ).length
  const recentVacated = stays.filter((s) => s.status === "vacated").length
  const upcomingHearings = stays.filter((s) => {
    if (!s.nextHearingDate) return false
    const d = new Date(s.nextHearingDate)
    const now = new Date()
    return d > now && d <= new Date(now.getTime() + 7 * 86400000)
  }).length

  const handleRecord = async () => {
    if (
      !form.courtName ||
      !form.caseNumber ||
      !form.stayOrderDate ||
      !form.stayReason ||
      !form.seizureId
    ) {
      setActionError("All required fields must be filled.")
      return
    }
    if (form.stayReason.length < 20) {
      setActionError("Stay reason must be at least 20 characters.")
      return
    }
    setSaving(true)
    setActionError("")
    try {
      await apiService.createCourtStay({
        ...form,
        recordedBy: user?.employeeId ?? "",
      })
      setRecordModalOpen(false)
      setForm({
        courtName: "",
        caseNumber: "",
        stayOrderDate: "",
        nextHearingDate: "",
        stayReason: "",
        seizureId: "",
      })
      load()
    } catch {
      setActionError("Failed to record court stay.")
    } finally {
      setSaving(false)
    }
  }

  const handleVacate = async () => {
    if (!vacateModal || !vacateReason) return
    setSaving(true)
    setActionError("")
    try {
      await apiService.vacateCourtStay(
        vacateModal.id,
        vacateReason,
        user?.employeeId ?? "",
      )
      setVacateModal(null)
      setVacateReason("")
      load()
    } catch {
      setActionError("Failed to vacate court stay.")
    } finally {
      setSaving(false)
    }
  }

  const handleRelease = async () => {
    if (!releaseModal?.lotId) return
    setSaving(true)
    setActionError("")
    try {
      await apiService.releaseLotFromCourtHold(
        releaseModal.lotId,
        releaseAction,
      )
      setReleaseModal(null)
      load()
    } catch {
      setActionError("Failed to release lot.")
    } finally {
      setSaving(false)
    }
  }

  const columns: TableColumn<CourtStay>[] = [
    {
      key: "caseNumber",
      label: "Case Number",
      render: (s) => <span className="font-mono text-sm">{s.caseNumber}</span>,
    },
    { key: "courtName", label: "Court" },
    {
      key: "seizureId",
      label: "Seizure / Lot",
      render: (s) => (
        <div>
          <div className="text-xs text-slate-500">{s.seizureId}</div>
          {s.lotId && (
            <div className="text-xs text-police-green">{s.lotId}</div>
          )}
        </div>
      ),
    },
    {
      key: "stayOrderDate",
      label: "Stay Date",
      render: (s) => new Date(s.stayOrderDate).toLocaleDateString("en-IN"),
    },
    {
      key: "nextHearingDate",
      label: "Next Hearing",
      render: (s) =>
        s.nextHearingDate ? (
          new Date(s.nextHearingDate).toLocaleDateString("en-IN")
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: "status",
      label: "Status",
      render: (s) => (
        <Badge variant={STATUS_BADGE[s.status].variant}>
          {STATUS_BADGE[s.status].label}
        </Badge>
      ),
    },
    {
      key: "id",
      label: "Actions",
      render: (s) => (
        <div className="flex gap-1 flex-wrap">
          <Button size="sm" variant="ghost" onClick={() => setDetailDrawer(s)}>
            View
          </Button>
          {s.status === "active" && (
            <Button size="sm" variant="ghost" onClick={() => setVacateModal(s)}>
              Vacate
            </Button>
          )}
          {s.status === "active" && s.lotId && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setReleaseModal(s)}
            >
              Release Lot
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Court Stay Register"
        subtitle="Track court orders affecting vehicle auctions"
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setActionError("")
              setRecordModalOpen(true)
            }}
          >
            Record New Stay
          </Button>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Active Stays",
            value: activeCnt,
            color: "border-t-red-500 text-red-600",
          },
          {
            label: "Lots on Hold",
            value: lotsOnHold,
            color: "border-t-amber-500 text-amber-600",
          },
          {
            label: "Vacated (all)",
            value: recentVacated,
            color: "border-t-green-500 text-green-600",
          },
          {
            label: "Hearings (7d)",
            value: upcomingHearings,
            color: "border-t-blue-500 text-blue-600",
          },
        ].map((c) => (
          <Card
            key={c.label}
            padding="md"
            className={`border-t-4 ${c.color.split(" ")[0]} relative`}
          >
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              {c.label}
            </p>
            <p className={`text-3xl font-bold mt-1 ${c.color.split(" ")[1]}`}>
              {c.value}
            </p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card padding="md">
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            id="cs-search"
            placeholder="Search case number or court name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="police-input w-auto"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="vacated">Vacated</option>
            <option value="expired">Expired</option>
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("")
              setStatusFilter("all")
            }}
          >
            Clear
          </Button>
        </div>
      </Card>

      {/* Table */}
      {error && <Alert type="danger">{error}</Alert>}
      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : stays.length === 0 ? (
        <Card padding="lg" className="text-center">
          <Sliders size={40} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500 font-medium">No court stays recorded</p>
          <p className="text-slate-400 text-sm mt-1">
            Record a new court stay using the button above.
          </p>
        </Card>
      ) : (
        <Card padding="none">
          <Table columns={columns} data={stays} />
        </Card>
      )}

      {/* Record New Stay Modal */}
      <Modal
        open={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        title="Record New Court Stay"
      >
        <div className="space-y-4 w-full max-w-md">
          {actionError && <Alert type="danger">{actionError}</Alert>}
          <Input
            id="cs-court"
            label="Court Name *"
            value={form.courtName}
            onChange={(e) =>
              setForm((f) => ({ ...f, courtName: e.target.value }))
            }
          />
          <Input
            id="cs-case"
            label="Case Number *"
            value={form.caseNumber}
            onChange={(e) =>
              setForm((f) => ({ ...f, caseNumber: e.target.value }))
            }
          />
          <Input
            id="cs-seizure"
            label="Seizure ID *"
            value={form.seizureId}
            onChange={(e) =>
              setForm((f) => ({ ...f, seizureId: e.target.value }))
            }
            placeholder="e.g. s1"
          />
          <Input
            id="cs-date"
            type="date"
            label="Stay Order Date *"
            value={form.stayOrderDate}
            onChange={(e) =>
              setForm((f) => ({ ...f, stayOrderDate: e.target.value }))
            }
          />
          <Input
            id="cs-hearing"
            type="date"
            label="Next Hearing Date"
            value={form.nextHearingDate}
            onChange={(e) =>
              setForm((f) => ({ ...f, nextHearingDate: e.target.value }))
            }
          />
          <Textarea
            id="cs-reason"
            label="Stay Reason * (min 20 chars)"
            value={form.stayReason}
            onChange={(e) =>
              setForm((f) => ({ ...f, stayReason: e.target.value }))
            }
            rows={3}
          />
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setRecordModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleRecord}>
              Record Stay
            </Button>
          </div>
        </div>
      </Modal>

      {/* Vacate Modal */}
      <Modal
        open={!!vacateModal}
        onClose={() => setVacateModal(null)}
        title="Vacate Court Stay"
      >
        <div className="space-y-4 w-full max-w-sm">
          {actionError && <Alert type="danger">{actionError}</Alert>}
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
            <strong>{vacateModal?.caseNumber}</strong> —{" "}
            {vacateModal?.courtName}
          </div>
          <Textarea
            id="vacate-reason"
            label="Vacate Reason *"
            value={vacateReason}
            onChange={(e) => setVacateReason(e.target.value)}
            rows={3}
          />
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setVacateModal(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleVacate}>
              Confirm Vacate
            </Button>
          </div>
        </div>
      </Modal>

      {/* Release Lot Modal */}
      <Modal
        open={!!releaseModal}
        onClose={() => setReleaseModal(null)}
        title="Release Lot from Court Hold"
      >
        <div className="space-y-4 w-full max-w-sm">
          {actionError && <Alert type="danger">{actionError}</Alert>}
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
            <AlertTriangle size={14} className="inline mr-1" />
            Lot <strong>{releaseModal?.lotId}</strong> is currently on hold.
          </div>
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Resolution
            </legend>
            {(["confirm_winner", "cancel_and_relist"] as const).map((opt) => (
              <label
                key={opt}
                className="flex items-start gap-2 cursor-pointer"
              >
                <input
                  type="radio"
                  name="release-action"
                  value={opt}
                  checked={releaseAction === opt}
                  onChange={() => setReleaseAction(opt)}
                  className="mt-0.5"
                />
                <span className="text-sm">
                  {opt === "confirm_winner"
                    ? "Confirm current winner (court order vacated)"
                    : "Cancel lot & refund all EMDs"}
                </span>
              </label>
            ))}
          </fieldset>
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setReleaseModal(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={handleRelease}>
              Confirm Release
            </Button>
          </div>
        </div>
      </Modal>

      {/* Detail Drawer (simple modal) */}
      <Modal
        open={!!detailDrawer}
        onClose={() => setDetailDrawer(null)}
        title="Court Stay Details"
      >
        {detailDrawer && (
          <div className="space-y-3 w-full max-w-md text-sm">
            {[
              ["Case Number", detailDrawer.caseNumber],
              ["Court", detailDrawer.courtName],
              ["Seizure ID", detailDrawer.seizureId],
              ["Lot ID", detailDrawer.lotId ?? "—"],
              [
                "Stay Order Date",
                new Date(detailDrawer.stayOrderDate).toLocaleDateString(
                  "en-IN",
                ),
              ],
              [
                "Next Hearing",
                detailDrawer.nextHearingDate
                  ? new Date(detailDrawer.nextHearingDate).toLocaleDateString(
                      "en-IN",
                    )
                  : "—",
              ],
              ["Status", detailDrawer.status],
              ["Recorded By", detailDrawer.recordedBy],
              [
                "Recorded At",
                new Date(detailDrawer.recordedAt).toLocaleString("en-IN"),
              ],
              ...(detailDrawer.vacatedAt
                ? [
                    [
                      "Vacated At",
                      new Date(detailDrawer.vacatedAt).toLocaleString("en-IN"),
                    ],
                    ["Vacate Reason", detailDrawer.vacateReason ?? "—"],
                  ]
                : []),
            ].map(([k, v]) => (
              <div key={k} className="flex gap-2 py-1 border-b border-slate-50">
                <span className="text-slate-500 w-36 shrink-0">{k}</span>
                <span className="font-medium text-slate-800">{v}</span>
              </div>
            ))}
            <div className="pt-2">
              <span className="text-slate-500 block mb-1">Stay Reason</span>
              <p className="text-slate-800 bg-slate-50 p-2 rounded">
                {detailDrawer.stayReason}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
