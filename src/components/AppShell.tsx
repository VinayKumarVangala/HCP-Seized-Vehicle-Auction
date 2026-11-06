/**
 * SVAMS — AppShell Layout
 * Topbar (brand · notifications · user menu) + workflow-ordered sidebar.
 * Spec: FRONTEND_DOC §14.3.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import {
  useNav,
  groupMenu,
  isNavItemActive,
  HOME_ROUTES,
  ROLE_LABELS,
} from "../nav"
import type { NavItem } from "../nav"
import type { AccessDeniedState } from "../routes/AppRoutes"
import { apiService } from "../api/service"
import type { Notification } from "../api/types"
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Drawer,
  Spinner,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Close,
  LogOut,
  Menu,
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
            <div className="mx-4 mb-2 border-t border-police-border" />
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
              <li key={item.route}>
                <Link
                  to={`/${item.route}`}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-lg border-l-4 py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green ${
                    collapsed ? "justify-center px-0" : "px-3"
                  } ${
                    active
                      ? "border-police-gold bg-police-green text-white"
                      : "border-transparent text-police-text hover:bg-police-light"
                  }`}
                >
                  <Icon size={18} className="shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    ))}
  </nav>
)

/* ------------------------------------------------------------------ */
/* Notifications                                                      */
/* ------------------------------------------------------------------ */

