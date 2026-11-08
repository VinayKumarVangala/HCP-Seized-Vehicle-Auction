/**
 * SVAMS — AppShell Layout
 * Topbar (logos · notifications · user menu) + workflow-ordered sidebar.
 * Spec: FRONTEND_DOC §14.3.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import {
  useNav,
  groupMenu,
  isNavItemActive,
  HOME_ROUTES,
  ROLE_LABELS,
} from "../nav"
import type { NavItem } from "../nav"
import type { AccessDeniedState } from "../routes/AppRoutes"
import { apiService } from "../api/service"
import type { Notification, Seizure } from "../api/types"
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Input,
  Modal,
  RadioGroup,
  Spinner,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Close,
  DownloadIcon,
  LogOut,
  Menu,
  User,
} from "../shared/ui"
import {
  FileDown,
  KeyRound,
  Languages,
  PenSquare,
  Plus,
  Printer,
  Search as SearchIcon,
  Upload,
} from "lucide-react"

const LOGO_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23145a43'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='white' font-size='12'%3EHCP%3C/text%3E%3C/svg%3E"

const useEscape = (active: boolean, onEscape: () => void) => {
  useEffect(() => {
    if (!active) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape()
    }
    document.addEventListener("keydown", handler)
    return () => document.removeEventListener("keydown", handler)
  }, [active, onEscape])
}

/* ------------------------------------------------------------------ */
/* Export Modal                                                        */
/* ------------------------------------------------------------------ */

type ExportPeriod = "7d" | "14d" | "1m" | "custom"

interface ExportConfig {
  dataTypes: string[]
  period: ExportPeriod
  startDate: string
  endDate: string
  vehicleTypes: string[]
}

const DATA_TYPE_OPTIONS = [
  { value: "seized", label: "Seized Vehicles" },
  { value: "auctioned", label: "Auctioned Vehicles" },
  { value: "notices_pending", label: "Notices Pending Vehicles" },
  { value: "eligible", label: "Eligible for Auction" },
  { value: "bidder_data", label: "Bidder Registrations" },
]

const VEHICLE_TYPE_OPTIONS = [
  { value: "2W", label: "2-Wheeler" },
  { value: "3W", label: "3-Wheeler" },
  { value: "4W", label: "4-Wheeler" },
  { value: "transport", label: "Transport Vehicle" },
]

const PERIOD_OPTIONS = [
  { value: "7d", label: "Past 7 days" },
  { value: "14d", label: "Past 14 days" },
  { value: "1m", label: "Past 1 month" },
  { value: "custom", label: "Custom date range" },
]

const MOCK_CSV_DATA: Record<string, string> = {
  seized: `Ticket No,Reg No,Make,Model,Vehicle Type,Seizure Date,FIR No,Status,Est. Value (₹)\n09EABH01,TS09EA1234,Honda,Activa 6G,2-Wheeler,08-Sep-2025,123/2025,Eligible,125000\n09ABBH02,TS09AB1234,Maruti,Swift Dzire,4-Wheeler,01-Mar-2026,FIR-2026-0101,Eligible,650000\n09CDBH03,TS09CD5678,Hero,Splendor Plus,2-Wheeler,28-Feb-2026,FIR-2026-0102,Pending,55000\n09EFBH04,TS09EF9012,Tata,Ace,Commercial,25-Feb-2026,FIR-2026-0103,Pending,280000`,
  auctioned: `Ticket No,Reg No,Make,Model,Auction Date,Lot No,Hammer Price (₹),Buyer ID\n09GHBH05,TS09GH3456,Hyundai,i20,15-Jan-2026,LOT-2026-001,420000,BID-0045\n09IJBH06,TS09IJ7890,Honda,Activa 6G,15-Jan-2026,LOT-2026-001,65000,BID-0023`,
  notices_pending: `Ticket No,Reg No,Notice 1 Sent,Notice 2 Sent,Notice 3 Sent,Overdue Days\n09CDBH03,TS09CD5678,10-Sep-2025,25-Sep-2025,,>15 days\n09EFBH04,TS09EF9012,,,, >45 days (critical)`,
  eligible: `Ticket No,Reg No,Make,Model,Seizure Date,Eligible Since,Est. Value (₹),Category\n09EABH01,TS09EA1234,Honda,Activa 6G,08-Sep-2025,20-Nov-2025,125000,2-Wheeler\n09ABBH02,TS09AB1234,Maruti,Swift Dzire,01-Mar-2026,20-May-2026,650000,4-Wheeler`,
  bidder_data: `Bidder ID,Name,Lot No,Registration,Bid Amount (₹),Won\nBID-0045,Ravi Kumar,LOT-2026-001,15-Jan-2026,420000,Yes\nBID-0023,Priya Sharma,LOT-2026-001,15-Jan-2026,65000,Yes`,
}

function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.setAttribute("download", filename)
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

/* ------------------------------------------------------------------ */
/* Seizure Import CSV                                                   */
/* ------------------------------------------------------------------ */

interface ImportedSeizureRow {
  registrationNumber: string
  chassisNumber: string
  engineNumber: string
  make: string
  model: string
  year: string
  vehicleType: string
  color: string
  fuelType: string
  odometer: string
  seizureMemoNumber: string
  seizureDate: string
  placeOfSeizure: string
  firNumber: string
  investigatingOfficer: string
  policeStation: string
  district: string
  vehicleCategory: string
  custodyLocation: string
  keysAvailable: string
  conditionNotes: string
  ownerName: string
  mobileNumber: string
  registeredAddress: string
  rcStatus: string
  insuranceValidity: string
  fitnessCertificate: string
  hypothecation: string
  verificationSource: string
  referenceNumber: string
  estimatedMarketValue: string
  valuationOfficer: string
  valuationDate: string
  valuationRemarks: string
}

