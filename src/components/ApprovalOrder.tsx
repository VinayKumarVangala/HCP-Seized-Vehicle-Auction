/**
 * SVAMS — Approval order form and card (docs/FEATv3.md §7.4)
 * Offline orders (DCP approval, proclamation, committee proceedings, court
 * orders) are recorded with the order's reference, date, authority, outcome
 * and a scanned copy, which is mandatory. Reused by the register and, from
 * v3.3, by every decision screen that needs an order.
 */

import { useRef, useState, type ChangeEvent, type FormEvent } from "react"

import { ApiError, errorMessage, staffApi } from "../api/service"

import type {
  ApprovalLinkedType,
  ApprovalOrder,
  ApprovalOrderInput,
  ApprovalOrderType,
  ApprovalOutcome,
  StoredFileInfo,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Download,
  Input,
  Select,
  Textarea,
  Upload,
} from "../shared/ui"

import { formatDate, formatDateTime } from "../shared/format"

import { formatBytes, saveBlob } from "../shared/download"

export const ORDER_TYPE_LABELS: Record<ApprovalOrderType, string> = {
  dcp_approval: "DCP approval",

  proclamation: "Proclamation order",

  committee_proceeding: "Committee proceeding",

  sale_confirmation: "Sale confirmation",

  court_order: "Court order",

  other: "Other order",
}

export const OUTCOME_LABELS: Record<ApprovalOutcome, {
  label: string

  variant: "success" | "warning" | "danger" | "info"
}> = {
  approved: { label: "Approved", variant: "success" },

  partially_approved: { label: "Partly approved", variant: "warning" },

  rejected: { label: "Rejected", variant: "danger" },

  noted: { label: "Noted", variant: "info" },
}

const LINKED_LABELS: Record<ApprovalLinkedType, string> = {
  vehicle: "Vehicle",

  proclamation_batch: "Proclamation batch",

  rto_batch: "RTO forwarding batch",

  disposal_proposal: "Disposal proposal",

  auction_event: "Auction event",

  auction_lot: "Auction lot",

  ownership_claim: "Ownership claim",

  import_job: "Bulk import",

  other: "Other",
}

const MAX_BYTES = 5 * 1024 * 1024

const ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"

const todayIst = () =>
  new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

type FieldErrors = Partial<Record<keyof ApprovalOrderInput | "form", string>>

/** Downloads the scanned copy through the authorised file endpoint */

export const ScannedCopyButton = ({ file }: { file: StoredFileInfo }) => {
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const open = async () => {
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
  }

  return (
    <span className="inline-flex flex-col">
      <Button
        variant="secondary"
        size="sm"
        onClick={open}
        loading={busy}
        className="gap-1"
      >
        <Download size={14} />
        {file.fileName} ({formatBytes(file.size)})
      </Button>
      {error && (
        <span className="mt-1 text-xs text-police-danger">{error}</span>
      )}
    </span>
  )
}