const NotificationsDrawer = ({
  open,
  onClose,
  items,
  loading,
  error,
  onRetry,
  onRead,
  onReadAll,
}: {
  open: boolean
  onClose: () => void
  items: Notification[]
  loading: boolean
  error: boolean
  onRetry: () => void
  onRead: (id: string) => void
  onReadAll: () => void
}) => {
  const unread = items.filter((n) => !n.read).length
  return (
    <Drawer open={open} onClose={onClose} title="Notifications">
      {loading && items.length === 0 ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : error ? (
        <div className="space-y-3 text-center py-6">
          <p className="text-sm text-police-muted">
            Couldn't load notifications.
          </p>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-10 text-center text-sm text-police-muted">
          You're all caught up.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-police-muted">
              {unread} unread of {items.length}
            </span>
            {unread > 0 && (
              <Button variant="ghost" size="sm" onClick={onReadAll}>
                Mark all read
              </Button>
            )}
          </div>
          <ul className="space-y-2">
            {items.map((n) => (
              <li key={n.id}>
                <Button
                  variant="ghost"
                  onClick={() => onRead(n.id)}
                  className={`w-full justify-start! text-left border ${
                    n.read
                      ? "border-police-border"
                      : "border-police-green/30 bg-police-light"
                  }`}
                >
                  <span className="flex w-full flex-col gap-1">
                    <span className="flex items-center gap-2">
                      {!n.read && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-police-green"
                          aria-label="Unread"
                        />
                      )}
                      <span className="font-semibold text-police-text">
                        {n.title}
                      </span>
                    </span>
                    <span className="text-xs font-normal text-police-muted">
                      {n.message}
                    </span>
                    <span className="text-[11px] font-normal text-police-muted">
                      {new Date(n.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Drawer>
  )
}

/* ------------------------------------------------------------------ */
/* User menu                                                          */
/* ------------------------------------------------------------------ */

const UserMenu = () => {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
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
  const displayName = user.name.replace(/\s*\(.*\)$/, "")

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="gap-2 px-1.5!"
      >
        <Avatar alt={displayName} size="md" />
        <span className="hidden md:flex flex-col items-start leading-tight">
          <span className="text-sm font-medium text-police-text">
            {displayName}
          </span>
          <span className="text-[11px] font-normal text-police-muted">
            {ROLE_LABELS[user.role]}
          </span>
        </span>
        <ChevronDown size={16} className="hidden md:block text-police-muted" />
      </Button>
      {open && (
        <div
          role="menu"
          className="police-panel absolute right-0 z-40 mt-2 w-64 p-2 shadow-lg"
        >
          <div className="px-3 py-2 border-b border-police-border mb-2">
            <p className="text-sm font-semibold text-police-text truncate">
              {displayName}
            </p>
            <p className="text-xs text-police-muted">{user.employeeId}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              <Badge variant="primary">{ROLE_LABELS[user.role]}</Badge>
              {user.policeStation && (
                <Badge variant="default">{user.policeStation}</Badge>
              )}
            </div>
          </div>
          <Button
            role="menuitem"
            variant="ghost"
            onClick={() => {
              close()
              logout()
            }}
            className="w-full justify-start! gap-2 text-police-danger!"
          >
            <LogOut size={16} />
            Sign out
          </Button>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Shell                                                              */
/* ------------------------------------------------------------------ */

export const AppShell = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth()
  const { getMenu, sidebarCollapsed, setSidebarCollapsed } = useNav()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifError, setNotifError] = useState(false)

  const menu = user ? getMenu(user.role) : []
  const denied = (location.state as AccessDeniedState | null)?.accessDenied

  const closeMobile = useCallback(() => setMobileOpen(false), [])
  useEscape(mobileOpen, closeMobile)

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const loadNotifications = useCallback(async () => {
    if (!user) return
    setNotifLoading(true)
    setNotifError(false)
    try {
      const list = await apiService.getNotifications(user.role)
      setNotifications(
        [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      )
    } catch {
      setNotifError(true)
    } finally {
      setNotifLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const markRead = async (id: string) => {
    setNotifications((list) =>
      list.map((n) => (n.id === id ? { ...n, read: true } : n)),
    )
    try {
      await apiService.markNotificationRead(id)
    } catch {
      loadNotifications()
    }
  }

  const markAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id)
    setNotifications((list) => list.map((n) => ({ ...n, read: true })))
    try {
      await Promise.all(
        unreadIds.map((id) => apiService.markNotificationRead(id)),
      )
    } catch {
      loadNotifications()
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <div className="flex h-screen flex-col bg-police-light">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-md"
      >
        Skip to content
      </a>

      {/* Topbar */}
      <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-police-border bg-white px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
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
          <Link
            to={user ? HOME_ROUTES[user.role] : "/"}
            className="flex min-w-0 items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
          >
            <img
              src="/assets/logos/hyd-city-police.png"
              alt="Hyderabad City Police"
              className="h-9 w-auto"
              onError={(e) => {
                ;(e.target as HTMLImageElement).src = LOGO_FALLBACK
              }}
            />
            <span className="flex flex-col leading-tight">
              <span className="text-base font-bold text-police-green">
                SVAMS
              </span>
              <span className="hidden sm:block text-[11px] text-police-muted truncate">
                Seized Vehicle Auction Management
              </span>
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setBellOpen(true)
              loadNotifications()
            }}
            aria-label={
              unreadCount
                ? `Notifications, ${unreadCount} unread`
                : "Notifications"
            }
            className="relative px-2!"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-police-danger px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>
          <UserMenu />
          <img
            src="/assets/logos/ts-logo.jpeg"
            alt="Government of Telangana"
            className="hidden lg:block h-9 w-auto ml-2"
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Desktop sidebar */}
        <aside
          className={`hidden lg:flex shrink-0 flex-col border-r border-police-border bg-white transition-[width] duration-200 ${
            sidebarCollapsed ? "w-[72px]" : "w-64"
          }`}
        >
          <SidebarNav
            menu={menu}
            collapsed={sidebarCollapsed}
            pathname={location.pathname}
          />
          <div className="border-t border-police-border p-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              title={sidebarCollapsed ? "Expand sidebar" : undefined}
              className={`w-full gap-2 text-police-muted ${
                sidebarCollapsed ? "" : "justify-start!"
              }`}
            >
              {sidebarCollapsed ? (
                <ChevronRight size={16} />
              ) : (
                <>
                  <ChevronLeft size={16} />
                  Collapse
                </>
              )}
            </Button>
          </div>
        </aside>

        {/* Mobile drawer */}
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

        {/* Page content */}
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
                    You don't have access to <code>{denied}</code>. You've been
                    taken to your home page.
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

      <NotificationsDrawer
        open={bellOpen}
        onClose={() => setBellOpen(false)}
        items={notifications}
        loading={notifLoading}
        error={notifError}
        onRetry={loadNotifications}
        onRead={markRead}
        onReadAll={markAllRead}
      />
    </div>
  )
}
