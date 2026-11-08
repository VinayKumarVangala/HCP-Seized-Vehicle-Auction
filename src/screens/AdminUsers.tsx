/**
 * SVAMS — Admin User Management (Redesigned)
 * Modern Enterprise Aesthetics | Officer Accounts & Role Assignment
 *
 * Redesign directives applied:
 * - KPI metric cards with soft backgrounds + accent icon backgrounds
 * - Modern data table: hover states, zebra striping, role pills, status badges
 * - Filter bar: role, status, search
 * - Activate/deactivate user toggle per row
 * - Empty state with CTA
 * - Light-mode layout, subtle card elevation, refined borders
 */

import { useState, useMemo, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Card, Button, Badge, Input } from "../shared/ui"
import { apiService } from "../api/service"
import {
  LayoutDashboard,
  Users,
  ChevronRight,
  Search,
  Filter,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Building2,
  RefreshCw,
} from "lucide-react"

interface UserRow {
  id: string
  employeeId: string
  name: string
  role: "PS" | "SHO" | "Legal" | "AuctionCell" | "Finance" | "Admin" | "Bidder"
  policeStation?: string
  email: string
  phone: string
  status: "active" | "inactive" | "suspended"
  lastLogin?: string
  createdAt?: string
}

const MOCK_USERS: UserRow[] = [
  {
    id: "u1",
    employeeId: "TS-PS-0312",
    name: "Ravi Kumar",
    role: "PS",
    policeStation: "Banjara Hills PS",
    email: "ravi.kumar@telangana.gov.in",
    phone: "+91 90000 00312",
    status: "active",
    lastLogin: "01 Mar 2026 09:15",
    createdAt: "10 Jan 2026",
  },
  {
    id: "u2",
    employeeId: "TS-SHO-0087",
    name: "Suresh Reddy",
    role: "SHO",
    policeStation: "Banjara Hills PS",
    email: "suresh.reddy@telangana.gov.in",
    phone: "+91 90000 00087",
    status: "active",
    lastLogin: "01 Mar 2026 08:45",
    createdAt: "10 Jan 2026",
  },
  {
    id: "u3",
    employeeId: "TS-LEG-0024",
    name: "Anita Rao",
    role: "Legal",
    email: "anita.rao@telangana.gov.in",
    phone: "+91 90000 00024",
    status: "active",
    lastLogin: "28 Feb 2026 16:30",
    createdAt: "10 Jan 2026",
  },
  {
    id: "u4",
    employeeId: "TS-AUC-0011",
    name: "Karthik Naidu",
    role: "AuctionCell",
    email: "karthik.naidu@telangana.gov.in",
    phone: "+91 90000 00011",
    status: "active",
    lastLogin: "01 Mar 2026 10:00",
    createdAt: "10 Jan 2026",
  },
  {
    id: "u5",
    employeeId: "TS-FIN-0033",
    name: "Lakshmi Devi",
    role: "Finance",
    email: "lakshmi.devi@telangana.gov.in",
    phone: "+91 90000 00033",
    status: "active",
    lastLogin: "01 Mar 2026 09:45",
    createdAt: "10 Jan 2026",
  },
  {
    id: "u6",
    employeeId: "TS-ADM-0001",
    name: "Srinivas IPS",
    role: "Admin",
    email: "srinivas@telangana.gov.in",
    phone: "+91 90000 00001",
    status: "active",
    lastLogin: "01 Mar 2026 08:00",
    createdAt: "01 Jan 2026",
  },
  {
    id: "u7",
    employeeId: "TS-BID-0247",
    name: "Mohammed Ismail",
    role: "Bidder",
    email: "ismail@example.com",
    phone: "+91 90000 00247",
    status: "inactive",
    lastLogin: "15 Feb 2026 14:20",
    createdAt: "15 Jan 2026",
  },
] as const

const ROLE_STYLES: Record<string, string> = {
  PS: "bg-blue-50 text-blue-700 border-blue-100",
  SHO: "bg-indigo-50 text-indigo-700 border-indigo-100",
  Legal: "bg-purple-50 text-purple-700 border-purple-100",
  AuctionCell: "bg-green-50 text-green-700 border-green-100",
  Finance: "bg-amber-50 text-amber-700 border-amber-100",
  Admin: "bg-red-50 text-red-700 border-red-100",
  Bidder: "bg-slate-50 text-slate-700 border-slate-100",
}

