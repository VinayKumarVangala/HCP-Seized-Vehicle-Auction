/**
 * SVAMS — Navigation (v3)
 * Single source of truth for role menus, home routes and role labels.
 * Each role sees only its own screens (docs/FEATv3.md §5.0, §7.2).
 * Screens of later phases are added to these menus as they ship.
 */

import { createContext, useCallback, useContext, useState } from "react"

import type { RoleCode } from "./api/types"

import {
  Activity,
  Building2,
  Car,
  CheckCircle,
  FileText,
  PlusCircle,
  ShieldCheck,
  ArchiveIcon,
  Globe,
  ClockIcon,
  Gavel,
  Download,
  CalendarIcon,
  ClipboardIcon,
  Package,
  ReceiptIcon,
  TruckIcon,
  FileCheckIcon,
  DollarSignIcon,
  LayoutDashboard,
  Settings,
  Upload,
  Users,
  type IconComponent,
} from "./shared/ui"

export interface NavItem {
  label: string

  /** Route path without leading slash */

  route: string

  icon: IconComponent

  /** Group heading in the sidebar; items without a section render at the top */

  section?: string

  /** Only the exact path marks this item active (dashboards) */

  exact?: boolean
}

/** Landing route for each role after login, on "Go to dashboard" and on access denied */

export const HOME_ROUTES: Record<RoleCode, string> = {
  SuperAdmin: "/admin",

  SHO: "/sho",

  PoliceAdmin: "/uv",

  RTOInspector: "/rto",

  AuctionIncharge: "/auction/desk",

  AuctionAdmin: "/auction",
}

/** Display names (FEATv3 §2.1 — never the bare word "Admin") */

export const ROLE_LABELS: Record<RoleCode, string> = {
  SuperAdmin: "Super Admin",

  SHO: "Station House Officer",

  PoliceAdmin: "Police Admin (UV Cell)",

  RTOInspector: "Auction Inspector",

  AuctionIncharge: "Auction Incharge",

  AuctionAdmin: "Auction Admin",
}

/** Short labels for badges and tables */

export const ROLE_SHORT_LABELS: Record<RoleCode, string> = {
  SuperAdmin: "Super Admin",

  SHO: "SHO",

  PoliceAdmin: "Police Admin",

  RTOInspector: "Auction Inspector",

  AuctionIncharge: "Auction Incharge",

  AuctionAdmin: "Auction Admin",
}

const dashboard = (route: string): NavItem => ({
  label: "Dashboard",

  route,

  icon: LayoutDashboard,

  exact: true,
})

const activity: NavItem = {
  label: "Activity Log",

  route: "activity",

  icon: Activity,

  section: "Records",
}

const exportsItem: NavItem = {
  label: "Export Builder",

  route: "exports",

  icon: Download,

  section: "Records",
}

const imports: NavItem = {
  label: "Bulk Imports",

  route: "imports",

  icon: Upload,

  section: "Administration",
}

const orders: NavItem = {
  label: "Approval Orders",

  route: "orders",

  icon: FileCheckIcon,

  section: "Records",
}

/** Online reclaim requests from the citizen portal (FEATv3 §6.3) */

const citizenRequests = (base: string, section: string): NavItem => ({
  label: "Citizen Requests",

  route: `${base}/citizen-requests`,

  icon: Globe,

  section,
})

