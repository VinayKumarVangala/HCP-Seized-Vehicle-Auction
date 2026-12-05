/**
 * SVAMS — Vehicle case building blocks (docs/FEATv3.md §3, §5.1)
 * Labels, the lifecycle stepper, photo and file pickers, and the action forms
 * of the police stage (TGPAU, notices, unclaimed, claims). Used by the SHO
 * queues and by the shared Vehicle Detail page; every rule is enforced again
 * by the API.
 */

import { useEffect, useRef, useState, type ReactNode } from "react"

import { ApiError, errorMessage, staffApi } from "../api/service"

import type {
  ApprovalOrder,
  CaseStatus,
  CaseStatusGroup,
  ClaimRecord,
  ClaimType,
  CollectionNature,
  NoticeDeliveryMethod,
  NoticeRecord,
  ServiceOutcome,
  StoredFileInfo,
  TgpauResult,
  VehicleCaseDetail,
  VehicleDocumentCategory,
  VehicleTypeCode,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Camera,
  Download,
  Input,
  Modal,
  Select,
  Textarea,
  Upload,
  type LifecycleStep,
} from "../shared/ui"

import { saveBlob } from "../shared/download"

import { formatDate } from "../shared/format"

import { ApprovalOrderForm } from "./ApprovalOrder"

/* ── Labels ──────────────────────────────────────────────────────────────── */

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  registered: "Registered",

  tgpau_pending: "TGPAU pending",

  tgpau_cleared: "TGPAU cleared",

  tgpau_blocked: "TGPAU match found",

  notice_1: "Notice 1 issued",

  notice_2: "Notice 2 issued",

  notice_3: "Notice 3 issued",

  notices_complete: "Notices complete",

  unclaimed: "Unclaimed",

  proclamation_pending: "Proclamation pending",

  proclaimed: "Proclaimed",

  claim_period_active: "Claim period",

  claim_under_review: "Claim under review",

  returned_to_owner: "Returned to owner",

  claim_period_expired: "Claim period over",

  rto_forwarded: "With RTO",

  scrap: "Scrap",

  roadworthy: "Roadworthy",

  proposal_pending: "Auction proposal",

  auction_approved: "Auction approved",

  in_auction: "In auction",

  sold: "Sold",

  unsold: "Unsold",

  handed_over: "Handed over to buyer",

  scrap_disposed: "Scrap disposed",

  on_hold_reclaim: "On hold (re-claim)",

  court_hold: "Court hold",
}

const STATUS_VARIANT: Partial<Record<CaseStatus, "default" | "success" | "warning" | "danger" | "info" | "primary">> =
  {
    tgpau_blocked: "danger",

    court_hold: "danger",

    on_hold_reclaim: "warning",

    claim_under_review: "warning",

    unclaimed: "info",

    proclaimed: "info",

    returned_to_owner: "success",

    sold: "success",

    handed_over: "success",

    tgpau_cleared: "primary",
  }

export const CaseStatusBadge = ({ status }: { status: CaseStatus }) => (
  <Badge variant={STATUS_VARIANT[status] ?? "default"}>
    {CASE_STATUS_LABELS[status]}
  </Badge>
)

export const GROUP_LABELS: Record<CaseStatusGroup, string> = {
  tgpau: "TGPAU stage",

  notices: "Notice stage",

  unclaimed: "Unclaimed",

  proclaimed: "Proclaimed",

  claims: "Claims",

  auction: "Auction stage",

  returned: "Returned",

  held: "Court hold",
}

export const SOURCE_LABELS = {
  LawAndOrder: "Law & Order",

  Traffic: "Traffic",
} as const

export const NATURES: CollectionNature[] = [
  "Seized",

  "Abandoned",

  "Deposited",

  "Accident",
]

export const VEHICLE_TYPE_LABELS: Record<VehicleTypeCode, string> = {
  "2W": "Two-wheeler",

  "3W": "Three-wheeler",

  LMV: "Car / light motor vehicle",

  LGV: "Light goods vehicle",

  MMV: "Medium motor vehicle",

  HMV: "Heavy motor vehicle",

  Farm: "Tractor / farm",

  Construction: "Construction",

  Special: "Special purpose",
}

export const DOC_LABELS: Record<VehicleDocumentCategory, string> = {
  photo_front: "Front photo",

  photo_rear: "Rear photo",

  photo_chassis: "Chassis number photo",

  photo_odometer: "Odometer photo",

  photo_other: "Other photo",

  seizure_memo: "Seizure memo",

  tgpau_result: "TGPAU result",

  notice_acknowledgement: "Notice acknowledgement",

  claim_document: "Claim document",

  handover_receipt: "Handover receipt",

  other: "Other document",
}

export const DELIVERY_LABELS: Record<NoticeDeliveryMethod, string> = {
  registered_post: "Registered post",

  speed_post: "Speed post",

  newspaper: "Newspaper publication",

  hand_delivery: "Hand delivery",
}

