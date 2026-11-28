/**
 * SVAMS — Navigation
 * Single source of truth for role menus and home routes (RBAC-002).
 * Menus follow the case workflow, not the alphabet (FRONTEND_DOC §14.4).
 * Detail screens (`:id` routes) are never menu items; they highlight their
 * parent list via `matches`.
 */

import { createContext, useContext, useState, useCallback } from "react"
import type { RoleCode } from "./api/types"
import {
  Car,
  Calendar,
  FileText,
  LayoutDashboard,
  Package,
  Search,
  Settings,
  Users,
  Bell,
  Gavel,
  CreditCard,
  AlertCircle,
  Sliders,
  Star,
  Activity,
  ClipboardIcon as Clipboard,
  type IconComponent,
} from "./shared/ui"

export interface NavItem {
  label: string
  /** Route path without leading slash */
  route: string
  icon: IconComponent
  /** Group heading in the sidebar; items without a section render at the top */
  section?: string
  /** Extra route prefixes that should mark this item active (detail screens) */
  matches?: string[]
}

/** Landing route for each role after login, on "/" and on access denied */
export const HOME_ROUTES: Record<RoleCode, string> = {
  PS: "/ps-dashboard",
  SHO: "/sho-approval-queue",
  Legal: "/legal-dashboard",
  AuctionCell: "/auc-dashboard",
  Finance: "/fin-dashboard",
  Admin: "/adm-dashboard",
  Bidder: "/bid-dashboard",
  CommitteeMember: "/dcp-approval-queue",
  DCP: "/dcp-approval-queue",
  RTOInspector: "/rto-inspection-register",
}

/** Display names for role codes */
export const ROLE_LABELS: Record<RoleCode, string> = {
  PS: "Police Station",
  SHO: "SHO",
  Legal: "Legal",
  AuctionCell: "Auction Cell",
  Finance: "Finance",
  Admin: "Admin",
  Bidder: "Bidder",
  CommitteeMember: "Committee Member",
  DCP: "DCP",
  RTOInspector: "RTO Inspector",
}

const home = (route: string, matches?: string[]): NavItem => ({
  label: "Home",
  route,
  icon: LayoutDashboard,
  matches,
})

