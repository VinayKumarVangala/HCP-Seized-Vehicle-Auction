/**
 * SVAMS — PS Activity Log
 * Live feed of all entries: manual seizures, CSV imports, doc uploads, notices.
 */

import { useState, useEffect, useCallback } from "react"
import { Link } from "react-router-dom"
import { apiService } from "../api/service"
import type { ActivityLogEntry, ActivityLogType } from "../api/service"
import { Card, PageHeader, Badge, Button, Select } from "../shared/ui"
import { FileText, ClockIcon, RefreshCwIcon } from "../shared/ui"
import { FileUp, FilePlus, Upload, Bell, ArrowUpDown, Info } from "lucide-react"

const TYPE_LABELS: Record<ActivityLogType, string> = {
  manual_seizure: "Manual Entry",
  csv_import: "CSV Import",
  doc_upload: "Doc Upload",
  notice_recorded: "Notice",
  status_change: "Status Change",
  doc_edit: "Doc Edit",
}

const TYPE_COLORS: Record<ActivityLogType, string> = {
  manual_seizure: "bg-blue-50 text-blue-700 border-blue-200",
  csv_import: "bg-purple-50 text-purple-700 border-purple-200",
  doc_upload: "bg-green-50 text-green-700 border-green-200",
  notice_recorded: "bg-amber-50 text-amber-700 border-amber-200",
  status_change: "bg-slate-50 text-slate-700 border-slate-200",
  doc_edit: "bg-teal-50 text-teal-700 border-teal-200",
}

const TypeIcon = ({ type }: { type: ActivityLogType }) => {
  switch (type) {
    case "manual_seizure":
      return <FilePlus size={15} className="text-blue-600" strokeWidth={2} />
    case "csv_import":
      return <FileUp size={15} className="text-purple-600" strokeWidth={2} />
    case "doc_upload":
      return <Upload size={15} className="text-green-600" strokeWidth={2} />
    case "notice_recorded":
      return <Bell size={15} className="text-amber-600" strokeWidth={2} />
    case "status_change":
      return (
        <ArrowUpDown size={15} className="text-slate-600" strokeWidth={2} />
      )
    case "doc_edit":
      return <FileText size={15} className="text-teal-600" strokeWidth={2} />
    default:
      return <Info size={15} className="text-slate-500" strokeWidth={2} />
  }
}

const fmtTs = (iso: string): string => {
  const d = new Date(iso)
  const date = d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
  const time = d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
  return `${date}, ${time}`
}

const relativeTime = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 2) return "just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

const TYPE_FILTER_OPTIONS = [
  { value: "", label: "All activities" },
  { value: "manual_seizure", label: "Manual Entries" },
  { value: "csv_import", label: "CSV Imports" },
  { value: "doc_upload", label: "Doc Uploads" },
  { value: "notice_recorded", label: "Notices" },
  { value: "status_change", label: "Status Changes" },
  { value: "doc_edit", label: "Doc Edits" },
]

export const PSActivityLog = () => {
  const [entries, setEntries] = useState<ActivityLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [typeFilter, setTypeFilter] = useState<string>("")
  const [lastRefresh, setLastRefresh] = useState(new Date())

  const load = useCallback(async () => {
    setError("")
    try {
      const data = await apiService.getActivityLog(100)
      setEntries(data)
      setLastRefresh(new Date())
    } catch {
      setError("Failed to load activity log.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const interval = setInterval(load, 15000)
    return () => clearInterval(interval)
  }, [load])

  const filtered = typeFilter
    ? entries.filter((e) => e.type === typeFilter)
    : entries

  return (
    <div>
      <PageHeader
        title="Activity Log"
        subtitle="Live feed of all entries — manual, CSV imports, documents, notices"
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={load}
            className="border border-slate-200"
          >
            <RefreshCwIcon size={14} strokeWidth={2} className="mr-1.5" />
            Refresh
          </Button>
        }
      />

      <Card padding="md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Select
              placeholder="Filter by type"
              options={TYPE_FILTER_OPTIONS}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            />
            {filtered.length > 0 && (
              <span className="text-xs text-slate-500 whitespace-nowrap">
                {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
              </span>
            )}
          </div>
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <ClockIcon size={12} strokeWidth={2} />
            Updated {relativeTime(lastRefresh.toISOString())} · auto-refreshes
            every 15s
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-400 text-sm">
            Loading activity log…
          </div>
        ) : error ? (
          <div className="py-8 text-center text-red-500 text-sm">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">
            No activity entries found.
          </div>
        ) : (
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-5 top-0 bottom-0 w-px bg-slate-100" />

            <div className="space-y-0">
              {filtered.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`relative flex gap-4 pb-5 ${
                    idx === filtered.length - 1 ? "" : ""
                  }`}
                >
                  {/* Circle on timeline */}
                  <div className="relative z-10 flex-shrink-0 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-sm flex items-center justify-center">
                    <TypeIcon type={entry.type} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pt-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {entry.title}
                        </span>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${TYPE_COLORS[entry.type]}`}
                        >
                          {TYPE_LABELS[entry.type]}
                        </span>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className="text-xs font-medium text-slate-500">
                          {relativeTime(entry.timestamp)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {fmtTs(entry.timestamp)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 mt-0.5">
                      {entry.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 mt-1.5">
                      {entry.registrationNumber && (
                        <span className="text-xs text-slate-500">
                          Vehicle:{" "}
                          <span className="font-medium text-slate-700">
                            {entry.registrationNumber}
                          </span>
                        </span>
                      )}
                      {entry.seizureNumber && (
                        <span className="text-xs text-slate-500">
                          Seizure:{" "}
                          {entry.seizureId ? (
                            <Link
                              to={`/ps-vehicle-detail/${entry.seizureId}`}
                              className="font-medium text-police-green hover:underline"
                            >
                              {entry.seizureNumber}
                            </Link>
                          ) : (
                            <span className="font-medium text-slate-700">
                              {entry.seizureNumber}
                            </span>
                          )}
                        </span>
                      )}
                      {entry.metadata &&
                        Object.entries(entry.metadata).map(([k, v]) => (
                          <span
                            key={k}
                            className="text-[10px] px-1.5 py-0.5 bg-slate-50 border border-slate-200 rounded text-slate-500"
                          >
                            {k}: {v}
                          </span>
                        ))}
                    </div>

                    <div className="mt-1 text-[10px] text-slate-400">
                      by{" "}
                      <span className="font-medium text-slate-500">
                        {entry.performedBy}
                      </span>
                      {" · "}
                      <Badge variant="default" className="text-[9px] py-0 px-1">
                        {entry.performedByRole}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
