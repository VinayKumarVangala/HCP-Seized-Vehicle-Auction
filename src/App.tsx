/**
 * SVAMS — Root component and route table (v3)
 *
 *   /            public citizen portal (no login)          docs/FEATv3.md §6.0
 *   /login       staff sign-in
 *   /admin/*     Super Admin
 *   /sho/*       Station House Officer
 *   /uv/*        Police Admin (UV Cell)
 *   /rto/*       Auction Inspector
 *   /auction/*   Auction Admin and Auction Incharge
 *   /imports     bulk imports (Super Admin, SHO, Auction Admin, Auction Incharge, Auction Inspector)
 *   /records/:id shared vehicle detail (every role, scoped by the API)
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
import { CitizenRequests } from "./screens/CitizenRequests"

import { NavProvider } from "./nav"

import { ErrorBoundary } from "./shared/ui"

import { RequireAuth, RouteGuard } from "./routes/AppRoutes"

import type { RoleCode } from "./api/types"

import {
  LoginScreen,
  PublicHome,
  PublicHowToClaim,
  PublicVehicles,
  PublicVehicle,
  PublicReclaim,
  PublicAuctions,
  PublicTrack,
  PublicNotFound,
  SHODashboard,
  PoliceAdminDashboard,
  BatchList,
  BatchNew,
  BatchDetail,
  ClaimPeriodMonitor,
  CourtHolds,
  RtoDashboard,
  RtoBatchList,
  RtoBatchNew,
  RtoBatchScreen,
  MyInspections,
  AuctionInchargeDashboard,
  AuctionAdminDashboard,
  ProposalList,
  ProposalNew,
  ProposalScreen,
  EventList,
  EventNew,
  EventScreen,
  LotQueues,
  ScrapDisposals,
  Valuations,
  AuctionRequests,
  AuctionInboxScreen,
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
  VehicleList,
  VehicleRegister,
  VehicleDetail,
  TgpauQueue,
  NoticeBoard,
  UnclaimedQueue,
  ClaimsScreen,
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

  { path: "/vehicles/:publicRef", element: <PublicVehicle /> },

  { path: "/reclaim/:publicRef", element: <PublicReclaim /> },

  { path: "/auctions", element: <PublicAuctions /> },

  { path: "/track", element: <PublicTrack /> },

  { path: "/how-to-claim", element: <PublicHowToClaim /> },
]

const AUCTION: RoleCode[] = ["AuctionAdmin", "AuctionIncharge"]

const IMPORTERS: RoleCode[] = [
  "SuperAdmin",
  "AuctionAdmin",
  "AuctionIncharge",
  "RTOInspector",
  "SHO",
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
    path: "/admin/citizen-requests",

    element: <CitizenRequests />,

    roles: ["SuperAdmin"],
  },

  {
    path: "/admin/settings",

    element: <AdminSettings />,

    roles: ["SuperAdmin"],
  },

  // Police stage

  { path: "/sho", element: <SHODashboard />, roles: ["SHO"] },

  { path: "/sho/vehicles", element: <VehicleList />, roles: ["SHO"] },

  { path: "/sho/register", element: <VehicleRegister />, roles: ["SHO"] },

  { path: "/sho/tgpau", element: <TgpauQueue />, roles: ["SHO"] },

  { path: "/sho/notices", element: <NoticeBoard />, roles: ["SHO"] },

  { path: "/sho/unclaimed", element: <UnclaimedQueue />, roles: ["SHO"] },

  { path: "/sho/claims", element: <ClaimsScreen />, roles: ["SHO"] },

  {
    path: "/sho/citizen-requests",

    element: <CitizenRequests />,

    roles: ["SHO"],
  },

  { path: "/uv/vehicles", element: <VehicleList />, roles: ["PoliceAdmin"] },

  { path: "/uv/claims", element: <ClaimsScreen />, roles: ["PoliceAdmin"] },

  {
    path: "/uv/citizen-requests",

    element: <CitizenRequests />,

    roles: ["PoliceAdmin"],
  },

  { path: "/uv/batches", element: <BatchList />, roles: ["PoliceAdmin"] },

  { path: "/uv/batches/new", element: <BatchNew />, roles: ["PoliceAdmin"] },

  { path: "/uv/batches/:id", element: <BatchDetail />, roles: ["PoliceAdmin"] },

  {
    path: "/uv/claim-period",

    element: <ClaimPeriodMonitor />,

    roles: ["PoliceAdmin"],
  },

  { path: "/uv/court-holds", element: <CourtHolds />, roles: ["PoliceAdmin"] },

  { path: "/sho/court-holds", element: <CourtHolds />, roles: ["SHO"] },

  { path: "/admin/vehicles", element: <VehicleList />, roles: ["SuperAdmin"] },

  // Shared vehicle detail; the API limits which vehicles each role can open

  { path: "/records/:id", element: <VehicleDetail /> },

  { path: "/uv", element: <PoliceAdminDashboard />, roles: ["PoliceAdmin"] },

  // Auction stage (v3.5)

  { path: "/rto", element: <RtoDashboard />, roles: ["RTOInspector"] },

  { path: "/rto/batches", element: <RtoBatchList />, roles: ["RTOInspector"] },

  {
    path: "/rto/batches/:id",
    element: <RtoBatchScreen />,
    roles: ["RTOInspector"],
  },

  {
    path: "/rto/inspections",
    element: <MyInspections />,
    roles: ["RTOInspector"],
  },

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

  {
    path: "/auction/inbox",
    element: <AuctionInboxScreen />,
    roles: ["AuctionAdmin"],
  },

  {
    path: "/auction/rto-batches",
    element: <RtoBatchList />,
    roles: ["AuctionAdmin"],
  },

  {
    path: "/auction/rto-batches/new",
    element: <RtoBatchNew />,
    roles: ["AuctionAdmin"],
  },

  {
    path: "/auction/rto-batches/:id",
    element: <RtoBatchScreen />,
    roles: ["AuctionAdmin"],
  },

  {
    path: "/auction/proposals",
    element: <ProposalList />,
    roles: ["AuctionAdmin"],
  },

  {
    path: "/auction/proposals/new",
    element: <ProposalNew />,
    roles: ["AuctionAdmin"],
  },

  {
    path: "/auction/proposals/:id",
    element: <ProposalScreen />,
    roles: ["AuctionAdmin"],
  },

  { path: "/auction/events", element: <EventList />, roles: AUCTION },

  {
    path: "/auction/events/new",
    element: <EventNew />,
    roles: ["AuctionAdmin"],
  },

  { path: "/auction/events/:id", element: <EventScreen />, roles: AUCTION },

  { path: "/auction/lots", element: <LotQueues />, roles: AUCTION },

  { path: "/auction/scrap", element: <ScrapDisposals />, roles: AUCTION },

  { path: "/auction/valuations", element: <Valuations />, roles: AUCTION },

  { path: "/auction/requests", element: <AuctionRequests />, roles: AUCTION },

  { path: "/auction/vehicles", element: <VehicleList />, roles: AUCTION },

  { path: "/auction/claims", element: <ClaimsScreen />, roles: AUCTION },

  {
    path: "/auction/citizen-requests",

    element: <CitizenRequests />,

    roles: AUCTION,
  },

  { path: "/auction/court-holds", element: <CourtHolds />, roles: AUCTION },

  // Shared tools (FEATv3 §7)

  {
    path: "/imports",

    element: <ImportsHome />,

    roles: IMPORTERS,
  },

  {
    path: "/imports/:id",

    element: <ImportJobScreen />,

    roles: IMPORTERS,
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