const IMPORT_CSV_HEADERS = [
  "Registration_Number",
  "Chassis_Number",
  "Engine_Number",
  "Make",
  "Model",
  "Year",
  "Vehicle_Type",
  "Color",
  "Fuel_Type",
  "Odometer_km",
  "Seizure_Memo_Number",
  "Seizure_Date",
  "Place_of_Seizure",
  "FIR_Number",
  "Investigating_Officer",
  "Police_Station",
  "District",
  "Vehicle_Category",
  "Custody_Location",
  "Keys_Available",
  "Condition_Notes",
  "Owner_Name",
  "Mobile_Number",
  "Registered_Address",
  "RC_Status",
  "Insurance_Validity",
  "Fitness_Certificate",
  "Hypothecation",
  "Verification_Source",
  "Reference_Number",
  "Estimated_Market_Value",
  "Valuation_Officer",
  "Valuation_Date",
  "Valuation_Remarks",
]

const IMPORT_CSV_EXAMPLE = [
  "TS09EA1234",
  "MAKEA051SK2567890",
  "HA10EBK3456789",
  "Honda",
  "Activa 6G",
  "2022",
  "2W",
  "Pearl Black",
  "petrol",
  "12450",
  "BH/PS/2025/0123",
  "2025-09-08",
  "Banjara Hills Road No.12",
  "123/2025",
  "SI T. Venkat Rao",
  "Banjara Hills PS",
  "Hyderabad",
  "crime",
  "PS Yard - Banjara Hills",
  "yes",
  "Minor scratches",
  "Ramesh Kumar Reddy",
  "9876543210",
  "4-5-678 Dilsukhnagar Hyderabad 500060",
  "active",
  "2025-12-31",
  "Valid till 2026-03-08",
  "None",
  "VAHAN API",
  "VAHAN-2025-11234",
  "125000",
  "SI T. Venkat Rao",
  "2025-09-10",
  "As-is condition",
]

const IMPORT_COL_MAP: Record<string, keyof ImportedSeizureRow> = {
  Registration_Number: "registrationNumber",
  Chassis_Number: "chassisNumber",
  Engine_Number: "engineNumber",
  Make: "make",
  Model: "model",
  Year: "year",
  Vehicle_Type: "vehicleType",
  Color: "color",
  Fuel_Type: "fuelType",
  Odometer_km: "odometer",
  Seizure_Memo_Number: "seizureMemoNumber",
  Seizure_Date: "seizureDate",
  Place_of_Seizure: "placeOfSeizure",
  FIR_Number: "firNumber",
  Investigating_Officer: "investigatingOfficer",
  Police_Station: "policeStation",
  District: "district",
  Vehicle_Category: "vehicleCategory",
  Custody_Location: "custodyLocation",
  Keys_Available: "keysAvailable",
  Condition_Notes: "conditionNotes",
  Owner_Name: "ownerName",
  Mobile_Number: "mobileNumber",
  Registered_Address: "registeredAddress",
  RC_Status: "rcStatus",
  Insurance_Validity: "insuranceValidity",
  Fitness_Certificate: "fitnessCertificate",
  Hypothecation: "hypothecation",
  Verification_Source: "verificationSource",
  Reference_Number: "referenceNumber",
  Estimated_Market_Value: "estimatedMarketValue",
  Valuation_Officer: "valuationOfficer",
  Valuation_Date: "valuationDate",
  Valuation_Remarks: "valuationRemarks",
}

function parseImportCSV(text: string): ImportedSeizureRow[] {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return []
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""))
  return lines
    .slice(1)
    .filter((l) => l.trim())
    .map((line) => {
      const cells = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""))
      const row: Record<string, string> = {}
      headers.forEach((h, i) => {
        const key = IMPORT_COL_MAP[h]
        if (key) row[key] = cells[i] ?? ""
      })
      return row as unknown as ImportedSeizureRow
    })
    .filter((r) => r.registrationNumber)
}

function daysAgoISO(days: number) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

// Filter CSV rows by vehicle type column; pass empty array to skip filtering.
const VEHICLE_TYPE_CSV_LABELS: Record<string, string> = {
  "2W": "2-wheeler",
  "3W": "3-wheeler",
  "4W": "4-wheeler",
  transport: "transport vehicle",
}

function filterCSVByVehicleTypes(csv: string, vehicleTypes: string[]): string {
  if (vehicleTypes.length === 0) return csv
  const wanted = vehicleTypes.map(
    (v) => VEHICLE_TYPE_CSV_LABELS[v] ?? v.toLowerCase(),
  )
  const lines = csv.split("\n")
  const header = lines[0] ?? ""
  const cols = header.split(",").map((c) => c.trim().toLowerCase())
  const vtIdx = cols.findIndex((c) => c === "vehicle type")
  if (vtIdx === -1) return csv
  const rows = lines.slice(1).filter((line) => {
    const cell = (line.split(",")[vtIdx] ?? "").trim().toLowerCase()
    return wanted.some((w) => cell.includes(w))
  })
  return [header, ...rows].join("\n")
}

