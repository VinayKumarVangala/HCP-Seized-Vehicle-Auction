/**
 * SVAMS — shared pieces of the auction-stage screens (docs/FEATv3.md §5.3–5.5)
 * Status badges, a loader hook, vehicle cells and the modals used from several
 * screens: lot result, payment, handover, Incharge requests and their decision,
 * scrap disposal, proof badges and the missing-proof caution (v3.7).
 * The server checks every rule again.
 */

import { useEffect, useState } from "react"

import { Link } from "react-router-dom"

import { ApiError, errorMessage, staffApi } from "../api/service"

import type {
  AuctionCaseRow,
  CaseAuctionHistory,
  AuctionRequestRow,
  AuctionRequestType,
  Classification,
  ProposalStatus,
  RtoBatchStatus,
  SaleEventStatus,
  SaleLotStatus,
  ScrapDisposalRow,
  StoredFileInfo,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Download,
  Input,
  Modal,
  Select,
  Spinner,
  Textarea,
} from "../shared/ui"

import { saveBlob } from "../shared/download"

import { formatDate } from "../shared/format"

import { FilePicker, SOURCE_LABELS, fieldErrors, todayIst } from "./VehicleCase"

type Variant = "default" | "success" | "warning" | "danger" | "info" | "primary"

/* ── Labels and badges ───────────────────────────────────────────────────── */

export const RTO_BATCH_STATUS: Record<RtoBatchStatus, {
  label: string
  variant: Variant
}> = {
  draft: { label: "Draft", variant: "default" },

  forwarded: { label: "With RTO", variant: "warning" },

  completed: { label: "Inspected", variant: "success" },
}

export const PROPOSAL_STATUS: Record<ProposalStatus, {
  label: string
  variant: Variant
}> = {
  draft: { label: "Draft", variant: "default" },

  submitted: { label: "Awaiting CP order", variant: "warning" },

  cp_approved: { label: "CP approved", variant: "success" },

  cp_rejected: { label: "CP rejected", variant: "danger" },
}

export const EVENT_STATUS: Record<SaleEventStatus, {
  label: string
  variant: Variant
}> = {
  draft: { label: "Draft", variant: "default" },

  scheduled: { label: "Scheduled", variant: "info" },

  closed: { label: "Closed", variant: "success" },
}

export const LOT_STATUS: Record<SaleLotStatus, {
  label: string
  variant: Variant
}> = {
  open: { label: "Open", variant: "info" },

  sold: { label: "Sold", variant: "success" },

  unsold: { label: "Unsold", variant: "warning" },

  withdrawn: { label: "Withdrawn", variant: "default" },
}

export const REQUEST_TYPE: Record<AuctionRequestType, string> = {
  carry_forward: "Carry forward",

  withdrawal: "Withdrawal",

  reserve_change: "Reserve change",
}

export const CLASSIFICATION: Record<Classification, {
  label: string
  variant: Variant
}> = {
  roadworthy: { label: "Roadworthy", variant: "success" },

  scrap: { label: "Scrap", variant: "default" },
}

export const StatusChip = <K extends string,>({
  map,

  value,
}: {
  map: Record<K, { label: string, variant: Variant }>

  value: K
}) => <Badge variant={map[value].variant}>{map[value].label}</Badge>