/** Ordered menus per role — order here is the order shown */
const ROLE_MENUS: Record<RoleCode, NavItem[]> = {
  PS: [
    home("ps-dashboard"),
    {
      label: "Vehicles",
      route: "ps-vehicle-list",
      icon: Car,
      section: "Work",
      matches: ["ps-vehicle-detail"],
    },
    {
      label: "New Seizure",
      route: "ps-new-seizure",
      icon: FileText,
      section: "Work",
    },
    {
      label: "Notices",
      route: "ps-notice-tracking",
      icon: Calendar,
      section: "Work",
    },
    {
      label: "Unclaimed Register",
      route: "ps-unclaimed-register",
      icon: Star,
      section: "Work",
    },
    {
      label: "Claim Register",
      route: "claim-register",
      icon: Clipboard,
      section: "Work",
    },
    {
      label: "Activity Log",
      route: "ps-activity-log",
      icon: Activity,
      section: "Work",
    },
  ],
  SHO: [
    {
      label: "Approvals",
      route: "sho-approval-queue",
      icon: Bell,
      section: "Work",
      matches: ["sho-review-vehicle"],
    },
    {
      label: "Unclaimed Register",
      route: "ps-unclaimed-register",
      icon: Star,
      section: "Work",
    },
    {
      label: "Claim Register",
      route: "claim-register",
      icon: Clipboard,
      section: "Work",
    },
    {
      label: "Proclamations",
      route: "auc-proclamation",
      icon: Gavel,
      section: "Work",
    },
  ],
  Legal: [
    home("legal-dashboard"),
    {
      label: "Unclaimed Register",
      route: "ps-unclaimed-register",
      icon: Star,
      section: "Work",
    },
    {
      label: "Claim Register",
      route: "claim-register",
      icon: Clipboard,
      section: "Work",
    },
    {
      label: "Proclamations",
      route: "auc-proclamation",
      icon: Gavel,
      section: "Work",
    },
    {
      label: "Court Stay Register",
      route: "legal-court-stays",
      icon: Gavel,
      section: "Work",
    },
  ],
  AuctionCell: [
    home("auc-dashboard", ["auc-live-auction", "auc-sale-confirmation"]),
    {
      label: "Proclamations",
      route: "auc-proclamation",
      icon: Gavel,
      section: "Work",
    },
    {
      label: "RTO Forwarding",
      route: "rto-forwarding",
      icon: Car,
      section: "Work",
    },
    {
      label: "RTO Inspections",
      route: "rto-inspection-register",
      icon: Search,
      section: "Work",
    },
    {
      label: "Eligible Vehicles",
      route: "auc-eligible",
      icon: Car,
      section: "Work",
    },
    {
      label: "Auction Proposals",
      route: "auc-proposals",
      icon: FileText,
      section: "Work",
    },
    {
      label: "Create Lot",
      route: "auc-create-lot",
      icon: Package,
      section: "Work",
    },
    {
      label: "Payment Defaults",
      route: "fin-payment-defaults",
      icon: AlertCircle,
      section: "Work",
    },
  ],
  Finance: [
    home("fin-dashboard"),
    {
      label: "Sale Register",
      route: "fin-sale-register",
      icon: FileText,
      section: "Work",
    },
    {
      label: "EMD Refunds",
      route: "fin-emd-refunds",
      icon: CreditCard,
      section: "Work",
    },
    {
      label: "Payment Defaults",
      route: "fin-payment-defaults",
      icon: AlertCircle,
      section: "Work",
    },
  ],
  Admin: [
    home("adm-dashboard"),
    { label: "Users", route: "adm-users", icon: Users, section: "Settings" },
    {
      label: "Notice Rules",
      route: "adm-notice-rules",
      icon: Settings,
      section: "Settings",
    },
    {
      label: "Auction Parameters",
      route: "adm-auction-parameters",
      icon: Sliders,
      section: "Settings",
    },
    {
      label: "Auction Proposals",
      route: "auc-proposals",
      icon: FileText,
      section: "Oversight",
    },
    {
      label: "Court Stays",
      route: "legal-court-stays",
      icon: Gavel,
      section: "Oversight",
    },
    {
      label: "EMD Refunds",
      route: "fin-emd-refunds",
      icon: CreditCard,
      section: "Oversight",
    },
    {
      label: "Payment Defaults",
      route: "fin-payment-defaults",
      icon: AlertCircle,
      section: "Oversight",
    },
    {
      label: "Sale Register",
      route: "fin-sale-register",
      icon: FileText,
      section: "Oversight",
    },
  ],
  Bidder: [
    home("bid-dashboard"),
    {
      label: "Browse Auctions",
      route: "bid-browse",
      icon: Search,
      section: "Auctions",
      matches: ["bid-lot-detail", "bid-bidding"],
    },
    {
      label: "My Watchlist",
      route: "bid-browse",
      icon: Star,
      section: "Auctions",
    },
  ],
  CommitteeMember: [
    {
      label: "Review Queue",
      route: "dcp-approval-queue",
      icon: Clipboard,
      section: "Work",
    },
    {
      label: "Unclaimed Register",
      route: "ps-unclaimed-register",
      icon: Star,
      section: "Work",
    },
    {
      label: "Proclamations",
      route: "auc-proclamation",
      icon: Gavel,
      section: "Work",
    },
    {
      label: "Claim Register",
      route: "claim-register",
      icon: Clipboard,
      section: "Work",
    },
    {
      label: "Auction Proposals",
      route: "auc-proposals",
      icon: FileText,
      section: "Oversight",
    },
  ],
  DCP: [
    {
      label: "Approval Queue",
      route: "dcp-approval-queue",
      icon: Clipboard,
      section: "Work",
    },
    {
      label: "Unclaimed Register",
      route: "ps-unclaimed-register",
      icon: Star,
      section: "Oversight",
    },
    {
      label: "Proclamations",
      route: "auc-proclamation",
      icon: Gavel,
      section: "Oversight",
    },
    {
      label: "Claim Register",
      route: "claim-register",
      icon: Clipboard,
      section: "Oversight",
    },
    {
      label: "Auction Proposals",
      route: "auc-proposals",
      icon: FileText,
      section: "Oversight",
    },
    {
      label: "Court Stays",
      route: "legal-court-stays",
      icon: Gavel,
      section: "Financial",
    },
    {
      label: "EMD Refunds",
      route: "fin-emd-refunds",
      icon: CreditCard,
      section: "Financial",
    },
    {
      label: "Payment Defaults",
      route: "fin-payment-defaults",
      icon: AlertCircle,
      section: "Financial",
    },
    {
      label: "Sale Register",
      route: "fin-sale-register",
      icon: FileText,
      section: "Financial",
    },
  ],
  RTOInspector: [
    {
      label: "Inspection Register",
      route: "rto-inspection-register",
      icon: Search,
      section: "Work",
    },
  ],
}

export const getMenuForRole = (role: RoleCode): NavItem[] =>
  ROLE_MENUS[role] ?? []

/** True when `pathname` is this item's route or one of its detail routes */
export const isNavItemActive = (item: NavItem, pathname: string): boolean => {
  const first = pathname.split("/").filter(Boolean)[0] ?? ""
  return first === item.route || (item.matches ?? []).includes(first)
}

/** Group a menu into ordered sections, preserving item order */
export const groupMenu = (items: NavItem[]): {
  section?: string
  items: NavItem[]
}[] => {
  const groups: { section?: string; items: NavItem[] }[] = []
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