export const SERVICE_LABELS: Record<string, {
  label: string

  variant: "default" | "success" | "warning" | "danger"
}> = {
  pending: { label: "Not sent", variant: "default" },

  sent: { label: "Awaiting service", variant: "warning" },

  service_confirmed: { label: "Served", variant: "success" },

  service_failed: { label: "Service failed", variant: "danger" },

  returned_undelivered: { label: "Returned", variant: "danger" },
}

export const CLAIM_STATE_LABELS: Record<string, {
  label: string

  variant: "default" | "success" | "warning" | "danger" | "info"
}> = {
  registered: { label: "Registered", variant: "info" },

  documents_pending: { label: "Documents pending", variant: "warning" },

  verified: { label: "Verified, awaiting decision", variant: "info" },

  discrepancy: { label: "Discrepancy", variant: "danger" },

  approved: { label: "Approved, hand over", variant: "success" },

  rejected: { label: "Rejected", variant: "danger" },

  handed_over: { label: "Handed over", variant: "success" },

  withdrawn: { label: "Withdrawn", variant: "default" },
}

export const CLAIM_TYPE_LABELS: Record<ClaimType, string> = {
  owner: "Registered owner",

  legal_heir: "Legal heir",

  financier: "Financier",

  insurance: "Insurance company",

  other: "Other",
}

export const ID_TYPES = [
  { value: "aadhaar", label: "Aadhaar" },

  { value: "driving_licence", label: "Driving licence" },

  { value: "voter_id", label: "Voter ID" },

  { value: "pan", label: "PAN" },

  { value: "passport", label: "Passport" },

  { value: "other", label: "Other" },
]

/** "TS09AB1234", or the TR number, or the chassis tail for vehicles without a plate */

export const vehicleTitle = (v: {
  registrationNumber: string | null

  trNumber: string | null

  chassisNumber: string
}) =>
  v.registrationNumber ??
  (v.trNumber
    ? `TR ${v.trNumber}`
    : `No plate · chassis …${v.chassisNumber.slice(-5)}`)

export const todayIst = () =>
  new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

/** Lowest field error, or the whole message for errors without field details */

export const fieldErrors = (err: unknown): {
  fields: Record<string, string>

  form: string
} => {
  if (err instanceof ApiError) {
    const fields: Record<string, string> = {}

    for (const [k, v] of Object.entries(err.details)) if (v[0]) fields[k] = v[0]

    return {
      fields,

      form: Object.keys(fields).length
        ? "Check the highlighted fields."
        : err.message,
    }
  }

  return { fields: {}, form: errorMessage(err) }
}

/* ── Lifecycle ───────────────────────────────────────────────────────────── */

const STAGE_OF: Record<CaseStatus, string> = {
  registered: "tgpau",

  tgpau_pending: "tgpau",

  tgpau_blocked: "tgpau",

  tgpau_cleared: "notices",

  notice_1: "notices",

  notice_2: "notices",

  notice_3: "notices",

  notices_complete: "notices",

  claim_under_review: "notices",

  unclaimed: "unclaimed",

  proclamation_pending: "unclaimed",

  proclaimed: "proclaimed",

  claim_period_active: "proclaimed",

  claim_period_expired: "auction",

  rto_forwarded: "auction",

  scrap: "auction",

  roadworthy: "auction",

  proposal_pending: "auction",

  auction_approved: "auction",

  in_auction: "auction",

  unsold: "auction",

  on_hold_reclaim: "auction",

  court_hold: "auction",

  sold: "closed",

  handed_over: "closed",

  scrap_disposed: "closed",

  returned_to_owner: "closed",
}

export function caseLifecycle(
  d: VehicleCaseDetail,
): {
  steps: LifecycleStep[]

  current: string

  stopped: boolean

  complete: boolean
} {
  const status = d.case.status

  const served = d.notices.filter(
    (n) => n.serviceStatus === "service_confirmed",
  ).length

  const steps: LifecycleStep[] = [
    {
      key: "registered",

      label: "Registered",

      detail: formatDate(d.case.collectionDate),
    },

    {
      key: "tgpau",

      label: "TGPAU check",

      detail: d.tgpau[0] ? formatDate(d.tgpau[0].verificationDate) : undefined,
    },

    {
      key: "notices",

      label: "Three notices",

      detail: d.notices.length
        ? `${d.notices.length} of 3 · ${served} served`
        : undefined,
    },

    {
      key: "unclaimed",

      label: "Unclaimed",

      detail: d.unclaimed
        ? formatDate(d.unclaimed.classificationDate)
        : undefined,
    },

    { key: "proclaimed", label: "Proclamation" },

    { key: "auction", label: "Auction stage" },

    {
      key: "closed",

      label: status === "returned_to_owner" ? "Returned to owner" : "Closed",
    },
  ]

  // A court hold freezes the vehicle where it was; show that stage as stopped

  const held =
    status === "court_hold"
      ? d.courtHolds.find((h) => h.status === "active")?.statusBefore
      : null

  const at = held ?? status

  const stage = at === "registered" ? "tgpau" : STAGE_OF[at]

  return {
    steps,

    current: stage,

    stopped:
      status === "tgpau_blocked" ||
      status === "court_hold" ||
      status === "claim_under_review" ||
      status === "on_hold_reclaim",

    complete: stage === "closed",
  }
}

