/**
 * SVAMS — Valuations (v3.7, docs/FEATv3.md Rev 2.7)
 * The Auction Incharge records the assessed value of each roadworthy vehicle
 * with the valuation report as proof; the Auction Admin sees it while building
 * the disposal proposal. Proofs are optional when recorded, but a vehicle
 * without its report is flagged and cannot go into a scheduled auction.
 * The server checks scope and every stage rule again.
 */
import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { staffApi } from "../api/service"
import type { StoredFileInfo, ValuationRow, ValuationState } from "../api/types"
import {
  Alert,
  Button,
  Card,
  Input,
  KPICard,
  Modal,
  PageHeader,
  Select,
  Table,
  Textarea,
  type TableColumn,
} from "../shared/ui"
import { formatDate } from "../shared/format"
import {
  AuctionVehicleCell,
  DownloadButton,
  ProofBadges,
  inr,
  useLoad,
  useSave,
} from "../components/AuctionStage"
import {
  CASE_STATUS_LABELS,
  FilePicker,
  todayIst,
} from "../components/VehicleCase"
import { Pager } from "./AuctionRto"

const STATES: { value: "" | ValuationState, label: string }[] = [
  { value: "", label: "All roadworthy vehicles" },
  { value: "missing", label: "Not valued" },
  { value: "no_report", label: "Valued, report not uploaded" },
  { value: "done", label: "Valued with report" },
]

export const Valuations = () => {
  const [params, setParams] = useSearchParams()

  const page = Number(params.get("page") ?? "1") || 1

  const state = (params.get("state") ?? "") as "" | ValuationState

  const query = params.get("q") ?? ""

  const [q, setQ] = useState(query)

  const [editing, setEditing] = useState<ValuationRow | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const { data, loading, error, reload } = useLoad(
    () =>
      staffApi.valuations({
        ...(state && { state }),
        ...(query && { q: query }),
        page,
        limit: 25,
      }),
    [state, query, page],
  )

  const setFilter = (next: Record<string, string>) =>
    setParams(
      Object.fromEntries(
        Object.entries({ state, q: query, ...next }).filter(([, v]) => v),
      ),
    )

  const columns = useMemo<TableColumn<ValuationRow>[]>(
    () => [
      {
        key: "vehicle",
        label: "Vehicle",
        render: (r) => <AuctionVehicleCell row={r} />,
      },

      {
        key: "stage",
        label: "Stage",
        render: (r) => CASE_STATUS_LABELS[r.status] ?? r.status,
      },

      {
        key: "value",

        label: "Assessed value",

        render: (r) =>
          r.assessedValue ? (
            <span>
              <span className="whitespace-nowrap font-medium">
                {inr(r.assessedValue)}
              </span>
              <span className="block text-xs text-police-muted">
                {formatDate(r.valuationDate)} · {r.valuerName}
              </span>
            </span>
          ) : (
            "—"
          ),
      },

      {
        key: "proofs",

        label: "Proofs",

        render: (r) => (
          <div className="flex flex-col items-start gap-1">
            <ProofBadges missing={r.missing} complete="Uploaded" />
            {r.valuationFileId && (
              <DownloadButton
                label="Valuation report"
                variant="ghost"
                fetchFile={() =>
                  staffApi.downloadFile(
                    r.valuationFileId ?? "",
                    `${r.collectionNumber}-valuation.pdf`,
                  )
                }
              />
            )}
          </div>
        ),
      },

      {
        key: "act",

        label: "",

        render: (r) =>
          r.canRecord ? (
            <Button
              size="sm"
              variant={r.valuationId ? "ghost" : "primary"}
              onClick={() => setEditing(r)}
            >
              {r.valuationId ? "Edit valuation" : "Record valuation"}
            </Button>
          ) : null,
      },
    ],

    [],
  )

  const counts = data?.counts

  return (
    <div>
      <PageHeader
        title="Valuations"
        subtitle="Assessed value and valuation report of every roadworthy vehicle, before it goes into a proposal and an auction."
      />
      {counts && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <KPICard
            title="Roadworthy vehicles"
            value={counts.total}
            variant="primary"
          />
          <KPICard
            title="Not valued"
            value={counts.missing}
            variant="warning"
          />
          <KPICard
            title="Report not uploaded"
            value={counts.noReport}
            variant="warning"
          />
        </div>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <Card padding="md" className="mb-4">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()

            setFilter({ q: q.trim(), page: "" })
          }}
        >
          <Select
            label="Show"
            value={state}
            options={STATES}
            onChange={(e) => setFilter({ state: e.target.value, page: "" })}
          />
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
          pageSize={25}
          emptyMessage="No roadworthy vehicles match."
        />
      </Card>
      {data && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          onPage={(p) => setFilter({ page: String(p) })}
        />
      )}
      <ValuationModal
        row={editing}
        onClose={() => setEditing(null)}
        onSaved={(r) => {
          setEditing(null)

          setMessage(
            `Valuation of ${r.collectionNumber} saved${
              r.valuationFileId ? "." : "; upload the report when you have it."
            }`,
          )

          reload()
        }}
      />
    </div>
  )
}

