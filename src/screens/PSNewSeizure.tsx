/**
 * SVAMS — New Seizure Entry (6-step wizard)
 * Police Station role — registers a newly seized vehicle through SHO approval.
 *
 * Steps: Vehicle Details → Seizure Details → Owner & RTA →
 *        Documents → Valuation → Review & Submit
 */

import { useState, useRef, useEffect } from "react"
import { useNavigate, useLocation, Link } from "react-router-dom"
import type { Seizure, VehicleType } from "../api/types"
import { VEHICLE_SUB_CATEGORIES } from "../api/constants"
import { apiService } from "../api/service"
import { useAuth } from "../contexts/AuthContext"
import {
  Card,
  Button,
  Input,
  Select,
  Textarea,
  Checkbox,
  RadioGroup,
  Alert,
} from "../shared/ui"
import {
  ChevronRight,
  Save,
  X,
  Search,
  CheckCircle2,
  Upload,
  FileText,
  CheckCircle,
  AlertCircleIcon,
  Truck as TruckIcon,
  User,
  ClipboardIcon,
  DollarSign,
  LayoutDashboard,
} from "lucide-react"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SeizureForm {
  // Step 1
  registrationNumber: string
  chassisNumber: string
  engineNumber: string
  trNumber: string
  make: string
  model: string
  year: string
  vehicleType: string
  vehicleSubCategory: string
  color: string
  fuelType: string
  odometer: string

  // Step 2
  seizureMemoNumber: string
  seizureDateTime: string
  placeOfSeizure: string
  firNumber: string
  investigatingOfficer: string
  policeStation: string
  policeStationId: string
  sourceDepartment: string
  district: string
  vehicleCategory: string
  custodyLocation: string
  storageLocation: string
  keysAvailable: string
  conditionNotes: string

  // Step 3
  ownerName: string
  mobileNumber: string
  registeredAddress: string
  rcStatus: string
  insuranceValidity: string
  fitnessCertificate: string
  hypothecation: string
  verificationSource: string
  referenceNumber: string
  ownerVerified: boolean

  // Step 5
  estimatedMarketValue: string
  valuationOfficer: string
  valuationDate: string
  valuationRemarks: string

  // Step 6
  confirmAccuracy: boolean
}

interface DocFile {
  key: string
  label: string
  required: boolean
  status: "uploaded" | "pending"
  fileName: string
}

// ---------------------------------------------------------------------------
// Step configuration
// ---------------------------------------------------------------------------

const STEPS = [
  { id: "vehicle", label: "Vehicle Details", icon: TruckIcon },
  { id: "seizure", label: "Seizure Details", icon: ClipboardIcon },
  { id: "owner", label: "Owner & RTA", icon: User },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "valuation", label: "Valuation", icon: DollarSign },
  { id: "review", label: "Review & Submit", icon: CheckCircle },
] as const

type StepId = typeof STEPS[number]["id"]

// ---------------------------------------------------------------------------
// Initial state
// ---------------------------------------------------------------------------

const EMPTY_FORM: SeizureForm = {
  registrationNumber: "",
  chassisNumber: "",
  engineNumber: "",
  trNumber: "",
  make: "",
  model: "",
  year: "",
  vehicleType: "",
  vehicleSubCategory: "",
  color: "",
  fuelType: "",
  odometer: "",
  seizureMemoNumber: "",
  seizureDateTime: "",
  placeOfSeizure: "",
  firNumber: "",
  investigatingOfficer: "",
  policeStation: "",
  policeStationId: "",
  sourceDepartment: "",
  district: "",
  vehicleCategory: "",
  custodyLocation: "",
  storageLocation: "",
  keysAvailable: "",
  conditionNotes: "",
  ownerName: "",
  mobileNumber: "",
  registeredAddress: "",
  rcStatus: "",
  insuranceValidity: "",
  fitnessCertificate: "",
  hypothecation: "",
  verificationSource: "",
  referenceNumber: "",
  ownerVerified: false,
  estimatedMarketValue: "",
  valuationOfficer: "",
  valuationDate: "",
  valuationRemarks: "",
  confirmAccuracy: false,
}

// Mock registry of vehicles already in the system (for duplicate detection)
const MOCK_EXISTING_ENTRIES = new Set([
  "TS09AB1234",
  "TS09CD5678",
  "TS09EF9012",
  "TS09GH3456",
  "TS09IJ7890",
])

