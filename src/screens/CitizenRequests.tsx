/**
 * SVAMS — online reclaim requests from the citizen portal (docs/FEATv3.md §6.3, §11 v3.6).
 * Before the hand-off the station handles them (SHO, Police Admin); after it the Auction
 * Incharge. Handling = register a claim from the request, or close it as invalid. The
 * server applies scope and every rule again.
 */

import { useState } from "react"

import { Link } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { errorMessage, staffApi } from "../api/service"

import type {
  ClaimType,
  ReclaimRelationship,
  ReclaimRequestDetail,
  ReclaimRequestRow,
  ReclaimStatus,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
  Table,
  Textarea,
  type TableColumn,
} from "../shared/ui"

import { formatDateTime } from "../shared/format"

import { ClaimRegisterModal } from "../components/VehicleCase"

import { StatusChip, useLoad, useSave } from "../components/AuctionStage"

import { Facts, Pager } from "./AuctionRto"

export const RECLAIM_STATUS: Record<ReclaimStatus, {
  label: string
  variant: "warning" | "success" | "default"
}> = {
  received: { label: "Waiting", variant: "warning" },

  claim_registered: { label: "Claim registered", variant: "success" },

  invalid: { label: "Closed as invalid", variant: "default" },
}

export const RELATIONSHIP: Record<ReclaimRelationship, string> = {
  owner: "Owner",

  financier: "Financier",

  legal_heir: "Legal heir",

  authorised: "Authorised person",
}

const CLAIM_TYPE: Record<ReclaimRelationship, ClaimType> = {
  owner: "owner",

  financier: "financier",

  legal_heir: "legal_heir",

  authorised: "other",
}

const STAGE = { police: "Police stage", auction: "Auction stage" } as const

const vehicleLabel = (r: ReclaimRequestRow) =>
  [r.registrationNumber, r.make, r.model].filter(Boolean).join(" · ")

/* ── Close as invalid ────────────────────────────────────────────────────── */

const CloseModal = ({
  request,

  onClose,

  onDone,
}: {
  request: ReclaimRequestRow | null

  onClose: () => void

  onDone: () => void
}) => {
  const [reason, setReason] = useState("")

  const s = useSave()

  const submit = () =>
    s.run(async () => {
      if (!request) return

      await staffApi.closeReclaimRequest(request.id, reason)

      setReason("")

      onDone()
    })

  return (
    <Modal
      open={Boolean(request)}
      onClose={s.saving ? () => undefined : onClose}
      title={`Close ${request?.requestNumber ?? ""} as invalid`}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()

          void submit()
        }}
      >
        {s.error && (
          <Alert type="danger" className="mb-3">
            {s.error}
          </Alert>
        )}
        <p className="mb-3 text-sm text-police-muted">
          The citizen sees this reason when tracking the request. Use it when
          the person did not come, the documents do not belong to the vehicle,
          or the request is a duplicate.
        </p>
        <Textarea
          label="Reason"
          required
          rows={3}
          value={reason}
          error={s.fields.reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={s.saving}
          >
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={s.saving}>
            Close request
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/* ── Detail ──────────────────────────────────────────────────────────────── */

const DetailModal = ({
  detail,

  onClose,

  onRegister,

  onInvalid,
}: {
  detail: ReclaimRequestDetail | null

  onClose: () => void

  onRegister: (d: ReclaimRequestDetail) => void

  onInvalid: (d: ReclaimRequestDetail) => void
}) => (
  <Modal
    open={Boolean(detail)}
    onClose={onClose}
    title={`Online request ${detail?.requestNumber ?? ""}`}
  >
    {detail && (
      <div className="space-y-4">
        <Facts
          rows={[
            ["Received", formatDateTime(detail.createdAt)],

            ["Claimant", detail.claimantName],

            ["Relationship", RELATIONSHIP[detail.relationship]],

            ["Mobile", detail.mobile ?? `******${detail.mobileLast4}`],

            ["Email", detail.email ?? "—"],

            ["Message", detail.message ?? "—"],

            ["Vehicle", detail.collectionNumber],

            ["Details", vehicleLabel(detail)],

            ["Public reference", detail.publicRef],

            ["Station", detail.stationName],

            ["Stage", STAGE[detail.stage]],

            ["Status", RECLAIM_STATUS[detail.status].label],

            ...(detail.claimNumber
              ? [["Claim", detail.claimNumber] as [string, string]]
              : []),

            ...(detail.closedReason
              ? [["Reason closed", detail.closedReason] as [string, string]]
              : []),

            ...(detail.handledByName
              ? [
                  [
                    "Handled by",

                    `${detail.handledByName} · ${formatDateTime(detail.handledAt)}`,
                  ] as [string, string],
                ]
              : []),
          ]}
        />
        <Link
          to={`/records/${encodeURIComponent(detail.caseId)}`}
          className="inline-block text-sm font-medium text-police-green hover:underline"
        >
          Open vehicle {detail.collectionNumber}
        </Link>
        <p className="text-xs text-police-muted">
          The citizen proved the mobile number with a one-time code and gave the
          full registration and the last 5 characters of the chassis. Check the
          original documents before registering the claim.
        </p>
        {detail.canHandle && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="danger" onClick={() => onInvalid(detail)}>
              Close as invalid
            </Button>
            <Button onClick={() => onRegister(detail)}>Register claim</Button>
          </div>
        )}
      </div>
    )}
  </Modal>
)

