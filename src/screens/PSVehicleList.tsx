/**
 * SVAMS — PS Vehicle List
 * Filterable registry with bulk actions (PS-02).
 */

import { useState, useEffect } from "react"
import { useNavigate, useSearchParams, Link } from "react-router-dom"
import { apiService } from "../api/service"
import {
  Card,
  PageHeader,
  Badge,
  Table,
  Button,
  Input,
  Select,
} from "../shared/ui"
import type { Vehicle, SeizureStatus, VehicleType } from "../api/types"
import type { TableColumn } from "../shared/ui"

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "eligible", label: "Eligible for Auction" },
  { value: "pending_approval", label: "SHO Approval Pending" },
  { value: "legally_cleared", label: "Legally Cleared" },
  { value: "legal_review", label: "Under Legal Review" },
  { value: "approved", label: "SHO Approved" },
  { value: "submitted", label: "Submitted" },
  { value: "draft", label: "Draft" },
  { value: "court_stay", label: "Court Stay Active" },
  { value: "auctioned", label: "Auctioned / Sold" },
]

export const PSVehicleList = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const urlStatus = searchParams.get("status") ?? ""

  const [search, setSearch] = useState("")
  const [chassisSearch, setChassisSearch] = useState("")
  const [engineSearch, setEngineSearch] = useState("")
  const [trSearch, setTrSearch] = useState("")
  const [typeFilter, setTypeFilter] = useState<VehicleType | "">("")
  const [statusFilter, setStatusFilter] = useState(urlStatus)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = async (overrideStatus?: string) => {
    setLoading(true)
    setError("")
    try {
      const res = await apiService.getVehicles({
        search: search || undefined,
        chassisNumber: chassisSearch || undefined,
        engineNumber: engineSearch || undefined,
        trNumber: trSearch || undefined,
        vehicleType: typeFilter || undefined,
        status: (overrideStatus ?? statusFilter) as SeizureStatus || undefined,
        limit: 50,
      })
      setVehicles(res.data)
    } catch {
      setError("Failed to load vehicles.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(urlStatus)
  }, [urlStatus])

  const handleApply = () => {
    if (statusFilter !== urlStatus) {
      setSearchParams(statusFilter ? { status: statusFilter } : {})
    } else {
      load()
    }
  }

  const handleClearFilter = () => {
    setStatusFilter("")
    setSearchParams({})
  }

  const activeFilterLabel = STATUS_OPTIONS.find((o) => o.value === urlStatus)
    ?.label

  const columns: TableColumn<Vehicle>[] = [
    { key: "registrationNumber", label: "Registration No.", sortable: true },
    { key: "make", label: "Make", sortable: true },
    { key: "model", label: "Model", sortable: true },
    {
      key: "vehicleType",
      label: "Type",
      sortable: true,
      render: (row: Vehicle) => (
        <div>
          <span>{row.vehicleType}</span>
          {row.vehicleSubCategory && (
            <div className="text-xs text-muted-foreground">{row.vehicleSubCategory}</div>
          )}
        </div>
      ),
    },
    { key: "ownerName", label: "Owner", sortable: true },
    {
      key: "currentValue",
      label: "Est. Value (₹)",
      render: (row: Vehicle) =>
        `₹${Number(row.currentValue).toLocaleString("en-IN")}`,
    },
    {
      key: "vahanVerified",
      label: "VAHAN",
      render: (row: Vehicle) => (
        <Badge variant={row.vahanVerified ? "success" : "default"}>
          {row.vahanVerified ? "Verified" : "Pending"}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      render: (row: Vehicle) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs border border-slate-200"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/ps-vehicle-detail/${row.id}`)
            }}
          >
            View
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs border border-slate-200"
            onClick={(e) => {
              e.stopPropagation()
              navigate("/ps-new-seizure", { state: { prefillVehicle: row } })
            }}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Vehicle List"
        subtitle="Filterable registry of seized vehicles"
        actions={
          <Button variant="primary" onClick={() => navigate("/ps-new-seizure")}>
            + Register Vehicle
          </Button>
        }
      />

      <Card padding="md">
        {/* Active filter banner */}
        {urlStatus && activeFilterLabel && (
          <div className="mb-4 flex items-center justify-between px-3 py-2 bg-blue-50 border border-blue-200 rounded-md text-sm">
            <span className="text-blue-800">
              Filtered: <strong>{activeFilterLabel}</strong>
              {vehicles.length > 0 && (
                <span className="ml-1 text-blue-600">
                  ({vehicles.length} vehicles)
                </span>
              )}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearFilter}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 underline h-auto p-0"
            >
              Clear filter
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
          <Input
            placeholder="Reg. number / owner / model"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Input
            placeholder="Chassis number"
            value={chassisSearch}
            onChange={(e) => setChassisSearch(e.target.value)}
          />
          <Input
            placeholder="Engine number"
            value={engineSearch}
            onChange={(e) => setEngineSearch(e.target.value)}
          />
          <Input
            placeholder="TR number"
            value={trSearch}
            onChange={(e) => setTrSearch(e.target.value)}
          />
          <Select
            placeholder="Vehicle type"
            options={[
              { value: "2W", label: "Two-Wheeler" },
              { value: "3W", label: "Three-Wheeler" },
              { value: "LMV", label: "Light Motor Vehicle" },
              { value: "LGV", label: "Light Goods Vehicle" },
              { value: "MMV", label: "Medium Motor Vehicle" },
              { value: "HMV", label: "Heavy Motor Vehicle" },
              { value: "Farm", label: "Farm Equipment" },
              { value: "Construction", label: "Construction Equipment" },
              { value: "Special", label: "Special Purpose" },
            ]}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as VehicleType | "")}
          />
          <Select
            placeholder="Seizure status"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          />
          <Button variant="primary" onClick={handleApply} className="sm:col-span-2 w-full">
            Apply
          </Button>
        </div>

        {loading ? (
          <div className="police-panel p-8 text-center text-police-muted">
            Loading vehicles…
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-500 text-sm">{error}</div>
        ) : vehicles.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            No vehicles found
            {urlStatus && (
              <span>
                {" "}
                for this filter.{" "}
                <Link
                  to="/ps-vehicle-list"
                  className="text-police-green underline"
                >
                  View all
                </Link>
              </span>
            )}
          </div>
        ) : (
          <Table columns={columns} data={vehicles} pageSize={25} />
        )}
      </Card>
    </div>
  )
}
