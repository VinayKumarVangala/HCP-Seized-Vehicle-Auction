/**
 * SVAMS — PS Notice Tracking (3-notice compliance)
 * Track Registered Post, Speed Post, Newspaper notices (PS-07).
 */

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "react-router-dom"
import {
  Card,
  PageHeader,
  Badge,
  Table,
  Button,
  NoticeTracker,
  Alert,
  Modal,
  Textarea,
} from "../shared/ui"
import { apiService } from "../api/service"

export const PSNoticeTracking = () => {
  const [searchParams] = useSearchParams()
  const filterExpiring = searchParams.get("filter") === "expiring"
  const expiringRef = useRef<HTMLDivElement>(null)

  const [seizures, setSeizures] = useState<any[]>([])
  const [selected, setSelected] = useState<string>("")
  const [waiveModal, setWaiveModal] = useState<string | null>(null)
  const [waiveReason, setWaiveReason] = useState("")
  const [waivedIds, setWaivedIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    apiService.getSeizures({ limit: 50 }).then((r) => setSeizures(r.data))
  }, [])

  useEffect(() => {
    if (filterExpiring && expiringRef.current) {
      setTimeout(() => {
        expiringRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }, 400)
    }
  }, [filterExpiring, seizures.length])

  const expiringSoon = seizures.filter((s) => {
    if (!s.claimPeriodEndDate) return false
    const daysLeft =
      (new Date(s.claimPeriodEndDate).getTime() - Date.now()) / 86400000
    return daysLeft >= 0 && daysLeft <= 14
  })

  const handleWaive = async () => {
    if (!waiveModal || !waiveReason) return
    try {
      await apiService.waiveClaimPeriod(
        waiveModal,
        waiveReason,
        "current-officer",
      )
      setWaivedIds((p) => new Set([...p, waiveModal]))
    } catch {
      /* ignore */
    }
    setWaiveModal(null)
    setWaiveReason("")
  }

  const sel = seizures.find((s) => s.id === selected)

  return (
    <div>
      <PageHeader
        title="Notice Tracking"
        subtitle="3-notice compliance table + delivery status drawer"
      />

      {/* Claim Period Expiry Banner */}
      <div ref={expiringRef}>
        {(expiringSoon.length > 0 || filterExpiring) && (
          <Alert
            type={filterExpiring ? "warning" : "warning"}
            className={`mb-4${
              filterExpiring ? " ring-2 ring-amber-400 ring-offset-2" : ""
            }`}
          >
            {expiringSoon.length > 0 ? (
              <>
                <strong>
                  {expiringSoon.length} seizure
                  {expiringSoon.length > 1 ? "s" : ""}
                </strong>{" "}
                have claim periods expiring within 14 days. A Final Notice must
                be sent before the period closes.
              </>
            ) : (
              <>No claim periods are currently expiring within 14 days.</>
            )}
          </Alert>
        )}
      </div>

      <Card padding="md">
        <Table
          columns={[
            { key: "seizureNumber", label: "Seizure No." },
            {
              key: "registrationNumber",
              label: "Vehicle",
              render: (row: any) => (
                <span>{row.vehicle?.registrationNumber || "—"}</span>
              ),
            },
            {
              key: "complianceNoticeCount",
              label: "Notices Recorded",
              render: (row: any) => <span>{row.complianceNoticeCount}/3</span>,
            },
            {
              key: "status",
              label: "Status",
              render: (row: any) => (
                <Badge
                  variant={
                    row.complianceNoticeCount >= 3 ? "success" : "warning"
                  }
                >
                  {row.complianceNoticeCount >= 3 ? "Complete" : "Pending"}
                </Badge>
              ),
            },
            {
              key: "action",
              label: "Action",
              render: (row: any) => (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(row.id)}
                >
                  Track
                </Button>
              ),
            },
          ]}
          data={seizures}
        />
      </Card>

      {sel && (
        <Card padding="md" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-police-text">
              Notice Compliance — {sel.seizureNumber}
            </h3>
            <Button variant="ghost" onClick={() => setSelected("")}>
              Close
            </Button>
          </div>
          <NoticeTracker
            stages={[
              {
                type: "registered_post",
                label: "Registered Post",
                status: "delivered",
              },
              { type: "speed_post", label: "Speed Post", status: "delivered" },
              { type: "newspaper", label: "Newspaper", status: "pending" },
            ]}
          />
          <Table
            columns={[
              { key: "noticeType", label: "Type" },
              { key: "noticeNumber", label: "Notice No." },
              { key: "status", label: "Status" },
              { key: "attempts", label: "Attempts" },
            ]}
            data={sel.notices || []}
          />
          <div className="mt-4 flex gap-2 flex-wrap">
            <Button variant="primary" onClick={() => alert("Notice recorded")}>
              Record Notice
            </Button>
            {sel && !waivedIds.has(sel.id) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setWaiveReason("")
                  setWaiveModal(sel.id)
                }}
              >
                Waive Claim Period
              </Button>
            )}
            {sel && waivedIds.has(sel.id) && (
              <Badge variant="success">Claim Period Waived</Badge>
            )}
          </div>
        </Card>
      )}

      {/* Waive Claim Period Modal */}
      <Modal
        open={!!waiveModal}
        onClose={() => setWaiveModal(null)}
        title="Waive Claim Period"
      >
        <div className="space-y-3 w-full max-w-sm">
          <p className="text-sm text-slate-600">
            Confirm that the owner has voluntarily waived their claim period for
            this seizure.
          </p>
          <Textarea
            id="waive-reason"
            label="Waiver Reason *"
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            rows={3}
          />
          <div className="flex justify-between pt-2 border-t border-slate-100">
            <Button variant="ghost" onClick={() => setWaiveModal(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleWaive}
              disabled={!waiveReason}
            >
              Confirm Waiver
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
