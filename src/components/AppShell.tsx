/**
 * SVAMS — Staff AppShell (v3)
 * Topbar (logos · role and scope · account menu) + role-only sidebar.
 * Legacy v2 widgets (mock notifications, mock export/import, global search)
 * were removed; their real versions arrive with FEATv3 v3.2.
 */

import { useCallback, useEffect, useRef, useState } from "react"

import { Link, useLocation, useNavigate } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { useOrg } from "../contexts/OrgContext"

import {
  useSourceFilter,
  type SourceFilter,
} from "../contexts/SourceFilterContext"

import {
  useNav,
  groupMenu,
  isNavItemActive,
  HOME_ROUTES,
  ROLE_SHORT_LABELS,
} from "../nav"

import type { NavItem } from "../nav"

import type { AccessDeniedState } from "../routes/AppRoutes"

import { CHANGE_PASSWORD_ROUTE } from "../routes/AppRoutes"

import { ZONE_SCOPED_ROLES } from "../api/permissions"

import type { User as StaffUser } from "../api/types"

import {
  Alert,
  Badge,
  Button,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Close,
  Globe,
  LockIcon,
  LogOut,
  Menu,
  User,
} from "../shared/ui"

const LOGO_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23145a43'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='white' font-size='12'%3EHCP%3C/text%3E%3C/svg%3E"

const useEscape = (active: boolean, onEscape: () => void) => {
  useEffect(() => {
    if (!active) return

    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onEscape()
    }

    document.addEventListener("keydown", handler)

    return () => document.removeEventListener("keydown", handler)
  }, [active, onEscape])
}

/** Station (SHO) or zone scope shown next to the role */

export const useScopeLabel = (user: StaffUser | null): string | null => {
  const { zoneScopeLabel, loading } = useOrg()

  if (!user) return null

  if (user.role === "SHO") return user.policeStationName ?? "No station linked"

  if (ZONE_SCOPED_ROLES.includes(user.role)) {
    if (user.zoneIds.length === 0) return "City-wide"

    return loading
      ? `${user.zoneIds.length} zone(s)`
      : zoneScopeLabel(user.zoneIds)
  }

  return null
}

/* ------------------------------------------------------------------ */

/* Sidebar                                                            */

/* ------------------------------------------------------------------ */

