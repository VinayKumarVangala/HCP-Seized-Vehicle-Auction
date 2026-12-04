/**
 * SVAMS — Root component and route table (v3)
 *
 *   /            public citizen portal (no login)          docs/FEATv3.md §6.0
 *   /login       staff sign-in
 *   /admin/*     Super Admin
 *   /sho/*       Station House Officer
 *   /uv/*        Police Admin (UV Cell)
 *   /rto/*       RTO Inspector
 *   /auction/*   Auction Admin and Auction Incharge
 *   /imports     bulk imports (Super Admin, Auction Admin)
 *   /orders      approval order register (Police / Auction Admin, Super Admin)
 *   /activity    activity log, /exports export builder (every role)
 *   /account/*   every signed-in role
 *
 * Staff routes need a session; role guards send other roles to their own home.
 * The API checks every permission again on the server.
 */

import type { ReactNode } from "react"

import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom"

import { AuthProvider } from "./contexts/AuthContext"

import { OrgProvider } from "./contexts/OrgContext"

import { SourceFilterProvider } from "./contexts/SourceFilterContext"

import { AppShell } from "./components/AppShell"

import { PublicLayout } from "./components/PublicLayout"

import { NavProvider } from "./nav"

import { ErrorBoundary } from "./shared/ui"

import { RequireAuth, RouteGuard } from "./routes/AppRoutes"

import type { RoleCode } from "./api/types"

import {
  LoginScreen,
  PublicHome,
  PublicHowToClaim,
  PublicVehicles,
  PublicAuctions,
  PublicTrack,
  PublicNotFound,
  SHODashboard,
  PoliceAdminDashboard,
  RTODashboard,
  AuctionInchargeDashboard,
  AuctionAdminDashboard,
  SuperAdminDashboard,
  AccountScreen,
  ChangePasswordScreen,
  UsersAccess,
  AdminStations,
  AdminSettings,
  ImportsHome,
  ImportJobScreen,
  ActivityLog,
  ApprovalOrders,
  ExportBuilder,
} from "./screens"

/** Shell is mounted once for all staff routes */

const StaffLayout = () => (
  <RequireAuth>
    <OrgProvider>
      <SourceFilterProvider>
        <NavProvider>
          <AppShell>
            <Outlet />
          </AppShell>
        </NavProvider>
      </SourceFilterProvider>
    </OrgProvider>
  </RequireAuth>
)

const PUBLIC_ROUTES: Array<{ path: string, element: ReactNode }> = [
  { path: "/", element: <PublicHome /> },

  { path: "/vehicles", element: <PublicVehicles /> },

  { path: "/auctions", element: <PublicAuctions /> },

  { path: "/track", element: <PublicTrack /> },

  { path: "/how-to-claim", element: <PublicHowToClaim /> },
]

const STAFF_ROUTES: Array<{
  path: string

  element: ReactNode

  roles?: RoleCode[]
}> = [
  // Super Admin

  { path: "/admin", element: <SuperAdminDashboard />, roles: ["SuperAdmin"] },

  { path: "/admin/users", element: <UsersAccess />, roles: ["SuperAdmin"] },

  {
    path: "/admin/stations",

    element: <AdminStations />,

    roles: ["SuperAdmin"],
  },

  {
    path: "/admin/settings",

    element: <AdminSettings />,

    roles: ["SuperAdmin"],
  },

  // Police stage

  { path: "/sho", element: <SHODashboard />, roles: ["SHO"] },

  { path: "/uv", element: <PoliceAdminDashboard />, roles: ["PoliceAdmin"] },

  // Auction stage

  { path: "/rto", element: <RTODashboard />, roles: ["RTOInspector"] },

  {
    path: "/auction",

    element: <AuctionAdminDashboard />,

    roles: ["AuctionAdmin"],
  },

  { path: "/auction/users", element: <UsersAccess />, roles: ["AuctionAdmin"] },

  {
    path: "/auction/desk",

    element: <AuctionInchargeDashboard />,

    roles: ["AuctionIncharge"],
  },

  // Shared tools (FEATv3 §7)

  {
    path: "/imports",

    element: <ImportsHome />,

    roles: ["SuperAdmin", "AuctionAdmin"],
  },

  {
    path: "/imports/:id",

    element: <ImportJobScreen />,

    roles: ["SuperAdmin", "AuctionAdmin"],
  },

  {
    path: "/orders",

    element: <ApprovalOrders />,

    roles: ["SuperAdmin", "PoliceAdmin", "AuctionAdmin"],
  },

  // Every signed-in role

  { path: "/activity", element: <ActivityLog /> },

  { path: "/exports", element: <ExportBuilder /> },

  { path: "/account", element: <AccountScreen /> },

  { path: "/account/password", element: <ChangePasswordScreen /> },
]

export const App = () => (
  <ErrorBoundary>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicLayout />}>
            {PUBLIC_ROUTES.map((r) => (
              <Route key={r.path} path={r.path} element={r.element} />
            ))}
          </Route>

          <Route path="/login" element={<LoginScreen />} />

          <Route element={<StaffLayout />}>
            {STAFF_ROUTES.map((r) => (
              <Route
                key={r.path}
                path={r.path}
                element={
                  r.roles ? (
                    <RouteGuard roles={r.roles}>{r.element}</RouteGuard>
                  ) : (
                    r.element
                  )
                }
              />
            ))}
          </Route>

          <Route element={<PublicLayout />}>
            <Route path="*" element={<PublicNotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </ErrorBoundary>
)

export default App
