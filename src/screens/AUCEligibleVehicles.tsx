/**
 * SVAMS — AUC Eligible Vehicles (Phase 07)
 * Vehicles in rto_inspected or cp_approved status, ready for auction proposals.
 */

import { Card, PageHeader, Table, Badge } from "../shared/ui"
import type { TableColumn } from "../shared/ui"
import { apiService } from "../api/service"
import { useEffect, useState } from "react"
import type { CollectionRecord, CollectionStatus } from "../api/types"

const statusBadge = (s: CollectionStatus) => {
  if (s === "cp_approved") return <Badge variant="success">CP Approved</Badge>
  if (s === "rto_inspected") return <Badge variant="warning">RTO Inspected</Badge>
  if (s === "auction_proposal_pending") return <Badge variant="default">In Proposal</Badge>
  return <Badge variant="default">{s.replace(/_/g, " ")}</Badge>
}

export const AUCEligibleVehicles = () => {
  const [records, setRecords] = useState<CollectionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError("")
      try {
        const all = await apiService.getCollectionRecords()
        const eligible = all.data.filter((r) =>
          ["rto_inspected", "auction_proposal_pending", "cp_approved"].includes(r.status),
        )
        setRecords(eligible)
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const columns: TableColumn<CollectionRecord>[] = [
    { key: "collectionNumber", label: "Collection No.", sortable: true },
    {
      key: "sourceDepartment",
      label: "Department",
      render: (row) => <span className="text-xs">{row.sourceDepartment}</span>,
    },
    {
      key: "storageLocation",
      label: "Storage",
      render: (row) => <span className="text-xs">{row.storageLocation}</span>,
    },
    {
      key: "collectionDate",
      label: "Collected",
      render: (row) => new Date(row.collectionDate).toLocaleDateString("en-IN"),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => statusBadge(row.status),
    },
  ]

  if (loading) return <div className="p-12 text-center text-slate-400">Loading…</div>

  return (
    <div>
      <PageHeader
        title="Eligible Vehicles"
        subtitle="Vehicles that have cleared RTO inspection and are eligible for auction proposals"
      />
      {error && (
        <div className="mb-4 text-red-600 text-sm">{error}</div>
      )}
      <Card padding="md">
        {records.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No vehicles in eligible status. Ensure RTO inspection and certificate are complete.
          </div>
        ) : (
          <Table columns={columns} data={records} />
        )}
      </Card>
    </div>
  )
}