/* ── Files and photos ────────────────────────────────────────────────────── */

const MAX_BYTES = 5 * 1024 * 1024

const PHOTO_ACCEPT = "image/jpeg,image/png"

const DOC_ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"

/** Uploads one file for a vehicle (photos open the camera on phones) */

export const FilePicker = ({
  label,

  photo,

  onUploaded,

  disabled,

  size = "sm",

  purpose = "vehicle_document",

  /** Upload purpose; auction-stage documents use "auction_document" */
}: {
  label: string

  photo?: boolean

  purpose?: "vehicle_document" | "auction_document"

  onUploaded: (file: StoredFileInfo) => void

  disabled?: boolean

  size?: "sm" | "md"
}) => {
  const ref = useRef<HTMLInputElement>(null)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const pick = async (f: File | undefined) => {
    if (!f) return

    if (f.size > MAX_BYTES) {
      setError("Files must be 5 MB or smaller")

      return
    }

    setBusy(true)

    setError(null)

    try {
      onUploaded(await staffApi.uploadFile(f, purpose))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="inline-flex flex-col">
      <Button
        type="button"
        variant="secondary"
        size={size}
        onClick={() => ref.current?.click()}
        loading={busy}
        disabled={disabled}
        className="gap-1"
      >
        {photo ? <Camera size={14} /> : <Upload size={14} />}
        {label}
      </Button>
      <input
        ref={ref}
        type="file"
        accept={photo ? PHOTO_ACCEPT : DOC_ACCEPT}
        {...(photo && { capture: "environment" as const })}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]

          e.target.value = ""

          void pick(f)
        }}
      />
      {error && (
        <span className="mt-1 text-xs text-police-danger">{error}</span>
      )}
    </span>
  )
}

/** Shows an image the user may see, fetched through the authorised file endpoint */

export const PhotoThumb = ({
  file,

  alt,

  className,
}: {
  file: StoredFileInfo

  alt: string

  className?: string
}) => {
  const [url, setUrl] = useState<string | null>(null)

  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!file.mimeType.startsWith("image/")) return

    let revoked = false

    let objectUrl: string | null = null

    staffApi

      .downloadFile(file.id, file.fileName)

      .then((res) => {
        if (revoked) return

        objectUrl = URL.createObjectURL(res.blob)

        setUrl(objectUrl)
      })

      .catch(() => setFailed(true))

    return () => {
      revoked = true

      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [file.id, file.fileName, file.mimeType])

  const box = `flex items-center justify-center overflow-hidden rounded bg-police-light ${className ?? "h-28 w-36"}`

  if (!file.mimeType.startsWith("image/"))
    return <div className={`${box} text-xs text-police-muted`}>PDF</div>

  if (failed)
    return (
      <div className={`${box} text-xs text-police-muted`}>Not available</div>
    )

  return (
    <div className={box}>
      {url ? (
        <img src={url} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <span className="text-xs text-police-muted">Loading…</span>
      )}
    </div>
  )
}

