/**
 * SVAMS — Register a vehicle (docs/FEATv3.md §5.1)
 * Six steps: identifiers (with a live duplicate check), vehicle, owner,
 * collection, photos, review. The draft is kept in this browser until it is
 * submitted, so a lost connection or a closed tab does not lose the work.
 * Source (Traffic / L&O) comes from the SHO's station; the API sets it.
 */

import { useEffect, useMemo, useState } from "react"

import { Link, useNavigate } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { staffApi } from "../api/service"

import type {
  CollectionNature,
  DuplicateHit,
  StoredFileInfo,
  VehicleDocumentCategory,
  VehicleRegisterInput,
  VehicleTypeCode,
} from "../api/types"

import {
  Alert,
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  Stepper,
  Textarea,
} from "../shared/ui"

import {
  DOC_LABELS,
  FilePicker,
  NATURES,
  PhotoThumb,
  SOURCE_LABELS,
  VEHICLE_TYPE_LABELS,
  fieldErrors,
  todayIst,
} from "../components/VehicleCase"

import { WING_LABELS } from "../shared/format"

import { recordPath } from "./PoliceStage"

const STEPS = ["Identity", "Vehicle", "Owner", "Collection", "Photos", "Review"]

const REQUIRED_PHOTOS: VehicleDocumentCategory[] = [
  "photo_front",
  "photo_rear",
  "photo_chassis",
  "photo_odometer",
]

const OPTIONAL_DOCS: VehicleDocumentCategory[] = ["photo_other", "seizure_memo"]

type Form = Omit<VehicleRegisterInput, "documents">

interface Draft {
  form: Form

  files: Partial<Record<VehicleDocumentCategory, StoredFileInfo>>

  step: number
}

const EMPTY: Form = {
  registrationNumber: "",

  chassisNumber: "",

  engineNumber: "",

  trNumber: "",

  vehicleType: "",

  vehicleSubCategory: "",

  make: "",

  model: "",

  year: "",

  color: "",

  fuelType: "",

  ownerName: "",

  ownerAddress: "",

  ownerPhone: "",

  collectionNature: "",

  collectionDate: "",

  collectionLocation: "",

  collectionReason: "",

  firNumber: "",

  firDate: "",

  caseReference: "",

  storageLocation: "",
}

// Which step each server field belongs to, to jump back to the first error

const FIELD_STEP: Record<string, number> = {
  registrationNumber: 0,

  chassisNumber: 0,

  engineNumber: 0,

  trNumber: 0,

  vehicleType: 1,

  vehicleSubCategory: 1,

  make: 1,

  model: 1,

  year: 1,

  color: 1,

  fuelType: 1,

  ownerName: 2,

  ownerAddress: 2,

  ownerPhone: 2,

  collectionNature: 3,

  collectionDate: 3,

  collectionLocation: 3,

  collectionReason: 3,

  firNumber: 3,

  firDate: 3,

  caseReference: 3,

  storageLocation: 3,

  documents: 4,
}

const draftKey = (userId: string) => `svams.registerDraft.${userId}`

const readDraft = (userId: string | undefined): Draft | null => {
  if (!userId) return null

  try {
    const raw = localStorage.getItem(draftKey(userId))

    if (!raw) return null

    const d = JSON.parse(raw) as Partial<Draft>

    return {
      form: { ...EMPTY, ...(d.form ?? {}) },
      files: d.files ?? {},
      step: Math.min(Math.max(Number(d.step) || 0, 0), STEPS.length - 1),
    }
  } catch {
    return null
  }
}

function validateStep(
  step: number,
  f: Form,
  files: Draft["files"],
): Record<string, string> {
  const e: Record<string, string> = {}

  const today = todayIst()

  if (step === 0) {
    if (f.chassisNumber.replace(/\s/g, "").length < 5)
      e.chassisNumber =
        "Enter the chassis number (at least the last 5 characters)"
  }

  if (step === 1) {
    if (!f.vehicleType) e.vehicleType = "Choose the vehicle type"

    if (f.make.trim().length < 2) e.make = "Enter the make"

    if (f.color.trim().length < 2) e.color = "Enter the colour"

    if (f.year && !/^\d{4}$/.test(f.year)) e.year = "Enter a 4-digit year"
  }

  if (step === 2) {
    if (f.ownerPhone && !/^[0-9+\- ]{6,20}$/.test(f.ownerPhone))
      e.ownerPhone = "Enter a valid phone number"
  }

  if (step === 3) {
    if (!f.collectionNature)
      e.collectionNature = "Choose how the vehicle came to the station"

    if (!f.collectionDate) e.collectionDate = "Enter the date"
    else if (f.collectionDate > today)
      e.collectionDate = "The date cannot be in the future"

    if (f.collectionLocation.trim().length < 3)
      e.collectionLocation = "Enter where the vehicle was found or seized"

    if (f.storageLocation.trim().length < 2)
      e.storageLocation = "Enter where the vehicle is kept"

    if (f.firDate && f.firDate > today)
      e.firDate = "The date cannot be in the future"
  }

  if (step === 4) {
    const missing = REQUIRED_PHOTOS.filter((c) => !files[c])

    if (missing.length)
      e.documents = `Add the ${missing.map((c) => DOC_LABELS[c].toLowerCase()).join(", ")}`
  }

  return e
}