const ValuationModal = ({
  row,
  onClose,
  onSaved,
}: {
  row: ValuationRow | null
  onClose: () => void
  onSaved: (r: ValuationRow) => void
}) => {
  const s = useSave()

  const [f, setF] = useState({
    assessedValue: "",
    valuationDate: todayIst(),
    valuerName: "",
    remarks: "",
  })

  const [file, setFile] = useState<StoredFileInfo | null>(null)

  useEffect(() => {
    setFile(null)

    if (row)
      setF({
        assessedValue: row.assessedValue
          ? String(Number(row.assessedValue))
          : "",
        valuationDate: row.valuationDate ?? todayIst(),
        valuerName: row.valuerName ?? "",
        remarks: row.valuationRemarks ?? "",
      })
  }, [row])

  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))

  const save = () =>
    s.run(async () => {
      if (!row) return

      onSaved(
        await staffApi.saveValuation(row.caseId, {
          assessedValue: Number(f.assessedValue),
          valuationDate: f.valuationDate,
          valuerName: f.valuerName,
          ...(f.remarks && { remarks: f.remarks }),
          ...(file && { reportFileId: file.id }),
        }),
      )
    })

  return (
    <Modal
      open={Boolean(row)}
      onClose={s.saving ? () => undefined : onClose}
      title={row ? `Valuation of ${row.collectionNumber}` : ""}
    >
      {s.error && (
        <Alert type="danger" className="mb-3">
          {s.error}
        </Alert>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Assessed value (₹)"
          type="number"
          required
          value={f.assessedValue}
          error={s.fields.assessedValue}
          onChange={(e) => set("assessedValue", e.target.value)}
        />
        <Input
          label="Valuation date"
          type="date"
          required
          value={f.valuationDate}
          error={s.fields.valuationDate}
          onChange={(e) => set("valuationDate", e.target.value)}
        />
        <Input
          label="Valued by"
          required
          className="sm:col-span-2"
          placeholder="Valuer / committee name"
          value={f.valuerName}
          error={s.fields.valuerName}
          onChange={(e) => set("valuerName", e.target.value)}
        />
      </div>
      <Textarea
        label="Remarks"
        className="mt-3"
        rows={2}
        value={f.remarks}
        onChange={(e) => set("remarks", e.target.value)}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <FilePicker
          label={
            file || row?.valuationFileId
              ? "Replace valuation report"
              : "Attach valuation report"
          }
          purpose="auction_document"
          onUploaded={setFile}
        />
        {file ? (
          <span className="text-xs text-police-muted">{file.fileName}</span>
        ) : row?.valuationFileId ? (
          <DownloadButton
            label="Current report"
            variant="ghost"
            fetchFile={() =>
              staffApi.downloadFile(
                row.valuationFileId ?? "",
                `${row.collectionNumber}-valuation.pdf`,
              )
            }
          />
        ) : (
          <span className="text-xs text-police-muted">
            Optional now; the vehicle is flagged until the report is uploaded.
          </span>
        )}
      </div>
      {s.fields.reportFileId && (
        <p className="mt-1 text-xs text-police-danger">
          {s.fields.reportFileId}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" disabled={s.saving} onClick={onClose}>
          Cancel
        </Button>
        <Button loading={s.saving} onClick={save}>
          Save valuation
        </Button>
      </div>
    </Modal>
  )
}
