/**
 * SVAMS — Root Component
 * Routing + AuthProvider + AppShell layout wrapper.
 */

import { useState, useEffect } from "react"

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom"

import { AuthProvider, useAuth } from "./contexts/AuthContext"

import { AppShell } from "./components/AppShell"

import { NavProvider, HOME_ROUTES } from "./nav"

import { ErrorBoundary } from "./shared/ui"

import { LoginScreen } from "./screens/LoginScreen"

import {
  PSDashboard,
  PSVehicleList,
  PSNewSeizure,
  PSVehicleDetail,
  PSNoticeTracking,
  PSActivityLog,
  PSPrintMemo,
  SHOApprovalQueue,
  SHOReviewVehicle,
  LegalDashboard,
  AuctionDashboard,
  AUCEligibleVehicles,
  AUCCreateLot,
  AUCLiveAuction,
  AUCSaleConfirmation,
  FinDashboard,
  AdmDashboard,
  ADMNoticeRules,
  AdminUsers,
  BIDDashboard,
  BIDBrowse,
  BIDLotDetail,
  BIDBiddingScreen,
  ClaimRegister,
  DCPApprovalQueue,
  PSUnclaimedRegister,
  AUCProclamationMgmt,
  CourtStayRegister,
  FinEMDRefundQueue,
  FinPaymentDefaults,
  AdmAuctionParameters,
  RTOForwarding,
  RTOInspectionRegister,
  AUCAuctionProposal,
  FinSaleRegister,
} from "./screens"

import { RouteGuard, RequireAuth } from "./routes/AppRoutes"

import type { RoleCode } from "./api/types"

/** "/" and unknown paths: signed-in users go to their home, others to login */

const DefaultRoute = () => {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) return null

  return (
    <Navigate
      to={isAuthenticated && user ? HOME_ROUTES[user.role] : "/login"}
      replace
    />
  )
}

/** Shell is mounted once for all protected routes (FRONTEND_DOC §14.3) */

const ProtectedLayout = () => (
  <RequireAuth>
    <NavProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </NavProvider>
  </RequireAuth>
)

/** Print routes — auth required but no AppShell (R-023) */
const ProtectedPrintLayout = () => (
  <RequireAuth>
    <Outlet />
  </RequireAuth>
)

// Public routes — no auth required

const PUBLIC_ROUTES: Array<{
  path: string

  element: React.ReactNode
}> = [{ path: "/login", element: <LoginScreen /> }]

// Protected routes — auth + role required