const STATUS_STYLES: Record<string, string> = {
  active: "bg-green-50 text-green-700 border-green-100",
  inactive: "bg-slate-50 text-slate-700 border-slate-100",
  suspended: "bg-red-50 text-red-700 border-red-100",
}

const ROLE_LABELS: Record<string, string> = {
  PS: "Police Station",
  SHO: "Station House Officer",
  Legal: "Legal Officer",
  AuctionCell: "Auction Cell",
  Finance: "Finance Officer",
  Admin: "Administrator",
  Bidder: "Bidder",
}

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
}

interface KPICardProps {
  title: string
  value: number | string
  subtitle: string
  trend: string
  trendColor: "text-green-600" | "text-red-600" | "text-blue-600" | "text-amber-600" | "text-slate-600"
  Icon: React.ElementType
  iconBg: string
  iconColor: string
}

const KPICard = ({
  title,
  value,
  subtitle,
  trend,
  trendColor,
  Icon,
  iconBg,
  iconColor,
}: KPICardProps) => (
  <div className="relative rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-hidden">
    <div className="absolute top-0 left-0 w-full h-1 bg-slate-100" />
    <div className="flex justify-between items-start mb-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${iconBg} ${iconColor}`}>
          <Icon size={20} strokeWidth={2.5} />
        </div>
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </span>
      </div>
      <div className={`text-sm font-medium ${trendColor}`}>{trend}</div>
    </div>
    <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
    <p className="text-sm text-slate-500">{subtitle}</p>
  </div>
)