/* ── Banner on the vehicle page ──────────────────────────────────────────── */

const QUEUE: Partial<Record<string, string>> = {
  SHO: "/sho/citizen-requests",

  PoliceAdmin: "/uv/citizen-requests",

  AuctionIncharge: "/auction/citizen-requests",

  AuctionAdmin: "/auction/citizen-requests",

  SuperAdmin: "/admin/citizen-requests",
}

/** Tells staff an online reclaim request is waiting on this vehicle (it is held out of lots) */

export const OpenRequestsBanner = ({ caseId }: { caseId: string }) => {
  const { user } = useAuth()

  const queue = user ? QUEUE[user.role] : undefined

  const { data } = useLoad(
    () =>
      queue
        ? staffApi.reclaimRequests({ caseId, status: "received", limit: 5 })
        : Promise.resolve(null),

    [caseId, queue],
  )

  if (!queue || !data || data.data.length === 0) return null

  return (
    <Alert type="warning" className="mb-4">
      Online reclaim request {data.data.map((r) => r.requestNumber).join(", ")}{" "}
      from {data.data.map((r) => r.claimantName).join(", ")} is waiting. Until
      it is handled the vehicle is not added to a new proposal or auction.{" "}
      <Link to={queue} className="font-medium underline">
        Open citizen requests
      </Link>
    </Alert>
  )
}

/* ── Queue ───────────────────────────────────────────────────────────────── */