const PROTECTED_ROUTES: Array<{
  path: string

  element: React.ReactNode

  roles?: RoleCode[]
}> = [
  { path: "/ps-dashboard", element: <PSDashboard />, roles: ["PS"] },

  { path: "/ps-vehicle-list", element: <PSVehicleList />, roles: ["PS"] },

  { path: "/ps-new-seizure", element: <PSNewSeizure />, roles: ["PS"] },

  {
    path: "/ps-vehicle-detail/:id",

    element: <PSVehicleDetail />,

    roles: ["PS"],
  },

  { path: "/ps-notice-tracking", element: <PSNoticeTracking />, roles: ["PS"] },

  { path: "/ps-activity-log", element: <PSActivityLog />, roles: ["PS"] },

  {
    path: "/sho-approval-queue",

    element: <SHOApprovalQueue />,

    roles: ["SHO"],
  },

  {
    path: "/sho-review-vehicle/:id",

    element: <SHOReviewVehicle />,

    roles: ["SHO"],
  },

  { path: "/legal-dashboard", element: <LegalDashboard />, roles: ["Legal"] },

  {
    path: "/auc-dashboard",

    element: <AuctionDashboard />,

    roles: ["AuctionCell"],
  },

  {
    path: "/auc-eligible",

    element: <AUCEligibleVehicles />,

    roles: ["AuctionCell"],
  },

  {
    path: "/auc-create-lot",

    element: <AUCCreateLot />,

    roles: ["AuctionCell"],
  },

  {
    path: "/auc-live-auction/:id",

    element: <AUCLiveAuction />,

    roles: ["AuctionCell"],
  },

  {
    path: "/auc-sale-confirmation/:id",

    element: <AUCSaleConfirmation />,

    roles: ["AuctionCell", "Finance", "Admin"],
  },

  { path: "/fin-dashboard", element: <FinDashboard />, roles: ["Finance"] },

  { path: "/adm-dashboard", element: <AdmDashboard />, roles: ["Admin"] },

  { path: "/adm-notice-rules", element: <ADMNoticeRules />, roles: ["Admin"] },

  { path: "/adm-users", element: <AdminUsers />, roles: ["Admin"] },

  { path: "/bid-dashboard", element: <BIDDashboard />, roles: ["Bidder"] },

  { path: "/bid-browse", element: <BIDBrowse />, roles: ["Bidder"] },

  { path: "/bid-lot-detail/:id", element: <BIDLotDetail />, roles: ["Bidder"] },

  {
    path: "/bid-bidding/:id",

    element: <BIDBiddingScreen />,

    roles: ["Bidder"],
  },

  {
    path: "/claim-register",
    element: <ClaimRegister />,
    roles: ["PS", "SHO", "Legal", "Admin"],
  },

  {
    path: "/dcp-approval-queue",
    element: <DCPApprovalQueue />,
    roles: ["DCP", "CommitteeMember"],
  },

  {
    path: "/ps-unclaimed-register",
    element: <PSUnclaimedRegister />,
    roles: ["PS", "SHO", "Legal", "CommitteeMember", "DCP", "Admin"],
  },

  {
    path: "/auc-proclamation",
    element: <AUCProclamationMgmt />,
    roles: ["AuctionCell", "Legal", "SHO", "CommitteeMember", "DCP", "Admin"],
  },

  {
    path: "/legal-court-stays",
    element: <CourtStayRegister />,
    roles: ["Legal", "DCP", "Admin"],
  },

  {
    path: "/fin-emd-refunds",
    element: <FinEMDRefundQueue />,
    roles: ["Finance", "DCP", "Admin"],
  },

  {
    path: "/fin-payment-defaults",
    element: <FinPaymentDefaults />,
    roles: ["Finance", "AuctionCell", "DCP", "Admin"],
  },

  {
    path: "/adm-auction-parameters",
    element: <AdmAuctionParameters />,
    roles: ["Admin"],
  },

  {
    path: "/rto-forwarding",
    element: <RTOForwarding />,
    roles: ["AuctionCell", "SHO", "Admin"],
  },

  {
    path: "/rto-inspection-register",
    element: <RTOInspectionRegister />,
    roles: ["RTOInspector", "AuctionCell", "SHO", "Admin"],
  },

  {
    path: "/auc-proposals",
    element: <AUCAuctionProposal />,
    roles: ["AuctionCell", "Admin", "DCP", "CommitteeMember"],
  },

  {
    path: "/fin-sale-register",
    element: <FinSaleRegister />,
    roles: ["Finance", "DCP", "Admin"],
  },
]

export const App = () => {
  const [mounted, setMounted] = useState(false)

  // Mount after first render to avoid SSR/hydration issues

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public routes */}
            {PUBLIC_ROUTES.map((r) => (
              <Route key={r.path} path={r.path} element={r.element} />
            ))}
            {/* Protected routes — one shared layout */}
            <Route element={<ProtectedLayout />}>
              {PROTECTED_ROUTES.map((r) => (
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
            {/* Print routes — auth required, no AppShell (R-023) */}
            <Route element={<ProtectedPrintLayout />}>
              <Route
                path="/ps-print-memo/:id"
                element={
                  <RouteGuard roles={["PS"]}>
                    <PSPrintMemo />
                  </RouteGuard>
                }
              />
            </Route>
            <Route path="/" element={<DefaultRoute />} />
            <Route path="*" element={<DefaultRoute />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App
