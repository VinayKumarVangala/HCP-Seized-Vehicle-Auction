/**
 * SVAMS — RTO inspection screens (docs/FEATv3.md §5.3, §11 v3.5)
 * Auction Admin: RTO batches (build, forwarding letter, forward to an
 * inspector). Auction Inspector: dashboard, inspection cards with keyboard
 * shortcuts, prefilled CSV imports and the inspections they recorded.
 * The server checks scope and every stage rule again.
 */

import { useEffect, useMemo, useState } from "react"

import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { staffApi } from "../api/service"

import type {
  Classification,
  ImportTypeInfo,
  InspectionRow,
  RtoBatchDetail,
  RtoBatchRow,
  RtoBatchStatus,
  RtoBatchVehicle,
  StoredFileInfo,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  KPICard,
  Modal,
  PageHeader,
  Plus,
  Select,
  Table,
  Textarea,
  type TableColumn,
} from "../shared/ui"

import { formatDate, formatDateTime } from "../shared/format"

import {
  AuctionVehicleCell,
  CLASSIFICATION,
  DownloadButton,
  Loading,
  RTO_BATCH_STATUS,
  StatusChip,
  plate,
  useLoad,
  useSave,
} from "../components/AuctionStage"

import { FilePicker, SOURCE_LABELS, todayIst } from "../components/VehicleCase"

import { ImportTypeCard } from "./Imports"

const LINK_BTN =
  "police-btn inline-flex items-center gap-1 bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"

/** Batch pages live under the role's own area */

export const useRtoBase = () => {
  const { user } = useAuth()

  return user?.role === "RTOInspector" ? "/rto/batches" : "/auction/rto-batches"
}

const Pager = ({
  page,

  totalPages,

  onPage,
}: {
  page: number

  totalPages: number

  onPage: (p: number) => void
}) =>
  totalPages > 1 ? (
    <div className="mt-3 flex items-center justify-between text-sm">
      <span className="text-police-muted">
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  ) : null

const Facts = ({ rows }: { rows: [string, string][] }) => (
  <dl className="grid grid-cols-[minmax(6rem,8rem)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
    {rows.map(([k, v]) => (
      <div key={k} className="contents">
        <dt className="text-police-muted">{k}</dt>
        <dd className="min-w-0 break-words text-police-text">{v}</dd>
      </div>
    ))}
  </dl>
)

/* ── Auction Inspector dashboard ─────────────────────────────────────────────── */