const ExportModal = ({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) => {
  const [config, setConfig] = useState<ExportConfig>({
    dataTypes: ["seized"],
    period: "7d",
    startDate: daysAgoISO(7),
    endDate: todayISO(),
    vehicleTypes: [],
  })
  const [exporting, setExporting] = useState(false)

  const toggleArray = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((v) => v !== val) : [...arr, val]

  const handlePeriodChange = (period: ExportPeriod) => {
    const ranges: Record<ExportPeriod, { start: string; end: string }> = {
      "7d": { start: daysAgoISO(7), end: todayISO() },
      "14d": { start: daysAgoISO(14), end: todayISO() },
      "1m": { start: daysAgoISO(30), end: todayISO() },
      custom: { start: config.startDate, end: config.endDate },
    }
    setConfig((c) => ({ ...c, period, ...ranges[period] }))
  }

  const handleExport = () => {
    if (config.dataTypes.length === 0) return
    setExporting(true)
    setTimeout(() => {
      config.dataTypes.forEach((type) => {
        const rawData = MOCK_CSV_DATA[type] ?? ""
        const data = filterCSVByVehicleTypes(rawData, config.vehicleTypes)
        const label =
          DATA_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type
        const filename = `svams_${label.toLowerCase().replace(/\s+/g, "_")}_${config.startDate}_to_${config.endDate}.csv`
        downloadCSV(data, filename)
      })
      setExporting(false)
      onClose()
    }, 600)
  }

  return (
    <Modal open={open} onClose={onClose} title="Export Data to CSV">
      <div className="w-full max-w-lg space-y-5">
        {/* Data types */}
        <div>
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
            Data to Export
          </p>
          <div className="space-y-2">
            {DATA_TYPE_OPTIONS.map((opt) => (
              <Checkbox
                key={opt.value}
                id={`dt-${opt.value}`}
                label={opt.label}
                checked={config.dataTypes.includes(opt.value)}
                onChange={() =>
                  setConfig((c) => ({
                    ...c,
                    dataTypes: toggleArray(c.dataTypes, opt.value),
                  }))
                }
              />
            ))}
          </div>
        </div>

        {/* Period */}
        <div>
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
            Time Period
          </p>
          <RadioGroup
            name="period"
            value={config.period}
            onChange={(e) => handlePeriodChange(e.target.value as ExportPeriod)}
            options={PERIOD_OPTIONS}
          />
          {config.period === "custom" && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Start Date
                </label>
                <Input
                  id="export-start"
                  type="date"
                  value={config.startDate}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, startDate: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  End Date
                </label>
                <Input
                  id="export-end"
                  type="date"
                  value={config.endDate}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, endDate: e.target.value }))
                  }
                />
              </div>
            </div>
          )}
        </div>

        {/* Vehicle type filter */}
        <div>
          <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
            Vehicle Type Filter{" "}
            <span className="text-slate-400 font-normal normal-case">
              (leave empty for all)
            </span>
          </p>
          <div className="grid grid-cols-2 gap-2">
            {VEHICLE_TYPE_OPTIONS.map((opt) => (
              <Checkbox
                key={opt.value}
                id={`vt-${opt.value}`}
                label={opt.label}
                checked={config.vehicleTypes.includes(opt.value)}
                onChange={() =>
                  setConfig((c) => ({
                    ...c,
                    vehicleTypes: toggleArray(c.vehicleTypes, opt.value),
                  }))
                }
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleExport}
            loading={exporting}
            disabled={config.dataTypes.length === 0}
          >
            <DownloadIcon size={14} className="mr-1.5" />
            Export CSV
            {config.dataTypes.length > 1
              ? ` (${config.dataTypes.length} files)`
              : ""}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Import Seizure Modal                                                */
/* ------------------------------------------------------------------ */

const ImportSeizureModal = ({
  open,
  onClose,
  rows,
  onEdit,
}: {
  open: boolean
  onClose: () => void
  rows: ImportedSeizureRow[]
  onEdit: (row: ImportedSeizureRow) => void
}) => (
  <Modal
    open={open}
    onClose={onClose}
    title={`Import Seizures — ${rows.length} ${
      rows.length === 1 ? "entry" : "entries"
    } found`}
  >
    <div className="w-full max-w-2xl space-y-4">
      <Alert type="warning">
        <strong>Documents not imported.</strong> CSV cannot carry file
        attachments. Click <strong>Edit &amp; Upload Docs</strong> on each entry
        to upload its seizure memo, FIR copy, RC copy and vehicle photos.
      </Alert>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 py-4 text-center">
          No valid rows found in the uploaded file. Check that the headers match
          the template.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  #
                </th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  Reg No
                </th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  Owner
                </th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  Seizure Date
                </th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  Est. Value
                </th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  Docs
                </th>
                <th className="px-3 py-2 text-left font-semibold text-slate-600">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                >
                  <td className="px-3 py-2 text-slate-400">{i + 1}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {row.registrationNumber}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {row.ownerName || "—"}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {row.seizureDate || "—"}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {row.estimatedMarketValue
                      ? `₹${Number(row.estimatedMarketValue).toLocaleString("en-IN")}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      Pending
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        onClose()
                        onEdit(row)
                      }}
                      className="text-xs px-2 gap-1"
                    >
                      <PenSquare size={11} strokeWidth={2} />
                      Edit &amp; Upload Docs
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex justify-end pt-1 border-t border-slate-100">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  </Modal>
)

/* ------------------------------------------------------------------ */
/* Profile Modal                                                       */
/* ------------------------------------------------------------------ */

const ProfileModal = ({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) => {
  const { user } = useAuth()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(user?.name ?? "")
  const [mobile, setMobile] = useState("")
  const [saved, setSaved] = useState(false)

  if (!user) return null
  const displayName = user.name.replace(/\s*\(.*\)$/, "")

  const handleSave = () => {
    setSaved(true)
    setEditing(false)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <Modal open={open} onClose={onClose} title="My Profile">
      <div className="w-full max-w-sm space-y-4">
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          <div className="w-14 h-14 rounded-full bg-police-green flex items-center justify-center text-white text-xl font-bold">
            {displayName
              .split(" ")
              .map((n) => n[0])
              .join("")
              .toUpperCase()
              .slice(0, 2)}
          </div>
          <div>
            <p className="font-semibold text-slate-900">{displayName}</p>
            <p className="text-xs text-slate-500">{user.employeeId}</p>
            <div className="flex gap-1 mt-1">
              <Badge variant="primary">{ROLE_LABELS[user.role]}</Badge>
              {user.policeStation && (
                <Badge variant="default">{user.policeStation}</Badge>
              )}
            </div>
          </div>
        </div>

        {saved && <Alert type="success">Profile updated successfully.</Alert>}

        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
              Full Name
            </label>
            <Input
              id="profile-name"
              value={editing ? name : displayName}
              disabled={!editing}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
              Employee ID
            </label>
            <Input id="profile-empid" value={user.employeeId} disabled />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
              Mobile Number
            </label>
            <Input
              id="profile-mobile"
              placeholder="Enter mobile number"
              value={editing ? mobile : mobile || "—"}
              disabled={!editing}
              onChange={(e) => setMobile(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
              Police Station
            </label>
            <Input
              id="profile-station"
              value={user.policeStation ?? "—"}
              disabled
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
              Role
            </label>
            <Input id="profile-role" value={ROLE_LABELS[user.role]} disabled />
          </div>
        </div>

        <div className="flex justify-between pt-2 border-t border-slate-100">
          {editing ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleSave}>
                Save Changes
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditing(true)}
              >
                Edit Profile
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Change Password Modal                                               */
/* ------------------------------------------------------------------ */

const ChangePasswordModal = ({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) => {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)
  const [saving, setSaving] = useState(false)

  const reset = () => {
    setCurrent("")
    setNext("")
    setConfirm("")
    setError("")
    setSuccess(false)
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleSubmit = () => {
    setError("")
    if (!current) {
      setError("Enter your current password.")
      return
    }
    if (next.length < 8) {
      setError("New password must be at least 8 characters.")
      return
    }
    if (next !== confirm) {
      setError("Passwords do not match.")
      return
    }
    setSaving(true)
    setTimeout(() => {
      setSaving(false)
      setSuccess(true)
      setTimeout(handleClose, 1500)
    }, 800)
  }

  return (
    <Modal open={open} onClose={handleClose} title="Change Password">
      <div className="w-full max-w-sm space-y-4">
        {success ? (
          <Alert type="success">Password changed successfully.</Alert>
        ) : (
          <>
            {error && <Alert type="danger">{error}</Alert>}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
                  Current Password
                </label>
                <Input
                  id="pw-current"
                  type="password"
                  placeholder="Current password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
                  New Password
                </label>
                <Input
                  id="pw-new"
                  type="password"
                  placeholder="Min. 8 characters"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block mb-1">
                  Confirm New Password
                </label>
                <Input
                  id="pw-confirm"
                  type="password"
                  placeholder="Repeat new password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100">
              <Button variant="ghost" size="sm" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSubmit}
                loading={saving}
              >
                Update Password
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                            */
/* ------------------------------------------------------------------ */

const SidebarNav = ({
  menu,
  collapsed,
  pathname,
}: {
  menu: NavItem[]
  collapsed: boolean
  pathname: string
}) => (
  <nav aria-label="Main" className="flex-1 overflow-y-auto py-4">
    {groupMenu(menu).map((group, gi) => (
      <div key={group.section ?? `top-${gi}`} className="mb-4">
        {group.section &&
          (collapsed ? (
            <div className="flex justify-center mb-1" title={group.section}>
              <span className="inline-block text-[8px] font-bold uppercase tracking-widest text-police-muted bg-police-light rounded px-1 py-0.5 select-none">
                {group.section.slice(0, 3)}
              </span>
            </div>
          ) : (
            <p className="px-5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-police-muted">
              {group.section}
            </p>
          ))}
        <ul className="space-y-1 px-2">
          {group.items.map((item) => {
            const active = isNavItemActive(item, pathname)
            const Icon = item.icon
            return (
              <li key={item.route} className="relative group/nav">
                <Link
                  to={`/${item.route}`}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  className={`flex items-center gap-3 py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green ${
                    collapsed
                      ? "justify-center px-2 rounded-md"
                      : "border-l-4 px-3"
                  } ${
                    active
                      ? collapsed
                        ? "bg-police-green/10 text-police-dark"
                        : "border-police-green bg-police-green/10 text-police-dark font-medium"
                      : collapsed
                        ? "text-police-text hover:bg-slate-100"
                        : "border-transparent text-police-text hover:bg-slate-100"
                  }`}
                >
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
                {/* Styled tooltip — only shown when sidebar is collapsed */}
                {collapsed && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 hidden group-hover/nav:block"
                  >
                    <div className="relative bg-slate-900 text-white text-xs font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap shadow-lg">
                      {item.label}
                      <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    ))}
  </nav>
)

/* ------------------------------------------------------------------ */
/* Notifications                                                      */
/* ------------------------------------------------------------------ */

const NotificationsDrawer = ({
  open,
  onClose,
  items,
  loading,
  error,
  onRetry,
  onRead,
  onReadAll,
}: {
  open: boolean
  onClose: () => void
  items: Notification[]
  loading: boolean
  error: boolean
  onRetry: () => void
  onRead: (id: string) => void
  onReadAll: () => void
}) => {
  const unread = items.filter((n) => !n.read).length
  return (
    <Drawer open={open} onClose={onClose} title="Notifications">
      {loading && items.length === 0 ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : error ? (
        <div className="space-y-3 text-center py-6">
          <p className="text-sm text-police-muted">
            Couldn't load notifications.
          </p>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-police-muted">
          You're all caught up.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-police-muted">
              {unread} unread of {items.length}
            </span>
            {unread > 0 && (
              <Button variant="ghost" size="sm" onClick={onReadAll}>
                Mark all read
              </Button>
            )}
          </div>
          <ul className="space-y-2">
            {items.map((n) => (
              <li key={n.id}>
                <Button
                  variant="ghost"
                  onClick={() => onRead(n.id)}
                  className={`w-full justify-start! text-left border ${
                    n.read
                      ? "border-police-border"
                      : "border-police-green/30 bg-police-light"
                  }`}
                >
                  <span className="flex w-full flex-col gap-1">
                    <span className="flex items-center gap-2">
                      {!n.read && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-police-green"
                          aria-label="Unread"
                        />
                      )}
                      <span className="font-semibold text-police-text">
                        {n.title}
                      </span>
                    </span>
                    <span className="text-xs font-normal text-police-muted">
                      {n.message}
                    </span>
                    <span className="text-[11px] font-normal text-police-muted">
                      {new Date(n.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Drawer>
  )
}

/* ------------------------------------------------------------------ */
/* User menu                                                          */
/* ------------------------------------------------------------------ */

const UserMenu = ({
  onProfileClick,
  onChangePasswordClick,
}: {
  onProfileClick: () => void
  onChangePasswordClick: () => void
}) => {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useEscape(open, close)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [open, close])

  if (!user) return null
  const displayName = user.name.replace(/\s*\(.*\)$/, "")
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${displayName} — account menu`}
        className="gap-1.5 px-1.5! border border-slate-200 hover:border-police-green/40 hover:bg-police-light rounded-lg"
        title={displayName}
      >
        {/* Initials avatar */}
        <div className="w-8 h-8 rounded-full bg-police-green flex items-center justify-center text-white text-xs font-bold shrink-0">
          {initials}
        </div>
        <ChevronDown size={14} className="text-police-muted hidden sm:block" />
      </Button>

      {open && (
        <div
          role="menu"
          className="police-panel absolute right-0 z-40 mt-2 w-64 p-2 shadow-lg"
        >
          {/* Identity header */}
          <div className="px-3 py-2 border-b border-police-border mb-2">
            <p className="text-sm font-semibold text-police-text truncate">
              {displayName}
            </p>
            <p className="text-xs text-police-muted">{user.employeeId}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge variant="primary">{ROLE_LABELS[user.role]}</Badge>
              {user.policeStation && (
                <Badge variant="default">{user.policeStation}</Badge>
              )}
            </div>
          </div>

          {/* Profile actions */}
          <Button
            role="menuitem"
            variant="ghost"
            size="sm"
            onClick={() => {
              close()
              onProfileClick()
            }}
            className="w-full justify-start! gap-2 mb-0.5"
          >
            <User size={15} />
            My Profile
          </Button>
          <Button
            role="menuitem"
            variant="ghost"
            size="sm"
            onClick={() => {
              close()
              onChangePasswordClick()
            }}
            className="w-full justify-start! gap-2"
          >
            <KeyRound size={15} />
            Change Password
          </Button>

          <div className="border-t border-police-border mt-2 pt-2">
            <Button
              role="menuitem"
              variant="ghost"
              size="sm"
              onClick={() => {
                close()
                logout()
              }}
              className="w-full justify-start! gap-2 text-police-danger!"
            >
              <LogOut size={15} />
              Sign out
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Global search                                                      */
/* ------------------------------------------------------------------ */

type GlobalSearchField = "vehicleReg" | "firNo" | "seizureId" | "ownerName" | "chassisNo"

const GLOBAL_SEARCH_FIELDS: Record<GlobalSearchField, {
  label: string
  placeholder: string
}> = {
  vehicleReg: { label: "Vehicle Reg No", placeholder: "e.g. TS09EA1234" },
  firNo: { label: "FIR / Crime No", placeholder: "e.g. Cr. No. 124/2026" },
  seizureId: { label: "Seizure ID", placeholder: "e.g. SV-2026-88" },
  ownerName: { label: "Owner / Driver", placeholder: "Enter name…" },
  chassisNo: { label: "Chassis / Engine No", placeholder: "e.g. MAKEA051…" },
}

/* ------------------------------------------------------------------ */
/* Custom SVG notify icon                                             */
/* ------------------------------------------------------------------ */

const NotifyBellSVG = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M12 2a1 1 0 0 1 1 1v.3A6 6 0 0 1 18 9v3.6l1.78 2.67A.5.5 0 0 1 19.37 16H4.63a.5.5 0 0 1-.41-.73L6 12.6V9A6 6 0 0 1 11 3.3V3a1 1 0 0 1 1-1z"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M9.5 16a2.5 2.5 0 0 0 5 0"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
)

/* ------------------------------------------------------------------ */
/* Shell                                                              */
/* ------------------------------------------------------------------ */

export const AppShell = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth()
  const { getMenu, sidebarCollapsed, setSidebarCollapsed } = useNav()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState("")
  const [globalSearchField, setGlobalSearchField] =
    useState<GlobalSearchField>("vehicleReg")
  const [globalSearchDropOpen, setGlobalSearchDropOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifError, setNotifError] = useState(false)
  const [importDropOpen, setImportDropOpen] = useState(false)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [importedRows, setImportedRows] = useState<ImportedSeizureRow[]>([])
  const importFileRef = useRef<HTMLInputElement>(null)
  const [liveResults, setLiveResults] = useState<Seizure[]>([])
  const [liveResultsOpen, setLiveResultsOpen] = useState(false)
  const searchTimerRef = useRef<ReturnType<typeof setTimeout>>()

  const menu = user ? getMenu(user.role) : []
  const denied = (location.state as AccessDeniedState | null)?.accessDenied

  const closeMobile = useCallback(() => setMobileOpen(false), [])
  useEscape(mobileOpen, closeMobile)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const loadNotifications = useCallback(async () => {
    if (!user) return
    setNotifLoading(true)
    setNotifError(false)
    try {
      const list = await apiService.getNotifications(user.role)
      setNotifications(
        [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      )
    } catch {
      setNotifError(true)
    } finally {
      setNotifLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const markRead = async (id: string) => {
    setNotifications((list) =>
      list.map((n) => (n.id === id ? { ...n, read: true } : n)),
    )
    try {
      await apiService.markNotificationRead(id)
    } catch {
      loadNotifications()
    }
  }

  const markAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id)
    setNotifications((list) => list.map((n) => ({ ...n, read: true })))
    try {
      await Promise.all(
        unreadIds.map((id) => apiService.markNotificationRead(id)),
      )
    } catch {
      loadNotifications()
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <div className="flex h-screen flex-col bg-police-light">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-md"
      >
        Skip to content
      </a>

      {/* Topbar */}
      <header className="z-30 relative flex h-16 shrink-0 items-center border-b border-police-border bg-white px-3 sm:px-4">
        <style>{`@keyframes svams-scroll{0%{transform:translateX(0)}100%{transform:translateX(-50%)}}`}</style>
        {/* Left: hamburger + logos + SVAMS with station context */}
        <div className="flex min-w-0 items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            className="px-2! lg:hidden"
          >
            <Menu size={20} />
          </Button>
          <Link
            to={user ? HOME_ROUTES[user.role] : "/"}
            className="flex min-w-0 items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
          >
            <img
              src="/assets/logos/ts-logo.jpeg"
              alt="Government of Telangana"
              className="hidden sm:block h-9 w-auto shrink-0"
            />
            <img
              src="/assets/logos/hyd-city-police.png"
              alt="Hyderabad City Police"
              className="h-9 w-auto shrink-0"
              onError={(e) => {
                ;(e.target as HTMLImageElement).src = LOGO_FALLBACK
              }}
            />
            <span className="flex flex-col leading-tight">
              <span className="text-base font-bold text-police-green">
                SVAMS
              </span>
              <span className="hidden sm:block text-[11px] text-police-muted truncate max-w-[180px]">
                {user?.policeStation ?? "Seized Vehicle Auction Mgmt"}
              </span>
            </span>
          </Link>
        </div>

        {/* Marquee between logo and search — xl screens only */}
        <div
          className="hidden xl:flex flex-1 items-center overflow-hidden min-w-0 mx-4"
          aria-hidden="true"
        >
          <div
            className="whitespace-nowrap text-[11px] font-bold text-police-green/60 tracking-widest uppercase inline-block"
            style={{ animation: "svams-scroll 28s linear infinite" }}
          >
            Seized Vehicle Auction Management System &nbsp;&nbsp;•&nbsp;&nbsp;
            Hyderabad City Police &nbsp;&nbsp;•&nbsp;&nbsp; Seized Vehicle
            Auction Management System &nbsp;&nbsp;•&nbsp;&nbsp; Hyderabad City
            Police &nbsp;&nbsp;•&nbsp;&nbsp;
          </div>
        </div>

        {/* Centre: global search — absolutely centred regardless of left/right widths */}
        {user && user.role !== "Bidder" && (
          <div className="absolute inset-x-0 top-0 bottom-0 hidden md:flex items-center justify-center pointer-events-none">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const q = globalSearch.trim()
                if (q) {
                  navigate(
                    `/ps-vehicle-list?q=${encodeURIComponent(q)}&field=${globalSearchField}`,
                  )
                  setGlobalSearch("")
                  setGlobalSearchDropOpen(false)
                }
              }}
              className="pointer-events-auto flex items-center w-full max-w-md mx-6"
            >
              {/* Parameter selector */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setGlobalSearchDropOpen((o) => !o)}
                  className="flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 bg-slate-100 border border-r-0 border-slate-200 rounded-l-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  {GLOBAL_SEARCH_FIELDS[globalSearchField].label}
                  <ChevronDown size={11} strokeWidth={2} />
                </button>
                {globalSearchDropOpen && (
                  <>
                    {/* backdrop — closes dropdown on outside click */}
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setGlobalSearchDropOpen(false)}
                    />
                    <div className="absolute top-full mt-1 left-0 z-50 bg-white border border-slate-200 rounded-lg shadow-lg py-1 min-w-[185px]">
                      {(Object.keys(
                        GLOBAL_SEARCH_FIELDS,
                      ) as GlobalSearchField[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setGlobalSearchField(key)
                            setGlobalSearchDropOpen(false)
                          }}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-police-light transition-colors ${
                            globalSearchField === key
                              ? "text-police-green font-semibold"
                              : "text-slate-700"
                          }`}
                        >
                          {GLOBAL_SEARCH_FIELDS[key].label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              {/* Search input */}
              <div className="relative flex-1">
                <SearchIcon
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => {
                    const q = e.target.value
                    setGlobalSearch(q)
                    clearTimeout(searchTimerRef.current)
                    if (q.trim().length >= 2) {
                      searchTimerRef.current = setTimeout(() => {
                        apiService
                          .getSeizures({ search: q.trim(), limit: 6 })
                          .then((res) => {
                            setLiveResults(res.data)
                            setLiveResultsOpen(res.data.length > 0)
                          })
                          .catch(() => setLiveResults([]))
                      }, 300)
                    } else {
                      setLiveResults([])
                      setLiveResultsOpen(false)
                    }
                  }}
                  onFocus={() => {
                    if (liveResults.length > 0) setLiveResultsOpen(true)
                  }}
                  placeholder={
                    GLOBAL_SEARCH_FIELDS[globalSearchField].placeholder
                  }
                  className="w-full h-9 pl-9 pr-4 text-sm border border-slate-200 rounded-r-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-police-green/30 focus:border-police-green focus:bg-white transition-colors"
                />

                {/* Live search results dropdown */}
                {liveResultsOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setLiveResultsOpen(false)}
                    />
                    <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
                      <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                          {liveResults.length} result
                          {liveResults.length !== 1 ? "s" : ""}
                        </span>
                        <button
                          type="button"
                          className="text-[10px] text-police-green hover:underline"
                          onClick={() => {
                            setLiveResultsOpen(false)
                            if (globalSearch.trim())
                              navigate(
                                `/ps-vehicle-list?q=${encodeURIComponent(globalSearch.trim())}&field=${globalSearchField}`,
                              )
                          }}
                        >
                          View all →
                        </button>
                      </div>
                      {liveResults.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between px-3 py-2 hover:bg-police-light border-b border-slate-50 last:border-0"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900">
                              {s.vehicle?.registrationNumber ?? s.seizureNumber}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {s.seizedByName} &bull; FIR: {s.firNumber}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 ml-2 shrink-0">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-xs px-2 h-7"
                              onClick={() => {
                                setLiveResultsOpen(false)
                                setGlobalSearch("")
                                navigate(`/ps-vehicle-detail/${s.id}`)
                              }}
                            >
                              View
                            </Button>
                            {user?.role === "PS" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                className="text-xs px-2 h-7 gap-1"
                                onClick={() => {
                                  setLiveResultsOpen(false)
                                  setGlobalSearch("")
                                  navigate("/ps-new-seizure", {
                                    state: {
                                      prefillSeizure: s,
                                    },
                                  })
                                }}
                              >
                                <PenSquare size={11} strokeWidth={2} />
                                Edit
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Right: utility icons + notification + user — ml-auto pins to far right */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-auto">
          {/* Language toggle */}
          <Button
            variant="ghost"
            size="sm"
            title="Switch language (EN / తె)"
            aria-label="Switch language"
            className="px-2! border border-slate-200 hover:border-police-green/40 hover:bg-police-light rounded-lg hidden sm:flex"
          >
            <Languages size={18} />
          </Button>

          {/* Print */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.print()}
            title="Print this page"
            aria-label="Print"
            className="px-2! border border-slate-200 hover:border-police-green/40 hover:bg-police-light rounded-lg hidden sm:flex"
          >
            <Printer size={18} />
          </Button>

          {/* Quick new seizure + import — PS only */}
          {user?.role === "PS" && (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate("/ps-new-seizure")}
                className="hidden md:flex items-center gap-1.5 px-3"
                title="New Seizure Entry"
              >
                <Plus size={15} strokeWidth={2.5} />
                <span className="hidden lg:inline">New Seizure</span>
              </Button>

              {/* Import CSV dropdown */}
              <div className="relative hidden md:flex">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setImportDropOpen((o) => !o)}
                  className="items-center gap-1 px-2.5"
                  title="Import Seizure Entries"
                >
                  <Upload size={14} strokeWidth={2.5} />
                  <span className="hidden lg:inline">Import</span>
                  <ChevronDown size={11} strokeWidth={2} />
                </Button>

                {importDropOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setImportDropOpen(false)}
                    />
                    <div className="absolute right-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg py-1 w-52">
                      <button
                        type="button"
                        className="flex items-center gap-2 w-full px-3 py-2 text-xs text-slate-700 hover:bg-police-light transition-colors"
                        onClick={() => {
                          setImportDropOpen(false)
                          downloadCSV(
                            IMPORT_CSV_HEADERS.join(",") +
                              "\n" +
                              IMPORT_CSV_EXAMPLE.join(","),
                            "svams_seizure_import_template.csv",
                          )
                        }}
                      >
                        <FileDown
                          size={14}
                          strokeWidth={2}
                          className="text-police-green"
                        />
                        Download Template CSV
                      </button>
                      <button
                        type="button"
                        className="flex items-center gap-2 w-full px-3 py-2 text-xs text-slate-700 hover:bg-police-light transition-colors"
                        onClick={() => {
                          setImportDropOpen(false)
                          importFileRef.current?.click()
                        }}
                      >
                        <Upload
                          size={14}
                          strokeWidth={2}
                          className="text-police-green"
                        />
                        Upload Record (.csv)
                      </button>
                    </div>
                  </>
                )}

                <input
                  ref={importFileRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = (ev) => {
                      const text = ev.target?.result as string
                      const rows = parseImportCSV(text)
                      setImportedRows(rows)
                      setImportModalOpen(true)
                      if (rows.length > 0 && user) {
                        const regNos = rows
                          .slice(0, 3)
                          .map((r) => r.registrationNumber)
                          .join(", ")
                        const suffix =
                          rows.length > 3 ? ` +${rows.length - 3} more` : ""
                        apiService.addActivityLog({
                          type: "csv_import",
                          title: "Bulk CSV import",
                          description: `${rows.length} vehicle${
                            rows.length > 1 ? "s" : ""
                          } imported via CSV: ${regNos}${suffix}`,
                          performedBy: user.name,
                          performedByRole: user.role,
                          timestamp: new Date().toISOString(),
                          metadata: {
                            count: String(rows.length),
                            source: "csv",
                          },
                        })
                      }
                    }
                    reader.readAsText(file)
                    e.target.value = ""
                  }}
                />
              </div>
            </>
          )}

          {/* Notifications */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setBellOpen(true)
              loadNotifications()
            }}
            aria-label={
              unreadCount
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
            }
            className="relative px-2! border border-slate-200 hover:border-police-green/40 hover:bg-police-light rounded-lg"
          >
            <NotifyBellSVG />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-police-danger px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>

          <UserMenu
            onProfileClick={() => setProfileOpen(true)}
            onChangePasswordClick={() => setChangePasswordOpen(true)}
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Desktop sidebar */}
        <aside
          className={`hidden lg:flex shrink-0 flex-col border-r border-police-border bg-white transition-[width] duration-200 ${
            sidebarCollapsed ? "w-[64px]" : "w-64"
          }`}
        >
          <SidebarNav
            menu={menu}
            collapsed={sidebarCollapsed}
            pathname={location.pathname}
          />

          {/* Export Data button */}
          <div className="border-t border-slate-200 px-2 py-2">
            <button
              onClick={() => setExportOpen(true)}
              title={sidebarCollapsed ? "Export Data" : undefined}
              className={`flex w-full items-center gap-3 rounded-md py-2 text-sm text-police-muted hover:bg-slate-100 hover:text-police-text transition-colors ${
                sidebarCollapsed ? "justify-center px-2" : "px-3"
              }`}
            >
              <DownloadIcon size={16} className="shrink-0" />
              {!sidebarCollapsed && (
                <span className="truncate">Export Data</span>
              )}
            </button>
          </div>

          {/* Collapse toggle */}
          <div className="border-t border-slate-200 p-2">
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={`flex w-full items-center gap-2 rounded-md py-2 text-xs font-medium text-police-muted transition-colors hover:bg-slate-100 hover:text-police-text ${
                sidebarCollapsed ? "justify-center px-2" : "justify-start px-3"
              }`}
            >
              {sidebarCollapsed ? (
                <ChevronRight size={18} strokeWidth={2.5} />
              ) : (
                <>
                  <ChevronLeft size={16} />
                  Collapse
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={closeMobile}
              aria-hidden="true"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-lg"
            >
              <div className="flex h-16 items-center justify-between border-b border-police-border px-4">
                <span className="text-sm font-semibold text-police-text">
                  Menu
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={closeMobile}
                  aria-label="Close menu"
                  className="px-2!"
                >
                  <Close size={20} />
                </Button>
              </div>
              <SidebarNav
                menu={menu}
                collapsed={false}
                pathname={location.pathname}
              />
              <div className="border-t border-slate-200 px-2 py-2">
                <button
                  onClick={() => {
                    closeMobile()
                    setExportOpen(true)
                  }}
                  className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-police-muted hover:bg-slate-100 hover:text-police-text transition-colors"
                >
                  <DownloadIcon size={16} className="shrink-0" />
                  <span>Export Data</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Page content */}
        <main
          id="main"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-4 focus:outline-none sm:p-6 lg:p-8"
        >
          <div className="mx-auto max-w-[1440px]">
            {denied && (
              <Alert type="warning" className="mb-4">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    You don't have access to <code>{denied}</code>. You've been
                    taken to your home page.
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      navigate(location.pathname, {
                        replace: true,
                        state: null,
                      })
                    }
                    aria-label="Dismiss"
                    className="px-2!"
                  >
                    <Close size={16} />
                  </Button>
                </div>
              </Alert>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Drawers & modals */}
      <NotificationsDrawer
        open={bellOpen}
        onClose={() => setBellOpen(false)}
        items={notifications}
        loading={notifLoading}
        error={notifError}
        onRetry={loadNotifications}
        onRead={markRead}
        onReadAll={markAllRead}
      />
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
      <ImportSeizureModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        rows={importedRows}
        onEdit={(row) => {
          const idx = importedRows.indexOf(row)
          navigate("/ps-new-seizure", {
            state: {
              prefillRow: row,
              startAtDocs: true,
              csvRows: importedRows,
              csvRowIndex: idx,
            },
          })
        }}
      />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
    </div>
  )
}