export const ApprovalOrderForm = ({
  editing,

  defaults,

  onSaved,

  onCancel,

  /** Pre-filled values, e.g. the linked record when opened from a decision screen */
}: {
  editing?: ApprovalOrder | null

  defaults?: Partial<ApprovalOrderInput>

  onSaved: (order: ApprovalOrder) => void

  onCancel: () => void
}) => {
  const fileRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState({
    orderType:
      editing?.orderType ??
      defaults?.orderType ??
      "dcp_approval" as ApprovalOrderType,

    referenceNo: editing?.referenceNo ?? defaults?.referenceNo ?? "",

    orderDate: editing?.orderDate ?? defaults?.orderDate ?? "",

    authority: editing?.authority ?? defaults?.authority ?? "",

    outcome:
      editing?.outcome ?? defaults?.outcome ?? "approved" as ApprovalOutcome,

    remarks: editing?.remarks ?? defaults?.remarks ?? "",

    linkedType: (editing?.linkedType ??
      defaults?.linkedType ??
      "") as ApprovalLinkedType | "",

    linkedId: editing?.linkedId ?? defaults?.linkedId ?? "",
  })

  const [file, setFile] = useState<StoredFileInfo | null>(editing?.file ?? null)

  const [uploading, setUploading] = useState(false)

  const [saving, setSaving] = useState(false)

  const [errors, setErrors] = useState<FieldErrors>({})

  const set = <K extends keyof typeof form>(key: K, value: typeof form[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]

    e.target.value = ""

    if (!picked) return

    if (picked.size > MAX_BYTES) {
      setErrors((x) => ({ ...x, fileId: "Files must be 5 MB or smaller" }))

      return
    }

    setUploading(true)

    setErrors((x) => ({ ...x, fileId: undefined }))

    try {
      setFile(await staffApi.uploadFile(picked))
    } catch (err) {
      setErrors((x) => ({ ...x, fileId: errorMessage(err) }))
    } finally {
      setUploading(false)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()

    const next: FieldErrors = {}

    if (form.referenceNo.trim().length < 2)
      next.referenceNo = "Enter the order's reference number"

    if (!form.orderDate) next.orderDate = "Enter the date on the order"
    else if (form.orderDate > todayIst())
      next.orderDate = "The order date cannot be in the future"

    if (form.authority.trim().length < 2)
      next.authority = "Enter who issued the order"

    if (!file) next.fileId = "Attach the scanned copy of the order"

    setErrors(next)

    if (Object.keys(next).length || !file) return

    const input: ApprovalOrderInput = {
      orderType: form.orderType,

      referenceNo: form.referenceNo.trim(),

      orderDate: form.orderDate,

      authority: form.authority.trim(),

      outcome: form.outcome,

      remarks: form.remarks.trim(),

      fileId: file.id,

      linkedType: form.linkedType || null,

      linkedId: form.linkedType ? form.linkedId.trim() || null : null,
    }

    setSaving(true)

    try {
      const saved = editing
        ? await staffApi.updateApprovalOrder(editing.id, input)
        : await staffApi.createApprovalOrder(input)

      onSaved(saved)
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) {
        setErrors({
          referenceNo: err.field("referenceNo"),

          orderDate: err.field("orderDate"),

          authority: err.field("authority"),

          fileId: err.field("fileId"),

          form: err.message,
        })
      } else setErrors({ form: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {errors.form && (
        <Alert type="danger" className="mb-3">
          {errors.form}
        </Alert>
      )}
      <div className="grid gap-x-4 sm:grid-cols-2">
        <Select
          id="ao-type"
          label="Order type"
          required
          value={form.orderType}
          options={Object.entries(ORDER_TYPE_LABELS).map(([value, label]) => ({
            value,

            label,
          }))}
          onChange={(e) =>
            set("orderType", e.target.value as ApprovalOrderType)
          }
        />
        <Select
          id="ao-outcome"
          label="Outcome"
          required
          value={form.outcome}
          options={Object.entries(OUTCOME_LABELS).map(([value, o]) => ({
            value,

            label: o.label,
          }))}
          onChange={(e) => set("outcome", e.target.value as ApprovalOutcome)}
        />
        <Input
          id="ao-ref"
          label="Reference number"
          required
          placeholder="e.g. Rc.No. 123/UV/2026"
          value={form.referenceNo}
          error={errors.referenceNo}
          onChange={(e) => set("referenceNo", e.target.value)}
        />
        <Input
          id="ao-date"
          label="Order date"
          type="date"
          required
          value={form.orderDate}
          error={errors.orderDate}
          onChange={(e) => set("orderDate", e.target.value)}
        />
        <Input
          id="ao-authority"
          label="Issued by"
          required
          placeholder="e.g. DCP South Zone"
          value={form.authority}
          error={errors.authority}
          onChange={(e) => set("authority", e.target.value)}
        />
        <Select
          id="ao-linked"
          label="Concerns"
          value={form.linkedType}
          options={[
            { value: "", label: "Not linked to a record" },

            ...Object.entries(LINKED_LABELS).map(([value, label]) => ({
              value,

              label,
            })),
          ]}
          onChange={(e) =>
            set("linkedType", e.target.value as ApprovalLinkedType | "")
          }
        />
        {form.linkedType && (
          <Input
            id="ao-linked-id"
            label="Record reference"
            helper="Number or ID of the record this order concerns"
            value={form.linkedId}
            onChange={(e) => set("linkedId", e.target.value)}
          />
        )}
      </div>
      <Textarea
        id="ao-remarks"
        label="Remarks"
        rows={3}
        value={form.remarks}
        onChange={(e) => set("remarks", e.target.value)}
      />

      <div className="mb-4">
        <p className="mb-1 text-sm font-medium text-police-text">
          Scanned copy of the order{" "}
          <span className="text-police-danger">*</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {file && (
            <span className="rounded bg-police-light px-2 py-1 text-sm">
              {file.fileName} · {formatBytes(file.size)}
            </span>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => fileRef.current?.click()}
            loading={uploading}
            className="gap-1"
          >
            <Upload size={14} />
            {file ? "Replace file" : "Attach PDF or image"}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={onFile}
            aria-label="Attach scanned order"
          />
        </div>
        <p
          className={`mt-1 text-xs ${
            errors.fileId ? "text-police-danger" : "text-police-muted"
          }`}
        >
          {errors.fileId ??
            "PDF, JPEG or PNG, up to 5 MB. Location data in photos is removed."}
        </p>
      </div>

      <div className="flex justify-end gap-2 border-t border-police-border pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={uploading}>
          {editing ? "Save changes" : "Record order"}
        </Button>
      </div>
    </form>
  )
}

export const ApprovalOrderCard = ({
  order,

  onEdit,
}: {
  order: ApprovalOrder

  onEdit?: () => void
}) => (
  <div className="space-y-3 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-base font-semibold text-police-text">
        {order.referenceNo}
      </span>
      <Badge variant={OUTCOME_LABELS[order.outcome].variant}>
        {OUTCOME_LABELS[order.outcome].label}
      </Badge>
    </div>
    <dl className="grid grid-cols-[8rem_1fr] gap-y-1">
      <dt className="text-police-muted">Type</dt>
      <dd>{ORDER_TYPE_LABELS[order.orderType]}</dd>
      <dt className="text-police-muted">Order date</dt>
      <dd>{formatDate(`${order.orderDate}T00:00:00+05:30`)}</dd>
      <dt className="text-police-muted">Issued by</dt>
      <dd>{order.authority}</dd>
      {order.linkedType && (
        <>
          <dt className="text-police-muted">Concerns</dt>
          <dd>
            {LINKED_LABELS[order.linkedType]}
            {order.linkedId ? ` · ${order.linkedId}` : ""}
          </dd>
        </>
      )}
      {order.remarks && (
        <>
          <dt className="text-police-muted">Remarks</dt>
          <dd className="whitespace-pre-line">{order.remarks}</dd>
        </>
      )}
      <dt className="text-police-muted">Recorded</dt>
      <dd>
        {order.recordedByName}, {formatDateTime(order.createdAt)}
        {order.updatedAt !== order.createdAt && (
          <span className="block text-xs text-police-muted">
            Last changed {formatDateTime(order.updatedAt)}
          </span>
        )}
      </dd>
    </dl>
    <div className="flex flex-wrap items-start gap-2">
      <ScannedCopyButton file={order.file} />
      {onEdit && (
        <Button size="sm" onClick={onEdit}>
          Edit
        </Button>
      )}
    </div>
  </div>
)