export const RtoDashboard = () => {
  const { user } = useAuth()

  const summary = useLoad(() => staffApi.rtoSummary(), [])

  const batches = useLoad(
    () => staffApi.rtoBatches({ status: "forwarded", limit: 50 }),
    [],
  )

  if (!user) return null

  const s = summary.data

  return (
    <div>
      <PageHeader
        title="RTO inspections"
        subtitle={`Auction Inspector · ${user.name}`}
      />
      {(summary.error ?? batches.error) && (
        <Alert type="danger" className="mb-4">
          {summary.error ?? batches.error}
        </Alert>
      )}
      {summary.loading && !s ? (
        <Loading />
      ) : (
        s && (
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            <KPICard
              title="Assigned to you"
              value={s.assigned}
              variant="primary"
            />
            <KPICard
              title="Pending inspection"
              value={s.pending}
              variant="warning"
            />
            <KPICard title="Inspected" value={s.inspected} variant="success" />
            <KPICard
              title="Inspected today"
              value={s.inspectedToday}
              variant="info"
            />
            <KPICard
              title="Roadworthy / scrap"
              value={`${s.roadworthy} / ${s.scrap}`}
              variant="info"
            />
            <KPICard
              title="Certificate missing"
              value={s.certificateMissing}
              variant="danger"
            />
          </div>
        )
      )}
      {s && s.pending > 0 && (
        <p className="mb-3 text-sm text-police-muted">
          Pending by source: {SOURCE_LABELS.Traffic} {s.pendingTrf} ·{" "}
          {SOURCE_LABELS.LawAndOrder} {s.pendingLo}
        </p>
      )}
      <Card
        padding="none"
        header={<span className="font-semibold">Batches waiting for you</span>}
      >
        {batches.loading ? (
          <Loading />
        ) : (batches.data?.data.length ?? 0) === 0 ? (
          <p className="p-6 text-center text-sm text-police-muted">
            No batches are waiting. The Auction Admin forwards them to you.
          </p>
        ) : (
          <ul className="divide-y divide-police-border">
            {batches.data?.data.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div>
                  <Link
                    to={`/rto/batches/${encodeURIComponent(b.id)}`}
                    className="font-medium text-police-green hover:underline"
                  >
                    {b.batchNumber}
                  </Link>
                  <p className="text-xs text-police-muted">
                    {b.rtoOffice} · forwarded {formatDate(b.forwardedAt)} ·{" "}
                    {b.classifiedCount} of {b.vehicleCount} inspected
                  </p>
                </div>
                <Link
                  to={`/rto/batches/${encodeURIComponent(b.id)}`}
                  className={LINK_BTN}
                >
                  Inspect
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

/* ── Batch list (Auction Admin and Auction Inspector) ────────────────────────── */

export const RtoBatchList = () => {
  const { user } = useAuth()

  const base = useRtoBase()

  const [params, setParams] = useSearchParams()

  const status = (params.get("status") ?? "") as RtoBatchStatus | ""

  const page = Number(params.get("page") ?? "1") || 1

  const { data, loading, error } = useLoad(
    () => staffApi.rtoBatches({ ...(status && { status }), page, limit: 25 }),

    [status, page],
  )

  const isAa = user?.role === "AuctionAdmin"

  const columns: TableColumn<RtoBatchRow>[] = [
    {
      key: "batch",

      label: "Batch",

      render: (b) => (
        <Link
          to={`${base}/${encodeURIComponent(b.id)}`}
          className="font-medium text-police-green hover:underline"
        >
          {b.batchNumber}
        </Link>
      ),
    },

    {
      key: "status",
      label: "Stage",
      render: (b) => <StatusChip map={RTO_BATCH_STATUS} value={b.status} />,
    },

    {
      key: "rto",
      label: "RTO office",
      render: (b) =>
        `${b.rtoOffice}${b.inspectorName ? ` · ${b.inspectorName}` : ""}`,
    },

    {
      key: "progress",

      label: "Inspected",

      render: (b) => (
        <span>
          {b.classifiedCount} of {b.vehicleCount}
          {b.classifiedCount > 0 && (
            <span className="block text-xs text-police-muted">
              {b.roadworthyCount} roadworthy · {b.scrapCount} scrap
              {b.certificateMissing > 0 &&
                ` · ${b.certificateMissing} without certificate`}
            </span>
          )}
        </span>
      ),
    },

    {
      key: "dates",

      label: "Forwarded",

      render: (b) =>
        b.forwardedAt
          ? formatDate(b.forwardedAt)
          : `Created ${formatDate(b.createdAt)}`,
    },
  ]

  return (
    <div>
      <PageHeader
        title="RTO batches"
        subtitle={
          isAa
            ? "Vehicles whose claim period is over, sent to an Auction Inspector to be classified roadworthy or scrap"
            : "Batches forwarded to you for inspection"
        }
        actions={
          isAa && (
            <Link to="/auction/rto-batches/new" className={LINK_BTN}>
              <Plus size={14} /> New RTO batch
            </Link>
          )
        }
      />
      <Card padding="md" className="mb-4">
        <Select
          label="Stage"
          value={status}
          options={[
            { value: "", label: "All stages" },

            ...(Object.keys(RTO_BATCH_STATUS) as RtoBatchStatus[])

              .filter((s) => isAa || s !== "draft")

              .map((s) => ({ value: s, label: RTO_BATCH_STATUS[s].label })),
          ]}
          onChange={(e) => {
            const next = new URLSearchParams(params)

            if (e.target.value) next.set("status", e.target.value)
            else next.delete("status")

            next.delete("page")

            setParams(next, { replace: true })
          }}
        />
      </Card>
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      <Card padding="none">
        <Table
          columns={columns}
          data={data?.data ?? []}
          loading={loading}
          emptyMessage="No batches yet."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          onPage={(p) =>
            setParams({ ...Object.fromEntries(params), page: String(p) })
          }
        />
      )}
    </div>
  )
}

/* ── New batch (Auction Admin) ───────────────────────────────────────────── */

export const RtoBatchNew = () => {
  const navigate = useNavigate()

  const s = useSave()

  const [rtoOffice, setRtoOffice] = useState("")

  const [notes, setNotes] = useState("")

  const create = () =>
    s.run(async () => {
      const b = await staffApi.createRtoBatch({
        rtoOffice,
        ...(notes && { notes }),
        caseIds: [],
      })

      navigate(`/auction/rto-batches/${encodeURIComponent(b.id)}`, {
        replace: true,
      })
    })

  return (
    <div className="max-w-xl">
      <PageHeader
        title="New RTO batch"
        subtitle="Start a draft, then pick the vehicles to send for inspection"
      />
      <Card padding="md">
        {s.error && (
          <Alert type="danger" className="mb-3">
            {s.error}
          </Alert>
        )}
        <Input
          label="RTO office"
          required
          placeholder="e.g. RTO Khairatabad"
          value={rtoOffice}
          error={s.fields.rtoOffice}
          onChange={(e) => setRtoOffice(e.target.value)}
        />
        <Textarea
          label="Notes (optional)"
          className="mt-3"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => navigate("/auction/rto-batches")}
            disabled={s.saving}
          >
            Cancel
          </Button>
          <Button loading={s.saving} onClick={create}>
            Create draft
          </Button>
        </div>
      </Card>
    </div>
  )
}

/* ── Batch detail ────────────────────────────────────────────────────────── */

export const RtoBatchScreen = () => {
  const { id = "" } = useParams()

  const navigate = useNavigate()

  const base = useRtoBase()

  const {
    data: batch,
    setData,
    loading,
    error,
  } = useLoad(() => staffApi.rtoBatch(id), [id])

  const [modal, setModal] = useState<"forward" | "delete" | "edit" | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  if (loading && !batch) return <Loading />

  if (!batch) return <Alert type="danger">{error ?? "Batch not found"}</Alert>

  const s = batch.summary

  return (
    <div>
      <PageHeader
        title={`RTO batch ${batch.batchNumber}`}
        subtitle={`${batch.rtoOffice} · ${s.vehicles} vehicle(s) · created ${formatDate(batch.createdAt)} by ${batch.createdByName}`}
        breadcrumbs={
          <Link to={base} className="text-sm text-police-green hover:underline">
            ← RTO batches
          </Link>
        }
        actions={<StatusChip map={RTO_BATCH_STATUS} value={batch.status} />}
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <Card padding="md" className="mb-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Facts
            rows={[
              ["Inspector", batch.inspectorName ?? "Not yet forwarded"],

              [
                "Forwarded",
                batch.forwardedAt ? formatDateTime(batch.forwardedAt) : "—",
              ],

              [
                "Completed",
                batch.completedAt ? formatDateTime(batch.completedAt) : "—",
              ],
            ]}
          />
          <Facts
            rows={[
              ["Inspected", `${s.classified} of ${s.vehicles}`],

              ["Result", `${s.roadworthy} roadworthy · ${s.scrap} scrap`],

              ["Notes", batch.notes ?? "—"],
            ]}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-police-border pt-4">
          <DownloadButton
            label={batch.letterFileId ? "Forwarding letter" : "Preview letter"}
            fetchFile={() =>
              batch.letterFileId
                ? staffApi.downloadFile(
                    batch.letterFileId,
                    `${batch.batchNumber}-letter.pdf`,
                  )
                : staffApi.rtoLetter(batch.id)
            }
          />
          {batch.actions.edit && (
            <Button size="sm" variant="ghost" onClick={() => setModal("edit")}>
              Edit details
            </Button>
          )}
          {batch.actions.forward && (
            <Button
              size="sm"
              disabled={s.vehicles === 0}
              onClick={() => setModal("forward")}
            >
              Forward to Auction Inspector
            </Button>
          )}
          {batch.actions.delete && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setModal("delete")}
            >
              Delete draft
            </Button>
          )}
        </div>
      </Card>

      {batch.status === "draft" && batch.actions.edit ? (
        <RtoBuilder batch={batch} onChange={setData} />
      ) : batch.actions.classify ? (
        <Inspection batch={batch} onChange={setData} onMessage={setMessage} />
      ) : (
        <BatchVehicles batch={batch} onChange={setData} />
      )}

      <ForwardModal
        batch={modal === "forward" ? batch : null}
        onClose={() => setModal(null)}
        onDone={(b) => {
          setData(b)

          setModal(null)

          setMessage(
            `Forwarded to ${b.inspectorName ?? "the inspector"}. The letter is stored with the batch.`,
          )
        }}
      />
      <EditBatchModal
        batch={modal === "edit" ? batch : null}
        onClose={() => setModal(null)}
        onDone={(b) => {
          setData(b)

          setModal(null)
        }}
      />
      <DeleteBatchModal
        batch={modal === "delete" ? batch : null}
        onClose={() => setModal(null)}
        onDone={() => navigate("/auction/rto-batches", { replace: true })}
      />
    </div>
  )
}