const ROLE_MENUS: Record<RoleCode, NavItem[]> = {
  SuperAdmin: [
    dashboard("admin"),

    {
      label: "Users and Access",

      route: "admin/users",

      icon: Users,

      section: "Administration",
    },

    imports,

    {
      label: "Vehicles",

      route: "admin/vehicles",

      icon: Car,

      section: "Records",
    },

    citizenRequests("admin", "Records"),

    {
      label: "Police Stations",

      route: "admin/stations",

      icon: Building2,

      section: "Masters",
    },

    {
      label: "Workflow Settings",

      route: "admin/settings",

      icon: Settings,

      section: "Settings",
    },

    orders,

    activity,

    exportsItem,
  ],

  SHO: [
    dashboard("sho"),

    {
      label: "Vehicles",

      route: "sho/vehicles",

      icon: Car,

      section: "Vehicles",
    },

    {
      label: "Register Vehicle",

      route: "sho/register",

      icon: PlusCircle,

      section: "Vehicles",
    },

    {
      label: "TGPAU Checks",

      route: "sho/tgpau",

      icon: ShieldCheck,

      section: "Work",
    },

    {
      label: "Notice Board",

      route: "sho/notices",

      icon: FileText,

      section: "Work",
    },

    {
      label: "Unclaimed",

      route: "sho/unclaimed",

      icon: ArchiveIcon,

      section: "Work",
    },

    {
      label: "Claims",

      route: "sho/claims",

      icon: CheckCircle,

      section: "Work",
    },

    citizenRequests("sho", "Work"),

    {
      label: "Court Holds",

      route: "sho/court-holds",

      icon: Gavel,

      section: "Work",
    },

    { ...imports, label: "Station Imports", section: "Records" },

    activity,

    exportsItem,
  ],

  PoliceAdmin: [
    dashboard("uv"),

    {
      label: "City Register",

      route: "uv/vehicles",

      icon: Car,

      section: "Vehicles",
    },

    {
      label: "Proclamation Batches",

      route: "uv/batches",

      icon: FileText,

      section: "Proclamation",
    },

    {
      label: "Claim Period & Portal",

      route: "uv/claim-period",

      icon: ClockIcon,

      section: "Proclamation",
    },

    {
      label: "Claims & Decisions",

      route: "uv/claims",

      icon: CheckCircle,

      section: "Proclamation",
    },

    citizenRequests("uv", "Proclamation"),

    {
      label: "Court Holds",

      route: "uv/court-holds",

      icon: Gavel,

      section: "Proclamation",
    },

    orders,

    activity,

    exportsItem,
  ],

  RTOInspector: [
    dashboard("rto"),

    {
      label: "RTO Batches",

      route: "rto/batches",

      icon: TruckIcon,

      section: "Inspection",
    },

    {
      label: "My Inspections",

      route: "rto/inspections",

      icon: ClipboardIcon,

      section: "Inspection",
    },

    { ...imports, label: "Inspection Imports", section: "Records" },

    activity,

    exportsItem,
  ],

  AuctionIncharge: [
    dashboard("auction/desk"),

    {
      label: "Auction Register",

      route: "auction/vehicles",

      icon: Car,

      section: "Vehicles",
    },

    {
      label: "Valuations",

      route: "auction/valuations",

      icon: DollarSignIcon,

      section: "Vehicles",
    },

    {
      label: "Auction Events",

      route: "auction/events",

      icon: CalendarIcon,

      section: "Auction",
    },

    {
      label: "Lots & Payments",

      route: "auction/lots",

      icon: ReceiptIcon,

      section: "Auction",
    },

    {
      label: "Scrap Disposal",

      route: "auction/scrap",

      icon: Package,

      section: "Auction",
    },

    {
      label: "My Requests",

      route: "auction/requests",

      icon: ClockIcon,

      section: "Auction",
    },

    citizenRequests("auction", "Auction"),

    {
      label: "Re-claims",

      route: "auction/claims",

      icon: CheckCircle,

      section: "Holds",
    },

    {
      label: "Court Holds",

      route: "auction/court-holds",

      icon: Gavel,

      section: "Holds",
    },

    { ...imports, label: "Result Imports", section: "Records" },

    activity,

    exportsItem,
  ],

  AuctionAdmin: [
    dashboard("auction"),

    {
      label: "Approvals Inbox",

      route: "auction/inbox",

      icon: CheckCircle,

      section: "Work",
    },

    {
      label: "Auction Register",

      route: "auction/vehicles",

      icon: Car,

      section: "Vehicles",
    },

    {
      label: "RTO Batches",

      route: "auction/rto-batches",

      icon: TruckIcon,

      section: "Disposal",
    },

    {
      label: "Disposal Proposals",

      route: "auction/proposals",

      icon: FileText,

      section: "Disposal",
    },

    {
      label: "Valuations",

      route: "auction/valuations",

      icon: DollarSignIcon,

      section: "Disposal",
    },
    {
      label: "Auction Events",

      route: "auction/events",

      icon: CalendarIcon,

      section: "Auction",
    },

    {
      label: "Lots & Payments",

      route: "auction/lots",

      icon: ReceiptIcon,

      section: "Auction",
    },

    {
      label: "Scrap Disposal",

      route: "auction/scrap",

      icon: Package,

      section: "Auction",
    },

    {
      label: "Incharge Requests",

      route: "auction/requests",

      icon: ClockIcon,

      section: "Auction",
    },

    citizenRequests("auction", "Auction"),

    {
      label: "Re-claims",

      route: "auction/claims",

      icon: ShieldCheck,

      section: "Holds",
    },

    {
      label: "Court Holds",

      route: "auction/court-holds",

      icon: Gavel,

      section: "Holds",
    },

    {
      label: "Staff Accounts",

      route: "auction/users",

      icon: Users,

      section: "Administration",
    },

    imports,

    orders,

    activity,

    exportsItem,
  ],
}

export const getMenuForRole = (role: RoleCode): NavItem[] =>
  ROLE_MENUS[role] ?? []

/** True when `pathname` is this item's route or a page below it */

export const isNavItemActive = (item: NavItem, pathname: string): boolean => {
  const path = pathname.replace(/^\/+|\/+$/g, "")

  if (item.exact) return path === item.route

  return path === item.route || path.startsWith(`${item.route}/`)
}

/** Group a menu into ordered sections, preserving item order */

export const groupMenu = (items: NavItem[]): {
  section?: string

  items: NavItem[]
}[] => {
  const groups: { section?: string, items: NavItem[] }[] = []

  for (const item of items) {
    const last = groups[groups.length - 1]

    if (last && last.section === item.section) last.items.push(item)
    else groups.push({ section: item.section, items: [item] })
  }

  return groups
}

type NavContextType = {
  getMenu: (role: RoleCode) => NavItem[]

  sidebarCollapsed: boolean

  setSidebarCollapsed: (collapsed: boolean) => void
}

const NavContext = createContext<NavContextType | null>(null)

export const useNav = (): NavContextType => {
  const ctx = useContext(NavContext)

  if (!ctx) throw new Error("useNav must be used within a NavProvider")

  return ctx
}

const COLLAPSE_KEY = "svams.sidebarCollapsed"

const readCollapsed = (): boolean => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1"
  } catch {
    return false
  }
}

export const NavProvider = ({ children }: { children: React.ReactNode }) => {
  const [sidebarCollapsed, setCollapsedState] = useState(readCollapsed)

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setCollapsedState(collapsed)

    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0")
    } catch {
      // storage unavailable (private mode) — preference is session-only
    }
  }, [])

  const getMenu = useCallback((role: RoleCode) => getMenuForRole(role), [])

  return (
    <NavContext.Provider
      value={{ getMenu, sidebarCollapsed, setSidebarCollapsed }}
    >
      {children}
    </NavContext.Provider>
  )
}

export default NavContext
