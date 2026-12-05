/**
 * SVAMS — Vehicle detail, shared by every role (docs/FEATv3.md §5.0, §11 v3.3)
 * One page per vehicle: lifecycle, details, photos and documents, TGPAU,
 * notices, claims and history. Buttons appear only for what the user may do
 * at the vehicle's current stage (the API decides and re-checks). `?edit=1`
 * opens the edit form (SHO before hand-off; Police Admin / Super Admin
 * corrections need a reason).
 */

import { OpenRequestsBanner } from "./CitizenRequests"

import { useCallback, useEffect, useState } from "react"

import { Link, useParams, useSearchParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { errorMessage, staffApi } from "../api/service"

import type {
  CaseHistoryEntry,
  ClaimRecord,
  CollectionNature,
  NoticeRecord,
  VehicleCaseDetail,
  VehicleDocumentCategory,
  VehicleEditInput,
  VehicleTypeCode,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  LifecycleStepper,
  PageHeader,
  Select,
  Spinner,
  Tabs,
  Textarea,
} from "../shared/ui"

import { formatDate, formatDateTime } from "../shared/format"

import { HOME_ROUTES, ROLE_SHORT_LABELS } from "../nav"

import {
  CLAIM_STATE_LABELS,
  CLAIM_TYPE_LABELS,
  CaseStatusBadge,
  ClaimDecisionModal,
  ClaimHandoverModal,
  ClaimRegisterModal,
  ClaimVerifyModal,
  ClaimWithdrawModal,
  CourtHoldLiftModal,
  CourtHoldModal,
  DELIVERY_LABELS,
  DOC_LABELS,
  FileDownloadButton,
  FilePicker,
  NATURES,
  NoticeIssueModal,
  NoticePdfButton,
  NoticeResponseModal,
  NoticeServiceModal,
  PhotoThumb,
  SERVICE_LABELS,
  SOURCE_LABELS,
  TgpauModal,
  UnclaimedModal,
  VEHICLE_TYPE_LABELS,
  caseLifecycle,
  fieldErrors,
  vehicleTitle,
} from "../components/VehicleCase"

import {
  AuctionHistoryPanel,
  hasAuctionHistory,
} from "../components/AuctionStage"

const TABS = [
  { id: "overview", label: "Overview" },

  { id: "documents", label: "Photos & documents" },

  { id: "tgpau", label: "TGPAU" },

  { id: "notices", label: "Notices" },

  { id: "claims", label: "Claims" },

  { id: "auction", label: "Auction" },

  { id: "history", label: "History" },
]

const Row = ({
  label,

  children,
}: {
  label: string

  children: React.ReactNode
}) => (
  <div className="contents">
    <dt className="text-sm font-medium text-police-muted">{label}</dt>
    <dd className="text-sm text-police-text">
      {children || <span className="text-police-muted">—</span>}
    </dd>
  </div>
)

const TGPAU_LABELS: Record<string, {
  label: string

  variant: "success" | "danger" | "warning" | "info"
}> = {
  clear: { label: "Clear", variant: "success" },

  record_found: { label: "Match found", variant: "danger" },

  inconclusive: { label: "Inconclusive", variant: "warning" },

  further_required: { label: "Further enquiry", variant: "info" },
}

/* ── Edit form ───────────────────────────────────────────────────────────── */

const EditForm = ({
  d,

  correction,

  onSaved,

  onCancel,
}: {
  d: VehicleCaseDetail

  correction: boolean

  onSaved: (changed: string[]) => void

  onCancel: () => void
}) => {
  const v = d.vehicle

  const c = d.case

  const [form, setForm] = useState({
    registrationNumber: v.registrationNumber ?? "",

    chassisNumber: v.chassisNumber,

    engineNumber: v.engineNumber ?? "",

    trNumber: v.trNumber ?? "",

    vehicleType: v.vehicleType as VehicleTypeCode | "",

    vehicleSubCategory: v.vehicleSubCategory ?? "",

    make: v.make,

    model: v.model ?? "",

    year: v.year ? String(v.year) : "",

    color: v.color,

    fuelType: v.fuelType ?? "",

    ownerName: v.ownerName ?? "",

    ownerAddress: v.ownerAddress ?? "",

    ownerPhone: v.ownerPhone ?? "",

    collectionNature: c.collectionNature as CollectionNature | "",

    collectionDate: new Date(
      new Date(c.collectionDate).getTime() + 330 * 60_000,
    )

      .toISOString()

      .slice(0, 10),

    collectionLocation: c.collectionLocation,

    collectionReason: c.collectionReason ?? "",

    firNumber: c.firNumber ?? "",

    firDate: c.firDate ?? "",

    caseReference: c.caseReference ?? "",

    storageLocation: c.storageLocation,

    reason: "",
  })

  const [errors, setErrors] = useState<Record<string, string>>({})

  const [formError, setFormError] = useState<string | null>(null)

  const [saving, setSaving] = useState(false)

  const set = (k: keyof typeof form, val: string) =>
    setForm((f) => ({ ...f, [k]: val }))

  const save = async () => {
    if (correction && form.reason.trim().length < 10) {
      setErrors({ reason: "Give a reason of at least 10 characters" })

      return
    }

    setSaving(true)

    setErrors({})

    setFormError(null)

    try {
      const { reason, ...rest } = form

      const input: VehicleEditInput = {
        ...rest,

        ...(correction && { reason: reason.trim() }),
      }

      const res = await staffApi.updateVehicle(c.id, input)

      onSaved(res.changed)
    } catch (e) {
      const parsed = fieldErrors(e)

      setErrors(parsed.fields)

      setFormError(parsed.form)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      padding="md"
      header={
        <span className="font-semibold">
          {correction ? "Correct vehicle details" : "Edit vehicle details"}
        </span>
      }
    >
      {formError && (
        <Alert type="danger" className="mb-3">
          {formError}
        </Alert>
      )}
      <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3">
        <Input
          label="Registration number"
          value={form.registrationNumber}
          error={errors.registrationNumber}
          onChange={(e) =>
            set("registrationNumber", e.target.value.toUpperCase())
          }
        />
        <Input
          label="Chassis number"
          required
          value={form.chassisNumber}
          error={errors.chassisNumber}
          onChange={(e) => set("chassisNumber", e.target.value.toUpperCase())}
        />
        <Input
          label="Engine number"
          value={form.engineNumber}
          error={errors.engineNumber}
          onChange={(e) => set("engineNumber", e.target.value.toUpperCase())}
        />
        <Input
          label="TR number"
          value={form.trNumber}
          onChange={(e) => set("trNumber", e.target.value.toUpperCase())}
        />
        <Select
          label="Vehicle type"
          value={form.vehicleType}
          options={Object.entries(VEHICLE_TYPE_LABELS).map(
            ([value, label]) => ({ value, label }),
          )}
          onChange={(e) => set("vehicleType", e.target.value)}
        />
        <Input
          label="Sub-category"
          value={form.vehicleSubCategory}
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
          label="Year"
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
        <Input
          label="Owner name"
          value={form.ownerName}
          onChange={(e) => set("ownerName", e.target.value)}
        />
        <Textarea
          label="Owner address"
          rows={2}
          value={form.ownerAddress}
          onChange={(e) => set("ownerAddress", e.target.value)}
        />
        <Input
          label="Owner phone"
          value={form.ownerPhone}
          error={errors.ownerPhone}
          onChange={(e) => set("ownerPhone", e.target.value)}
        />
        <Select
          label="Nature"
          value={form.collectionNature}
          options={NATURES.map((n) => ({ value: n, label: n }))}
          onChange={(e) => set("collectionNature", e.target.value)}
        />
        <Input
          label="Collection date"
          type="date"
          value={form.collectionDate}
          error={errors.collectionDate}
          onChange={(e) => set("collectionDate", e.target.value)}
        />
        <Input
          label="Collected from"
          value={form.collectionLocation}
          error={errors.collectionLocation}
          onChange={(e) => set("collectionLocation", e.target.value)}
        />
        <Input
          label="Reason"
          value={form.collectionReason}
          onChange={(e) => set("collectionReason", e.target.value)}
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
          value={form.storageLocation}
          error={errors.storageLocation}
          onChange={(e) => set("storageLocation", e.target.value)}
        />
      </div>
      {correction && (
        <Textarea
          label="Reason for the correction"
          required
          rows={2}
          value={form.reason}
          error={errors.reason}
          onChange={(e) => set("reason", e.target.value)}
        />
      )}
      <p className="mb-3 text-xs text-police-muted">
        Blank optional fields keep their current value.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={save} loading={saving}>
          Save changes
        </Button>
      </div>
    </Card>
  )
}

/* ── Page ────────────────────────────────────────────────────────────────── */

export const VehicleDetail = () => {
  const { id = "" } = useParams()

  const { user } = useAuth()

  const [params, setParams] = useSearchParams()

  const [d, setD] = useState<VehicleCaseDetail | null>(null)

  const [history, setHistory] = useState<CaseHistoryEntry[] | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [message, setMessage] = useState<string | null>(
    params.get("registered")
      ? "Vehicle registered. Record the TGPAU check next."
      : null,
  )

  const [tab, setTab] = useState(params.get("tab") ?? "overview")

  const [modal, setModal] = useState<{
    kind: "tgpau" | "issue" | "unclaimed" | "claim" | "hold" | "lift"
  } | { kind: "service" | "response", notice: NoticeRecord } | {
    kind: "verify" | "handover" | "withdraw" | "decide"

    claim: ClaimRecord
  } | null>(null)

  const [docBusy, setDocBusy] = useState(false)

  const [docError, setDocError] = useState<string | null>(null)

  const [newDocCategory, setNewDocCategory] =
    useState<VehicleDocumentCategory>("photo_other")

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      setD(await staffApi.vehicle(id))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()

    setHistory(null)
  }, [load])

  useEffect(() => {
    if (tab !== "history" || history) return

    staffApi

      .vehicleHistory(id)

      .then((r) => setHistory(r.data))

      .catch((e) => setError(errorMessage(e)))
  }, [tab, history, id])

  if (!user) return null

  if (loading && !d)
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )

  if (!d)
    return (
      <Alert type="danger">
        {error ?? "This vehicle could not be found."}{" "}
        <Link to={HOME_ROUTES[user.role]} className="font-medium underline">
          Go to dashboard
        </Link>
      </Alert>
    )

  const a = d.actions

  const editing = params.get("edit") === "1" && (a.edit || a.correct)

  const lifecycle = caseLifecycle(d)

  const caseRef = { id: d.case.id, collectionNumber: d.case.collectionNumber }

  const after = (text: string) => {
    setMessage(text)

    setModal(null)

    setHistory(null)

    void load()
  }

  const switchTab = (t: string) => {
    setTab(t)

    const next = new URLSearchParams(params)

    next.set("tab", t)

    next.delete("registered")

    setParams(next, { replace: true })
  }

  const setEdit = (on: boolean) => {
    const next = new URLSearchParams(params)

    if (on) next.set("edit", "1")
    else next.delete("edit")

    setParams(next, { replace: true })
  }

  const addDoc = async (fileId: string) => {
    setDocBusy(true)

    setDocError(null)

    try {
      await staffApi.addVehicleDocuments(d.case.id, [
        { fileId, category: newDocCategory },
      ])

      after(`${DOC_LABELS[newDocCategory]} added.`)
    } catch (e) {
      setDocError(errorMessage(e))
    } finally {
      setDocBusy(false)
    }
  }

  const removeDoc = async (docId: string) => {
    setDocBusy(true)

    setDocError(null)

    try {
      await staffApi.removeVehicleDocument(d.case.id, docId)

      after("Photo removed.")
    } catch (e) {
      setDocError(errorMessage(e))
    } finally {
      setDocBusy(false)
    }
  }

  const v = d.vehicle

  const c = d.case

  const openClaim = d.claims.find((x) =>
    [
      "registered",

      "documents_pending",

      "verified",

      "discrepancy",

      "approved",
    ].includes(x.status),
  )

  const activeHold = d.courtHolds.find((h) => h.status === "active")

  const batch = d.batches[0]

  const photos = d.documents.filter((x) => x.file.mimeType.startsWith("image/"))

  const isSho = user.role === "SHO"

  const isPa = user.role === "PoliceAdmin"

  const isAa = user.role === "AuctionAdmin"

  const isAi = user.role === "AuctionIncharge"

  return (
    <div>
      <PageHeader
        title={vehicleTitle(v)}
        subtitle={`${c.collectionNumber} · ${[v.make, v.model, v.color].filter(Boolean).join(" ")} · ${d.station.name} (${SOURCE_LABELS[c.sourceDepartment]})`}
        breadcrumbs={
          <Link
            to={
              isSho
                ? "/sho/vehicles"
                : user.role === "PoliceAdmin"
                  ? "/uv/vehicles"
                  : HOME_ROUTES[user.role]
            }
            className="text-sm text-police-green hover:underline"
          >
            ← Vehicles
          </Link>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CaseStatusBadge status={c.status} />
            {a.recordTgpau && (
              <Button onClick={() => setModal({ kind: "tgpau" })}>
                Record TGPAU result
              </Button>
            )}
            {a.issueNotice && (
              <Button onClick={() => setModal({ kind: "issue" })}>
                Issue notice {d.schedule.nextSequence}
              </Button>
            )}
            {a.recommendUnclaimed && (
              <Button onClick={() => setModal({ kind: "unclaimed" })}>
                Recommend unclaimed
              </Button>
            )}
            {a.registerClaim && (
              <Button
                variant="secondary"
                onClick={() => setModal({ kind: "claim" })}
              >
                Register claim
              </Button>
            )}
            {a.placeCourtHold && (
              <Button
                variant="ghost"
                onClick={() => setModal({ kind: "hold" })}
              >
                Court hold
              </Button>
            )}
            {a.liftCourtHold && activeHold && (
              <Button
                variant="secondary"
                onClick={() => setModal({ kind: "lift" })}
              >
                Lift court hold
              </Button>
            )}
            {(a.edit || a.correct) && !editing && (
              <Button variant="ghost" onClick={() => setEdit(true)}>
                {a.edit ? "Edit" : "Correct details"}
              </Button>
            )}
          </div>
        }
      />
      <OpenRequestsBanner caseId={c.id} />
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      <Card padding="md" className="mb-4">
        <LifecycleStepper
          steps={lifecycle.steps}
          current={lifecycle.current}
          stopped={lifecycle.stopped}
          complete={lifecycle.complete}
          ariaLabel="Vehicle lifecycle"
        />
        {d.schedule.waitingFor.length > 0 &&
          ["tgpau_cleared", "notice_1", "notice_2", "notice_3"].includes(
            c.status,
          ) && (
            <p className="mt-3 text-sm text-police-muted">
              Next: {d.schedule.waitingFor.join(" · ")}
            </p>
          )}
        {c.status === "tgpau_blocked" && (
          <p className="mt-3 text-sm text-police-danger">
            TGPAU reported a match. Resolve it and record a new check before
            notices can be sent.
          </p>
        )}
        {activeHold && (
          <p className="mt-3 text-sm text-police-danger">
            Court hold: {activeHold.caseNumber}, {activeHold.courtName} (order
            of {formatDate(activeHold.stayOrderDate)}
            {activeHold.nextHearingDate
              ? `; next hearing ${formatDate(activeHold.nextHearingDate)}`
              : ""}
            ).
          </p>
        )}
        {batch && (
          <p className="mt-3 text-sm text-police-text">
            Proclamation batch{" "}
            {isPa ? (
              <Link
                to={`/uv/batches/${encodeURIComponent(batch.id)}`}
                className="font-medium text-police-green hover:underline"
              >
                {batch.batchNumber}
              </Link>
            ) : (
              <strong>{batch.batchNumber}</strong>
            )}
            {batch.proclamationOrderNumber
              ? ` · CP order ${batch.proclamationOrderNumber}`
              : ""}
            {batch.claimPeriodEndDate
              ? ` · claim period ${formatDate(batch.claimPeriodStartDate)} – ${formatDate(batch.claimPeriodEndDate)}`
              : ""}
          </p>
        )}
        {openClaim && (
          <p className="mt-3 text-sm text-police-text">
            Claim {openClaim.claimNumber} by {openClaim.claimantName} is open (
            {CLAIM_STATE_LABELS[openClaim.status]?.label}).
          </p>
        )}
      </Card>

      {editing ? (
        <EditForm
          d={d}
          correction={!a.edit}
          onCancel={() => setEdit(false)}
          onSaved={(changed) => {
            setEdit(false)

            after(
              changed.length
                ? `Saved: ${changed.length} field${
                    changed.length === 1 ? "" : "s"
                  } changed.`
                : "Nothing was changed.",
            )
          }}
        />
      ) : (
        <>
          <Tabs
            tabs={TABS.filter(
              (t) => t.id !== "auction" || hasAuctionHistory(d.auction),
            ).map((t) =>
              t.id === "claims" && d.claims.length
                ? { ...t, label: `Claims (${d.claims.length})` }
                : t,
            )}
            activeId={tab}
            onChange={switchTab}
            className="mb-4"
          />

          {tab === "overview" && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Card
                padding="md"
                header={<span className="font-semibold">Vehicle</span>}
              >
                <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2">
                  <Row label="Registration">{v.registrationNumber}</Row>
                  <Row label="Chassis">
                    <span className="font-mono text-xs">{v.chassisNumber}</span>
                  </Row>
                  <Row label="Engine">{v.engineNumber}</Row>
                  <Row label="TR number">{v.trNumber}</Row>
                  <Row label="Type">{`${VEHICLE_TYPE_LABELS[v.vehicleType]}${
                    v.vehicleSubCategory ? ` · ${v.vehicleSubCategory}` : ""
                  }`}</Row>
                  <Row label="Make / model">
                    {[v.make, v.model].filter(Boolean).join(" ")}
                  </Row>
                  <Row label="Year">{v.year ? String(v.year) : null}</Row>
                  <Row label="Colour">{v.color}</Row>
                  <Row label="Fuel">{v.fuelType}</Row>
                </dl>
              </Card>
              <Card
                padding="md"
                header={<span className="font-semibold">Owner</span>}
              >
                <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2">
                  <Row label="Name">{v.ownerName ?? "Unknown"}</Row>
                  <Row label="Address">{v.ownerAddress}</Row>
                  <Row label="Phone">{v.ownerPhone}</Row>
                </dl>
              </Card>
              <Card
                padding="md"
                header={<span className="font-semibold">Collection</span>}
              >
                <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2">
                  <Row label="Nature">{c.collectionNature}</Row>
                  <Row label="Source">{SOURCE_LABELS[c.sourceDepartment]}</Row>
                  <Row label="Date">{formatDate(c.collectionDate)}</Row>
                  <Row label="From">{c.collectionLocation}</Row>
                  <Row label="Reason">{c.collectionReason}</Row>
                  <Row label="FIR / DD">
                    {[c.firNumber, c.firDate].filter(Boolean).join(" · ")}
                  </Row>
                  <Row label="Case reference">{c.caseReference}</Row>
                  <Row label="Stored at">{c.storageLocation}</Row>
                  <Row label="Registered by">{`${c.collectedByName} · ${formatDateTime(c.createdAt)}`}</Row>
                </dl>
              </Card>
              {photos.length > 0 && (
                <Card
                  padding="md"
                  header={<span className="font-semibold">Photos</span>}
                  className="md:col-span-2 xl:col-span-3"
                >
                  <div className="flex flex-wrap gap-3">
                    {photos.slice(0, 6).map((p) => (
                      <figure key={p.id}>
                        <PhotoThumb
                          file={p.file}
                          alt={DOC_LABELS[p.category]}
                        />
                        <figcaption className="mt-1 text-xs text-police-muted">
                          {DOC_LABELS[p.category]}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {tab === "documents" && (
            <Card padding="md">
              {docError && (
                <Alert type="danger" className="mb-3">
                  {docError}
                </Alert>
              )}
              {a.addDocuments && (
                <div className="mb-4 flex flex-wrap items-end gap-2">
                  <Select
                    label="Add"
                    value={newDocCategory}
                    options={([
                      "photo_front",

                      "photo_rear",

                      "photo_chassis",

                      "photo_odometer",

                      "photo_other",

                      "seizure_memo",

                      "other",
                    ] as VehicleDocumentCategory[]).map((k) => ({
                      value: k,

                      label: DOC_LABELS[k],
                    }))}
                    onChange={(e) =>
                      setNewDocCategory(
                        e.target.value as VehicleDocumentCategory,
                      )
                    }
                    className="mb-0"
                  />
                  <div className="mb-4">
                    <FilePicker
                      label="Choose file"
                      photo={newDocCategory.startsWith("photo_")}
                      disabled={docBusy}
                      onUploaded={(f) => void addDoc(f.id)}
                      size="md"
                    />
                  </div>
                </div>
              )}
              {d.documents.length === 0 ? (
                <p className="text-sm text-police-muted">
                  No photos or documents yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {d.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex gap-3 rounded border border-police-border p-3"
                    >
                      <PhotoThumb
                        file={doc.file}
                        alt={DOC_LABELS[doc.category]}
                        className="h-20 w-24"
                      />
                      <div className="min-w-0 text-sm">
                        <p className="font-medium text-police-text">
                          {DOC_LABELS[doc.category]}
                        </p>
                        <p className="text-xs text-police-muted">
                          {doc.addedByName} · {formatDate(doc.addedAt)}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <FileDownloadButton
                            file={doc.file}
                            label="Download"
                          />
                          {isSho &&
                            doc.category.startsWith("photo_") &&
                            ["registered", "tgpau_pending"].includes(
                              c.status,
                            ) && (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={docBusy}
                                onClick={() => void removeDoc(doc.id)}
                              >
                                Remove
                              </Button>
                            )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {tab === "tgpau" && (
            <Card padding="md">
              {d.tgpau.length === 0 ? (
                <p className="text-sm text-police-muted">
                  No TGPAU check recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-police-border">
                  {d.tgpau.map((t) => {
                    const r = TGPAU_LABELS[t.verificationResult ?? ""] ?? {
                      label: "—",

                      variant: "info" as const,
                    }

                    const doc = d.documents.find(
                      (x) => x.file.id === t.documentFileId,
                    )

                    return (
                      <li key={t.id} className="py-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={r.variant}>{r.label}</Badge>
                          <span>{formatDate(t.verificationDate)}</span>
                          {t.referenceNumber && (
                            <span className="text-police-muted">
                              Ref {t.referenceNumber}
                            </span>
                          )}
                          <span className="text-police-muted">
                            by {t.verifiedByName}
                          </span>
                          {doc && (
                            <FileDownloadButton
                              file={doc.file}
                              label="Scanned result"
                            />
                          )}
                        </div>
                        {t.resultNotes && (
                          <p className="mt-1 text-police-text">
                            {t.resultNotes}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {tab === "notices" && (
            <Card padding="md">
              <p className="mb-3 text-sm text-police-muted">
                Notices follow one another at least{" "}
                {d.noticeSettings.intervalDays} days apart, counted from the{" "}
                {d.noticeSettings.basis === "service" ? "service" : "issue"}{" "}
                date of the previous notice.
              </p>
              {d.notices.length === 0 ? (
                <p className="text-sm text-police-muted">
                  No notices issued yet.
                </p>
              ) : (
                <ul className="divide-y divide-police-border">
                  {d.notices.map((n) => {
                    const s = SERVICE_LABELS[n.serviceStatus] ?? {
                      label: n.serviceStatus,

                      variant: "default" as const,
                    }

                    return (
                      <li key={n.id} className="py-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{n.noticeNumber}</span>
                          <Badge variant={s.variant}>{s.label}</Badge>
                          {n.ownerResponseStatus !== "no_response" && (
                            <Badge variant="warning">
                              {n.ownerResponseStatus.replace(/_/g, " ")}
                            </Badge>
                          )}
                          <NoticePdfButton
                            caseId={c.id}
                            seq={n.noticeSequence}
                            label="PDF"
                          />
                          {a.recordService &&
                            (n.serviceStatus === "sent" ||
                              n.serviceStatus === "pending") && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setModal({ kind: "service", notice: n })
                                }
                              >
                                Record service
                              </Button>
                            )}
                          {a.recordResponse &&
                            n.ownerResponseStatus === "no_response" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setModal({ kind: "response", notice: n })
                                }
                              >
                                Record response
                              </Button>
                            )}
                        </div>
                        <p className="mt-1 text-police-muted">
                          {DELIVERY_LABELS[n.deliveryMethod]} · issued{" "}
                          {formatDate(n.issueDate)} · reply by{" "}
                          {formatDate(n.dueDate)} · to {n.addresseeName ?? "—"}
                          {n.serviceDate &&
                            ` · service ${formatDate(n.serviceDate)}`}
                          {n.acknowledgmentNumber &&
                            ` · ack ${n.acknowledgmentNumber}`}
                        </p>
                        {n.returnedReason && (
                          <p className="text-police-text">
                            Not delivered: {n.returnedReason}
                          </p>
                        )}
                        {n.ownerResponseNotes && (
                          <p className="text-police-text">
                            Response: {n.ownerResponseNotes}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {tab === "claims" && (
            <Card padding="md">
              {d.claims.length === 0 ? (
                <p className="text-sm text-police-muted">
                  No claims on this vehicle.
                </p>
              ) : (
                <ul className="divide-y divide-police-border">
                  {d.claims.map((cl) => {
                    const s = CLAIM_STATE_LABELS[cl.status] ?? {
                      label: cl.status,

                      variant: "default" as const,
                    }

                    const stationSho =
                      isSho && user.policeStationId === c.policeStationId

                    return (
                      <li key={cl.id} className="py-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{cl.claimNumber}</span>
                          <Badge variant={s.variant}>{s.label}</Badge>
                          {stationSho &&
                            [
                              "registered",

                              "documents_pending",

                              "discrepancy",
                            ].includes(cl.status) && (
                              <Button
                                size="sm"
                                onClick={() =>
                                  setModal({ kind: "verify", claim: cl })
                                }
                              >
                                Verify documents
                              </Button>
                            )}
                          {(cl.stage === "auction" ? isAa : isPa) &&
                            [
                              "verified",

                              "discrepancy",

                              "documents_pending",

                              "registered",
                            ].includes(cl.status) && (
                              <Button
                                size="sm"
                                onClick={() =>
                                  setModal({ kind: "decide", claim: cl })
                                }
                              >
                                Record decision
                              </Button>
                            )}
                          {stationSho && cl.status === "approved" && (
                            <Button
                              size="sm"
                              onClick={() =>
                                setModal({ kind: "handover", claim: cl })
                              }
                            >
                              Hand over vehicle
                            </Button>
                          )}
                          {(stationSho ||
                            isPa ||
                            (isAi && cl.stage === "auction")) &&
                            [
                              "registered",

                              "documents_pending",

                              "verified",

                              "discrepancy",
                            ].includes(cl.status) && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setModal({ kind: "withdraw", claim: cl })
                                }
                              >
                                Withdraw
                              </Button>
                            )}
                          {cl.decisionOrderId &&
                            (isPa || isAa || user.role === "SuperAdmin") && (
                              <Link
                                to={`/orders?open=${encodeURIComponent(cl.decisionOrderId)}`}
                                className="text-police-green hover:underline"
                              >
                                Decision order
                              </Link>
                            )}
                        </div>
                        <p className="mt-1 text-police-text">
                          {cl.claimantName} ({CLAIM_TYPE_LABELS[cl.claimType]})
                          · {cl.claimantPhone} ·{" "}
                          {cl.claimantIdType.replace(/_/g, " ")}{" "}
                          {cl.claimantIdMasked}
                        </p>
                        <p className="text-police-muted">
                          {cl.claimantAddress}
                        </p>
                        <p className="text-police-text">
                          {cl.claimDescription}
                        </p>
                        <p className="text-xs text-police-muted">
                          Filed {formatDate(cl.filedAt)} by {cl.filedByName}
                          {cl.verifiedByName &&
                            ` · checked by ${cl.verifiedByName} on ${formatDate(cl.verifiedAt)}`}
                          {cl.decidedAt &&
                            ` · decided ${formatDate(cl.decidedAt)}`}
                          {cl.handoverAt &&
                            ` · handed over ${formatDate(cl.handoverAt)} (${cl.handoverRef ?? ""}) by ${cl.handedOverByName ?? ""}`}
                        </p>
                        {cl.verificationNotes && (
                          <p className="text-police-text">
                            Notes: {cl.verificationNotes}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}

          {tab === "auction" && <AuctionHistoryPanel history={d.auction} />}

          {tab === "history" && (
            <Card padding="md">
              {!history ? (
                <Spinner />
              ) : history.length === 0 ? (
                <p className="text-sm text-police-muted">No history yet.</p>
              ) : (
                <ol className="space-y-3">
                  {history.map((h) => (
                    <li key={h.id} className="text-sm">
                      <p className="text-police-text">{h.summary}</p>
                      <p className="text-xs text-police-muted">
                        {formatDateTime(h.createdAt)} · {h.actorName} (
                        {ROLE_SHORT_LABELS[
                          (h.actorRole as keyof typeof ROLE_SHORT_LABELS)
                        ] ?? h.actorRole}
                        ){h.importJobId && " · bulk import"}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}
        </>
      )}

      <TgpauModal
        target={modal?.kind === "tgpau" ? caseRef : null}
        onClose={() => setModal(null)}
        onDone={() => after("TGPAU result saved.")}
      />
      <NoticeIssueModal
        target={
          modal?.kind === "issue" && d.schedule.nextSequence
            ? {
                ...caseRef,

                sequence: d.schedule.nextSequence,

                ownerName: v.ownerName,

                ownerAddress: v.ownerAddress,

                earliest: d.schedule.nextAllowedFrom,
              }
            : null
        }
        onClose={() => setModal(null)}
        onDone={(n) =>
          after(
            `Issued ${n.noticeNumber}. Download the PDF from the Notices tab to print it.`,
          )
        }
      />
      <NoticeServiceModal
        target={
          modal?.kind === "service"
            ? { ...caseRef, notice: modal.notice }
            : null
        }
        onClose={() => setModal(null)}
        onDone={() => after("Service recorded.")}
      />
      <NoticeResponseModal
        target={
          modal?.kind === "response"
            ? { ...caseRef, notice: modal.notice }
            : null
        }
        onClose={() => setModal(null)}
        onDone={() => after("Response recorded.")}
      />
      <UnclaimedModal
        target={modal?.kind === "unclaimed" ? caseRef : null}
        onClose={() => setModal(null)}
        onDone={() => after("Recorded as unclaimed.")}
      />
      <CourtHoldModal
        target={modal?.kind === "hold" ? caseRef : null}
        onClose={() => setModal(null)}
        onDone={() => after("Court hold placed.")}
      />
      <CourtHoldLiftModal
        hold={modal?.kind === "lift" && activeHold ? activeHold : null}
        onClose={() => setModal(null)}
        onDone={() => after("Court hold lifted.")}
      />
      <ClaimRegisterModal
        target={
          modal?.kind === "claim"
            ? {
                ...caseRef,

                ownerName: v.ownerName,

                ownerAddress: v.ownerAddress,

                ownerPhone: v.ownerPhone,
              }
            : null
        }
        onClose={() => setModal(null)}
        onDone={(cl) => {
          switchTab("claims")

          after(`Claim ${cl.claimNumber} registered.`)
        }}
      />
      <ClaimVerifyModal
        claim={modal?.kind === "verify" ? modal.claim : null}
        onClose={() => setModal(null)}
        onDone={() => after("Verification saved.")}
      />
      <ClaimHandoverModal
        claim={modal?.kind === "handover" ? modal.claim : null}
        onClose={() => setModal(null)}
        onDone={() => after("Vehicle handed over to the claimant.")}
      />
      <ClaimWithdrawModal
        claim={modal?.kind === "withdraw" ? modal.claim : null}
        onClose={() => setModal(null)}
        onDone={() => after("Claim withdrawn.")}
      />
      <ClaimDecisionModal
        claim={modal?.kind === "decide" ? modal.claim : null}
        onClose={() => setModal(null)}
        onDone={() => after("Decision recorded.")}
      />
    </div>
  )
}