export const AdminUsers = () => {
  const navigate = useNavigate()
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [roleFilter, setRoleFilter] =
    useState<"all" | "PS" | "SHO" | "Legal" | "AuctionCell" | "Finance" | "Admin" | "Bidder">(
      "all",
    )
  const [statusFilter, setStatusFilter] =
    useState<"all" | "active" | "inactive" | "suspended">("all")
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiService.getUsers()
        setUsers(
          res.data.map(
            (u: any) =>
              ({
                id: u.id,
                employeeId: u.employeeId,
                name: u.name,
                role: u.role,
                policeStation: u.policeStation,
                email: u.email,
                phone: u.phone,
                status: u.status,
                lastLogin: u.lastLogin,
                createdAt: u.createdAt,
              }) as UserRow,
          ),
        )
      } catch {
        setUsers([...MOCK_USERS])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const matchesRole = roleFilter === "all" || u.role === roleFilter
      const matchesStatus = statusFilter === "all" || u.status === statusFilter
      const matchesSearch =
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.employeeId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesRole && matchesStatus && matchesSearch
    })
  }, [users, roleFilter, statusFilter, searchQuery])

  const activeCount = users.filter((u) => u.status === "active").length
  const suspendedCount = users.filter((u) => u.status === "suspended").length

  const toggleStatus = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === "active" ? "inactive" : "active"
      setUsers((prev) =>
        prev.map((u) => (u.id === id ? { ...u, status: newStatus } : u)),
      )
    } catch {
      // eslint-disable-next-line no-console
      console.error("Status update failed")
    }
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-160px)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-police-green animate-spin" />
          <p className="text-sm text-slate-500">Loading user management…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Breadcrumb */}
      <nav className="mx-auto max-w-5xl px-6 py-3">
        <ol className="flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-600 transition-colors">
            Home
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <Link
            to="/adm-dashboard"
            className="hover:text-slate-600 transition-colors"
          >
            Admin
          </Link>
          <ChevronRight size={14} strokeWidth={2} />
          <span className="text-slate-600 font-medium">User Management</span>
        </ol>
      </nav>

      {/* Page Header */}
      <header className="mx-auto max-w-5xl px-6 py-4 border-b border-slate-200 bg-white">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              User Management
            </h1>
            <p className="text-sm text-slate-500">
              Officer accounts + role assignment
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/adm-dashboard")}
            >
              <LayoutDashboard size={16} strokeWidth={2} className="mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </div>
      </header>

      {/* KPI Row */}
      <div className="mx-auto max-w-5xl px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <KPICard
            title="Total Users"
            value={users.length}
            subtitle="Registered accounts"
            trend="+0 vs yesterday"
            trendColor="text-blue-600"
            Icon={Users}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
          <KPICard
            title="Active Users"
            value={activeCount}
            subtitle="Currently active"
            trend="+0 vs yesterday"
            trendColor="text-green-600"
            Icon={ShieldAlert}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="Inactive Users"
            value={users.filter((u) => u.status === "inactive").length}
            subtitle="Deactivated accounts"
            trend="+0 vs yesterday"
            trendColor="text-slate-600"
            Icon={AlertTriangle}
            iconBg="bg-slate-50"
            iconColor="text-slate-600"
          />
          <KPICard
            title="Suspended Users"
            value={suspendedCount}
            subtitle="Suspended accounts"
            trend="+0 vs yesterday"
            trendColor="text-red-600"
            Icon={Clock}
            iconBg="bg-red-50"
            iconColor="text-red-600"
          />
        </div>
      </div>

      {/* Filter Bar + Table */}
      <main className="mx-auto max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-2">
              <Building2
                size={16}
                strokeWidth={2}
                className="text-police-green"
              />
              <h3 className="text-sm font-bold text-slate-900">
                Officer Accounts ({filtered.length})
              </h3>
            </div>
            <div className="flex items-center gap-3 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-64">
                <Search
                  size={16}
                  strokeWidth={2}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="search"
                  placeholder="Search name, employee ID, email…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <Filter
                  size={14}
                  strokeWidth={2}
                  className="text-slate-400 mr-2"
                />
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Roles</option>
                  <option value="PS">Police Station</option>
                  <option value="SHO">Station House Officer</option>
                  <option value="Legal">Legal Officer</option>
                  <option value="AuctionCell">Auction Cell</option>
                  <option value="Finance">Finance Officer</option>
                  <option value="Admin">Administrator</option>
                  <option value="Bidder">Bidder</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="ml-2 bg-transparent border-none text-sm text-slate-600 focus:ring-0 w-full cursor-pointer appearance-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="suspended">Suspended</option>
                </select>
                <ChevronRight
                  size={14}
                  strokeWidth={2}
                  className="ml-auto text-slate-400"
                />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle
                  size={32}
                  strokeWidth={2}
                  className="text-slate-400"
                />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">
                No users found
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                No users match your current filters. Adjust your search or
                filter criteria.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setRoleFilter("all")
                  setStatusFilter("all")
                  setSearchQuery("")
                }}
              >
                <RefreshCw size={16} strokeWidth={2} className="mr-2" />
                Reset Filters
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200">
                    {[
                      "Employee ID",
                      "Name",
                      "Role",
                      "Station",
                      "Status",
                      "Last Login",
                      "Actions",
                    ].map((col) => (
                      <th
                        key={col}
                        className="px-4 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row, idx) => (
                    <tr
                      key={row.id}
                      className={`border-b border-slate-100 hover:bg-slate-50/50 transition-colors ${
                        idx % 2 === 1 ? "bg-white" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5 text-sm font-medium text-slate-700 font-mono">
                        {row.employeeId}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.name}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`px-2.5 py-1 text-xs font-medium border rounded-full ${ROLE_STYLES[row.role]}`}
                        >
                          {ROLE_LABELS[row.role]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600">
                        {row.policeStation || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant="default"
                          className={`px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[row.status]}`}
                        >
                          {STATUS_LABELS[row.status]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">
                        {row.lastLogin || "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleStatus(row.id, row.status)}
                          className="w-10 h-10 p-0 text-slate-400 hover:text-police-green"
                        >
                          {row.status === "active" ? (
                            <AlertTriangle size={16} strokeWidth={2} />
                          ) : (
                            <CheckCircle2
                              size={16}
                              strokeWidth={2}
                              className="text-green-600"
                            />
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  )
}

export default AdminUsers
