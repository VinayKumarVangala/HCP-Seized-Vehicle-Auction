import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { apiService } from "../api/service"
import type { SaleConfirmation, SalePaymentStatus } from "../api/types"
import {
  Badge,
  Button,
  Card,
  PageHeader,
  Spinner,
  Table,
  type TableColumn,
} from "../shared/ui"

const STATUS_BADGE: Record<
  SalePaymentStatus,
  { label: string; variant: "warning" | "danger" | "success" | "default" | "info" }
> = {
  pending: { label: "Pending", variant: "info" },
  paid: { label: "Paid", variant: "success" },
  overdue: { label: "Overdue", variant: "warning" },
  defaulted: { label: "Defaulted", variant: "danger" },
  refunded: { label: "Refunded", variant: "default" },
}

type TabFilter = "all" | SalePaymentStatus

function fmt(n: number) {
  return `₹${n.toLocaleString("en-IN")}`
}

const TABS: Array<{ key: TabFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "paid", label: "Paid" },
  { key: "overdue", label: "Overdue" },
  { key: "defaulted", label: "Defaulted" },
]

export const FinSaleRegister = () => {
  const navigate = useNavigate()
  const [confirmations, setConfirmations] = useState<SaleConfirmation[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<TabFilter>("all")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const filters = tab !== "all" ? { paymentStatus: tab as SalePaymentStatus } : {}
      const res = await apiService.getSaleConfirmations(filters)
      setConfirmations(res.data)
    } catch {
      setError("Failed to load sale confirmations")
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    void load()
  }, [load])

  const visible = confirmations

  const cols: TableColumn<SaleConfirmation>[] = [
    { key: "lotNumber", label: "Lot No." },
    {
      key: "winnerBidderName",
      label: "Winner",
      render: (r) => (
        <div>
          <div className="font-medium text-sm">{r.winnerBidderName}</div>
          <div className="text-xs text-muted-foreground">{r.winnerBidderId}</div>
        </div>
      ),
    },
    {
      key: "winningAmount",
      label: "Amount",
      render: (r) => (
        <span className="font-semibold text-sm">{fmt(r.winningAmount)}</span>
      ),
    },
    {
      key: "paymentDeadline",
      label: "Deadline",
      render: (r) => (
        <span className="text-sm">
          {new Date(r.paymentDeadline).toLocaleDateString("en-IN")}
        </span>
      ),
    },
    {
      key: "paymentStatus",
      label: "Status",
      render: (r) => {
        const cfg = STATUS_BADGE[r.paymentStatus]
        return <Badge variant={cfg.variant}>{cfg.label}</Badge>
      },
    },
    {
      key: "paidAmount",
      label: "Paid",
      render: (r) =>
        r.paidAmount != null ? (
          <span className="text-sm text-green-600 font-medium">{fmt(r.paidAmount)}</span>
        ) : (
          <span className="text-muted-foreground text-sm">—</span>
        ),
    },
    {
      key: "utrNumber",
      label: "UTR",
      render: (r) => (
        <span className="text-xs font-mono">{r.utrNumber ?? "—"}</span>
      ),
    },
    {
      key: "id",
      label: "",
      render: (r) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => navigate(`/auc-sale-confirmation/${r.id}`)}
        >
          View
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <PageHeader
        title="Sale Register"
        subtitle="All auction sale confirmations and payment status"
      />

      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              tab === t.key
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {t.label}
            {t.key !== "all" && (
              <span className="ml-1.5 text-xs opacity-70">
                ({confirmations.filter((c) => c.paymentStatus === t.key).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 text-destructive px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <Card padding="none">
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            No sale confirmations found
          </div>
        ) : (
          <Table columns={cols} data={visible} />
        )}
      </Card>

      <p className="text-xs text-muted-foreground">
        Total: {visible.length} record{visible.length !== 1 ? "s" : ""}
      </p>
    </div>
  )
}