export const CitizenRequests = () => {
  const { user } = useAuth()

  const [status, setStatus] = useState<string>("received")

  const [q, setQ] = useState("")

  const [term, setTerm] = useState("")

  const [page, setPage] = useState(1)

  const { data, loading, error, reload } = useLoad(
    () =>
      staffApi.reclaimRequests({
        ...(status && { status }),

        ...(term && { q: term }),

        page,

        limit: 25,
      }),

    [status, term, page],
  )

  const [detail, setDetail] = useState<ReclaimRequestDetail | null>(null)

  const [opening, setOpening] = useState<string | null>(null)

  const [register, setRegister] = useState<ReclaimRequestDetail | null>(null)

  const [invalid, setInvalid] = useState<ReclaimRequestRow | null>(null)

  const [message, setMessage] = useState<string | null>(null)

  const [actionError, setActionError] = useState<string | null>(null)

  const open = async (r: ReclaimRequestRow) => {
    setOpening(r.id)

    setActionError(null)

    try {
      setDetail(await staffApi.reclaimRequest(r.id))
    } catch (e) {
      setActionError(errorMessage(e))
    } finally {
      setOpening(null)
    }
  }

  const subtitle =
    user?.role === "AuctionIncharge" || user?.role === "AuctionAdmin"
      ? "Reclaim requests citizens sent online for vehicles in the auction stage. The Auction Incharge registers the re-claim from a request after seeing the documents, or closes it."
      : user?.role === "SuperAdmin"
        ? "Every reclaim request citizens sent online"
        : "Reclaim requests citizens sent online for listed vehicles. Register the claim when the person brings the documents, or close the request."

  const columns: TableColumn<ReclaimRequestRow>[] = [
    {
      key: "requestNumber",

      label: "Request",

      render: (r) => (
        <div className="whitespace-nowrap">
          <p className="font-medium">{r.requestNumber}</p>
          <p className="text-xs text-police-muted">
            {formatDateTime(r.createdAt)}
          </p>
        </div>
      ),
    },

    {
      key: "vehicle",

      label: "Vehicle",

      render: (r) => (
        <div className="min-w-0 max-w-[16rem]">
          <Link
            to={`/records/${encodeURIComponent(r.caseId)}`}
            className="font-medium text-police-green hover:underline"
          >
            {r.collectionNumber}
          </Link>
          <p className="truncate text-xs text-police-muted">
            {vehicleLabel(r)} · {r.stationName}
          </p>
        </div>
      ),
    },

    {
      key: "claimant",

      label: "Claimant",

      render: (r) => (
        <div>
          <p>{r.claimantName}</p>
          <p className="whitespace-nowrap text-xs text-police-muted">
            {RELATIONSHIP[r.relationship]} · ******{r.mobileLast4}
          </p>
        </div>
      ),
    },

    {
      key: "status",

      label: "Status",

      render: (r) => (
        <div className="space-y-1 whitespace-nowrap">
          <StatusChip map={RECLAIM_STATUS} value={r.status} />
          <p className="text-xs text-police-muted">
            {r.claimNumber ?? STAGE[r.stage]}
          </p>
        </div>
      ),
    },

    {
      key: "actions",

      label: "",

      render: (r) => (
        <div className="flex justify-end gap-2 whitespace-nowrap">
          {r.canHandle && (
            <Button size="sm" variant="ghost" onClick={() => setInvalid(r)}>
              Close
            </Button>
          )}
          <Button
            size="sm"
            variant={r.canHandle ? "primary" : "ghost"}
            loading={opening === r.id}
            onClick={() => void open(r)}
          >
            {r.canHandle ? "Open" : "View"}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Citizen requests"
        subtitle={subtitle}
        actions={
          data && data.open > 0 ? (
            <Badge variant="warning">{data.open} waiting</Badge>
          ) : undefined
        }
      />
      <Card padding="md" className="mb-4">
        <form
          className="grid gap-x-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault()

            setTerm(q.trim())

            setPage(1)
          }}
        >
          <Select
            label="Status"
            value={status}
            options={[
              { value: "received", label: "Waiting" },

              { value: "claim_registered", label: "Claim registered" },

              { value: "invalid", label: "Closed as invalid" },

              { value: "", label: "All" },
            ]}
            onChange={(e) => {
              setStatus(e.target.value)

              setPage(1)
            }}
          />
          <Input
            label="Search"
            placeholder="Request ID, claimant, case number or registration"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Button type="submit" variant="ghost" className="mb-4">
            Search
          </Button>
        </form>
      </Card>
      {(error || actionError) && (
        <Alert type="danger" className="mb-4">
          {error ?? actionError}
        </Alert>
      )}
      {message && (
        <Alert type="success" className="mb-4">
          {message}
        </Alert>
      )}
      <Card padding="none">
        <Table
          columns={columns}
          data={data?.data ?? []}
          loading={loading}
          emptyMessage="No requests."
          pageSize={25}
        />
      </Card>
      {data && (
        <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />
      )}
      <DetailModal
        detail={detail}
        onClose={() => setDetail(null)}
        onRegister={(d) => {
          setDetail(null)

          setRegister(d)
        }}
        onInvalid={(d) => {
          setDetail(null)

          setInvalid(d)
        }}
      />
      <ClaimRegisterModal
        target={
          register
            ? {
                id: register.caseId,

                collectionNumber: register.collectionNumber,

                ownerName: register.claimantName,

                ownerPhone: register.mobile,

                publicRequestId: register.id,

                claimType: CLAIM_TYPE[register.relationship],

                claimDescription: `Online reclaim request ${register.requestNumber}${
                  register.message ? `: ${register.message}` : ""
                }`,
              }
            : null
        }
        onClose={() => setRegister(null)}
        onDone={(claim) => {
          setMessage(
            `Claim ${claim.claimNumber} registered from ${register?.requestNumber ?? "the request"}.`,
          )

          setRegister(null)

          reload()
        }}
      />
      <CloseModal
        request={invalid}
        onClose={() => setInvalid(null)}
        onDone={() => {
          setMessage(
            `${invalid?.requestNumber ?? "Request"} closed as invalid.`,
          )

          setInvalid(null)

          reload()
        }}
      />
    </div>
  )
}