const SidebarNav = ({
  menu,

  collapsed,

  pathname,
}: {
  menu: NavItem[]

  collapsed: boolean

  pathname: string
}) => (
  <nav aria-label="Main" className="flex-1 overflow-y-auto py-4">
    {groupMenu(menu).map((group, gi) => (
      <div key={group.section ?? `top-${gi}`} className="mb-4">
        {group.section &&
          (collapsed ? (
            <div className="flex justify-center mb-1" title={group.section}>
              <span className="inline-block text-[8px] font-bold uppercase tracking-widest text-police-muted bg-police-light rounded px-1 py-0.5 select-none">
                {group.section.slice(0, 3)}
              </span>
            </div>
          ) : (
            <p className="px-5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-police-muted">
              {group.section}
            </p>
          ))}
        <ul className="space-y-1 px-2">
          {group.items.map((item) => {
            const active = isNavItemActive(item, pathname)

            const Icon = item.icon

            return (
              <li key={item.route} className="relative group/nav">
                <Link
                  to={`/${item.route}`}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  className={`flex items-center gap-3 py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green ${
                    collapsed
                      ? "justify-center px-2 rounded-md"
                      : "border-l-4 px-3"
                  } ${
                    active
                      ? collapsed
                        ? "bg-police-green/10 text-police-dark"
                        : "border-police-green bg-police-green/10 text-police-dark font-medium"
                      : collapsed
                        ? "text-police-text hover:bg-slate-100"
                        : "border-transparent text-police-text hover:bg-slate-100"
                  }`}
                >
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
                {collapsed && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 hidden group-hover/nav:block"
                  >
                    <div className="relative bg-slate-900 text-white text-xs font-medium px-2.5 py-1.5 rounded-md whitespace-nowrap shadow-lg">
                      {item.label}
                      <span className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900" />
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    ))}
  </nav>
)

/* ------------------------------------------------------------------ */

/* User menu                                                          */

/* ------------------------------------------------------------------ */

const UserMenu = () => {
  const { user, logout } = useAuth()

  const navigate = useNavigate()

  const scope = useScopeLabel(user)

  const [open, setOpen] = useState(false)

  const [signingOut, setSigningOut] = useState(false)

  const ref = useRef<HTMLDivElement>(null)

  const close = useCallback(() => setOpen(false), [])

  useEscape(open, close)

  useEffect(() => {
    if (!open) return

    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }

    document.addEventListener("mousedown", handler)

    return () => document.removeEventListener("mousedown", handler)
  }, [open, close])

  if (!user) return null

  const initials = user.name

    .split(" ")

    .map((n) => n[0])

    .join("")

    .toUpperCase()

    .slice(0, 2)

  const go = (to: string) => {
    close()

    navigate(to)
  }

  // Leave the staff area first; otherwise the route guard sends us to /login

  // and remembers this page as the next user's return target.

  const signOut = async () => {
    setSigningOut(true)

    navigate("/", { replace: true })

    await logout()
  }

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${user.name} — account menu`}
        className="gap-1.5 px-1.5! border border-slate-200 hover:border-police-green/40 hover:bg-police-light rounded-lg"
        title={user.name}
      >
        <span className="w-8 h-8 rounded-full bg-police-green flex items-center justify-center text-white text-xs font-bold shrink-0">
          {initials}
        </span>
        <ChevronDown size={14} className="text-police-muted hidden sm:block" />
      </Button>

      {open && (
        <div
          role="menu"
          className="police-panel absolute right-0 z-40 mt-2 w-72 p-2 shadow-lg"
        >
          <div className="px-3 py-2 border-b border-police-border mb-2">
            <p className="text-sm font-semibold text-police-text truncate">
              {user.name}
            </p>
            <p className="text-xs text-police-muted">{user.employeeId}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge variant="primary">{ROLE_SHORT_LABELS[user.role]}</Badge>
              {scope && <Badge variant="default">{scope}</Badge>}
            </div>
          </div>
          <Button
            role="menuitem"
            variant="ghost"
            size="sm"
            onClick={() => go("/account")}
            className="w-full justify-start! gap-2 mb-0.5"
          >
            <User size={15} />
            My account
          </Button>
          <Button
            role="menuitem"
            variant="ghost"
            size="sm"
            onClick={() => go(CHANGE_PASSWORD_ROUTE)}
            className="w-full justify-start! gap-2 mb-0.5"
          >
            <LockIcon size={15} />
            Change password
          </Button>
          <Button
            role="menuitem"
            variant="ghost"
            size="sm"
            onClick={() => go("/")}
            className="w-full justify-start! gap-2"
          >
            <Globe size={15} />
            Public portal
          </Button>
          <div className="border-t border-police-border mt-2 pt-2">
            <Button
              role="menuitem"
              variant="ghost"
              size="sm"
              loading={signingOut}
              onClick={signOut}
              className="w-full justify-start! gap-2 text-police-danger!"
            >
              <LogOut size={15} />
              Sign out
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */

/* Shell                                                              */

/* ------------------------------------------------------------------ */

const SOURCE_OPTIONS: { value: SourceFilter, label: string, short: string }[] = [
  { value: "", label: "All stations", short: "All" },

  { value: "LawAndOrder", label: "Law & Order stations", short: "L&O" },

  { value: "Traffic", label: "Traffic stations", short: "TRF" },
]

/** Header switch: which police-station wing lists show by default */

const SourceSwitch = () => {
  const { source, setSource, available } = useSourceFilter()

  if (!available) return null

  return (
    <div
      role="group"
      aria-label="Show records from"
      className="flex items-center rounded-md border border-police-border bg-police-light p-0.5"
    >
      {SOURCE_OPTIONS.map((o) => (
        <Button
          key={o.value || "all"}
          variant={source === o.value ? "primary" : "ghost"}
          size="sm"
          aria-pressed={source === o.value}
          title={o.label}
          onClick={() => setSource(o.value)}
          className="px-2! py-1! text-xs"
        >
          {o.short}
        </Button>
      ))}
    </div>
  )
}

export const AppShell = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth()

  const { getMenu, sidebarCollapsed, setSidebarCollapsed } = useNav()

  const location = useLocation()

  const navigate = useNavigate()

  const scope = useScopeLabel(user)

  const [mobileOpen, setMobileOpen] = useState(false)

  // During a forced password change there is nowhere else to go

  const menu = user && !user.mustChangePassword ? getMenu(user.role) : []

  const denied = (location.state as AccessDeniedState | null)?.accessDenied

  const closeMobile = useCallback(() => setMobileOpen(false), [])

  useEscape(mobileOpen, closeMobile)

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  return (
    <div className="flex h-screen flex-col bg-police-light">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-md"
      >
        Skip to content
      </a>

      <header className="z-30 relative flex h-16 shrink-0 items-center border-b border-police-border bg-white px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          {menu.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className="px-2! lg:hidden"
            >
              <Menu size={20} />
            </Button>
          )}
          <Link
            to={user ? HOME_ROUTES[user.role] : "/"}
            className="flex min-w-0 items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
          >
            <img
              src="/assets/logos/ts-logo.jpeg"
              alt="Government of Telangana"
              className="hidden sm:block h-9 w-auto shrink-0"
            />
            <img
              src="/assets/logos/hyd-city-police.png"
              alt="Hyderabad City Police"
              className="h-9 w-auto shrink-0"
              onError={(e) => {
                ;(e.target as HTMLImageElement).src = LOGO_FALLBACK
              }}
            />
            <span className="flex flex-col leading-tight min-w-0">
              <span className="text-base font-bold text-police-green">
                SVAMS
              </span>
              <span className="hidden sm:block text-[11px] text-police-muted truncate max-w-[260px]">
                {user
                  ? `${ROLE_SHORT_LABELS[user.role]}${
                      scope ? ` · ${scope}` : ""
                    }`
                  : "Hyderabad City Police"}
              </span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-auto">
          {menu.length > 0 && <SourceSwitch />}
          <UserMenu />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {menu.length > 0 && (
          <aside
            className={`hidden lg:flex shrink-0 flex-col border-r border-police-border bg-white transition-[width] duration-200 ${
              sidebarCollapsed ? "w-[64px]" : "w-64"
            }`}
          >
            <SidebarNav
              menu={menu}
              collapsed={sidebarCollapsed}
              pathname={location.pathname}
            />
            <div className="border-t border-slate-200 p-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                aria-label={
                  sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
                }
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className={`w-full gap-2 text-xs text-police-muted ${
                  sidebarCollapsed ? "justify-center! px-2!" : "justify-start!"
                }`}
              >
                {sidebarCollapsed ? (
                  <ChevronRight size={18} />
                ) : (
                  <>
                    <ChevronLeft size={16} />
                    Collapse
                  </>
                )}
              </Button>
            </div>
          </aside>
        )}

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="absolute inset-0 bg-black/50"
              onClick={closeMobile}
              aria-hidden="true"
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-lg"
            >
              <div className="flex h-16 items-center justify-between border-b border-police-border px-4">
                <span className="text-sm font-semibold text-police-text">
                  Menu
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={closeMobile}
                  aria-label="Close menu"
                  className="px-2!"
                >
                  <Close size={20} />
                </Button>
              </div>
              <SidebarNav
                menu={menu}
                collapsed={false}
                pathname={location.pathname}
              />
            </aside>
          </div>
        )}

        <main
          id="main"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-4 focus:outline-none sm:p-6 lg:p-8"
        >
          <div className="mx-auto max-w-[1440px]">
            {denied && (
              <Alert type="warning" className="mb-4">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    You don&apos;t have access to <code>{denied}</code>.
                    You&apos;ve been taken to your home page.
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      navigate(location.pathname, {
                        replace: true,

                        state: null,
                      })
                    }
                    aria-label="Dismiss"
                    className="px-2!"
                  >
                    <Close size={16} />
                  </Button>
                </div>
              </Alert>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