const ForwardModal = ({
  batch,

  onClose,

  onDone,
}: {
  batch: RtoBatchDetail | null

  onClose: () => void

  onDone: (b: RtoBatchDetail) => void
}) => {
  const s = useSave()

  const inspectors = useLoad(
    () => (batch ? staffApi.rtoInspectors() : Promise.resolve([])),
    [batch?.id],
  )

  const [inspectorId, setInspectorId] = useState("")

  useEffect(() => setInspectorId(batch?.inspectorId ?? ""), [batch])

  const list = inspectors.data ?? []

  return (
    <Modal
      open={Boolean(batch)}
      onClose={s.saving ? () => undefined : onClose}
      title={`Forward ${batch?.batchNumber ?? ""}`}
    >
      <p className="mb-3 text-sm text-police-text">
        The forwarding letter listing the {batch?.summary.vehicles} vehicle(s)
        is stored with the batch and the inspector sees the vehicles on their
        desk. The batch can no longer be changed.
      </p>
      {(s.error ?? inspectors.error) && (
        <Alert type="danger" className="mb-3">
          {s.error ?? inspectors.error}
        </Alert>
      )}
      {inspectors.loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <Alert type="warning">
          No active Auction Inspector accounts. The Super Admin creates them.
        </Alert>
      ) : (
        <Select
          label="Auction Inspector"
          value={inspectorId}
          error={s.fields.inspectorId}
          onChange={(e) => setInspectorId(e.target.value)}
          options={[
            { value: "", label: "Choose…" },

            ...list.map((i) => ({
              value: i.id,

              label: `${i.name} (${i.employeeId}) · ${i.openVehicles} pending`,
            })),
          ]}
        />
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={s.saving}>
          Cancel
        </Button>
        <Button
          disabled={!inspectorId}
          loading={s.saving}
          onClick={() =>
            s.run(async () => {
              if (batch)
                onDone(await staffApi.forwardRtoBatch(batch.id, inspectorId))
            })
          }
        >
          Forward
        </Button>
      </div>
    </Modal>
  )
}

const EditBatchModal = ({
  batch,

  onClose,

  onDone,
}: {
  batch: RtoBatchDetail | null

  onClose: () => void

  onDone: (b: RtoBatchDetail) => void
}) => {
  const s = useSave()

  const [rtoOffice, setRtoOffice] = useState("")

  const [notes, setNotes] = useState("")

  useEffect(() => {
    setRtoOffice(batch?.rtoOffice ?? "")

    setNotes(batch?.notes ?? "")
  }, [batch])

  return (
    <Modal
      open={Boolean(batch)}
      onClose={s.saving ? () => undefined : onClose}
      title="Edit batch details"
    >
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <Input
        label="RTO office"
        required
        value={rtoOffice}
        error={s.fields.rtoOffice}
        onChange={(e) => setRtoOffice(e.target.value)}
      />
      <Textarea
        label="Notes"
        className="mt-3"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={s.saving}>
          Cancel
        </Button>
        <Button
          loading={s.saving}
          onClick={() =>
            s.run(async () => {
              if (batch)
                onDone(
                  await staffApi.updateRtoBatch(batch.id, { rtoOffice, notes }),
                )
            })
          }
        >
          Save
        </Button>
      </div>
    </Modal>
  )
}

const DeleteBatchModal = ({
  batch,

  onClose,

  onDone,
}: {
  batch: RtoBatchDetail | null

  onClose: () => void

  onDone: () => void
}) => {
  const s = useSave()

  return (
    <Modal
      open={Boolean(batch)}
      onClose={s.saving ? () => undefined : onClose}
      title="Delete draft batch"
    >
      <p className="text-sm text-police-text">
        The vehicles stay in “Claim period over” and can go into another batch.
      </p>
      {s.error && (
        <Alert type="danger" className="mt-3">
          {s.error}
        </Alert>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={s.saving}>
          Cancel
        </Button>
        <Button
          variant="danger"
          loading={s.saving}
          onClick={() =>
            s.run(async () => {
              if (!batch) return

              await staffApi.deleteRtoBatch(batch.id)

              onDone()
            })
          }
        >
          Delete
        </Button>
      </div>
    </Modal>
  )
}

/* Two-pane builder: eligible vehicles on the left, the batch on the right */

const RtoBuilder = ({
  batch,
  onChange,
}: {
  batch: RtoBatchDetail
  onChange: (b: RtoBatchDetail) => void
}) => {
  const [q, setQ] = useState("")

  const [query, setQuery] = useState("")

  const [source, setSource] = useState<"" | "Traffic" | "LawAndOrder">("")

  const [picked, setPicked] = useState<Set<string>>(new Set())

  const [removing, setRemoving] = useState<Set<string>>(new Set())

  const s = useSave()

  const eligible = useLoad(
    () =>
      staffApi.rtoEligible({
        ...(query && { q: query }),
        ...(source && { source }),
        limit: 100,
      }),

    [query, source, batch.vehicles.length],
  )

  const rows = eligible.data?.data ?? []

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set)

    if (next.has(id)) next.delete(id)
    else next.add(id)

    return next
  }

  const run = (fn: () => Promise<RtoBatchDetail>) =>
    s.run(async () => {
      onChange(await fn())

      setPicked(new Set())

      setRemoving(new Set())
    })

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card
        padding="none"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Claim period over ({eligible.data?.total ?? 0})
            </span>
            <Button
              size="sm"
              disabled={!picked.size}
              loading={s.saving}
              onClick={() =>
                run(() => staffApi.addToRtoBatch(batch.id, [...picked]))
              }
            >
              Add {picked.size || ""} to batch →
            </Button>
          </div>
        }
      >
        <form
          className="grid gap-2 border-b border-police-border p-3 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()

            setQuery(q.trim())
          }}
        >
          <Input
            label="Search"
            placeholder="Number, registration or chassis"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="sm:col-span-2"
          />
          <Select
            label="Source"
            value={source}
            options={[
              { value: "", label: "All" },

              { value: "Traffic", label: SOURCE_LABELS.Traffic },

              { value: "LawAndOrder", label: SOURCE_LABELS.LawAndOrder },
            ]}
            onChange={(e) =>
              setSource(e.target.value as "" | "Traffic" | "LawAndOrder")
            }
          />
        </form>
        {(s.error ?? eligible.error) && (
          <Alert type="danger" className="m-3">
            {s.error ?? eligible.error}
          </Alert>
        )}
        {eligible.loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-police-muted">
            No handed-off vehicles are waiting for inspection.
          </p>
        ) : (
          <>
            <div className="border-b border-police-border px-3 py-2 text-sm">
              <Checkbox
                label="Select all shown"
                checked={rows.every((r) => picked.has(r.caseId))}
                onChange={(e) =>
                  setPicked(
                    e.target.checked
                      ? new Set(rows.map((r) => r.caseId))
                      : new Set(),
                  )
                }
              />
            </div>
            <ul className="max-h-[32rem] divide-y divide-police-border overflow-y-auto">
              {rows.map((v) => (
                <li key={v.caseId} className="flex items-start gap-3 px-3 py-2">
                  <Checkbox
                    checked={picked.has(v.caseId)}
                    onChange={() => setPicked((p) => toggle(p, v.caseId))}
                  />
                  <div className="min-w-0 flex-1">
                    <AuctionVehicleCell row={v} />
                    <p className="text-xs text-police-muted">
                      {v.stationName}
                      {v.storageLocation && ` · ${v.storageLocation}`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <Card
        padding="none"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              In this batch ({batch.vehicles.length})
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={!removing.size}
              loading={s.saving}
              onClick={() =>
                run(() => staffApi.removeFromRtoBatch(batch.id, [...removing]))
              }
            >
              ← Remove {removing.size || ""}
            </Button>
          </div>
        }
      >
        {batch.vehicles.length === 0 ? (
          <p className="p-6 text-center text-sm text-police-muted">
            Pick vehicles on the left to add them.
          </p>
        ) : (
          <ul className="max-h-[36rem] divide-y divide-police-border overflow-y-auto">
            {batch.vehicles.map((v) => (
              <li key={v.caseId} className="flex items-start gap-3 px-3 py-2">
                <Checkbox
                  checked={removing.has(v.caseId)}
                  onChange={() => setRemoving((p) => toggle(p, v.caseId))}
                />
                <AuctionVehicleCell row={v} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

/* Read-only list once forwarded (Auction Admin view) */

/** Certificate proof of a classified vehicle: a "Proof missing" badge or the file, and an
 *  upload for the inspector the batch is assigned to (docs/FEATv3.md Rev 2.7) */
const CertificateProof = ({
  batchId,
  vehicle: v,
  canUpload,
  onSaved,
}: {
  batchId: string
  vehicle: {
    caseId: string
    collectionNumber: string
    classification: Classification | null
    certificateFileId: string | null
  }
  canUpload: boolean
  onSaved: (b: RtoBatchDetail) => void
}) => {
  const s = useSave()
  if (!v.classification) return <span className="text-police-muted">—</span>
  return (
    <div className="flex flex-wrap items-center gap-2">
      {v.certificateFileId ? (
        <DownloadButton
          label="Certificate"
          variant="ghost"
          fetchFile={() =>
            staffApi.downloadFile(
              v.certificateFileId ?? "",
              `${v.collectionNumber}-certificate.pdf`,
            )
          }
        />
      ) : (
        <Badge variant="warning">Proof missing</Badge>
      )}
      {canUpload && (
        <FilePicker
          label={v.certificateFileId ? "Replace proof" : "Upload proof"}
          purpose="auction_document"
          disabled={s.saving}
          onUploaded={(f) =>
            s.run(async () =>
              onSaved(
                await staffApi.attachCertificate(batchId, v.caseId, {
                  fileId: f.id,
                }),
              ),
            )
          }
        />
      )}
      {s.error && <span className="text-xs text-red-700">{s.error}</span>}
    </div>
  )
}

const BatchVehicles = ({
  batch,
  onChange,
}: {
  batch: RtoBatchDetail
  onChange: (b: RtoBatchDetail) => void
}) => {
  const { user } = useAuth()
  const canUpload =
    user?.role === "RTOInspector" && user.id === batch.inspectorId
  return (
    <Card padding="none">
      <Table
        data={batch.vehicles}
        pageSize={50}
        emptyMessage="No vehicles."
        columns={[
          {
            key: "vehicle",
            label: "Vehicle",
            render: (v) => <AuctionVehicleCell row={v} />,
          },

          { key: "chassis", label: "Chassis", render: (v) => v.chassisNumber },

          {
            key: "class",

            label: "Classification",

            render: (v) =>
              v.classification ? (
                <StatusChip map={CLASSIFICATION} value={v.classification} />
              ) : (
                <Badge variant="warning">Pending</Badge>
              ),
          },

          {
            key: "cert",

            label: "Certificate",

            render: (v) =>
              v.certificateNumber ? (
                <span>
                  {v.certificateNumber}
                  {v.certificateDate && (
                    <span className="block text-xs text-police-muted">
                      {formatDate(v.certificateDate)}
                    </span>
                  )}
                </span>
              ) : (
                "—"
              ),
          },

          {
            key: "proof",

            label: "Certificate proof",

            render: (v) => (
              <CertificateProof
                batchId={batch.id}
                vehicle={v}
                canUpload={canUpload}
                onSaved={onChange}
              />
            ),
          },

          {
            key: "by",

            label: "Inspected",

            render: (v) =>
              v.inspectedAt
                ? `${formatDate(v.inspectionDate ?? v.inspectedAt)} · ${v.inspectedByName ?? ""}`
                : "—",
          },
        ]}
      />
    </Card>
  )
}

/* ── Inspection (Auction Inspector) ──────────────────────────────────────────── */

const blankCard = () => ({
  inspectionDate: todayIst(),

  certificateNumber: "",

  certificateDate: "",

  chassisMatches: true,

  remarks: "",

  overrideReason: "",
})

const Inspection = ({
  batch,

  onChange,

  onMessage,
}: {
  batch: RtoBatchDetail

  onChange: (b: RtoBatchDetail) => void

  onMessage: (m: string | null) => void
}) => {
  const [mode, setMode] = useState<"cards" | "import">("cards")

  const [index, setIndex] = useState(() => {
    const i = batch.vehicles.findIndex((v) => !v.classification)

    return i < 0 ? 0 : i
  })

  const types = useLoad(() => staffApi.importTypes(), [])

  const rtoTypes = (types.data ?? []).filter(
    (t: ImportTypeInfo) =>
      t.type === "rto_scrap" || t.type === "rto_roadworthy",
  )

  const vehicle = batch.vehicles[Math.min(index, batch.vehicles.length - 1)]

  return (
    <div>
      <div
        className="mb-3 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Inspection mode"
      >
        <Button
          size="sm"
          variant={mode === "cards" ? "primary" : "ghost"}
          aria-pressed={mode === "cards"}
          onClick={() => setMode("cards")}
        >
          Vehicle by vehicle
        </Button>
        <Button
          size="sm"
          variant={mode === "import" ? "primary" : "ghost"}
          aria-pressed={mode === "import"}
          onClick={() => setMode("import")}
        >
          Import from CSV
        </Button>
        <span className="text-sm text-police-muted">
          {batch.summary.classified} of {batch.summary.vehicles} inspected
        </span>
      </div>
      {mode === "import" ? (
        <>
          <Alert type="info" className="mb-3">
            Download the template: it already lists every vehicle of{" "}
            {batch.batchNumber}. Keep the rows of one category, fill in the
            certificate details and upload it. You can check and correct each
            row before it is saved. Then upload each certificate scan as proof
            on the vehicle cards.
          </Alert>
          {types.error && (
            <Alert type="danger" className="mb-3">
              {types.error}
            </Alert>
          )}
          {types.loading ? (
            <Loading />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {rtoTypes.map((t) => (
                <ImportTypeCard
                  key={t.type}
                  type={t}
                  prefill={{ batchId: batch.id }}
                  templateLabel="Download prefilled template"
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <Card
            padding="none"
            header={<span className="font-semibold">Vehicles</span>}
          >
            <ul className="max-h-[36rem] divide-y divide-police-border overflow-y-auto">
              {batch.vehicles.map((v, i) => (
                <li key={v.caseId}>
                  <Button
                    variant="ghost"
                    className={`w-full justify-between rounded-none px-3 py-2 text-left ${
                      i === index ? "bg-police-light" : ""
                    }`}
                    onClick={() => setIndex(i)}
                  >
                    <span className="min-w-0 truncate text-sm">
                      {plate(v)}
                      <span className="block text-xs text-police-muted">
                        {v.collectionNumber}
                      </span>
                    </span>
                    {v.classification ? (
                      <span className="flex flex-col items-end gap-0.5">
                        <StatusChip
                          map={CLASSIFICATION}
                          value={v.classification}
                        />
                        {!v.certificateFileId && (
                          <span className="text-xs text-amber-700">
                            Proof missing
                          </span>
                        )}
                      </span>
                    ) : (
                      <Badge variant="warning">Pending</Badge>
                    )}
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
          {vehicle && (
            <InspectionCard
              key={vehicle.caseId}
              batch={batch}
              vehicle={vehicle}
              onSaved={(b, label) => {
                onChange(b)

                onMessage(label)

                const next = b.vehicles.findIndex(
                  (v, i) => i > index && !v.classification,
                )

                const first = b.vehicles.findIndex((v) => !v.classification)

                setIndex(next >= 0 ? next : first >= 0 ? first : index)
              }}
              onCertificate={(b) => {
                onChange(b)

                onMessage(
                  `Certificate proof saved for ${vehicle.collectionNumber}.`,
                )
              }}
              onPrev={() => setIndex((i) => Math.max(0, i - 1))}
              onNext={() =>
                setIndex((i) => Math.min(batch.vehicles.length - 1, i + 1))
              }
            />
          )}
        </div>
      )}
    </div>
  )
}

const InspectionCard = ({
  batch,

  vehicle: v,

  onSaved,

  onCertificate,

  onPrev,

  onNext,
}: {
  batch: RtoBatchDetail

  vehicle: RtoBatchVehicle

  onSaved: (b: RtoBatchDetail, message: string) => void

  onCertificate: (b: RtoBatchDetail) => void

  onPrev: () => void

  onNext: () => void
}) => {
  const s = useSave()

  const [choice, setChoice] = useState<Classification | null>(v.classification)

  const [f, setF] = useState(() =>
    v.classification
      ? {
          inspectionDate: v.inspectionDate ?? todayIst(),

          certificateNumber: v.certificateNumber ?? "",

          certificateDate: v.certificateDate ?? "",

          chassisMatches: v.chassisMatches ?? true,

          remarks: v.remarks ?? "",

          overrideReason: "",
        }
      : blankCard(),
  )

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  const reclassifying = Boolean(v.classification)

  // R / S choose, ← → move between vehicles (outside text fields)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null

      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      )
        return

      if (e.ctrlKey || e.metaKey || e.altKey) return

      if (e.key === "r" || e.key === "R") setChoice("roadworthy")
      else if (e.key === "s" || e.key === "S") setChoice("scrap")
      else if (e.key === "ArrowRight") onNext()
      else if (e.key === "ArrowLeft") onPrev()
    }

    window.addEventListener("keydown", onKey)

    return () => window.removeEventListener("keydown", onKey)
  }, [onNext, onPrev])

  const save = () =>
    s.run(async () => {
      if (!choice) {
        s.setError("Choose roadworthy (R) or scrap (S)")

        return
      }

      const b = await staffApi.classifyVehicle(batch.id, v.caseId, {
        classification: choice,

        inspectionDate: f.inspectionDate,

        chassisMatches: f.chassisMatches,

        ...(f.certificateNumber && { certificateNumber: f.certificateNumber }),

        ...(f.certificateDate && { certificateDate: f.certificateDate }),

        ...(f.remarks && { remarks: f.remarks }),

        ...(file && { certificateFileId: file.id }),

        ...(reclassifying && { overrideReason: f.overrideReason }),
      })

      onSaved(
        b,
        `${v.collectionNumber} classified ${CLASSIFICATION[choice].label.toLowerCase()}.`,
      )
    })

  return (
    <Card
      padding="md"
      header={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{plate(v)}</span>
          <span className="text-xs text-police-muted">
            Keys: R roadworthy · S scrap · ← → move
          </span>
        </div>
      }
    >
      <div className="mb-4 grid gap-2 text-sm 2xl:grid-cols-2">
        <Facts
          rows={[
            ["Vehicle no.", v.collectionNumber],

            ["Make / model", [v.make, v.model].filter(Boolean).join(" ")],

            ["Colour / year", `${v.color}${v.year ? ` · ${v.year}` : ""}`],
          ]}
        />
        <Facts
          rows={[
            ["Chassis", v.chassisNumber],

            ["Engine", v.engineNumber ?? "—"],

            [
              "Kept at",
              `${v.stationName}${
                v.storageLocation ? ` · ${v.storageLocation}` : ""
              }`,
            ],
          ]}
        />
      </div>
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <div
        className="mb-4 flex flex-wrap gap-2"
        role="radiogroup"
        aria-label="Classification"
      >
        {(["roadworthy", "scrap"] as const).map((c) => (
          <Button
            key={c}
            role="radio"
            aria-checked={choice === c}
            variant={
              choice === c
                ? c === "scrap"
                  ? "danger"
                  : "primary"
                : "secondary"
            }
            onClick={() => setChoice(c)}
          >
            {CLASSIFICATION[c].label} ({c === "scrap" ? "S" : "R"})
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Inspection date"
          type="date"
          required
          value={f.inspectionDate}
          error={s.fields.inspectionDate}
          onChange={(e) =>
            setF((x) => ({ ...x, inspectionDate: e.target.value }))
          }
        />
        <Input
          label="Certificate number"
          value={f.certificateNumber}
          error={s.fields.certificateNumber}
          onChange={(e) =>
            setF((x) => ({ ...x, certificateNumber: e.target.value }))
          }
        />
        <Input
          label="Certificate date"
          type="date"
          value={f.certificateDate}
          error={s.fields.certificateDate}
          onChange={(e) =>
            setF((x) => ({ ...x, certificateDate: e.target.value }))
          }
        />
        <div className="flex items-end">
          <Checkbox
            label="Chassis number matches the vehicle"
            checked={f.chassisMatches}
            onChange={(e) =>
              setF((x) => ({ ...x, chassisMatches: e.target.checked }))
            }
          />
        </div>
      </div>
      <Textarea
        label="Remarks"
        className="mt-3"
        rows={2}
        value={f.remarks}
        onChange={(e) => setF((x) => ({ ...x, remarks: e.target.value }))}
      />
      <div className="mt-3 rounded border border-police-border p-3">
        <p className="mb-2 text-sm font-medium">
          Certificate proof (scrap / roadworthy)
        </p>
        {reclassifying ? (
          <CertificateProof
            batchId={batch.id}
            vehicle={v}
            canUpload
            onSaved={onCertificate}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <FilePicker
              label={
                file ? "Replace certificate scan" : "Attach certificate scan"
              }
              purpose="auction_document"
              onUploaded={setFile}
            />
            <span className="text-xs text-police-muted">
              {file
                ? file.fileName
                : "Optional now; vehicles without proof are flagged until it is uploaded."}
            </span>
          </div>
        )}
      </div>
      {reclassifying && (
        <Input
          label="Reason for changing the recorded classification"
          required
          className="mt-3"
          value={f.overrideReason}
          error={s.fields.overrideReason}
          onChange={(e) =>
            setF((x) => ({ ...x, overrideReason: e.target.value }))
          }
        />
      )}
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onPrev}>
            ← Previous
          </Button>
          <Button variant="ghost" onClick={onNext}>
            Next →
          </Button>
        </div>
        <Button loading={s.saving} onClick={save}>
          {reclassifying ? "Save correction" : "Save and next"}
        </Button>
      </div>
    </Card>
  )
}

/* ── My inspections (Auction Inspector) ──────────────────────────────────────── */

export const MyInspections = () => {
  const [params, setParams] = useSearchParams()

  const page = Number(params.get("page") ?? "1") || 1

  const [q, setQ] = useState(params.get("q") ?? "")

  const query = params.get("q") ?? ""

  const { data, loading, error, reload } = useLoad(
    () =>
      staffApi.myInspections({ ...(query && { q: query }), page, limit: 25 }),
    [query, page],
  )

  const columns = useMemo<TableColumn<InspectionRow>[]>(
    () => [
      {
        key: "vehicle",
        label: "Vehicle",
        render: (r) => <AuctionVehicleCell row={r} />,
      },

      {
        key: "batch",

        label: "Batch",

        render: (r) => (
          <Link
            to={`/rto/batches/${encodeURIComponent(r.batchId)}`}
            className="text-police-green hover:underline"
          >
            {r.batchNumber}
          </Link>
        ),
      },

      {
        key: "class",
        label: "Classification",
        render: (r) => (
          <StatusChip map={CLASSIFICATION} value={r.classification} />
        ),
      },

      {
        key: "cert",

        label: "Certificate",

        render: (r) =>
          r.certificateNumber
            ? `${r.certificateNumber}${
                r.certificateDate ? ` · ${formatDate(r.certificateDate)}` : ""
              }`
            : "—",
      },

      {
        key: "proof",

        label: "Certificate proof",

        render: (r) => (
          <CertificateProof
            batchId={r.batchId}
            vehicle={r}
            canUpload
            onSaved={reload}
          />
        ),
      },

      {
        key: "date",
        label: "Inspected",
        render: (r) => formatDate(r.inspectionDate ?? r.inspectedAt),
      },
    ],

    [reload],
  )

  return (
    <div>
      <PageHeader
        title="My inspections"
        subtitle="Every classification you recorded. Open a batch to correct one."
      />
      <Card padding="md" className="mb-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()

            setParams(q.trim() ? { q: q.trim() } : {})
          }}
        >
          <Input
            label="Search"
            placeholder="Number, registration or chassis"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </Card>
      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}
      <Card padding="none">
        <Table
          columns={columns}
          data={data?.data ?? []}
          loading={loading}
          emptyMessage="No inspections recorded yet."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          onPage={(p) =>
            setParams({ ...Object.fromEntries(params), page: String(p) })
          }
        />
      )}
    </div>
  )
}

export { Pager, Facts, LINK_BTN }