export const inr = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? "—"
    : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`

export const plate = (r: {
  registrationNumber: string | null
  trNumber: string | null
}) => r.registrationNumber ?? r.trNumber ?? "No registration"

/** Vehicle number (opens the record), registration and make */

export const AuctionVehicleCell = ({ row }: { row: AuctionCaseRow }) => (
  <div className="min-w-0">
    <Link
      to={`/records/${encodeURIComponent(row.caseId)}`}
      className="font-medium text-police-green hover:underline"
    >
      {row.collectionNumber}
    </Link>
    <p className="text-xs text-police-muted">
      {plate(row)} · {[row.make, row.model].filter(Boolean).join(" ")} ·{" "}
      {SOURCE_LABELS[row.sourceDepartment]}
    </p>
  </div>
)

export const Loading = () => (
  <div className="flex justify-center py-12">
    <Spinner />
  </div>
)

/** Loads data with loading and error state; `reload` refetches */

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    setError(null)

    load()

      .then((d) => !cancelled && setData(d))

      .catch((e) => !cancelled && setError(errorMessage(e)))

      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return { data, setData, loading, error, reload: () => setTick((t) => t + 1) }
}

/** Runs a save with busy, form error and field errors */

export function useSave() {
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

  return { saving, error, fields, run, setError }
}

/** Downloads a stored or generated file */

export const DownloadButton = ({
  label,

  fetchFile,

  variant = "secondary",
}: {
  label: string

  fetchFile: () => Promise<{ blob: Blob, fileName: string }>

  variant?: "secondary" | "ghost"
}) => {
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  return (
    <span className="inline-flex flex-col">
      <Button
        variant={variant}
        size="sm"
        className="gap-1"
        loading={busy}
        onClick={async () => {
          setBusy(true)

          setError(null)

          try {
            const f = await fetchFile()

            saveBlob(f.blob, f.fileName)
          } catch (e) {
            setError(errorMessage(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Download size={14} />
        {label}
      </Button>
      {error && (
        <span className="mt-1 text-xs text-police-danger">{error}</span>
      )}
    </span>
  )
}

const Actions = ({
  saving,

  onCancel,

  submitLabel,

  onSubmit,
}: {
  saving: boolean

  onCancel: () => void

  submitLabel: string

  onSubmit: () => void
}) => (
  <div className="mt-4 flex justify-end gap-2">
    <Button variant="ghost" onClick={onCancel} disabled={saving}>
      Cancel
    </Button>
    <Button onClick={onSubmit} loading={saving}>
      {submitLabel}
    </Button>
  </div>
)

export interface LotRef {
  eventId: string

  eventNumber: string

  lotId: string

  lotNo: number

  collectionNumber: string

  reservePrice: string

  amount?: string | null

  buyerName?: string | null

  lotStatus?: SaleLotStatus
}

/* ── Lot result (Sold / Unsold) ──────────────────────────────────────────── */

const BUYER_ID_TYPES = [
  { value: "aadhaar", label: "Aadhaar" },

  { value: "pan", label: "PAN" },

  { value: "driving_licence", label: "Driving licence" },

  { value: "voter_id", label: "Voter ID" },

  { value: "passport", label: "Passport" },

  { value: "gst", label: "GSTIN (firm)" },

  { value: "other", label: "Other" },
]

export const LotResultModal = ({
  lot,

  onClose,

  onDone,
}: {
  lot: LotRef | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  const [f, setF] = useState({
    result: "sold" as "sold" | "unsold",

    buyerName: "",

    buyerIdType: "aadhaar",

    buyerIdNumber: "",

    buyerPhone: "",

    amount: "",

    remarks: "",
  })

  const [proof, setProof] = useState<StoredFileInfo | null>(null)

  useEffect(() => {
    setProof(null)

    if (lot)
      setF({
        result: lot.lotStatus === "unsold" ? "unsold" : "sold",

        buyerName: lot.buyerName ?? "",

        buyerIdType: "aadhaar",

        buyerIdNumber: "",

        buyerPhone: "",

        amount: lot.amount ? String(Number(lot.amount)) : "",

        remarks: "",
      })
  }, [lot])

  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  const sold = f.result === "sold"

  const save = () =>
    s.run(async () => {
      if (!lot) return

      await staffApi.recordLotResult(lot.eventId, lot.lotId, {
        result: f.result,

        ...(sold && {
          buyerName: f.buyerName,

          buyerIdType: f.buyerIdType,

          buyerPhone: f.buyerPhone,

          amount: Number(f.amount),

          ...(f.buyerIdNumber && { buyerIdNumber: f.buyerIdNumber }),

          ...(proof && { saleProofFileId: proof.id }),
        }),

        ...(f.remarks && { remarks: f.remarks }),
      })

      onDone()
    })

  return (
    <Modal
      open={Boolean(lot)}
      onClose={s.saving ? () => undefined : onClose}
      title={lot ? `Result of lot ${lot.lotNo} · ${lot.collectionNumber}` : ""}
    >
      <p className="mb-3 text-sm text-police-muted">
        Reserve price {inr(lot?.reservePrice)}. A sale must be at least the
        reserve price.
        {lot?.lotStatus &&
          lot.lotStatus !== "open" &&
          " This corrects the recorded result."}
      </p>
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Result"
          value={f.result}
          onChange={(e) => set("result", e.target.value)}
          options={[
            { value: "sold", label: "Sold" },

            { value: "unsold", label: "Unsold (no bid at reserve)" },
          ]}
        />
        {sold && (
          <Input
            label="Sale amount (₹)"
            type="number"
            required
            value={f.amount}
            error={s.fields.amount}
            onChange={(e) => set("amount", e.target.value)}
          />
        )}
        {sold && (
          <Input
            label="Buyer name"
            required
            value={f.buyerName}
            error={s.fields.buyerName}
            onChange={(e) => set("buyerName", e.target.value)}
          />
        )}
        {sold && (
          <Input
            label="Buyer phone"
            required
            value={f.buyerPhone}
            error={s.fields.buyerPhone}
            onChange={(e) => set("buyerPhone", e.target.value)}
          />
        )}
        {sold && (
          <Select
            label="Buyer ID type"
            value={f.buyerIdType}
            onChange={(e) => set("buyerIdType", e.target.value)}
            options={BUYER_ID_TYPES}
          />
        )}
        {sold && (
          <Input
            label="Buyer ID number"
            helper="Stored encrypted; only the last 4 characters are shown."
            value={f.buyerIdNumber}
            error={s.fields.buyerIdNumber}
            onChange={(e) => set("buyerIdNumber", e.target.value)}
          />
        )}
      </div>
      <Textarea
        label="Remarks"
        className="mt-3"
        rows={2}
        value={f.remarks}
        onChange={(e) => set("remarks", e.target.value)}
      />
      {sold && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <FilePicker
            label={proof ? "Replace sale proof" : "Attach sale proof"}
            purpose="auction_document"
            onUploaded={setProof}
          />
          <span className="text-xs text-police-muted">
            {proof
              ? proof.fileName
              : "Signed sale / bid sheet. Optional now; the lot is flagged until it is uploaded."}
          </span>
        </div>
      )}
      <Actions
        saving={s.saving}
        onCancel={onClose}
        submitLabel="Save result"
        onSubmit={save}
      />
    </Modal>
  )
}

/* ── Payment ─────────────────────────────────────────────────────────────── */

const PAYMENT_MODES = [
  { value: "dd", label: "Demand draft" },

  { value: "neft", label: "NEFT" },

  { value: "rtgs", label: "RTGS" },

  { value: "upi", label: "UPI" },

  { value: "challan", label: "Treasury challan" },

  { value: "cash", label: "Cash" },

  { value: "other", label: "Other" },
]

export const PaymentModal = ({
  lot,

  onClose,

  onDone,
}: {
  lot: LotRef | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  const [f, setF] = useState({
    receiptNumber: "",
    paidOn: todayIst(),
    mode: "dd",
  })

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  useEffect(() => {
    setF({ receiptNumber: "", paidOn: todayIst(), mode: "dd" })

    setFile(null)
  }, [lot])

  const save = () =>
    s.run(async () => {
      if (!lot) return

      await staffApi.recordPayment(lot.eventId, lot.lotId, {
        receiptNumber: f.receiptNumber,

        amount: Number(lot.amount),

        paidOn: f.paidOn,

        mode: f.mode,

        ...(file && { receiptFileId: file.id }),
      })

      onDone()
    })

  return (
    <Modal
      open={Boolean(lot)}
      onClose={s.saving ? () => undefined : onClose}
      title={
        lot ? `Payment for lot ${lot.lotNo} · ${lot.collectionNumber}` : ""
      }
    >
      <p className="mb-3 text-sm text-police-text">
        Buyer {lot?.buyerName}, sale amount <strong>{inr(lot?.amount)}</strong>.
        The Auction Admin verifies the payment before the vehicle is handed
        over.
      </p>
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Receipt / DD number"
          required
          value={f.receiptNumber}
          error={s.fields.receiptNumber}
          onChange={(e) =>
            setF((x) => ({ ...x, receiptNumber: e.target.value }))
          }
        />
        <Input
          label="Paid on"
          type="date"
          required
          value={f.paidOn}
          error={s.fields.paidOn}
          onChange={(e) => setF((x) => ({ ...x, paidOn: e.target.value }))}
        />
        <Select
          label="Mode"
          value={f.mode}
          onChange={(e) => setF((x) => ({ ...x, mode: e.target.value }))}
          options={PAYMENT_MODES}
        />
        <div className="flex items-end gap-2">
          <FilePicker
            label={file ? "Replace receipt" : "Attach receipt"}
            purpose="auction_document"
            onUploaded={setFile}
          />
          {file && (
            <span className="text-xs text-police-muted">{file.fileName}</span>
          )}
        </div>
      </div>
      {s.fields.amount && (
        <p className="mt-2 text-sm text-police-danger">{s.fields.amount}</p>
      )}
      <Actions
        saving={s.saving}
        onCancel={onClose}
        submitLabel="Save payment"
        onSubmit={save}
      />
    </Modal>
  )
}

/* ── Handover to the buyer ───────────────────────────────────────────────── */

export const HandoverModal = ({
  lot,

  onClose,

  onDone,
}: {
  lot: LotRef | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  const [f, setF] = useState({
    handoverDate: todayIst(),
    handoverRef: "",
    notes: "",
  })

  useEffect(
    () => setF({ handoverDate: todayIst(), handoverRef: "", notes: "" }),
    [lot],
  )

  const save = () =>
    s.run(async () => {
      if (!lot) return

      await staffApi.recordHandover(lot.eventId, lot.lotId, {
        handoverDate: f.handoverDate,

        handoverRef: f.handoverRef,

        ...(f.notes && { notes: f.notes }),
      })

      onDone()
    })

  return (
    <Modal
      open={Boolean(lot)}
      onClose={s.saving ? () => undefined : onClose}
      title={
        lot
          ? `Hand over ${lot.collectionNumber} to ${lot.buyerName ?? "the buyer"}`
          : ""
      }
    >
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Handover date"
          type="date"
          required
          value={f.handoverDate}
          error={s.fields.handoverDate}
          onChange={(e) =>
            setF((x) => ({ ...x, handoverDate: e.target.value }))
          }
        />
        <Input
          label="Acknowledgement / gate pass no."
          required
          value={f.handoverRef}
          error={s.fields.handoverRef}
          onChange={(e) => setF((x) => ({ ...x, handoverRef: e.target.value }))}
        />
      </div>
      <Textarea
        label="Notes"
        className="mt-3"
        rows={2}
        value={f.notes}
        onChange={(e) => setF((x) => ({ ...x, notes: e.target.value }))}
      />
      <Actions
        saving={s.saving}
        onCancel={onClose}
        submitLabel="Record handover"
        onSubmit={save}
      />
    </Modal>
  )
}

/* ── Incharge requests ───────────────────────────────────────────────────── */

export const RequestModal = ({
  request,

  onClose,

  onDone,
}: {
  request: { type: AuctionRequestType, lot: LotRef } | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  const [reason, setReason] = useState("")

  const [price, setPrice] = useState("")

  useEffect(() => {
    setReason("")

    setPrice("")
  }, [request])

  const save = () =>
    s.run(async () => {
      if (!request) return

      await staffApi.raiseAuctionRequest({
        type: request.type,

        eventId: request.lot.eventId,

        lotId: request.lot.lotId,

        reason,

        ...(request.type === "reserve_change" && {
          newReservePrice: Number(price),
        }),
      })

      onDone()
    })

  const what = request ? REQUEST_TYPE[request.type].toLowerCase() : ""

  return (
    <Modal
      open={Boolean(request)}
      onClose={s.saving ? () => undefined : onClose}
      title={
        request
          ? `Request ${what}: lot ${request.lot.lotNo} · ${request.lot.collectionNumber}`
          : ""
      }
    >
      <p className="mb-3 text-sm text-police-muted">
        The Auction Admin approves or rejects the request in the Approvals
        Inbox. Nothing changes until then.
      </p>
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      {request?.type === "reserve_change" && (
        <Input
          label={`New reserve price (₹) · now ${inr(request.lot.reservePrice)}`}
          type="number"
          required
          className="mb-3"
          value={price}
          error={s.fields.newReservePrice}
          onChange={(e) => setPrice(e.target.value)}
        />
      )}
      <Textarea
        label="Reason"
        required
        rows={3}
        value={reason}
        error={s.fields.reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Actions
        saving={s.saving}
        onCancel={onClose}
        submitLabel="Send request"
        onSubmit={save}
      />
    </Modal>
  )
}

export const DecideRequestModal = ({
  request,

  onClose,

  onDone,
}: {
  request: AuctionRequestRow | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  const [note, setNote] = useState("")

  useEffect(() => setNote(""), [request])

  const decide = (decision: "approve" | "reject") =>
    s.run(async () => {
      if (!request) return

      await staffApi.decideAuctionRequest(request.id, decision, note)

      onDone()
    })

  return (
    <Modal
      open={Boolean(request)}
      onClose={s.saving ? () => undefined : onClose}
      title={
        request
          ? `${REQUEST_TYPE[request.type]}: lot ${request.lotNo} of ${request.eventNumber}`
          : ""
      }
    >
      {request && (
        <div className="mb-3 space-y-1 text-sm text-police-text">
          <p>
            Vehicle {request.collectionNumber} · reserve{" "}
            {inr(request.reservePrice)}
            {request.newReservePrice &&
              ` → proposed ${inr(request.newReservePrice)}`}
          </p>
          <p>
            Requested by {request.requestedByName}: {request.reason}
          </p>
          <p className="text-police-muted">
            {request.type === "carry_forward"
              ? "Approving returns the unsold vehicle to the approved pool so it can be a lot of a later event; its earlier lot stays in its history."
              : request.type === "withdrawal"
                ? "Approving withdraws the lot from the event; the vehicle returns to the approved pool."
                : "Approving changes the lot's reserve price."}
          </p>
        </div>
      )}
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <Textarea
        label="Decision note"
        required
        rows={2}
        value={note}
        error={s.fields.note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={s.saving}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => decide("reject")}
          loading={s.saving}
        >
          Reject
        </Button>
        <Button onClick={() => decide("approve")} loading={s.saving}>
          Approve
        </Button>
      </div>
    </Modal>
  )
}

/* ── Scrap disposal (record or correct) ──────────────────────────────────── */

export const ScrapDisposalModal = ({
  target,

  onClose,

  onDone,
}: {
  target: {
    caseId: string
    collectionNumber: string
    record?: ScrapDisposalRow
  } | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  const blank = {
    disposedOn: todayIst(),
    facility: "",
    receiptNumber: "",
    amount: "",
    certificateNumber: "",
    remarks: "",
  }

  const [f, setF] = useState(blank)

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  useEffect(() => {
    const r = target?.record

    setF(
      r
        ? {
            disposedOn: r.disposedOn,

            facility: r.facility,

            receiptNumber: r.receiptNumber,

            amount: String(Number(r.amount)),

            certificateNumber: r.certificateNumber ?? "",

            remarks: r.remarks ?? "",
          }
        : { ...blank, disposedOn: todayIst() },
    )

    setFile(null)

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  const save = () =>
    s.run(async () => {
      if (!target) return

      const input = {
        disposedOn: f.disposedOn,

        facility: f.facility,

        receiptNumber: f.receiptNumber,

        amount: Number(f.amount),

        certificateNumber: f.certificateNumber,

        remarks: f.remarks,

        ...(file && { certificateFileId: file.id }),
      }

      if (target.record)
        await staffApi.updateScrapDisposal(target.record.id, input)
      else
        await staffApi.recordScrapDisposal({ caseId: target.caseId, ...input })

      onDone()
    })

  return (
    <Modal
      open={Boolean(target)}
      onClose={s.saving ? () => undefined : onClose}
      title={
        target
          ? `${
              target.record ? "Correct" : "Record"
            } scrap disposal · ${target.collectionNumber}`
          : ""
      }
    >
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Disposed on"
          type="date"
          required
          value={f.disposedOn}
          error={s.fields.disposedOn}
          onChange={(e) => set("disposedOn", e.target.value)}
        />
        <Input
          label="Scrap facility"
          required
          value={f.facility}
          error={s.fields.facility}
          onChange={(e) => set("facility", e.target.value)}
        />
        <Input
          label="Receipt number"
          required
          value={f.receiptNumber}
          error={s.fields.receiptNumber}
          onChange={(e) => set("receiptNumber", e.target.value)}
        />
        <Input
          label="Amount received (₹)"
          type="number"
          required
          value={f.amount}
          error={s.fields.amount}
          onChange={(e) => set("amount", e.target.value)}
        />
        <Input
          label="Disposal certificate no."
          value={f.certificateNumber}
          error={s.fields.certificateNumber}
          onChange={(e) => set("certificateNumber", e.target.value)}
        />
        <div className="flex items-end gap-2">
          <FilePicker
            label={file ? "Replace certificate" : "Attach certificate"}
            purpose="auction_document"
            onUploaded={setFile}
          />
          {file && (
            <span className="text-xs text-police-muted">{file.fileName}</span>
          )}
        </div>
      </div>
      <Textarea
        label="Remarks"
        className="mt-3"
        rows={2}
        value={f.remarks}
        onChange={(e) => set("remarks", e.target.value)}
      />
      <Actions
        saving={s.saving}
        onCancel={onClose}
        submitLabel={target?.record ? "Save correction" : "Record disposal"}
        onSubmit={save}
      />
    </Modal>
  )
}

/* ── Auction history on the vehicle page ─────────────────────────────────── */

export const hasAuctionHistory = (h: CaseAuctionHistory) =>
  h.inspections.length +
    h.proposals.length +
    h.lots.length +
    h.requests.length >
    0 || h.scrapDisposal !== null

const Section = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <Card padding="md" header={<span className="font-semibold">{title}</span>}>
    <ul className="space-y-3 text-sm">{children}</ul>
  </Card>
)

export const AuctionHistoryPanel = ({
  history: h,
}: {
  history: CaseAuctionHistory
}) => (
  <div className="grid gap-4 lg:grid-cols-2">
    {h.inspections.length > 0 && (
      <Section title="RTO inspection">
        {h.inspections.map((i) => (
          <li key={i.batchId}>
            <p className="font-medium text-police-text">
              {i.batchNumber} · {i.rtoOffice}{" "}
              {i.classification ? (
                <StatusChip map={CLASSIFICATION} value={i.classification} />
              ) : (
                <Badge variant="warning">Not yet inspected</Badge>
              )}
            </p>
            <p className="text-xs text-police-muted">
              Inspector {i.inspectorName ?? "not assigned"}
              {i.forwardedAt && ` · forwarded ${formatDate(i.forwardedAt)}`}
              {i.inspectionDate &&
                ` · inspected ${formatDate(i.inspectionDate)}`}
            </p>
            {i.certificateNumber && (
              <p className="text-xs text-police-muted">
                Certificate {i.certificateNumber}
                {i.certificateDate && ` of ${formatDate(i.certificateDate)}`}
                {i.chassisMatches === false && " · chassis did not match"}
              </p>
            )}
            {i.remarks && (
              <p className="text-xs text-police-text">{i.remarks}</p>
            )}
            {i.certificateFileId && (
              <div className="mt-1">
                <DownloadButton
                  label="Certificate"
                  variant="ghost"
                  fetchFile={() =>
                    staffApi.downloadFile(
                      i.certificateFileId ?? "",
                      "certificate.pdf",
                    )
                  }
                />
              </div>
            )}
          </li>
        ))}
      </Section>
    )}
    {h.proposals.length > 0 && (
      <Section title="Disposal proposals">
        {h.proposals.map((p) => (
          <li key={p.id}>
            <p className="font-medium text-police-text">
              {p.proposalNumber}{" "}
              <StatusChip map={PROPOSAL_STATUS} value={p.status} />
            </p>
            <p className="text-xs text-police-muted">
              {CLASSIFICATION[p.category].label} · reserve {inr(p.reservePrice)}
              {p.orderNumber && ` · CP order ${p.orderNumber}`}
              {p.orderDate && ` of ${formatDate(p.orderDate)}`}
            </p>
          </li>
        ))}
      </Section>
    )}
    {h.lots.length > 0 && (
      <Section title="Auction lots">
        {h.lots.map((l) => (
          <li key={l.id}>
            <p className="font-medium text-police-text">
              {l.eventNumber} lot {l.lotNo}{" "}
              <StatusChip map={LOT_STATUS} value={l.status} />
              {l.carriedForward && (
                <Badge variant="info" className="ml-1">
                  Carried forward
                </Badge>
              )}
            </p>
            <p className="text-xs text-police-muted">
              {formatDate(l.eventDate)} · {l.venue} · reserve{" "}
              {inr(l.reservePrice)}
            </p>
            {l.status === "sold" && (
              <p className="text-xs text-police-text">
                Sold to {l.buyerName}
                {l.buyerIdLast4 && ` (ID …${l.buyerIdLast4})`} for{" "}
                {inr(l.amount)}
                {l.receiptNumber &&
                  ` · paid ${formatDate(l.paidOn)}, receipt ${l.receiptNumber}`}
                {l.verifiedAt && " · verified"}
                {l.handoverDate &&
                  ` · handed over ${formatDate(l.handoverDate)} (${l.handoverRef})`}
              </p>
            )}
          </li>
        ))}
      </Section>
    )}
    {h.scrapDisposal && (
      <Section title="Scrap disposal">
        <li>
          <p className="font-medium text-police-text">
            {formatDate(h.scrapDisposal.disposedOn)} at{" "}
            {h.scrapDisposal.facility}
          </p>
          <p className="text-xs text-police-muted">
            Receipt {h.scrapDisposal.receiptNumber} ·{" "}
            {inr(h.scrapDisposal.amount)}
            {h.scrapDisposal.certificateNumber &&
              ` · certificate ${h.scrapDisposal.certificateNumber}`}{" "}
            · recorded by {h.scrapDisposal.recordedByName}
          </p>
          {h.scrapDisposal.remarks && (
            <p className="text-xs">{h.scrapDisposal.remarks}</p>
          )}
          {h.scrapDisposal.certificateFileId && (
            <div className="mt-1">
              <DownloadButton
                label="Disposal certificate"
                variant="ghost"
                fetchFile={() =>
                  staffApi.downloadFile(
                    h.scrapDisposal?.certificateFileId ?? "",
                    "disposal-certificate.pdf",
                  )
                }
              />
            </div>
          )}
        </li>
      </Section>
    )}
    {h.requests.length > 0 && (
      <Section title="Incharge requests">
        {h.requests.map((r) => (
          <li key={r.id}>
            <p className="font-medium text-police-text">
              {REQUEST_TYPE[r.type]}{" "}
              <Badge
                variant={
                  r.status === "approved"
                    ? "success"
                    : r.status === "pending"
                      ? "warning"
                      : "default"
                }
              >
                {r.status}
              </Badge>
            </p>
            <p className="text-xs text-police-muted">
              {r.requestedByName}, {formatDate(r.requestedAt)}: {r.reason}
              {r.newReservePrice && ` (new reserve ${inr(r.newReservePrice)})`}
            </p>
            {r.decidedByName && (
              <p className="text-xs text-police-muted">
                {r.decidedByName}: {r.decisionNote}
              </p>
            )}
          </li>
        ))}
      </Section>
    )}
  </div>
)

/* ── Proofs (v3.7) ───────────────────────────────────────────────────────── */

/** "… missing" badges for the proofs a vehicle or lot lacks; nothing when complete */
export const ProofBadges = ({
  missing,
  complete,
  /** Text shown when nothing is missing; omit to show nothing */
}: {
  missing: string[]
  complete?: string
}) =>
  missing.length ? (
    <span className="flex flex-wrap gap-1">
      {missing.map((m) => (
        <Badge key={m} variant="warning">
          {m} missing
        </Badge>
      ))}
    </span>
  ) : complete ? (
    <Badge variant="success">{complete}</Badge>
  ) : null

/**
 * Finalising a proposal, a CP order or an event answers 409 PROOF_MISSING with the list of
 * proofs not uploaded. `guard` runs the action; on that answer it shows the caution, and
 * "Continue without them" runs it again with acknowledgeMissingProof.
 */
export function useProofCaution() {
  const [pending, setPending] = useState<{
    message: string
    items: [string, string[]][]
    retry: () => Promise<void>
  } | null>(null)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const guard = async (fn: (acknowledge: boolean) => Promise<void>) => {
    try {
      await fn(false)
    } catch (e) {
      if (e instanceof ApiError && e.code === "PROOF_MISSING") {
        setError(null)

        setPending({
          message: e.message,
          items: Object.entries(e.details),
          retry: () => fn(true),
        })

        return
      }

      throw e
    }
  }

  const close = () => !busy && setPending(null)

  const modal = (
    <Modal open={Boolean(pending)} onClose={close} title="Proofs not uploaded">
      <Alert type="warning" className="mb-3">
        {pending?.message}
      </Alert>
      <ul className="mb-3 max-h-64 space-y-1 overflow-y-auto text-sm">
        {pending?.items.map(([ref, labels]) => (
          <li key={ref} className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{ref}</span>
            <ProofBadges missing={labels} />
          </li>
        ))}
      </ul>
      <p className="mb-3 text-xs text-police-muted">
        Proofs can be uploaded later, but every lot needs its certificate (and
        valuation report when roadworthy) before the auction is scheduled.
      </p>
      {error && (
        <Alert type="danger" className="mb-3">
          {error}
        </Alert>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={close}>
          Go back and upload
        </Button>
        <Button
          variant="danger"
          loading={busy}
          onClick={async () => {
            if (!pending) return

            setBusy(true)

            setError(null)

            try {
              await pending.retry()

              setPending(null)
            } catch (e) {
              setError(errorMessage(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          Continue without them
        </Button>
      </div>
    </Modal>
  )

  return { guard, modal }
}