const INITIAL_DOCS: DocFile[] = [
  {
    key: "seizureMemo",
    label: "Seizure Memo",
    required: true,
    status: "uploaded",
    fileName: "seizure_memo_BH2025.pdf",
  },
  {
    key: "rcCopy",
    label: "RC Copy",
    required: true,
    status: "uploaded",
    fileName: "rc_TS09EA1234.pdf",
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
    status: "uploaded",
    fileName: "4 photos uploaded",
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

// ---------------------------------------------------------------------------
// Field label constant
// ---------------------------------------------------------------------------

const LBL =
  "text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5 block"
const REQ = <span className="text-red-500 ml-0.5">*</span>

// ---------------------------------------------------------------------------
// Stepper
// ---------------------------------------------------------------------------

interface StepperBarProps {
  steps: typeof STEPS
  activeStep: number
  completedSteps: StepId[]
}

const StepperBar = ({ steps, activeStep, completedSteps }: StepperBarProps) => (
  <div className="w-full overflow-x-auto">
    <div className="flex items-start gap-0 min-w-max">
      {steps.map((step, i) => {
        const done = completedSteps.includes(step.id)
        const active = activeStep === i
        const isLast = i === steps.length - 1
        return (
          <div key={step.id} className="flex items-start">
            <div className="flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${
                  done
                    ? "bg-police-green border-police-green"
                    : active
                      ? "bg-police-green border-police-green"
                      : "bg-white border-slate-300"
                }`}
              >
                {done ? (
                  <CheckCircle2
                    size={14}
                    className="text-white"
                    strokeWidth={2.5}
                  />
                ) : (
                  <span
                    className={`text-[11px] font-bold ${
                      active ? "text-white" : "text-slate-400"
                    }`}
                  >
                    {i + 1}
                  </span>
                )}
              </div>
              <span
                className={`mt-1.5 text-[10px] font-medium text-center leading-tight max-w-[72px] ${
                  done || active ? "text-slate-700" : "text-slate-400"
                }`}
              >
                {step.label}
              </span>
            </div>
            {!isLast && (
              <div
                className={`flex-1 h-px mt-4 w-8 mx-1 ${
                  done ? "bg-police-green" : "bg-slate-200"
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// Step 1 — Vehicle Details
// ---------------------------------------------------------------------------

interface Step1Props {
  form: SeizureForm
  set: (patch: Partial<SeizureForm>) => void
  onVahanFetch: () => void
  fetching: boolean
  onRegNoBlur: () => void
  onVehicleTypeChange: (type: string) => void
}

const Step1 = ({
  form,
  set,
  onVahanFetch,
  fetching,
  onRegNoBlur,
  onVehicleTypeChange,
}: Step1Props) => (
  <div className="space-y-5">
    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
      <TruckIcon size={16} className="text-police-green" strokeWidth={2} />
      Step 1 of 6 — Vehicle Details
    </h2>

    {/* Reg No + VAHAN fetch */}
    <div>
      <label className={LBL}>Registration Number{REQ}</label>
      <div className="flex gap-2">
        <Input
          id="registrationNumber"
          placeholder="TS09EA1234"
          value={form.registrationNumber}
          onChange={(e) => set({ registrationNumber: e.target.value })}
          onBlur={onRegNoBlur}
          className="flex-1"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onVahanFetch}
          loading={fetching}
          className="shrink-0 border border-slate-200 text-police-green hover:bg-police-green/5 px-3"
        >
          <Search size={14} strokeWidth={2} className="mr-1.5" />
          Fetch from VAHAN
        </Button>
      </div>
      <p className="text-[10px] text-slate-400 mt-1">
        Enter registration number and click "Fetch from VAHAN" to auto-populate
        vehicle details.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Chassis Number{REQ}</label>
        <Input
          id="chassisNumber"
          placeholder="MAKEA051SK2567890"
          value={form.chassisNumber}
          onChange={(e) => set({ chassisNumber: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Engine Number{REQ}</label>
        <Input
          id="engineNumber"
          placeholder="HA10EBK3456789"
          value={form.engineNumber}
          onChange={(e) => set({ engineNumber: e.target.value })}
        />
      </div>
    </div>

    <div className="md:w-1/2">
      <label className={LBL}>TR Number (Traffic Receipt)</label>
      <Input
        id="trNumber"
        placeholder="TR/HYD/2025/00123"
        value={form.trNumber}
        onChange={(e) => set({ trNumber: e.target.value })}
      />
      <p className="text-[10px] text-slate-400 mt-1">
        Issued by Traffic dept. — mandatory for traffic seizures.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Make / Manufacturer{REQ}</label>
        <Input
          id="make"
          placeholder="Honda"
          value={form.make}
          onChange={(e) => set({ make: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Model{REQ}</label>
        <Input
          id="model"
          placeholder="Activa 6G"
          value={form.model}
          onChange={(e) => set({ model: e.target.value })}
        />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Year of Manufacture{REQ}</label>
        <Input
          id="year"
          type="number"
          placeholder="2022"
          value={form.year}
          onChange={(e) => set({ year: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Vehicle Type{REQ}</label>
        <Select
          id="vehicleType"
          value={form.vehicleType}
          onChange={(e) => onVehicleTypeChange(e.target.value)}
          options={[
            { value: "2W", label: "Two-Wheeler" },
            { value: "3W", label: "Three-Wheeler" },
            { value: "LMV", label: "Light Motor Vehicle" },
            { value: "LGV", label: "Light Goods Vehicle" },
            { value: "MMV", label: "Medium Motor Vehicle" },
            { value: "HMV", label: "Heavy Motor Vehicle" },
            { value: "Farm", label: "Farm Equipment" },
            { value: "Construction", label: "Construction Equipment" },
            { value: "Special", label: "Special Purpose" },
          ]}
        />
      </div>
    </div>

    {form.vehicleType && (
      <div className="md:w-1/2">
        <label className={LBL}>Sub-Category</label>
        <Select
          id="vehicleSubCategory"
          value={form.vehicleSubCategory}
          onChange={(e) => set({ vehicleSubCategory: e.target.value })}
          options={[
            { value: "", label: "— Select sub-category —" },
            ...(VEHICLE_SUB_CATEGORIES[form.vehicleType as VehicleType] ?? []).map(
              (s) => ({ value: s, label: s }),
            ),
          ]}
        />
      </div>
    )}

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Color{REQ}</label>
        <Input
          id="color"
          placeholder="Pearl Igneous Black"
          value={form.color}
          onChange={(e) => set({ color: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Fuel Type{REQ}</label>
        <Select
          id="fuelType"
          value={form.fuelType}
          onChange={(e) => set({ fuelType: e.target.value })}
          options={[
            { value: "petrol", label: "Petrol" },
            { value: "diesel", label: "Diesel" },
            { value: "ev", label: "Electric (EV)" },
            { value: "cng", label: "CNG" },
            { value: "hybrid", label: "Hybrid" },
          ]}
        />
      </div>
    </div>

    <div className="md:w-1/2">
      <label className={LBL}>Odometer Reading (km)</label>
      <Input
        id="odometer"
        type="number"
        placeholder="12450"
        value={form.odometer}
        onChange={(e) => set({ odometer: e.target.value })}
      />
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// Step 2 — Seizure Details
// ---------------------------------------------------------------------------

interface Step2Props {
  form: SeizureForm
  set: (patch: Partial<SeizureForm>) => void
}

const Step2 = ({ form, set }: Step2Props) => (
  <div className="space-y-5">
    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
      <ClipboardIcon size={16} className="text-police-green" strokeWidth={2} />
      Step 2 of 6 — Seizure Details
    </h2>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Seizure Memo Number{REQ}</label>
        <Input
          id="seizureMemoNumber"
          placeholder="BH/PS/2025/0123"
          value={form.seizureMemoNumber}
          onChange={(e) => set({ seizureMemoNumber: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Date &amp; Time of Seizure{REQ}</label>
        <Input
          id="seizureDateTime"
          type="date"
          value={form.seizureDateTime}
          onChange={(e) => set({ seizureDateTime: e.target.value })}
        />
      </div>
    </div>

    <div>
      <label className={LBL}>Place of Seizure{REQ}</label>
      <Input
        id="placeOfSeizure"
        placeholder="Banjara Hills Road No.12, Near Jubilee Hills Check Post"
        value={form.placeOfSeizure}
        onChange={(e) => set({ placeOfSeizure: e.target.value })}
      />
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Case / FIR Number{REQ}</label>
        <Input
          id="firNumber"
          placeholder="123/2025"
          value={form.firNumber}
          onChange={(e) => set({ firNumber: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Investigating Officer</label>
        <Input
          id="investigatingOfficer"
          placeholder="Sub-Inspector T. Venkat Rao"
          value={form.investigatingOfficer}
          onChange={(e) => set({ investigatingOfficer: e.target.value })}
        />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Police Station{REQ}</label>
        <Input
          id="policeStation"
          placeholder="Banjara Hills PS"
          value={form.policeStation}
          onChange={(e) => set({ policeStation: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Source Department{REQ}</label>
        <Select
          id="sourceDepartment"
          value={form.sourceDepartment}
          onChange={(e) => set({ sourceDepartment: e.target.value })}
          options={[
            { value: "Traffic", label: "Traffic — Seized by Traffic dept." },
            { value: "LawAndOrder", label: "Law & Order — Crime / L&O seizure" },
            { value: "Abandoned", label: "Abandoned — Unclaimed / abandoned vehicle" },
          ]}
        />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>District</label>
        <Input
          id="district"
          placeholder="Hyderabad"
          value={form.district}
          onChange={(e) => set({ district: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Storage Location{REQ}</label>
        <Input
          id="storageLocation"
          placeholder="PS Yard — Banjara Hills"
          value={form.storageLocation}
          onChange={(e) => set({ storageLocation: e.target.value })}
        />
      </div>
    </div>

    <div>
      <label className={LBL}>Vehicle Category{REQ}</label>
      <RadioGroup
        name="vehicleCategory"
        value={form.vehicleCategory}
        onChange={(e) => set({ vehicleCategory: e.target.value })}
        options={[
          {
            value: "crime",
            label: "Crime Vehicle — Vehicle used in commission of offence",
          },
          {
            value: "victim",
            label: "Victim Vehicle — Vehicle stolen or victim's property",
          },
        ]}
      />
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Custody Location{REQ}</label>
        <Input
          id="custodyLocation"
          placeholder="PS Yard — Banjara Hills"
          value={form.custodyLocation}
          onChange={(e) => set({ custodyLocation: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Keys Available{REQ}</label>
        <Select
          id="keysAvailable"
          value={form.keysAvailable}
          onChange={(e) => set({ keysAvailable: e.target.value })}
          options={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
            { value: "partial", label: "Partial (one key missing)" },
          ]}
        />
      </div>
    </div>

    <div>
      <label className={LBL}>Condition Notes</label>
      <Textarea
        id="conditionNotes"
        placeholder="Good — minor scratches on rear panel"
        value={form.conditionNotes}
        onChange={(e) => set({ conditionNotes: e.target.value })}
        rows={3}
      />
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// Step 3 — Owner & RTA
// ---------------------------------------------------------------------------

interface Step3Props {
  form: SeizureForm
  set: (patch: Partial<SeizureForm>) => void
  ownerFetched: boolean
}

const Step3 = ({ form, set, ownerFetched }: Step3Props) => (
  <div className="space-y-5">
    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
      <User size={16} className="text-police-green" strokeWidth={2} />
      Step 3 of 6 — Owner &amp; RTA Details
    </h2>

    {ownerFetched && (
      <Alert type="info">
        Owner details auto-fetched from VAHAN database. Verify and confirm
        below.
      </Alert>
    )}

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Owner Name{REQ}</label>
        <Input
          id="ownerName"
          placeholder="Ramesh Kumar Reddy"
          value={form.ownerName}
          onChange={(e) => set({ ownerName: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Mobile Number{REQ}</label>
        <Input
          id="mobileNumber"
          placeholder="9XXXXXXXX1"
          value={form.mobileNumber}
          onChange={(e) => set({ mobileNumber: e.target.value })}
        />
      </div>
    </div>

    <div>
      <label className={LBL}>Registered Address{REQ}</label>
      <Textarea
        id="registeredAddress"
        placeholder="4-5-678, Dilsukhnagar, Hyderabad — 500060"
        value={form.registeredAddress}
        onChange={(e) => set({ registeredAddress: e.target.value })}
        rows={2}
      />
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <div>
        <label className={LBL}>RC Status</label>
        <Select
          id="rcStatus"
          value={form.rcStatus}
          onChange={(e) => set({ rcStatus: e.target.value })}
          options={[
            { value: "active", label: "Active" },
            { value: "expired", label: "Expired" },
            { value: "cancelled", label: "Cancelled" },
            { value: "suspended", label: "Suspended" },
          ]}
        />
      </div>
      <div>
        <label className={LBL}>Insurance Validity</label>
        <Input
          id="insuranceValidity"
          type="date"
          value={form.insuranceValidity}
          onChange={(e) => set({ insuranceValidity: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Fitness Certificate</label>
        <Input
          id="fitnessCertificate"
          placeholder="Valid till 08-Mar-2026"
          value={form.fitnessCertificate}
          onChange={(e) => set({ fitnessCertificate: e.target.value })}
        />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label className={LBL}>Hypothecation</label>
        <Input
          id="hypothecation"
          placeholder="None"
          value={form.hypothecation}
          onChange={(e) => set({ hypothecation: e.target.value })}
        />
      </div>
      <div>
        <label className={LBL}>Verification Source</label>
        <Input
          id="verificationSource"
          placeholder="VAHAN API + Physical RC"
          value={form.verificationSource}
          onChange={(e) => set({ verificationSource: e.target.value })}
        />
      </div>
    </div>

    <div className="md:w-1/2">
      <label className={LBL}>Reference Number</label>
      <Input
        id="referenceNumber"
        placeholder="VAHAN-2025-11234"
        value={form.referenceNumber}
        onChange={(e) => set({ referenceNumber: e.target.value })}
      />
    </div>

    <div className="border border-slate-200 rounded-lg p-4 bg-slate-50">
      <Checkbox
        id="ownerVerified"
        label="Mark as verified — details match RC document"
        checked={form.ownerVerified}
        onChange={(e) => set({ ownerVerified: e.target.checked })}
      />
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// Step 4 — Documents
// ---------------------------------------------------------------------------

interface DocRowProps {
  doc: DocFile
  onUpload: (key: string, fileName: string) => void
}

const DocRow = ({ doc, onUpload }: DocRowProps) => {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onUpload(doc.key, file.name)
  }

  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 last:border-0">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
            doc.status === "uploaded" ? "bg-green-50" : "bg-slate-100"
          }`}
        >
          {doc.status === "uploaded" ? (
            <CheckCircle2
              size={14}
              className="text-green-600"
              strokeWidth={2.5}
            />
          ) : (
            <AlertCircleIcon
              size={14}
              className="text-slate-400"
              strokeWidth={2}
            />
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-700">
            {doc.label}
            {doc.required && <span className="text-red-500 ml-0.5">*</span>}
          </p>
          {doc.fileName ? (
            <p className="text-xs text-slate-500 truncate">{doc.fileName}</p>
          ) : (
            <p className="text-xs text-slate-400">No file uploaded</p>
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
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={handleChange}
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-xs border border-slate-200 px-3 h-7"
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={12} strokeWidth={2} className="mr-1.5" />
          {doc.status === "uploaded" ? "Replace" : "Upload"}
        </Button>
      </div>
    </div>
  )
}

interface Step4Props {
  docs: DocFile[]
  onUpload: (key: string, fileName: string) => void
}

const Step4 = ({ docs, onUpload }: Step4Props) => {
  const uploadedCount = docs.filter((d) => d.status === "uploaded").length
  const requiredPending = docs.filter(
    (d) => d.required && d.status === "pending",
  )

  return (
    <div className="space-y-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <FileText size={16} className="text-police-green" strokeWidth={2} />
        Step 4 of 6 — Documents
      </h2>

      <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
        <span className="text-sm text-slate-600">
          {uploadedCount} of {docs.length} documents uploaded
        </span>
        {requiredPending.length > 0 ? (
          <span className="text-xs text-amber-600 font-medium">
            {requiredPending.length} required document
            {requiredPending.length > 1 ? "s" : ""} pending
          </span>
        ) : (
          <span className="text-xs text-green-600 font-medium">
            All required documents uploaded
          </span>
        )}
      </div>

      <Card padding="none">
        <div className="px-4 py-1">
          {docs.map((doc) => (
            <DocRow key={doc.key} doc={doc} onUpload={onUpload} />
          ))}
        </div>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 5 — Valuation
// ---------------------------------------------------------------------------

interface Step5Props {
  form: SeizureForm
  set: (patch: Partial<SeizureForm>) => void
  reportFile: string
  onReportUpload: (fileName: string) => void
}

const Step5 = ({ form, set, reportFile, onReportUpload }: Step5Props) => {
  const reportRef = useRef<HTMLInputElement>(null)

  const handleReportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onReportUpload(file.name)
  }

  return (
    <div className="space-y-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <DollarSign size={16} className="text-police-green" strokeWidth={2} />
        Step 5 of 6 — Valuation
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className={LBL}>Estimated Market Value (₹){REQ}</label>
          <Input
            id="estimatedMarketValue"
            type="number"
            placeholder="125000"
            value={form.estimatedMarketValue}
            onChange={(e) => set({ estimatedMarketValue: e.target.value })}
          />
          {form.estimatedMarketValue && (
            <p className="text-xs text-slate-500 mt-1">
              ₹{Number(form.estimatedMarketValue).toLocaleString("en-IN")}
            </p>
          )}
        </div>
        <div>
          <label className={LBL}>Valuation Officer{REQ}</label>
          <Input
            id="valuationOfficer"
            placeholder="Sub-Inspector T. Venkat Rao"
            value={form.valuationOfficer}
            onChange={(e) => set({ valuationOfficer: e.target.value })}
          />
        </div>
      </div>

      <div className="md:w-1/2">
        <label className={LBL}>Valuation Date{REQ}</label>
        <Input
          id="valuationDate"
          type="date"
          value={form.valuationDate}
          onChange={(e) => set({ valuationDate: e.target.value })}
        />
      </div>

      {/* PDF drag-and-drop zone */}
      <div>
        <label className={LBL}>Valuation Report PDF</label>
        <input
          ref={reportRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={handleReportChange}
        />
        <div
          className="border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-police-green/40 hover:bg-police-green/5 transition-colors"
          onClick={() => reportRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const file = e.dataTransfer.files?.[0]
            if (file) onReportUpload(file.name)
          }}
        >
          {reportFile ? (
            <>
              <CheckCircle2
                size={28}
                className="text-green-500"
                strokeWidth={2}
              />
              <p className="text-sm font-medium text-slate-700">{reportFile}</p>
              <p className="text-xs text-slate-400">Click to replace</p>
            </>
          ) : (
            <>
              <Upload size={28} className="text-slate-300" strokeWidth={1.5} />
              <p className="text-sm text-slate-600">
                Drag &amp; drop PDF here, or{" "}
                <span className="text-police-green font-medium">
                  Choose File
                </span>
              </p>
              <p className="text-xs text-slate-400">
                PDF files only, max 10 MB
              </p>
            </>
          )}
        </div>
      </div>

      <div>
        <label className={LBL}>Remarks</label>
        <Textarea
          id="valuationRemarks"
          placeholder="Additional valuation notes..."
          value={form.valuationRemarks}
          onChange={(e) => set({ valuationRemarks: e.target.value })}
          rows={3}
        />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Step 6 — Review & Submit
// ---------------------------------------------------------------------------

interface ReviewRowProps {
  label: string
  value: string
}

const ReviewRow = ({ label, value }: ReviewRowProps) => (
  <div className="flex items-start justify-between gap-4 py-2 border-b border-slate-100 last:border-0">
    <span className="text-xs font-medium text-slate-500 w-40 shrink-0">
      {label}
    </span>
    <span className="text-sm text-slate-800 font-medium text-right">
      {value || "—"}
    </span>
  </div>
)

interface ReviewSectionProps {
  title: string
  icon: React.ElementType
  children: React.ReactNode
}

const ReviewSection = ({ title, icon: Icon, children }: ReviewSectionProps) => (
  <Card padding="none">
    <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50">
      <Icon size={14} className="text-police-green" strokeWidth={2} />
      <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
        {title}
      </span>
    </div>
    <div className="px-4 py-1">{children}</div>
  </Card>
)

interface Step6Props {
  form: SeizureForm
  set: (patch: Partial<SeizureForm>) => void
  submitting: boolean
  onSubmit: () => void
}

const VEHICLE_TYPE_LABELS: Record<string, string> = {
  "2W": "Two-Wheeler",
  "3W": "Three-Wheeler",
  LMV: "Light Motor Vehicle",
  LGV: "Light Goods Vehicle",
  MMV: "Medium Motor Vehicle",
  HMV: "Heavy Motor Vehicle",
  Farm: "Farm Equipment",
  Construction: "Construction Equipment",
  Special: "Special Purpose",
}
const FUEL_LABELS: Record<string, string> = {
  petrol: "Petrol",
  diesel: "Diesel",
  ev: "Electric (EV)",
  cng: "CNG",
  hybrid: "Hybrid",
}
const CATEGORY_LABELS: Record<string, string> = {
  crime: "Crime Vehicle",
  victim: "Victim Vehicle",
}

const Step6 = ({ form, set }: Step6Props) => (
  <div className="space-y-5">
    <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
      <LayoutDashboard
        size={16}
        className="text-police-green"
        strokeWidth={2}
      />
      Step 6 of 6 — Review &amp; Submit
    </h2>

    <Alert type="info">
      Review all details carefully before submission. Once submitted, the case
      will be forwarded to the SHO for approval.
    </Alert>

    <ReviewSection title="Vehicle Details" icon={TruckIcon}>
      <ReviewRow label="Registration No" value={form.registrationNumber} />
      <ReviewRow label="Chassis No" value={form.chassisNumber} />
      <ReviewRow
        label="Make / Model"
        value={[form.make, form.model].filter(Boolean).join(" ")}
      />
      <ReviewRow label="Year" value={form.year} />
      <ReviewRow
        label="Vehicle Type"
        value={VEHICLE_TYPE_LABELS[form.vehicleType] ?? form.vehicleType}
      />
      {form.vehicleSubCategory && (
        <ReviewRow label="Sub-Category" value={form.vehicleSubCategory} />
      )}
      <ReviewRow
        label="Fuel"
        value={FUEL_LABELS[form.fuelType] ?? form.fuelType}
      />
      <ReviewRow label="Color" value={form.color} />
    </ReviewSection>

    <ReviewSection title="Seizure Details" icon={ClipboardIcon}>
      <ReviewRow label="Memo No" value={form.seizureMemoNumber} />
      <ReviewRow label="Date of Seizure" value={form.seizureDateTime} />
      <ReviewRow label="FIR No" value={form.firNumber} />
      <ReviewRow
        label="Category"
        value={CATEGORY_LABELS[form.vehicleCategory] ?? form.vehicleCategory}
      />
      <ReviewRow label="Police Station" value={form.policeStation} />
      <ReviewRow label="Custody Location" value={form.custodyLocation} />
    </ReviewSection>

    <ReviewSection title="Owner & RTA" icon={User}>
      <ReviewRow label="Owner Name" value={form.ownerName} />
      <ReviewRow label="Mobile" value={form.mobileNumber} />
      <ReviewRow label="Address" value={form.registeredAddress} />
      <ReviewRow label="RC Status" value={form.rcStatus} />
    </ReviewSection>

    <ReviewSection title="Valuation" icon={DollarSign}>
      <ReviewRow
        label="Estimated Value"
        value={
          form.estimatedMarketValue
            ? `₹${Number(form.estimatedMarketValue).toLocaleString("en-IN")}`
            : ""
        }
      />
      <ReviewRow label="Valuation Officer" value={form.valuationOfficer} />
      <ReviewRow label="Valuation Date" value={form.valuationDate} />
    </ReviewSection>

    <div className="border border-police-green/20 rounded-lg p-4 bg-police-green/5">
      <Checkbox
        id="confirmAccuracy"
        label="I confirm that all the above details are accurate and the documents uploaded are genuine."
        checked={form.confirmAccuracy}
        onChange={(e) => set({ confirmAccuracy: e.target.checked })}
      />
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// Duplicate-entry warning modal
// ---------------------------------------------------------------------------

interface DuplicateModalProps {
  regNo: string
  onEdit: () => void
  onCreateNew: () => void
  onClose: () => void
}

const DuplicateModal = ({
  regNo,
  onEdit,
  onCreateNew,
  onClose,
}: DuplicateModalProps) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
    <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
          <AlertCircleIcon
            size={20}
            className="text-amber-600"
            strokeWidth={2}
          />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Duplicate Entry Detected
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Vehicle {regNo} is already in the system
          </p>
        </div>
      </div>
      <p className="text-sm text-slate-600">
        A seizure record for{" "}
        <span className="font-semibold text-slate-800">{regNo}</span> already
        exists. Would you like to view and edit the existing entry, or continue
        creating a new record?
      </p>
      <div className="flex flex-col sm:flex-row gap-2 pt-1">
        <Button variant="primary" onClick={onEdit} className="flex-1">
          View / Edit Existing
        </Button>
        <Button variant="secondary" onClick={onCreateNew} className="flex-1">
          Create New Anyway
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="sm:w-auto px-3 border border-slate-200"
        >
          <X size={14} strokeWidth={2} />
        </Button>
      </div>
    </div>
  </div>
)

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

interface PrefillRow {
  registrationNumber?: string
  chassisNumber?: string
  engineNumber?: string
  make?: string
  model?: string
  year?: string
  vehicleType?: string
  color?: string
  fuelType?: string
  odometer?: string
  seizureMemoNumber?: string
  seizureDate?: string
  placeOfSeizure?: string
  firNumber?: string
  investigatingOfficer?: string
  policeStation?: string
  district?: string
  vehicleCategory?: string
  custodyLocation?: string
  keysAvailable?: string
  conditionNotes?: string
  ownerName?: string
  mobileNumber?: string
  registeredAddress?: string
  rcStatus?: string
  insuranceValidity?: string
  fitnessCertificate?: string
  hypothecation?: string
  verificationSource?: string
  referenceNumber?: string
  estimatedMarketValue?: string
  valuationOfficer?: string
  valuationDate?: string
  valuationRemarks?: string
}

interface NewSeizureState {
  prefillRow?: PrefillRow
  prefillSeizure?: Seizure
  startAtDocs?: boolean
  csvRows?: PrefillRow[]
  csvRowIndex?: number
}

export const PSNewSeizure = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const incomingState = (location.state ?? {}) as NewSeizureState
  const csvRows = incomingState.csvRows ?? []
  const csvRowIndex = incomingState.csvRowIndex ?? 0
  const inCsvFlow = csvRows.length > 0

  const [activeStep, setActiveStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<StepId[]>([])
  const [form, setForm] = useState<SeizureForm>(EMPTY_FORM)
  const [docs, setDocs] = useState<DocFile[]>(INITIAL_DOCS)
  const [reportFile, setReportFile] = useState("")
  const [savingDraft, setSavingDraft] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [fetchingVahan, setFetchingVahan] = useState(false)
  const [ownerFetched, setOwnerFetched] = useState(false)
  const [duplicateWarning, setDuplicateWarning] = useState(false)
  const [duplicateRegNo, setDuplicateRegNo] = useState("")

  const patchForm = (patch: Partial<SeizureForm>) =>
    setForm((prev) => ({ ...prev, ...patch }))

  // Pre-fill form from CSV import row or existing seizure (from search-result edit)
  useEffect(() => {
    const { prefillRow, prefillSeizure, startAtDocs } = incomingState
    if (prefillRow) {
      patchForm({
        registrationNumber: prefillRow.registrationNumber ?? "",
        chassisNumber: prefillRow.chassisNumber ?? "",
        engineNumber: prefillRow.engineNumber ?? "",
        make: prefillRow.make ?? "",
        model: prefillRow.model ?? "",
        year: prefillRow.year ?? "",
        vehicleType: prefillRow.vehicleType ?? "",
        color: prefillRow.color ?? "",
        fuelType: prefillRow.fuelType ?? "",
        odometer: prefillRow.odometer ?? "",
        seizureMemoNumber: prefillRow.seizureMemoNumber ?? "",
        seizureDateTime: prefillRow.seizureDate ?? "",
        placeOfSeizure: prefillRow.placeOfSeizure ?? "",
        firNumber: prefillRow.firNumber ?? "",
        investigatingOfficer: prefillRow.investigatingOfficer ?? "",
        policeStation: prefillRow.policeStation ?? "",
        district: prefillRow.district ?? "",
        vehicleCategory: prefillRow.vehicleCategory ?? "",
        custodyLocation: prefillRow.custodyLocation ?? "",
        keysAvailable: prefillRow.keysAvailable ?? "",
        conditionNotes: prefillRow.conditionNotes ?? "",
        ownerName: prefillRow.ownerName ?? "",
        mobileNumber: prefillRow.mobileNumber ?? "",
        registeredAddress: prefillRow.registeredAddress ?? "",
        rcStatus: prefillRow.rcStatus ?? "",
        insuranceValidity: prefillRow.insuranceValidity ?? "",
        fitnessCertificate: prefillRow.fitnessCertificate ?? "",
        hypothecation: prefillRow.hypothecation ?? "",
        verificationSource: prefillRow.verificationSource ?? "",
        referenceNumber: prefillRow.referenceNumber ?? "",
        estimatedMarketValue: prefillRow.estimatedMarketValue ?? "",
        valuationOfficer: prefillRow.valuationOfficer ?? "",
        valuationDate: prefillRow.valuationDate ?? "",
        valuationRemarks: prefillRow.valuationRemarks ?? "",
      })
      if (startAtDocs) {
        setActiveStep(3)
        setCompletedSteps(["vehicle", "seizure", "owner"])
      }
    } else if (prefillSeizure) {
      const v = prefillSeizure.vehicle
      patchForm({
        registrationNumber: v?.registrationNumber ?? "",
        chassisNumber: v?.chassisNumber ?? "",
        engineNumber: v?.engineNumber ?? "",
        make: v?.make ?? "",
        model: v?.model ?? "",
        year: v?.year ? String(v.year) : "",
        vehicleType: v?.vehicleType ?? "",
        color: v?.color ?? "",
        fuelType: v?.fuelType ?? "",
        placeOfSeizure: prefillSeizure.seizureLocation ?? "",
        firNumber: prefillSeizure.firNumber ?? "",
        seizureDateTime: prefillSeizure.seizureDate ?? "",
        ownerName: v?.ownerName ?? "",
        registeredAddress: v?.ownerAddress ?? "",
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const checkForDuplicate = (regNo: string) => {
    const normalized = regNo.trim().toUpperCase()
    if (normalized && MOCK_EXISTING_ENTRIES.has(normalized)) {
      setDuplicateRegNo(normalized)
      setDuplicateWarning(true)
      return true
    }
    return false
  }

  const currentStep = STEPS[activeStep]
  const isLastStep = activeStep === STEPS.length - 1

  const handleVahanFetch = () => {
    if (checkForDuplicate(form.registrationNumber)) return
    setFetchingVahan(true)
    // Simulate VAHAN API call with sample data
    setTimeout(() => {
      patchForm({
        chassisNumber: "MAKEA051SK2567890",
        engineNumber: "HA10EBK3456789",
        make: "Honda",
        model: "Activa 6G",
        year: "2022",
        vehicleType: "2W",
        color: "Pearl Igneous Black",
        fuelType: "petrol",
        // Owner data for step 3
        ownerName: "Ramesh Kumar Reddy",
        mobileNumber: "9XXXXXXXX1",
        registeredAddress: "4-5-678, Dilsukhnagar, Hyderabad — 500060",
        rcStatus: "active",
        insuranceValidity: "2025-12-31",
        fitnessCertificate: "Valid till 08-Mar-2026",
        hypothecation: "None",
        verificationSource: "VAHAN API + Physical RC",
        referenceNumber: "VAHAN-2025-11234",
      })
      setOwnerFetched(true)
      setFetchingVahan(false)
    }, 1200)
  }

  const handleDocUpload = (key: string, fileName: string) => {
    setDocs((prev) =>
      prev.map((d) =>
        d.key === key ? { ...d, status: "uploaded", fileName } : d,
      ),
    )
  }

  const nextStep = () => {
    setCompletedSteps((prev) =>
      prev.includes(currentStep.id) ? prev : [...prev, currentStep.id],
    )
    setActiveStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  const prevStep = () => {
    setActiveStep((s) => Math.max(s - 1, 0))
  }

  const handleSaveDraft = () => {
    setSavingDraft(true)
    setTimeout(() => setSavingDraft(false), 800)
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setError("")
    try {
      const vehicle = await apiService.createVehicle({
        registrationNumber: form.registrationNumber,
        chassisNumber: form.chassisNumber,
        engineNumber: form.engineNumber,
        trNumber: form.trNumber || undefined,
        vehicleType: form.vehicleType,
        vehicleSubCategory: form.vehicleSubCategory || undefined,
        make: form.make,
        model: form.model,
        year: parseInt(form.year, 10),
        color: form.color,
        fuelType: form.fuelType,
        ownerName: form.ownerName,
        ownerAddress: form.registeredAddress,
        ownerPhone: form.mobileNumber || undefined,
      })

      await apiService.createCollectionRecord({
        vehicleId: vehicle.id,
        sourceDepartment: (form.sourceDepartment as "Traffic" | "LawAndOrder" | "Abandoned") || "Traffic",
        collectedByName: user?.name ?? "",
        collectionDate: form.seizureDateTime || new Date().toISOString(),
        collectionLocation: form.placeOfSeizure || "Unknown",
        collectionReason: form.firNumber ? `FIR: ${form.firNumber}` : "Police seizure",
        storageLocation: form.storageLocation || form.custodyLocation || "PS compound",
        firNumber: form.firNumber || undefined,
        caseReference: form.seizureMemoNumber || undefined,
      })

      if (inCsvFlow && csvRowIndex < csvRows.length - 1) {
        const nextIdx = csvRowIndex + 1
        navigate("/ps-new-seizure", {
          state: {
            prefillRow: csvRows[nextIdx],
            startAtDocs: true,
            csvRows,
            csvRowIndex: nextIdx,
          },
          replace: true,
        })
      } else {
        navigate("/ps-vehicle-list")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed")
      setSubmitting(false)
    }
  }

  const handleCsvJumpTo = (idx: number) => {
    navigate("/ps-new-seizure", {
      state: {
        prefillRow: csvRows[idx],
        startAtDocs: true,
        csvRows,
        csvRowIndex: idx,
      },
      replace: true,
    })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {duplicateWarning && (
        <DuplicateModal
          regNo={duplicateRegNo}
          onEdit={() => {
            setDuplicateWarning(false)
            navigate(`/ps-vehicle-detail/${duplicateRegNo}`)
          }}
          onCreateNew={() => setDuplicateWarning(false)}
          onClose={() => setDuplicateWarning(false)}
        />
      )}
      {/* CSV Import Progress Bar */}
      {inCsvFlow && (
        <div className="bg-purple-50 border-b border-purple-200 px-6 py-2">
          <div className="mx-auto max-w-5xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-purple-800 font-medium">
              <FileText size={13} strokeWidth={2} className="text-purple-600" />
              CSV Import Flow — Row {csvRowIndex + 1} of {csvRows.length}
            </div>
            <div className="flex items-center gap-1 overflow-x-auto">
              {csvRows.map((row, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleCsvJumpTo(i)}
                  className={`text-[10px] px-2 py-0.5 rounded-full border font-medium transition-colors whitespace-nowrap ${
                    i === csvRowIndex
                      ? "bg-purple-700 text-white border-purple-700"
                      : "bg-white text-purple-700 border-purple-300 hover:bg-purple-100"
                  }`}
                >
                  {row.registrationNumber || `Row ${i + 1}`}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => navigate("/ps-vehicle-list")}
              className="text-[10px] text-purple-600 hover:text-purple-800 underline whitespace-nowrap"
            >
              Exit CSV flow
            </button>
          </div>
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="mx-auto max-w-5xl px-6 py-3">
        <ol className="flex items-center gap-1 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-600 transition-colors">
            Home
          </Link>
          <ChevronRight size={12} strokeWidth={2} />
          <Link
            to="/ps-vehicle-list"
            className="hover:text-slate-600 transition-colors"
          >
            My Vehicles
          </Link>
          <ChevronRight size={12} strokeWidth={2} />
          <span className="text-slate-600 font-medium">New Seizure</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white rounded-t-xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {incomingState.prefillRow || incomingState.prefillSeizure
                ? "Edit Seizure Entry"
                : "New Seizure Entry"}
            </h1>
            <p className="text-sm text-slate-500">
              {incomingState.prefillRow
                ? "Review imported data and upload the required documents"
                : incomingState.prefillSeizure
                  ? "Update seizure record and upload or replace documents"
                  : "Register a newly seized vehicle for SHO approval"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/ps-vehicle-list")}
            className="border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X size={14} strokeWidth={2} className="mr-1.5" />
            Back to List
          </Button>
        </div>
      </header>

      {/* Stepper */}
      <div className="mx-auto max-w-5xl px-6 py-5">
        <StepperBar
          steps={STEPS}
          activeStep={activeStep}
          completedSteps={completedSteps}
        />
      </div>

      {/* Form */}
      <main className="mx-auto max-w-5xl px-6 pb-28">
        <Card padding="none" className="overflow-hidden">
          <div className="p-6">
            {currentStep.id === "vehicle" && (
              <Step1
                form={form}
                set={patchForm}
                onVahanFetch={handleVahanFetch}
                fetching={fetchingVahan}
                onRegNoBlur={() => checkForDuplicate(form.registrationNumber)}
                onVehicleTypeChange={(type) =>
                  patchForm({ vehicleType: type, vehicleSubCategory: "" })
                }
              />
            )}
            {currentStep.id === "seizure" && (
              <Step2 form={form} set={patchForm} />
            )}
            {currentStep.id === "owner" && (
              <Step3 form={form} set={patchForm} ownerFetched={ownerFetched} />
            )}
            {currentStep.id === "documents" && (
              <Step4 docs={docs} onUpload={handleDocUpload} />
            )}
            {currentStep.id === "valuation" && (
              <Step5
                form={form}
                set={patchForm}
                reportFile={reportFile}
                onReportUpload={setReportFile}
              />
            )}
            {currentStep.id === "review" && (
              <Step6
                form={form}
                set={patchForm}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
          </div>

          {/* Submit error */}
          {error && (
            <div className="mx-6 mb-2 rounded-md bg-destructive/10 text-destructive px-4 py-2 text-sm">
              {error}
            </div>
          )}

          {/* Sticky Footer */}
          <div className="sticky bottom-0 border-t border-slate-200 bg-white/90 backdrop-blur-sm px-6 py-4 flex items-center justify-between gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={
                activeStep === 0 ? () => navigate("/ps-vehicle-list") : prevStep
              }
              className="text-slate-600 hover:text-slate-900"
            >
              <X size={14} strokeWidth={2} className="mr-1.5" />
              {activeStep === 0 ? "Cancel" : "← Back"}
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSaveDraft}
                loading={savingDraft}
                className="border border-slate-200"
              >
                <Save size={14} strokeWidth={2} className="mr-1.5" />
                Save Draft
              </Button>
              {isLastStep ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleSubmit}
                  loading={submitting}
                  disabled={!form.confirmAccuracy}
                >
                  {inCsvFlow && csvRowIndex < csvRows.length - 1
                    ? `Save & Next Row (${csvRowIndex + 2}/${csvRows.length})`
                    : "Submit for SHO Approval"}
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={nextStep}>
                  Next
                  <ChevronRight size={14} strokeWidth={2} className="ml-1.5" />
                </Button>
              )}
            </div>
          </div>
        </Card>
      </main>
    </div>
  )
}

export default PSNewSeizure
