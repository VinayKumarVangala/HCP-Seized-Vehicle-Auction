/**
 * SVAMS — Approval order register (docs/FEATv3.md §7.4)
 * Police Admin keeps the police register, Auction Admin the auction register;
 * Super Admin can read both. `?open=<id>` opens an order directly (from the
 * activity log); every change is logged with before / after values.
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import { errorMessage, staffApi, type Paginated } from "../api/service"
import type {
  ApprovalOrder,
  ApprovalOrderFilters,
  ApprovalOrderType,
  ApprovalOutcome,
} from "../api/types"
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Plus,
  Select,
  Table,
  type TableColumn,
} from "../shared/ui"
import { formatDate } from "../shared/format"
import {
  ApprovalOrderCard,
  ApprovalOrderForm,
  ORDER_TYPE_LABELS,
  OUTCOME_LABELS,
} from "../components/ApprovalOrder"

const PAGE_SIZE = 25

type Panel = { mode: "view", order: ApprovalOrder } | {
  mode: "edit"
  order: ApprovalOrder
} | { mode: "create" } | null

export const ApprovalOrders = () => {
  const { user, can } = useAuth()
  const canRecord = can("approval-order:record")
  const [params, setParams] = useSearchParams()
  const [result, setResult] = useState<Paginated<ApprovalOrder> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [search, setSearch] = useState(params.get("q") ?? "")

  const q = params.get("q") ?? ""
  const orderType = (params.get("orderType") ?? "") as ApprovalOrderType | ""
  const outcome = (params.get("outcome") ?? "") as ApprovalOutcome | ""
  const from = params.get("from") ?? ""
  const to = params.get("to") ?? ""
  const page = Math.max(1, Number(params.get("page")) || 1)
  const openId = params.get("open")

  const setParam = useCallback(
    (key: string, value: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) next.set(key, value)
          else next.delete(key)
          if (key !== "page" && key !== "open") next.delete("page")
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const filters = useMemo<ApprovalOrderFilters>(
    () => ({
      q: q || undefined,
      orderType: orderType || undefined,
      outcome: outcome || undefined,
      from: from || undefined,
      to: to || undefined,
      page,
      limit: PAGE_SIZE,
    }),
    [q, orderType, outcome, from, to, page],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setResult(await staffApi.approvalOrders(filters))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    void load()
  }, [load])

  // Deep link from the activity log
  useEffect(() => {
    if (!openId) return
    let cancelled = false
    staffApi
      .approvalOrder(openId)
      .then((order) => {
        if (!cancelled) setPanel({ mode: "view", order })
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setError(errorMessage(e, "That order could not be opened."))
      })
    return () => {
      cancelled = true
    }
  }, [openId])

  const closePanel = () => {
    setPanel(null)
    if (openId) setParam("open", "")
  }

  const onSaved = (order: ApprovalOrder, created: boolean) => {
    setNotice(
      created
        ? `Order ${order.referenceNo} recorded.`
        : `Order ${order.referenceNo} updated.`,
    )
    setPanel({ mode: "view", order })
    void load()
  }

  const canEdit = (o: ApprovalOrder) =>
    canRecord &&
    ((user?.role === "PoliceAdmin" && o.side === "police") ||
      (user?.role === "AuctionAdmin" && o.side === "auction"))

  const columns: TableColumn<ApprovalOrder>[] = [
    {
      key: "orderDate",
      label: "Order date",
      render: (o) => formatDate(`${o.orderDate}T00:00:00+05:30`),
    },
    {
      key: "referenceNo",
      label: "Reference",
      render: (o) => <span className="font-medium">{o.referenceNo}</span>,
    },
    {
      key: "orderType",
      label: "Type",
      render: (o) => ORDER_TYPE_LABELS[o.orderType],
    },
    { key: "authority", label: "Issued by" },
    {
      key: "outcome",
      label: "Outcome",
      render: (o) => (
        <Badge variant={OUTCOME_LABELS[o.outcome].variant}>
          {OUTCOME_LABELS[o.outcome].label}
        </Badge>
      ),
    },
    ...(user?.role === "SuperAdmin"
      ? [
          {
            key: "side",
            label: "Register",
            render: (o: ApprovalOrder) =>
              o.side === "police" ? "Police" : "Auction",
          },
        ]
      : []),
    { key: "recordedByName", label: "Recorded by" },
  ]

  const totalPages = result?.totalPages ?? 1

  return (
    <div>
      <PageHeader
        title="Approval orders"
        subtitle="Orders issued outside the system, recorded with a scanned copy."
        actions={
          canRecord ? (
            <Button
              onClick={() => setPanel({ mode: "create" })}
              className="gap-2"
            >
              <Plus size={16} />
              Record order
            </Button>
          ) : undefined
        }
      />

      {notice && (
        <Alert type="success" className="mb-4">
          {notice}
        </Alert>
      )}
      {error && (
        <Alert type="danger" className="mb-4">
          {error}{" "}
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </Alert>
      )}

      <Card padding="md" className="mb-4">
        <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setParam("q", search.trim())
            }}
          >
            <Input
              id="ao-search"
              label="Search"
              placeholder="Reference, authority, remarks"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onBlur={() => setParam("q", search.trim())}
            />
          </form>
          <Select
            id="ao-f-type"
            label="Type"
            value={orderType}
            options={[
              { value: "", label: "All types" },
              ...Object.entries(ORDER_TYPE_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
            onChange={(e) => setParam("orderType", e.target.value)}
          />
          <Select
            id="ao-f-outcome"
            label="Outcome"
            value={outcome}
            options={[
              { value: "", label: "Any outcome" },
              ...Object.entries(OUTCOME_LABELS).map(([value, o]) => ({
                value,
                label: o.label,
              })),
            ]}
            onChange={(e) => setParam("outcome", e.target.value)}
          />
          <Input
            id="ao-f-from"
            label="Order date from"
            type="date"
            value={from}
            onChange={(e) => setParam("from", e.target.value)}
          />
          <Input
            id="ao-f-to"
            label="Order date to"
            type="date"
            value={to}
            onChange={(e) => setParam("to", e.target.value)}
          />
        </div>
      </Card>

      <Card padding="none">
        <Table
          columns={columns}
          data={result?.data ?? []}
          loading={loading}
          emptyMessage={
            canRecord
              ? "No orders recorded yet. Use “Record order” to add one."
              : "No orders recorded yet."
          }
          onRowClick={(order) => setPanel({ mode: "view", order })}
        />
      </Card>

      <div className="mt-3 flex items-center justify-between text-sm text-police-muted">
        <span>{result ? `${result.total} orders` : ""}</span>
        <span className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={page <= 1 || loading}
            onClick={() => setParam("page", String(page - 1))}
          >
            ← Previous
          </Button>
          Page {page} of {Math.max(1, totalPages)}
          <Button
            variant="ghost"
            size="sm"
            disabled={page >= totalPages || loading}
            onClick={() => setParam("page", String(page + 1))}
          >
            Next →
          </Button>
        </span>
      </div>

      <Modal
        open={panel !== null}
        onClose={closePanel}
        title={
          panel?.mode === "create"
            ? "Record an approval order"
            : panel?.mode === "edit"
              ? "Edit approval order"
              : "Approval order"
        }
      >
        {panel?.mode === "view" && (
          <ApprovalOrderCard
            order={panel.order}
            onEdit={
              canEdit(panel.order)
                ? () => setPanel({ mode: "edit", order: panel.order })
                : undefined
            }
          />
        )}
        {panel?.mode === "edit" && (
          <ApprovalOrderForm
            editing={panel.order}
            onSaved={(o) => onSaved(o, false)}
            onCancel={() => setPanel({ mode: "view", order: panel.order })}
          />
        )}
        {panel?.mode === "create" && (
          <ApprovalOrderForm
            onSaved={(o) => onSaved(o, true)}
            onCancel={closePanel}
          />
        )}
      </Modal>
    </div>
  )
}