export const FileDownloadButton = ({
  file,

  label,
}: {
  file: StoredFileInfo

  label?: string
}) => {
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  return (
    <span className="inline-flex flex-col">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1"
        loading={busy}
        onClick={async () => {
          setBusy(true)

          setError(null)

          try {
            const res = await staffApi.downloadFile(file.id, file.fileName)

            saveBlob(res.blob, res.fileName)
          } catch (e) {
            setError(errorMessage(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Download size={14} />
        {label ?? file.fileName}
      </Button>
      {error && <span className="text-xs text-police-danger">{error}</span>}
    </span>
  )
}

export const NoticePdfButton = ({
  caseId,

  seq,

  label,
}: {
  caseId: string

  seq: number

  label?: string
}) => {
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  return (
    <span className="inline-flex flex-col">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1"
        loading={busy}
        onClick={async () => {
          setBusy(true)

          setError(null)

          try {
            const res = await staffApi.noticePdf(caseId, seq)

            saveBlob(res.blob, res.fileName)
          } catch (e) {
            setError(errorMessage(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Download size={14} />
        {label ?? `Notice ${seq} PDF`}
      </Button>
      {error && <span className="text-xs text-police-danger">{error}</span>}
    </span>
  )
}

/* ── Action modal shell ──────────────────────────────────────────────────── */

const ActionModal = ({
  title,

  open,

  onClose,

  submitLabel,

  onSubmit,

  error,

  saving,

  danger,

  children,
}: {
  title: string

  open: boolean

  onClose: () => void

  submitLabel: string

  onSubmit: () => void

  error: string | null

  saving: boolean

  danger?: boolean

  children: ReactNode
}) => (
  <Modal open={open} onClose={saving ? () => undefined : onClose} title={title}>
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()

        onSubmit()
      }}
    >
      {error && (
        <Alert type="danger" className="mb-3">
          {error}
        </Alert>
      )}
      {children}
      <div className="mt-4 flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant={danger ? "danger" : "primary"}
          loading={saving}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  </Modal>
)

/** Shared submit state for the action forms */

function useAction() {
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const [fields, setFields] = useState<Record<string, string>>({})

  const run = async (fn: () => Promise<void>) => {
    setSaving(true)

    setError(null)

    setFields({})

    try {
      await fn()
    } catch (e) {
      const parsed = fieldErrors(e)

      setFields(parsed.fields)

      setError(parsed.form)
    } finally {
      setSaving(false)
    }
  }

  return { saving, error, fields, setFields, run }
}

interface CaseRef {
  id: string

  collectionNumber: string
}

/* ── TGPAU ───────────────────────────────────────────────────────────────── */

const TGPAU_RESULTS: { value: TgpauResult, label: string }[] = [
  { value: "clear", label: "Clear: no record found" },

  { value: "record_found", label: "Match found (stolen / wanted)" },

  { value: "inconclusive", label: "Inconclusive: check again" },

  { value: "further_required", label: "Further enquiry required" },
]

export const TgpauModal = ({
  target,

  onClose,

  onDone,
}: {
  target: CaseRef | null

  onClose: () => void

  onDone: () => void
}) => {
  const [form, setForm] = useState({
    verificationResult: "clear" as TgpauResult,

    verificationDate: todayIst(),

    referenceNumber: "",

    resultNotes: "",
  })

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  const a = useAction()

  useEffect(() => {
    setForm({
      verificationResult: "clear",

      verificationDate: todayIst(),

      referenceNumber: "",

      resultNotes: "",
    })

    setFile(null)
  }, [target?.id])

  const submit = () =>
    a.run(async () => {
      if (!target) return

      await staffApi.recordTgpau(target.id, {
        ...form,

        ...(file && { documentFileId: file.id }),
      })

      onDone()
    })

  return (
    <ActionModal
      title={`TGPAU result · ${target?.collectionNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Save result"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <Select
        label="Result"
        required
        value={form.verificationResult}
        options={TGPAU_RESULTS}
        onChange={(e) =>
          setForm({
            ...form,

            verificationResult: e.target.value as TgpauResult,
          })
        }
      />
      <Input
        label="Date of the check"
        type="date"
        required
        value={form.verificationDate}
        error={a.fields.verificationDate}
        onChange={(e) => setForm({ ...form, verificationDate: e.target.value })}
      />
      <Input
        label="TGPAU reference number"
        value={form.referenceNumber}
        onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
      />
      <Textarea
        label="What TGPAU reported"
        required={form.verificationResult !== "clear"}
        rows={3}
        value={form.resultNotes}
        error={a.fields.resultNotes}
        onChange={(e) => setForm({ ...form, resultNotes: e.target.value })}
      />
      <div className="flex items-center gap-2 text-sm">
        <FilePicker
          label={file ? "Replace scanned result" : "Attach scanned result"}
          onUploaded={setFile}
        />
        {file && <span className="text-police-muted">{file.fileName}</span>}
      </div>
      {form.verificationResult === "record_found" && (
        <Alert type="warning" className="mt-3">
          The vehicle will be marked as matched and stops here until the match
          is resolved and a new check is recorded.
        </Alert>
      )}
    </ActionModal>
  )
}

/* ── Notices ─────────────────────────────────────────────────────────────── */

export const NoticeIssueModal = ({
  target,

  onClose,

  onDone,
}: {
  target: CaseRef & {
    sequence: number

    ownerName: string | null

    ownerAddress: string | null

    earliest: string | null
  } | null

  onClose: () => void

  onDone: (notice: NoticeRecord) => void
}) => {
  const [form, setForm] = useState({
    deliveryMethod: "registered_post" as NoticeDeliveryMethod,

    issueDate: todayIst(),

    addresseeName: "",

    addresseeAddress: "",
  })

  const a = useAction()

  useEffect(() => {
    setForm({
      deliveryMethod: target?.ownerAddress ? "registered_post" : "newspaper",

      issueDate: todayIst(),

      addresseeName: target?.ownerName ?? "",

      addresseeAddress: target?.ownerAddress ?? "",
    })
  }, [target?.id, target?.ownerName, target?.ownerAddress])

  const submit = () =>
    a.run(async () => {
      if (!target) return

      const n = await staffApi.issueNotice(target.id, form)

      onDone(n)
    })

  return (
    <ActionModal
      title={`Issue notice ${target?.sequence ?? ""} · ${target?.collectionNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Issue notice"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      {target?.earliest && (
        <p className="mb-3 text-sm text-police-muted">
          The issue date can be {formatDate(target.earliest)} or later.
        </p>
      )}
      <Select
        label="Sent by"
        required
        value={form.deliveryMethod}
        options={Object.entries(DELIVERY_LABELS).map(([value, label]) => ({
          value,

          label,
        }))}
        onChange={(e) =>
          setForm({
            ...form,

            deliveryMethod: e.target.value as NoticeDeliveryMethod,
          })
        }
      />
      <Input
        label="Issue date"
        type="date"
        required
        value={form.issueDate}
        error={a.fields.issueDate}
        onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
      />
      <Input
        label="Addressed to"
        value={form.addresseeName}
        helper="Defaults to the registered owner"
        onChange={(e) => setForm({ ...form, addresseeName: e.target.value })}
      />
      <Textarea
        label="Address"
        rows={2}
        value={form.addresseeAddress}
        error={a.fields.addresseeAddress}
        onChange={(e) => setForm({ ...form, addresseeAddress: e.target.value })}
      />
      <p className="text-xs text-police-muted">
        After issuing, download the notice PDF to print and send it.
      </p>
    </ActionModal>
  )
}

export const NoticeServiceModal = ({
  target,

  onClose,

  onDone,
}: {
  target: CaseRef & { notice: NoticeRecord } | null

  onClose: () => void

  onDone: () => void
}) => {
  const [form, setForm] = useState({
    serviceStatus: "service_confirmed" as ServiceOutcome,

    serviceDate: todayIst(),

    acknowledgmentNumber: "",

    returnedReason: "",
  })

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  const a = useAction()

  useEffect(() => {
    setForm({
      serviceStatus: "service_confirmed",

      serviceDate: todayIst(),

      acknowledgmentNumber: "",

      returnedReason: "",
    })

    setFile(null)
  }, [target?.notice.id])

  const submit = () =>
    a.run(async () => {
      if (!target) return

      await staffApi.recordNoticeService(
        target.id,

        target.notice.noticeSequence,

        { ...form, ...(file && { acknowledgmentFileId: file.id }) },
      )

      onDone()
    })

  return (
    <ActionModal
      title={`Service of ${target?.notice.noticeNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Save service result"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <Select
        label="Result"
        required
        value={form.serviceStatus}
        options={[
          {
            value: "service_confirmed",

            label: "Served (acknowledgement received)",
          },

          { value: "returned_undelivered", label: "Returned undelivered" },

          { value: "service_failed", label: "Service failed" },
        ]}
        onChange={(e) =>
          setForm({ ...form, serviceStatus: e.target.value as ServiceOutcome })
        }
      />
      <Input
        label="Date"
        type="date"
        required
        value={form.serviceDate}
        error={a.fields.serviceDate}
        onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
      />
      <Input
        label="Acknowledgement / tracking number"
        value={form.acknowledgmentNumber}
        onChange={(e) =>
          setForm({ ...form, acknowledgmentNumber: e.target.value })
        }
      />
      {form.serviceStatus !== "service_confirmed" && (
        <Textarea
          label="Reason it was not delivered"
          rows={2}
          value={form.returnedReason}
          onChange={(e) => setForm({ ...form, returnedReason: e.target.value })}
        />
      )}
      <div className="flex items-center gap-2 text-sm">
        <FilePicker
          label={file ? "Replace acknowledgement" : "Attach acknowledgement"}
          onUploaded={setFile}
        />
        {file && <span className="text-police-muted">{file.fileName}</span>}
      </div>
    </ActionModal>
  )
}

export const NoticeResponseModal = ({
  target,

  onClose,

  onDone,
}: {
  target: CaseRef & { notice: NoticeRecord } | null

  onClose: () => void

  onDone: () => void
}) => {
  const [form, setForm] = useState({
    ownerResponseStatus:
      "owner_responded" as "owner_responded" | "dispute_raised",

    responseDate: todayIst(),

    notes: "",
  })

  const a = useAction()

  const submit = () =>
    a.run(async () => {
      if (!target) return

      await staffApi.recordNoticeResponse(
        target.id,

        target.notice.noticeSequence,

        form,
      )

      onDone()
    })

  return (
    <ActionModal
      title={`Response to ${target?.notice.noticeNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Save response"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <Select
        label="Response"
        value={form.ownerResponseStatus}
        options={[
          { value: "owner_responded", label: "Owner came forward" },

          { value: "dispute_raised", label: "Dispute raised" },
        ]}
        onChange={(e) =>
          setForm({
            ...form,

            ownerResponseStatus: e.target
              .value as "owner_responded" | "dispute_raised",
          })
        }
      />
      <Input
        label="Date"
        type="date"
        required
        value={form.responseDate}
        error={a.fields.responseDate}
        onChange={(e) => setForm({ ...form, responseDate: e.target.value })}
      />
      <Textarea
        label="Notes"
        required
        rows={3}
        value={form.notes}
        error={a.fields.notes}
        onChange={(e) => setForm({ ...form, notes: e.target.value })}
      />
      <p className="text-xs text-police-muted">
        If the person wants the vehicle back, register a claim on the vehicle's
        Claims tab.
      </p>
    </ActionModal>
  )
}

export const UnclaimedModal = ({
  target,

  onClose,

  onDone,
}: {
  target: CaseRef | null

  onClose: () => void

  onDone: () => void
}) => {
  const [notes, setNotes] = useState("")

  const a = useAction()

  const submit = () =>
    a.run(async () => {
      if (!target) return

      await staffApi.recommendUnclaimed(target.id, notes)

      onDone()
    })

  return (
    <ActionModal
      title={`Recommend as unclaimed · ${target?.collectionNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Recommend"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <p className="mb-3 text-sm text-police-text">
        Three notices were issued and their service is recorded, and nobody came
        forward. The vehicle moves to the Police Admin (UV Cell) for
        proclamation.
      </p>
      <Textarea
        label="Remarks"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
    </ActionModal>
  )
}

/* ── Claims ──────────────────────────────────────────────────────────────── */

const emptyClaim = {
  claimType: "owner" as ClaimType,

  claimantName: "",

  claimantAddress: "",

  claimantPhone: "",

  claimantIdType: "aadhaar",

  claimantIdNumber: "",

  claimDescription: "",
}

export const ClaimRegisterModal = ({
  target,

  onClose,

  onDone,

  /** Registering from an online reclaim request (citizen portal) */
}: {
  target: CaseRef & {
    ownerName?: string | null

    ownerAddress?: string | null

    ownerPhone?: string | null

    publicRequestId?: string

    claimType?: ClaimType

    claimDescription?: string
  } | null

  onClose: () => void

  onDone: (claim: ClaimRecord) => void
}) => {
  const [form, setForm] = useState(emptyClaim)

  const [docs, setDocs] = useState<StoredFileInfo[]>([])

  const a = useAction()

  useEffect(() => {
    setForm({
      ...emptyClaim,

      claimantName: target?.ownerName ?? "",

      claimantAddress: target?.ownerAddress ?? "",

      claimantPhone: target?.ownerPhone ?? "",

      ...(target?.claimType && { claimType: target.claimType }),

      ...(target?.claimDescription && {
        claimDescription: target.claimDescription,
      }),
    })

    setDocs([])
  }, [
    target?.id,

    target?.ownerName,

    target?.ownerAddress,

    target?.ownerPhone,

    target?.claimType,

    target?.claimDescription,
  ])

  const submit = () =>
    a.run(async () => {
      if (!target) return

      onDone(
        await staffApi.registerClaim({
          ...form,

          collectionRecordId: target.id,

          documents: docs.map((d) => d.id),

          ...(target.publicRequestId && {
            publicRequestId: target.publicRequestId,
          }),
        }),
      )
    })

  const set = (k: keyof typeof emptyClaim, v: string) =>
    setForm((f) => ({ ...f, [k]: v }))

  return (
    <ActionModal
      title={`Register claim · ${target?.collectionNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Register claim"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <Select
        label="Claimant is"
        required
        value={form.claimType}
        options={Object.entries(CLAIM_TYPE_LABELS).map(([value, label]) => ({
          value,

          label,
        }))}
        onChange={(e) => set("claimType", e.target.value)}
      />
      <Input
        label="Claimant name"
        required
        value={form.claimantName}
        error={a.fields.claimantName}
        onChange={(e) => set("claimantName", e.target.value)}
      />
      <Textarea
        label="Address"
        required
        rows={2}
        value={form.claimantAddress}
        error={a.fields.claimantAddress}
        onChange={(e) => set("claimantAddress", e.target.value)}
      />
      <Input
        label="Phone"
        required
        value={form.claimantPhone}
        error={a.fields.claimantPhone}
        onChange={(e) => set("claimantPhone", e.target.value)}
      />
      <div className="grid gap-x-3 sm:grid-cols-2">
        <Select
          label="Identity document"
          required
          value={form.claimantIdType}
          options={ID_TYPES}
          onChange={(e) => set("claimantIdType", e.target.value)}
        />
        <Input
          label="Document number"
          required
          value={form.claimantIdNumber}
          error={a.fields.claimantIdNumber}
          helper="Stored encrypted; only the last 4 characters are shown later"
          onChange={(e) => set("claimantIdNumber", e.target.value)}
        />
      </div>
      <Textarea
        label="Basis of the claim"
        required
        rows={3}
        value={form.claimDescription}
        error={a.fields.claimDescription}
        onChange={(e) => set("claimDescription", e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <FilePicker
          label="Attach RC / ID copy"
          onUploaded={(f) => setDocs((d) => [...d, f])}
          disabled={docs.length >= 10}
        />
        {docs.map((d) => (
          <Badge key={d.id}>{d.fileName}</Badge>
        ))}
      </div>
    </ActionModal>
  )
}

export const ClaimVerifyModal = ({
  claim,

  onClose,

  onDone,
}: {
  claim: ClaimRecord | null

  onClose: () => void

  onDone: () => void
}) => {
  const [outcome, setOutcome] =
    useState<"verified" | "discrepancy" | "documents_pending">("verified")

  const [notes, setNotes] = useState("")

  const [docs, setDocs] = useState<StoredFileInfo[]>([])

  const a = useAction()

  useEffect(() => {
    setOutcome("verified")

    setNotes("")

    setDocs([])
  }, [claim?.id])

  const submit = () =>
    a.run(async () => {
      if (!claim) return

      await staffApi.verifyClaim(claim.id, {
        outcome,

        notes,

        documents: docs.map((d) => d.id),
      })

      onDone()
    })

  return (
    <ActionModal
      title={`Verify documents · ${claim?.claimNumber ?? ""}`}
      open={Boolean(claim)}
      onClose={onClose}
      submitLabel="Save verification"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <Select
        label="Outcome"
        value={outcome}
        options={[
          { value: "verified", label: "Documents verified: send for decision" },

          {
            value: "documents_pending",

            label: "Documents pending from the claimant",
          },

          { value: "discrepancy", label: "Discrepancy found" },
        ]}
        onChange={(e) => setOutcome(e.target.value as typeof outcome)}
      />
      <Textarea
        label="What was checked"
        required
        rows={3}
        value={notes}
        error={a.fields.notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <FilePicker
          label="Attach document"
          onUploaded={(f) => setDocs((d) => [...d, f])}
          disabled={docs.length >= 10}
        />
        {docs.map((d) => (
          <Badge key={d.id}>{d.fileName}</Badge>
        ))}
      </div>
    </ActionModal>
  )
}

export const ClaimHandoverModal = ({
  claim,

  onClose,

  onDone,
}: {
  claim: ClaimRecord | null

  onClose: () => void

  onDone: () => void
}) => {
  const [form, setForm] = useState({
    handoverDate: todayIst(),

    handoverRef: "",

    notes: "",
  })

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  const a = useAction()

  useEffect(() => {
    setForm({ handoverDate: todayIst(), handoverRef: "", notes: "" })

    setFile(null)
  }, [claim?.id])

  const submit = () =>
    a.run(async () => {
      if (!claim) return

      await staffApi.handoverClaim(claim.id, {
        ...form,

        ...(file && { receiptFileId: file.id }),
      })

      onDone()
    })

  return (
    <ActionModal
      title={`Hand over to ${claim?.claimantName ?? ""}`}
      open={Boolean(claim)}
      onClose={onClose}
      submitLabel="Record handover"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <Input
        label="Handover date"
        type="date"
        required
        value={form.handoverDate}
        error={a.fields.handoverDate}
        onChange={(e) => setForm({ ...form, handoverDate: e.target.value })}
      />
      <Input
        label="Release / receipt reference"
        required
        value={form.handoverRef}
        error={a.fields.handoverRef}
        onChange={(e) => setForm({ ...form, handoverRef: e.target.value })}
      />
      <Textarea
        label="Notes"
        rows={2}
        value={form.notes}
        onChange={(e) => setForm({ ...form, notes: e.target.value })}
      />
      <div className="flex items-center gap-2 text-sm">
        <FilePicker
          label={file ? "Replace signed receipt" : "Attach signed receipt"}
          onUploaded={setFile}
        />
        {file && <span className="text-police-muted">{file.fileName}</span>}
      </div>
    </ActionModal>
  )
}

export const ClaimWithdrawModal = ({
  claim,

  onClose,

  onDone,
}: {
  claim: ClaimRecord | null

  onClose: () => void

  onDone: () => void
}) => {
  const [reason, setReason] = useState("")

  const a = useAction()

  const submit = () =>
    a.run(async () => {
      if (!claim) return

      await staffApi.withdrawClaim(claim.id, reason)

      onDone()
    })

  return (
    <ActionModal
      title={`Withdraw ${claim?.claimNumber ?? ""}`}
      open={Boolean(claim)}
      onClose={onClose}
      submitLabel="Withdraw claim"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
      danger
    >
      <p className="mb-3 text-sm text-police-text">
        The vehicle returns to the stage it was at before the claim.
      </p>
      <Textarea
        label="Reason"
        required
        rows={2}
        value={reason}
        error={a.fields.reason}
        onChange={(e) => setReason(e.target.value)}
      />
    </ActionModal>
  )
}

/** Police Admin: the decision is the approval order; record it, then apply it to the claim */

export const ClaimDecisionModal = ({
  claim,

  onClose,

  onDone,
}: {
  claim: ClaimRecord | null

  onClose: () => void

  onDone: () => void
}) => {
  const a = useAction()

  const decide = (order: ApprovalOrder) =>
    a.run(async () => {
      if (!claim) return

      await staffApi.decideClaim(claim.id, order.id)

      onDone()
    })

  return (
    <Modal
      open={Boolean(claim)}
      onClose={a.saving ? () => undefined : onClose}
      title={`Decision on ${claim?.claimNumber ?? ""}`}
    >
      <p className="mb-3 text-sm text-police-text">
        Record the order that decides this claim with its scanned copy. Choose{" "}
        <strong>Approved</strong> to return the vehicle to {claim?.claimantName}{" "}
        or <strong>Rejected</strong> to continue the vehicle's process.
      </p>
      {a.error && (
        <Alert type="danger" className="mb-3">
          {a.error}
        </Alert>
      )}
      {claim && (
        <ApprovalOrderForm
          defaults={{
            orderType: "other",

            linkedType: "ownership_claim",

            linkedId: claim.id,

            remarks: `Claim ${claim.claimNumber} by ${claim.claimantName}`,
          }}
          onSaved={decide}
          onCancel={onClose}
        />
      )}
    </Modal>
  )
}

/* ── Court holds (v3.4: SHO or Police Admin places; Police Admin lifts) ───── */

const EMPTY_HOLD = {
  courtName: "",

  caseNumber: "",

  stayOrderDate: "",

  nextHearingDate: "",

  stayReason: "",
}

export const CourtHoldModal = ({
  target,

  onClose,

  onDone,
}: {
  target: CaseRef | null

  onClose: () => void

  onDone: () => void
}) => {
  const [form, setForm] = useState(EMPTY_HOLD)

  const a = useAction()

  useEffect(() => {
    if (target) setForm(EMPTY_HOLD)
  }, [target])

  const set =
    (k: keyof typeof EMPTY_HOLD) => (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = () =>
    a.run(async () => {
      if (!target) return

      await staffApi.placeCourtHold({
        caseId: target.id,

        courtName: form.courtName,

        caseNumber: form.caseNumber,

        stayOrderDate: form.stayOrderDate,

        stayReason: form.stayReason,

        ...(form.nextHearingDate
          ? { nextHearingDate: form.nextHearingDate }
          : {}),
      })

      onDone()
    })

  return (
    <ActionModal
      title={`Court hold · ${target?.collectionNumber ?? ""}`}
      open={Boolean(target)}
      onClose={onClose}
      submitLabel="Place court hold"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
      danger
    >
      <p className="mb-3 text-sm text-police-text">
        The vehicle is frozen at its current stage until the Police Admin lifts
        the hold.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Court"
          required
          value={form.courtName}
          error={a.fields.courtName}
          onChange={set("courtName")}
        />
        <Input
          label="Case number"
          required
          value={form.caseNumber}
          error={a.fields.caseNumber}
          onChange={set("caseNumber")}
        />
        <Input
          label="Date of the court's order"
          type="date"
          required
          value={form.stayOrderDate}
          error={a.fields.stayOrderDate}
          onChange={set("stayOrderDate")}
        />
        <Input
          label="Next hearing (optional)"
          type="date"
          value={form.nextHearingDate}
          error={a.fields.nextHearingDate}
          onChange={set("nextHearingDate")}
        />
      </div>
      <Textarea
        label="What the court ordered"
        required
        rows={3}
        className="mt-3"
        value={form.stayReason}
        error={a.fields.stayReason}
        onChange={set("stayReason")}
      />
    </ActionModal>
  )
}

export const CourtHoldLiftModal = ({
  hold,

  onClose,

  onDone,
}: {
  hold: { id: string, caseNumber: string, courtName: string } | null

  onClose: () => void

  onDone: () => void
}) => {
  const [reason, setReason] = useState("")

  const a = useAction()

  useEffect(() => {
    if (hold) setReason("")
  }, [hold])

  const submit = () =>
    a.run(async () => {
      if (!hold) return

      await staffApi.liftCourtHold(hold.id, { reason })

      onDone()
    })

  return (
    <ActionModal
      title={`Lift court hold ${hold?.caseNumber ?? ""}`}
      open={Boolean(hold)}
      onClose={onClose}
      submitLabel="Lift hold"
      onSubmit={submit}
      error={a.error}
      saving={a.saving}
    >
      <p className="mb-3 text-sm text-police-text">
        {hold?.courtName}. The vehicle returns to the stage it was at, or to the
        current stage of its proclamation batch if the batch moved on meanwhile.
      </p>
      <Textarea
        label="Reason (e.g. the order vacating the stay)"
        required
        rows={2}
        value={reason}
        error={a.fields.reason}
        onChange={(e) => setReason(e.target.value)}
      />
    </ActionModal>
  )
}