export const VehicleRegister = () => {
  const { user } = useAuth()

  const navigate = useNavigate()

  const saved = useMemo(() => readDraft(user?.id), [user?.id])

  const [form, setForm] = useState<Form>(saved?.form ?? EMPTY)

  const [files, setFiles] = useState<Draft["files"]>(saved?.files ?? {})

  const [step, setStep] = useState(saved?.step ?? 0)

  const [errors, setErrors] = useState<Record<string, string>>({})

  const [formError, setFormError] = useState<string | null>(null)

  const [dupes, setDupes] = useState<DuplicateHit[]>([])

  const [checking, setChecking] = useState(false)

  const [saving, setSaving] = useState(false)

  const restored = Boolean(
    saved && (saved.form.chassisNumber || saved.form.make),
  )

  // Keep the draft in this browser while the form is being filled

  useEffect(() => {
    if (!user) return

    try {
      localStorage.setItem(
        draftKey(user.id),
        JSON.stringify({ form, files, step }),
      )
    } catch {
      // storage unavailable — the draft lasts for this page only
    }
  }, [user, form, files, step])

  // Live duplicate check on the identifiers

  const { registrationNumber, chassisNumber, engineNumber } = form

  useEffect(() => {
    const reg = registrationNumber?.trim() ?? ""

    const ch = chassisNumber.trim()

    const eng = engineNumber?.trim() ?? ""

    if (!reg && ch.length < 5 && !eng) {
      setDupes([])

      return
    }

    let cancelled = false

    const t = window.setTimeout(() => {
      setChecking(true)

      staffApi

        .vehicleDuplicates({
          registrationNumber: reg || undefined,
          chassisNumber: ch.length >= 5 ? ch : undefined,
          engineNumber: eng || undefined,
        })

        .then((r) => !cancelled && setDupes(r.data))

        .catch(() => !cancelled && setDupes([]))

        .finally(() => !cancelled && setChecking(false))
    }, 500)

    return () => {
      cancelled = true

      window.clearTimeout(t)
    }
  }, [registrationNumber, chassisNumber, engineNumber])

  if (!user) return null

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const next = () => {
    const e = validateStep(step, form, files)

    if (step === 0 && dupes.length)
      e.chassisNumber = "This vehicle is already registered (see above)"

    setErrors(e)

    if (Object.keys(e).length) return

    setStep((s) => Math.min(s + 1, STEPS.length - 1))

    window.scrollTo({ top: 0 })
  }

  const clearDraft = () => {
    try {
      localStorage.removeItem(draftKey(user.id))
    } catch {
      // nothing to clear
    }
  }

  const discard = () => {
    clearDraft()

    setForm(EMPTY)

    setFiles({})

    setStep(0)

    setErrors({})

    setFormError(null)
  }

  const submit = async () => {
    for (let s = 0; s < 5; s++) {
      const e = validateStep(s, form, files)

      if (Object.keys(e).length) {
        setErrors(e)

        setStep(s)

        return
      }
    }

    setSaving(true)

    setFormError(null)

    try {
      const input: VehicleRegisterInput = {
        ...form,

        documents: (Object.entries(
          files,
        ) as [VehicleDocumentCategory, StoredFileInfo][]).map(
          ([category, f]) => ({ fileId: f.id, category }),
        ),
      }

      const created = await staffApi.registerVehicle(input)

      clearDraft()

      navigate(`${recordPath(created.id)}?registered=1`)
    } catch (e) {
      const parsed = fieldErrors(e)

      setErrors(parsed.fields)

      setFormError(parsed.form)

      const first = Object.keys(parsed.fields).map((k) => FIELD_STEP[k] ?? 5)

      if (first.length) setStep(Math.min(...first))
    } finally {
      setSaving(false)
    }
  }

  const review: [string, string | undefined][] = [
    ["Registration number", form.registrationNumber || "No plate"],

    ["Chassis number", form.chassisNumber],

    ["Engine number", form.engineNumber],

    ["TR number", form.trNumber],

    [
      "Vehicle",
      [
        form.vehicleType &&
          VEHICLE_TYPE_LABELS[(form.vehicleType as VehicleTypeCode)],
        form.make,
        form.model,
        form.year,
        form.color,
      ]
        .filter(Boolean)
        .join(" · "),
    ],

    [
      "Owner",
      [form.ownerName, form.ownerPhone].filter(Boolean).join(" · ") ||
        "Unknown",
    ],

    [
      "Owner address",
      form.ownerAddress || "Unknown (notices will be published in a newspaper)",
    ],

    ["Nature", form.collectionNature],

    ["Collected", `${form.collectionDate} · ${form.collectionLocation}`],

    ["FIR / DD", [form.firNumber, form.firDate].filter(Boolean).join(" · ")],

    ["Stored at", form.storageLocation],

    ["Source", user.stationWing ? SOURCE_LABELS[user.stationWing] : undefined],
  ]

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Register vehicle"
        subtitle={`${user.policeStationName ?? "Your station"}${
          user.stationWing ? ` · ${WING_LABELS[user.stationWing]}` : ""
        }`}
        breadcrumbs={
          <Link
            to="/sho/vehicles"
            className="text-sm text-police-green hover:underline"
          >
            ← Vehicles
          </Link>
        }
      />
      <Card padding="md" className="mb-4">
        <Stepper
          steps={STEPS.map((label) => ({ id: label, label }))}
          activeStep={step}
        />
      </Card>
      {restored && step === saved?.step && (
        <Alert type="info" className="mb-4">
          Your unfinished registration was restored.{" "}
          <Button variant="ghost" size="sm" onClick={discard}>
            Start over
          </Button>
        </Alert>
      )}
      {formError && (
        <Alert type="danger" className="mb-4">
          {formError}
        </Alert>
      )}
      <Card padding="md">
        {step === 0 && (
          <div>
            {dupes.length > 0 && (
              <Alert type="danger" className="mb-4">
                Already registered:{" "}
                {dupes.map((d, i) => (
                  <span key={`${d.field}-${d.collectionNumber}`}>
                    {i > 0 && "; "}
                    {d.caseId ? (
                      <Link
                        to={recordPath(d.caseId)}
                        className="font-medium underline"
                      >
                        {d.collectionNumber}
                      </Link>
                    ) : (
                      d.collectionNumber
                    )}{" "}
                    at {d.stationName} (same{" "}
                    {d.field.replace("Number", " number")})
                  </span>
                ))}
              </Alert>
            )}
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Input
                label="Registration number"
                value={form.registrationNumber}
                helper="Leave blank if there is no plate"
                error={errors.registrationNumber}
                onChange={(e) =>
                  set("registrationNumber", e.target.value.toUpperCase())
                }
              />
              <Input
                label="Chassis number"
                required
                value={form.chassisNumber}
                helper={
                  checking
                    ? "Checking…"
                    : "Full number, or at least the last 5 characters"
                }
                error={errors.chassisNumber}
                onChange={(e) =>
                  set("chassisNumber", e.target.value.toUpperCase())
                }
              />
              <Input
                label="Engine number"
                value={form.engineNumber}
                error={errors.engineNumber}
                onChange={(e) =>
                  set("engineNumber", e.target.value.toUpperCase())
                }
              />
              <Input
                label="TR number"
                value={form.trNumber}
                helper="Temporary registration, if any"
                error={errors.trNumber}
                onChange={(e) => set("trNumber", e.target.value.toUpperCase())}
              />
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Select
              label="Vehicle type"
              required
              value={form.vehicleType}
              placeholder="Choose…"
              options={Object.entries(VEHICLE_TYPE_LABELS).map(
                ([value, label]) => ({ value, label }),
              )}
              error={errors.vehicleType}
              onChange={(e) => set("vehicleType", e.target.value)}
            />
            <Input
              label="Sub-category"
              value={form.vehicleSubCategory}
              helper="e.g. Motorcycle, Scooter, Auto, Car"
              onChange={(e) => set("vehicleSubCategory", e.target.value)}
            />
            <Input
              label="Make"
              required
              value={form.make}
              error={errors.make}
              onChange={(e) => set("make", e.target.value)}
            />
            <Input
              label="Model"
              value={form.model}
              onChange={(e) => set("model", e.target.value)}
            />
            <Input
              label="Year of manufacture"
              value={form.year}
              error={errors.year}
              onChange={(e) =>
                set("year", e.target.value.replace(/\D/g, "").slice(0, 4))
              }
            />
            <Input
              label="Colour"
              required
              value={form.color}
              error={errors.color}
              onChange={(e) => set("color", e.target.value)}
            />
            <Input
              label="Fuel"
              value={form.fuelType}
              onChange={(e) => set("fuelType", e.target.value)}
            />
          </div>
        )}
        {step === 2 && (
          <div>
            <p className="mb-3 text-sm text-police-muted">
              Fill in what is known from the RC or an enquiry. Notices are
              posted to this address; without one they are published in a
              newspaper.
            </p>
            <Input
              label="Owner name"
              value={form.ownerName}
              error={errors.ownerName}
              onChange={(e) => set("ownerName", e.target.value)}
            />
            <Textarea
              label="Owner address"
              rows={3}
              value={form.ownerAddress}
              error={errors.ownerAddress}
              onChange={(e) => set("ownerAddress", e.target.value)}
            />
            <Input
              label="Owner phone"
              value={form.ownerPhone}
              error={errors.ownerPhone}
              onChange={(e) => set("ownerPhone", e.target.value)}
            />
          </div>
        )}
        {step === 3 && (
          <div className="grid gap-x-4 sm:grid-cols-2">
            <Select
              label="Nature"
              required
              value={form.collectionNature}
              placeholder="Choose…"
              options={NATURES.map((n) => ({ value: n, label: n }))}
              error={errors.collectionNature}
              onChange={(e) =>
                set("collectionNature", e.target.value as CollectionNature)
              }
            />
            <Input
              label="Collection date"
              type="date"
              required
              value={form.collectionDate}
              error={errors.collectionDate}
              onChange={(e) => set("collectionDate", e.target.value)}
            />
            <Input
              label="Collected from"
              required
              value={form.collectionLocation}
              error={errors.collectionLocation}
              onChange={(e) => set("collectionLocation", e.target.value)}
              className="sm:col-span-2"
            />
            <Textarea
              label="Reason"
              rows={2}
              value={form.collectionReason}
              onChange={(e) => set("collectionReason", e.target.value)}
              className="sm:col-span-2"
            />
            <Input
              label="FIR / DD number"
              value={form.firNumber}
              onChange={(e) => set("firNumber", e.target.value)}
            />
            <Input
              label="FIR date"
              type="date"
              value={form.firDate}
              error={errors.firDate}
              onChange={(e) => set("firDate", e.target.value)}
            />
            <Input
              label="Case reference"
              value={form.caseReference}
              onChange={(e) => set("caseReference", e.target.value)}
            />
            <Input
              label="Stored at"
              required
              value={form.storageLocation}
              error={errors.storageLocation}
              onChange={(e) => set("storageLocation", e.target.value)}
            />
          </div>
        )}
        {step === 4 && (
          <div>
            <p className="mb-3 text-sm text-police-muted">
              Take the four photos with the phone camera, or upload JPEG/PNG
              files (up to 5 MB). Location data is removed from photos when they
              are saved.
            </p>
            {errors.documents && (
              <Alert type="danger" className="mb-3">
                {errors.documents}
              </Alert>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {[...REQUIRED_PHOTOS, ...OPTIONAL_DOCS].map((cat) => {
                const f = files[cat]

                const isPhoto = cat.startsWith("photo_")

                return (
                  <div
                    key={cat}
                    className="flex items-center gap-3 rounded border border-police-border p-3"
                  >
                    {f ? (
                      <PhotoThumb
                        file={f}
                        alt={DOC_LABELS[cat]}
                        className="h-20 w-24"
                      />
                    ) : (
                      <div className="flex h-20 w-24 items-center justify-center rounded bg-police-light text-xs text-police-muted">
                        None
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-police-text">
                        {DOC_LABELS[cat]}
                        {REQUIRED_PHOTOS.includes(cat) && (
                          <span className="ml-1 text-police-danger">*</span>
                        )}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <FilePicker
                          label={
                            f ? "Replace" : isPhoto ? "Take / upload" : "Upload"
                          }
                          photo={isPhoto}
                          onUploaded={(file) => {
                            setFiles((x) => ({ ...x, [cat]: file }))

                            setErrors((x) => ({ ...x, documents: "" }))
                          }}
                        />
                        {f && !REQUIRED_PHOTOS.includes(cat) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setFiles((x) => {
                                const copy = { ...x }

                                delete copy[cat]

                                return copy
                              })
                            }
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
        {step === 5 && (
          <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
            {review.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-medium text-police-muted">{k}</dt>
                <dd className="text-police-text">{v || "—"}</dd>
              </div>
            ))}
            <dt className="font-medium text-police-muted">
              Photos and documents
            </dt>
            <dd className="text-police-text">{Object.keys(files).length}</dd>
          </dl>
        )}
        <div className="mt-6 flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={step === 0 || saving}
            onClick={() => setStep((s) => Math.max(s - 1, 0))}
          >
            Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>
              Continue
            </Button>
          ) : (
            <Button type="button" onClick={submit} loading={saving}>
              Register vehicle
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
