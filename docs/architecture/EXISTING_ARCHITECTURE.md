# EXISTING ARCHITECTURE
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Phase 00 Deliverable — Current Architecture Description  
**Assessment Date:** 2026-11-28

---

## 1. Overview

The current application is a **frontend-only single-page application (SPA)**.

There is no backend server, no database and no persistent storage.  
All application state lives in the browser's JavaScript heap and is lost on page reload.

---

## 2. Technology Stack

```
React 19 (concurrent)
TypeScript 5.7
Vite 6.x (dev server port 8443)
React Router DOM 6.x
Tailwind CSS v4 (CSS @layer; no config file)
Lucide React (icons)
qrcode.react (QR code in print memo)
```

---

## 3. Data Flow Architecture

```
User Interaction
      |
      v
React Component (src/screens/*.tsx)
      |
      v
API Service Façade (src/api/service.ts)
      |
      v
Mock Store (src/api/mockStore.ts)
      |
      v
In-Memory JavaScript Objects
      |
      v
React Component State (useState / useEffect)
      |
      v
Rendered UI
```

There is no HTTP request at any point in this flow.

The `service.ts` façade is the correct abstraction boundary — when a backend is introduced, only `service.ts` needs to change. Screen components call `apiService.getVehicles()` etc. and do not know whether the response comes from memory or a real server.

---

## 4. Authentication Flow

```
LoginScreen (src/screens/LoginScreen.tsx)
      |
      v
apiService.login({ employeeId, password })
      |
      v
mockStore: find user where employeeId matches, any password accepted
      |
      v
AuthContext.setUser(user)   (src/contexts/AuthContext.tsx)
      |
      v
HOME_ROUTES[user.role]  (src/nav.tsx)
```

No token is issued. No session persists across page reload.  
Password is never validated — any string is accepted for any user.

---

## 5. Authorization Flow

```
React Router <Route path="/some-screen" element={...} />
      |
      v
RouteGuard (src/routes/AppRoutes.tsx)
      |
      v
useAuth().user.role check against allowed roles[]
      |
      v
Render screen OR redirect to home
```

This is the **only** authorization check in the application.  
There is no data-level authorization. All mock data is visible to all roles.

---

## 6. Component Architecture

### Shared UI Library (`src/shared/ui/`)

| Component | File | Description |
|---|---|---|
| Button | Button.tsx | Primary/ghost/danger/outline variants; loading state; size variants |
| Input, Select, Textarea | FormComponents.tsx | Controlled form inputs with label and error |
| Modal | FormComponents.tsx | Overlay dialog with close/backdrop |
| Table | DataDisplay.tsx | Generic typed table with sort, pagination, onRowClick |
| Badge, Card, Alert, Tabs | DataDisplay.tsx | Display components |
| KPICard, PageHeader | DataDisplay.tsx | Dashboard components |
| Spinner, EligibilityChip | DataDisplay.tsx | Status indicators |
| NoticeTracker | DataDisplay.tsx | Visual notice stage indicator |
| Icons | Icons.tsx | Lucide re-exports and aliases |
| ErrorBoundary | ErrorBoundary.tsx | React error boundary |

All components are exported from `src/shared/ui/index.ts`.

### Screen Components (`src/screens/`)

Each screen is a single React component file.  
Screens import from `../shared/ui`, `../api/service`, `../contexts/AuthContext`.  
No screen imports from another screen.

### App Shell (`src/components/AppShell.tsx`)

Provides the full application layout:
- Left sidebar with role-based nav items
- Top header with search, print, new seizure, notifications
- Main content area with `<Outlet />`
- Export drawer (CSV export for some entities)

### Navigation (`src/nav.tsx`)

```typescript
HOME_ROUTES: Record<RoleCode, string>   // per-role home route
NAV_ITEMS: NavItem[]                     // all nav items with roles[] filter
groupMenu(items): { section, items }[]  // groups nav items by section
```

---

## 7. Mock Store Architecture (`src/api/mockStore.ts`)

The mock store holds in-memory arrays for every entity:

```typescript
let users: User[]
let seizures: Seizure[]
let vehicles: Vehicle[]
let notices: Notice[]
let auctionLots: AuctionLot[]
let bids: Bid[]
let documents: Document[]
let courtStays: CourtStay[]
let emdRefunds: EMDRefund[]
let saleConfirmations: SaleConfirmation[]
let activityLog: ActivityLogEntry[]
// ... + notifications, noticeRules, systemConfig
```

Each collection is initialized with realistic seed data (20+ vehicles, seizures, notices, lots).

CRUD operations are plain JavaScript array mutations.  
There is no indexing, no query optimization and no referential integrity enforcement.

---

## 8. Routing Architecture (`src/App.tsx`)

```
BrowserRouter
  └── Routes
        ├── Public routes (no auth required)
        │     └── /login → LoginScreen
        │
        ├── ProtectedLayout (RequireAuth → NavProvider → AppShell → Outlet)
        │     └── All application screens (PROTECTED_ROUTES array)
        │
        ├── ProtectedPrintLayout (RequireAuth → Outlet, no AppShell)
        │     └── /ps-print-memo/:id → PSPrintMemo [PS only]
        │
        ├── / → DefaultRoute (redirects to role home or /login)
        └── * → DefaultRoute
```

---

## 9. What Must Change for Production

| Current | Required |
|---|---|
| `src/api/mockStore.ts` (in-memory) | PostgreSQL database with migrations |
| `src/api/service.ts` (mock calls) | Real HTTP calls to backend API |
| Mock authentication | JWT + bcrypt auth service |
| Frontend-only RouteGuard | Backend authorization middleware |
| Mock file "uploads" | Object storage (S3-compatible) |
| Browser `window.print()` | Server-side PDF generation |
| In-memory notifications | WebSocket/SSE with real message queue |
| No background jobs | Scheduled tasks for deadline monitoring |

---

## 10. What to Keep Unchanged

| Item | Reason |
|---|---|
| `src/shared/ui/` component library | High quality; reusable; consistent design |
| Screen-level component structure | Good separation of concerns |
| `src/api/service.ts` façade interface | Correct abstraction; just re-implement calls |
| Auth flow (UI) | LoginScreen and AuthContext UI patterns are good |
| App routing structure | ProtectedLayout and ProtectedPrintLayout are correct |
| AppShell navigation | Extend with new nav items; do not restructure |
| Tailwind design system | Police-green brand; CSS tokens; responsive |
| Print layout pattern (`PSPrintMemo`) | Template for all future formal documents |

---

**End of Existing Architecture Document**
