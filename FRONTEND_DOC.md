# SVAMS — Frontend Documentation

**Document ID:** SVAMS-FED-2026-001  
**Version:** 1.1 (adds §14 UI/UX Standardization Plan)  
**Status:** Draft  
**Date:** November 6, 2026  
**Project:** Seized Vehicle Auction Management System

---

## 1. Overview

This document describes the frontend architecture, component structure, styling system, and development practices for the SVAMS application. It serves as the technical reference for frontend developers working on this project.

The proposed UI/UX conventions — shell, navigation, dashboard layout, button placement and interaction patterns — are in **[Section 14](#14-uiux-standardization-plan)**.

---

## 2. Technology Stack

| Category | Technology | Version | Purpose |
|----------|------------|---------|---------|
| Framework | React | 19 | UI library |
| Build Tool | Vite | 8 | Dev server, bundler |
| Language | TypeScript | 5.7 | Type-safe JavaScript |
| Styling | Tailwind CSS | v4 | Utility-first CSS |
| Routing | React Router DOM | 6+ | Client-side routing |
| State Management | React Context + Hooks | — | Auth state, global state |
| HTTP Client | Fetch API (native) | — | API requests |
| Real-time | WebSocket (native) | — | Live auction, notifications |
| Formatting | oxfmt | 0.2 | Code formatter |
| Package Manager | npm / pnpm | 10+ | Dependency management |

---

## 3. Project Structure

```
src/
├── main.tsx              # React entry point
├── App.tsx               # Root component, routing, AuthProvider
├── index.css             # Tailwind v4 import, global styles, theme tokens
├── nav.tsx               # Navigation context, types, role menus
│
├── contexts/
│   └── AuthContext.tsx   # Session auth, permissions, roles
│
├── api/
│   ├── types.ts          # 200+ TypeScript interfaces
│   ├── mockStore.ts      # In-memory database (full CRUD)
│   ├── service.ts        # API service layer (mock/real swappable)
│   ├── websocket.ts      # WebSocket service with reconnect/heartbeat
│   └── notifications.ts  # Cross-role real-time notification service
│
├── components/
│   └── AppShell.tsx      # Main layout (sidebar + topbar + logos)
│   └── shared/ui/
│       ├── index.ts              # Barrel export for all UI components
│       ├── Button.tsx            # Button component
│       ├── Inputs.tsx            # Input, Select, Textarea, Checkbox, RadioGroup, Field
│       ├── DataDisplay.tsx       # Badge, Card, Table, Avatar, Alert, Tabs, Tooltip, KPICard, PageHeader, EligibilityChip, NoticeTracker
│       ├── FormComponents.tsx    # Stepper, Modal, Drawer
│       └── Icons.tsx             # SVG icon components (40+ icons)
│
├── screens/
│   ├── LoginScreen.tsx           # Login with role selection
│   ├── PSDashboard.tsx           # Police Station dashboard
│   ├── PSVehicleList.tsx         # Vehicle registry with filters
│   ├── PSNewSeizure.tsx          # 6-step seizure entry wizard
│   ├── PSVehicleDetail.tsx       # Vehicle detail with 8 tabs
│   ├── PSNoticeTracking.tsx      # 3-notice compliance tracking
│   │
│   ├── SHOApprovalQueue.tsx      # SHO seizure approval queue
│   ├── SHOReviewVehicle.tsx      # SHO vehicle review
│   │
│   ├── LegalDashboard.tsx        # Legal officer dashboard
│   │
│   ├── AuctionDashboard.tsx      # Auction Cell dashboard
│   ├── AUCEligibleVehicles.tsx   # Vehicles eligible for auction
│   ├── AUCCreateLot.tsx          # 6-step auction lot creation
│   ├── AUCLiveAuction.tsx        # Live auction operator view
│   ├── AUCSaleConfirmation.tsx   # Post-auction sale confirmation
│   │
│   ├── FinDashboard.tsx          # Finance dashboard
│   │
│   ├── AdmDashboard.tsx          # Admin dashboard
│   ├── ADMNoticeRules.tsx        # Notice rule configuration
│   ├── AdminUsers.tsx            # User management
│   │
│   ├── BIDDashboard.tsx          # Bidder dashboard
│   ├── BIDBrowse.tsx             # Public auction listing
│   ├── BIDLotDetail.tsx          # Lot detail page
│   └── BIDBiddingScreen.tsx      # Bidder bidding interface
│
├── routes/
│   └── AppRoutes.tsx             # Role-based routing with guards

├── public/
│   └── assets/logos/
│       ├── hyd-city-police.png   # Hyderabad City Police logo
│       └── ts-logo.jpeg          # Telangana State logo
│
├── .env                          # Environment configuration
├── .env.example                  # Environment template
├── vite.config.ts                # Vite configuration
└── tsconfig.json                 # TypeScript configuration
```

---

## 4. Styling System

### 4.1 Tailwind CSS v4

The project uses Tailwind CSS v4 via the `@tailwindcss/vite` plugin. Configuration is done in `src/index.css`:

```css
@import 'tailwindcss';

@theme {
  --color-police-green: #145a43;
  --color-police-gold: #d4a017;
  --color-police-light: #f0fdf4;
  /* ... additional theme tokens */
}
```

### 4.2 Theme Tokens

| Token | Value | Usage |
|-------|-------|-------|
| `--color-police-green` | `#145a43` | Primary actions, active states |
| `--color-police-gold` | `#d4a017` | Accents, highlights |
| `--color-police-light` | `#f0fdf4` | Backgrounds, subtle states |

### 4.3 Component Styling Guidelines

- Use Tailwind utility classes directly in JSX
- Avoid inline styles except for dynamic values
- Use `className` for conditional styling with template literals
- Follow the existing component patterns in `DataDisplay.tsx`

---

## 5. UI Component Library

### 5.1 Shared UI Components (`src/shared/ui/`)

#### Button
```tsx
<Button variant="primary" size="md" loading={false} disabled={false}>
  Click me
</Button>
```
Variants: `primary`, `secondary`, `accent`, `ghost`, `danger`  
Sizes: `sm`, `md`, `lg`

#### Inputs
- **Input** — Text input with label, error, helper text, left/right icons
- **Select** — Dropdown select with options
- **Textarea** — Multi-line text input
- **Checkbox** — Checkbox with label and description
- **RadioGroup** — Radio button group
- **Field** — Form field wrapper with label, error, helper text

#### Data Display
- **Badge** — Status badge with variants (default, success, warning, danger, info, primary)
- **Card** — Card with header, footer, padding options
- **Table** — Data table with columns, sorting, pagination, empty/loading states
- **Avatar** — User avatar with initials fallback
- **Alert** — Alert box with type (success, warning, danger, info)
- **Tabs** — Tab navigation
- **Tooltip** — Hover tooltip
- **KPICard** — Key performance indicator card with value and trend
- **PageHeader** — Page header with title, subtitle, breadcrumbs, actions
- **EligibilityChip** — Status chip for eligibility (eligible, ineligible, pending, under-review)
- **NoticeTracker** — Visual progress tracker for notice stages

#### Form Components
- **Form** — Dynamic form renderer from field config
- **Stepper** — Multi-step progress indicator (horizontal/vertical)
- **Modal** — Modal dialog
- **Drawer** — Side drawer panel

#### Lifecycle (`src/shared/ui/LifecycleStepper.tsx`, v3.2)
- **LifecycleStepper** — shows where a record stands in its lifecycle. Props:
  - `steps` — `{ key, label, detail? }`
  - `current` — the key of the current step
  - `stopped` — marks the current step as halted (rolled back, rejected)
  - `complete` — marks the last step as done
  - `ariaLabel`

  Layout and accessibility: horizontal from `sm:`, vertical on phones; states are announced to screen readers. First used on the import job page; the Vehicle Detail page uses it from v3.3.

#### Domain components (v3.2)
- **ApprovalOrderForm / ApprovalOrderCard / ScannedCopyButton** (`src/components/ApprovalOrder.tsx`) — record, show and edit an offline approval order with a mandatory scanned copy. Reuse them on any decision screen that needs an order, passing `defaults.linkedType` / `linkedId`.

- **Vehicle case blocks** (`src/components/VehicleCase.tsx`, v3.3) — status / stage / document labels, `CaseStatusBadge`, `caseLifecycle()` for `LifecycleStepper`, `FilePicker` (uploads with purpose `vehicle_document`; photos open the camera on phones), `PhotoThumb` (authorised image preview), `NoticePdfButton`, and the action forms: `TgpauModal`, `NoticeIssueModal`, `NoticeServiceModal`, `NoticeResponseModal`, `UnclaimedModal`, `ClaimRegisterModal`, `ClaimVerifyModal`, `ClaimHandoverModal`, `ClaimWithdrawModal`, `ClaimDecisionModal` (records the approval order, then applies it), and (v3.4) `CourtHoldModal` / `CourtHoldLiftModal`.

#### Helpers (v3.2)
- `src/shared/download.ts` — `saveBlob`, `saveCsv` (formula-injection safe, UTF-8 BOM), `formatBytes`.
- `src/shared/entityLinks.ts` — `entityLink(role, entityType, entityId)`, the role-aware edit link used by the activity log and imports.
- `src/contexts/SourceFilterContext.tsx` — `useSourceFilter()`: the header `All · L&O · TRF` switch, saved per user on the device and not shown to SHO.

#### Icons (`src/shared/ui/Icons.tsx`)
40+ SVG icon components including: SearchIcon, FilterIcon, ExportIcon, AddIcon, EditIcon, DeleteIcon, ViewIcon, ApproveIcon, RejectIcon, DownloadIcon, UploadIcon, SettingsIcon, UserIcon, MenuIcon, CloseIcon, ChevronLeftIcon, ChevronRightIcon, ChevronDownIcon, ChevronUpIcon, CheckIcon, AlertIcon, BellIcon, HelpIcon, LayoutDashboard, Car, PlusCircle, FileText, CheckCircle, Package, Activity, Users, Award, LayoutGrid, Gavel, Building2, LogOut, Globe, HelpCircle, Sun, Moon, ShieldCheck, PlusIcon, Lock, Rocket, Database, CreditCard, AlertCircle, ClockIcon, TrendingUpIcon, SaveIcon, RefreshCwIcon, FileCheckIcon, XCircleIcon, ArchiveIcon, TruckIcon, CalendarIcon, MailIcon, PhoneIcon, MapPinIcon, DollarSignIcon, ReceiptIcon, ClipboardIcon, PrinterIcon

---

## 6. State Management

### 6.1 Authentication (`src/contexts/AuthContext.tsx`)

```tsx
const { user, token, login, logout, hasPermission, isAuthenticated, loading } = useAuth();
```

**Features:**
- Session-based auth with JWT-like tokens in localStorage
- CSRF token management
- Role-based permissions (`hasPermission(role, action)`)
- Auto session refresh
- Demo login helper for development

### 6.2 API Service (`src/api/service.ts`)

```tsx
const { data, loading, error } = useVehicles(filters);
const result = await apiService.createSeizure(seizureData);
```

**Features:**
- Mock/real swappable interface via `VITE_ENABLE_MOCK_API`
- In-memory mock store (`mockStore.ts`) with full CRUD
- Type-safe responses using 200+ TypeScript interfaces
- Caching with `useQuery` hooks

### 6.3 WebSocket Service (`src/api/websocket.ts`)

```tsx
wsService.connect(token);
wsService.subscribe('auction:bid_placed', (msg) => {
  // Handle real-time bid update
});
wsService.disconnect();
```

**Features:**
- Auto-reconnect with exponential backoff (max 10 attempts)
- Heartbeat every 30 seconds
- Message queue during reconnection
- Per-channel subscriptions with filters
- Fallback polling when WebSocket unavailable

### 6.4 Notification Service (`src/api/notifications.ts`)

```tsx
notificationService.notifySeizureCreated(seizureId, regNo, 'SHO');
notificationService.notifyBidPlaced(lotId, lotNumber, amount, bidderId, 'Bidder');
```

**Features:**
- Cross-role real-time alerts
- Role-specific notification routing
- In-memory notification store
- Real-time alert display

---

## 7. Routing

### 7.1 Route Structure (`src/routes/AppRoutes.tsx`)

Routes are organized by role with guards:

| Path | Component | Roles |
|------|-----------|-------|
| `/login` | LoginScreen | All (public) |
| `/ps-dashboard` | PSDashboard | PS |
| `/ps-vehicle-list` | PSVehicleList | PS |
| `/ps-new-seizure` | PSNewSeizure | PS |
| `/ps-vehicle-detail/:id` | PSVehicleDetail | PS |
| `/ps-notice-tracking` | PSNoticeTracking | PS |
| `/sho-approval-queue` | SHOApprovalQueue | SHO |
| `/sho-review-vehicle/:id` | SHOReviewVehicle | SHO |
| `/legal-dashboard` | LegalDashboard | Legal |
| `/auc-dashboard` | AuctionDashboard | AuctionCell |
| `/auc-eligible` | AUCEligibleVehicles | AuctionCell |
| `/auc-create-lot` | AUCCreateLot | AuctionCell |
| `/auc-live-auction/:id` | AUCLiveAuction | AuctionCell |
| `/auc-sale-confirmation/:id` | AUCSaleConfirmation | AuctionCell |
| `/bid-dashboard` | BIDDashboard | Bidder |
| `/bid-browse` | BIDBrowse | Bidder |
| `/bid-lot-detail/:id` | BIDLotDetail | Bidder |
| `/bid-bidding/:id` | BIDBiddingScreen | Bidder |
| `/adm-dashboard` | AdminDashboard | Admin |
| `/adm-notice-rules` | ADMNoticeRules | Admin |
| `/adm-users` | AdminUsers | Admin |

### 7.2 Route Guards
- `requireAuth` — Redirects to login if not authenticated
- `requireRole` — Redirects to unauthorized if role doesn't match
- `roleMenus` — Defines visible navigation items per role

---

## 8. Screens Reference

### 8.1 Police Station Screens

| Screen | Route | Description |
|--------|-------|-------------|
| PSDashboard | `/ps-dashboard` | KPIs, recent seizures, quick actions |
| PSVehicleList | `/ps-vehicle-list` | Filterable registry with bulk actions |
| PSNewSeizure | `/ps-new-seizure` | 6-step wizard with VAHAN/CCTNS |
| PSVehicleDetail | `/ps-vehicle-detail/:id` | 8 tabs: Overview, Notices, Docs, etc. |
| PSNoticeTracking | `/ps-notice-tracking` | 3-notice compliance table + drawer |

### 8.2 SHO Screens

| Screen | Route | Description |
|--------|-------|-------------|
| SHOApprovalQueue | `/sho-approval-queue` | Pending seizures with approve/reject |
| SHOReviewVehicle | `/sho-review-vehicle/:id` | Vehicle review before decision |

### 8.3 Legal Screens

| Screen | Route | Description |
|--------|-------|-------------|
| LegalDashboard | `/legal-dashboard` | Cases under review, court stays, claims |

### 8.4 Auction Cell Screens

| Screen | Route | Description |
|--------|-------|-------------|
| AuctionDashboard | `/auc-dashboard` | Auction overview and metrics |
| AUCEligibleVehicles | `/auc-eligible` | Vehicles cleared for auction |
| AUCCreateLot | `/auc-create-lot` | 6-step lot creation wizard |
| AUCLiveAuction | `/auc-live-auction/:id` | Real-time operator view |
| AUCSaleConfirmation | `/auc-sale-confirmation/:id` | Post-auction payment flow |

### 8.5 Finance Screens

| Screen | Route | Description |
|--------|-------|-------------|
| FinDashboard | `/fin-dashboard` | Payments, EMD, Refunds, Reconciliation |

### 8.6 Bidder Screens

| Screen | Route | Description |
|--------|-------|-------------|
| BIDDashboard | `/bid-dashboard` | Bidder overview and active lots |
| BIDBrowse | `/bid-browse` | Public auction listing |
| BIDLotDetail | `/bid-lot-detail/:id` | Vehicle specs, inspection, terms |
| BIDBiddingScreen | `/bid-bidding/:id` | Real-time bidder interface |

### 8.7 Admin Screens

| Screen | Route | Description |
|--------|-------|-------------|
| AdminDashboard | `/adm-dashboard` | System overview and metrics |
| ADMNoticeRules | `/adm-notice-rules` | Configurable compliance rules |
| AdminUsers | `/adm-users` | Officer accounts + roles |

### 8.7a Police stage (v3.3)

| Screen | Route | Roles | Description |
|--------|-------|-------|-------------|
| SHODashboard | `/sho` | SHO | Stage tiles and work queues with counts |
| VehicleRegister | `/sho/register` | SHO | Six-step registration with duplicate check, photos and a saved draft |
| VehicleList | `/sho/vehicles`, `/uv/vehicles`, `/admin/vehicles` | SHO, Police Admin, Super Admin | Scoped vehicle register with filters |
| VehicleDetail | `/records/:id` | All staff (scoped by the API) | Lifecycle, details, documents, TGPAU, notices, claims, history; `?edit=1`, `?tab=` |
| TgpauQueue | `/sho/tgpau` | SHO | Vehicles waiting for a TGPAU result |
| NoticeBoard | `/sho/notices` | SHO | Notice stage with next step, PDF and service recording |
| UnclaimedQueue | `/sho/unclaimed` | SHO | Ready to recommend and recommended vehicles |
| ClaimsScreen | `/sho/claims`, `/uv/claims` | SHO, Police Admin | Claims with verify / decide / hand over / withdraw |

### 8.7b UV Cell — Police Admin (v3.4)

| Screen | Route | Roles | Description |
|--------|-------|-------|-------------|
| PoliceAdminDashboard | `/uv` | Police Admin | KPI strip with TRF / L&O split, work tiles, station × stage heatmap (cells open `/uv/vehicles?stationId=&group=`) |
| BatchList | `/uv/batches` | Police Admin | Proclamation batches with stage filter (`?status=`) |
| BatchNew | `/uv/batches/new` | Police Admin | Creates a draft and opens it |
| BatchDetail | `/uv/batches/:id` | Police Admin | Stage stepper; two-pane builder while draft; sheet preview / download, submit, reopen, CP order, publication, portal listing, hand-off |
| ClaimPeriodMonitor | `/uv/claim-period` | Police Admin | Running claim periods as timelines, batches to publish, recent hand-offs, portal listing |
| CourtHolds | `/uv/court-holds`, `/sho/court-holds` | Police Admin, SHO | Holds with status filter; Police Admin lifts |

All in `src/screens/UVCell.tsx`; `BATCH_STATUS` and `BatchStatusBadge` are exported for reuse.

### 8.7c Auction stage (v3.5)

| Screen | Route | Roles | Description |
|--------|-------|-------|-------------|
| RtoDashboard | `/rto` | RTO Inspector | Inspection counts and batches waiting |
| RtoBatchList | `/rto/batches`, `/auction/rto-batches` | RTO Inspector, Auction Admin | RTO batches with stage filter |
| RtoBatchNew | `/auction/rto-batches/new` | Auction Admin | Creates a draft batch |
| RtoBatchScreen | `/rto/batches/:id`, `/auction/rto-batches/:id` | RTO Inspector, Auction Admin | Admin: two-pane builder, letter, forward. Inspector: inspection cards (R / S / ← →) and prefilled CSV imports |
| MyInspections | `/rto/inspections` | RTO Inspector | Classifications recorded by the inspector |
| AuctionAdminDashboard | `/auction` | Auction Admin | Work tiles, vehicles-by-stage funnel (opens `/auction/vehicles?status=`), events, inspector progress |
| AuctionInchargeDashboard | `/auction/desk` | Auction Incharge | Work tiles, events, funnel |
| AuctionInboxScreen | `/auction/inbox` | Auction Admin | Incharge requests, proposals awaiting the CP order, auction-stage re-claims |
| ProposalList / ProposalNew / ProposalScreen | `/auction/proposals[/new\|/:id]` | Auction Admin | Picker with reserve prices, inline reserve edit, reports, submit / reopen, CP order |
| EventList / EventNew / EventScreen | `/auction/events[/new\|/:id]` | Auction Admin, Auction Incharge (no create) | Event details, lot picker, schedule, catalogue, close; per-lot result, payment, verify, handover, requests; results CSV |
| LotQueues | `/auction/lots?view=` | Auction Admin, Auction Incharge | Awaiting results, payment due, to verify, to hand over, unsold |
| ScrapDisposals | `/auction/scrap` | Auction Admin (read), Auction Incharge | To dispose / disposed; record and correct |
| AuctionRequests | `/auction/requests` | Auction Admin, Auction Incharge | Requests with status filter; decide / cancel |
| VehicleList, ClaimsScreen, CourtHolds | `/auction/vehicles`, `/auction/claims`, `/auction/court-holds` | Auction Admin, Auction Incharge | Reused police-stage screens, scoped by the API |

RTO screens are in `src/screens/AuctionRto.tsx`, the rest in `src/screens/AuctionSales.tsx`. Shared pieces are in `src/components/AuctionStage.tsx`: status maps and `StatusChip`, `useLoad` / `useSave`, `inr`, `AuctionVehicleCell`, `DownloadButton`, `LotResultModal`, `PaymentModal`, `HandoverModal`, `RequestModal`, `DecideRequestModal`, `ScrapDisposalModal` and `AuctionHistoryPanel` (the vehicle page's Auction tab). `FilePicker` takes a `purpose` (`auction_document` for certificates and receipts). `ImportTypeCard` (exported from `Imports.tsx`) takes `prefill` for prefilled templates.

### 8.7d Citizen portal (v3.6)

| Screen | Route | Roles | Description |
|--------|-------|-------|-------------|
| PublicHome | `/` | Public | Search, entry cards, claim steps |
| PublicVehicles | `/vehicles?q=&stationId=&type=&colour=&make=&source=&page=` | Public | Listed vehicles; masked plates; exact registration or chassis last 5 reveals one vehicle |
| PublicVehicle | `/vehicles/:publicRef` | Public | Photos with identification mark, details, claim deadline or auction lot, station, share (native / WhatsApp / copy) |
| PublicAuctions | `/auctions` | Public | Scheduled events with a published catalogue and their lots |
| PublicReclaim | `/reclaim/:publicRef` | Public | Details + CAPTCHA → one-time code → confirmation (request ID, station, visit-by date, documents) |
| PublicTrack | `/track?request=` | Public | Request ID + mobile + code → timeline |
| PublicHowToClaim | `/how-to-claim` | Public | Documents (from settings), where to go, safety |
| CitizenRequests | `/sho/citizen-requests`, `/uv/citizen-requests`, `/auction/citizen-requests`, `/admin/citizen-requests` | SHO, Police Admin, Auction Incharge, Auction Admin, Super Admin | Online reclaim requests: detail, register claim (prefilled), close as invalid |

Portal pages are in `src/screens/PublicPortal.tsx` and call only `publicApi` (`src/api/service.ts`), which never sends the staff token. Text comes from `src/components/PublicI18n.tsx` (`PublicLangProvider`, `useT()`; English and Telugu; add a key to `DICT` with both languages). `PublicLayout` wraps every public route in the provider and holds the language toggle. `CitizenRequests.tsx` also exports `OpenRequestsBanner` (vehicle page). `ClaimRegisterModal` accepts `publicRequestId`, `claimType` and `claimDescription` to register from a request.

### 8.8 Shared staff tools (v3.2)

| Screen | Route | Roles | Description |
|--------|-------|-------|-------------|
| ImportsHome | `/imports` | Super Admin, SHO, Auction Admin, Auction Incharge, RTO Inspector | Import types with template download and CSV upload; import history |
| ImportJobScreen | `/imports/:id` | Super Admin, SHO, Auction Admin, Auction Incharge, RTO Inspector | Review, fix rows (Save & next), import, roll back; links to created records |
| ActivityLog | `/activity` | All staff | Scoped activity with filters, before/after detail and edit links |
| ApprovalOrders | `/orders` | Police Admin, Auction Admin, Super Admin (read) | Approval order register; `?open=<id>` deep link |
| ExportBuilder | `/exports` | All staff | Report, columns, filters, preview; CSV / XLSX / PDF download |

---

## 9. Development Guidelines

### 9.1 Code Style
- TypeScript strict mode enabled
- Use `oxfmt` for formatting (`npm run format`)
- Functional components with hooks
- No class components
- Type exports separate from value exports

### 9.2 Component Structure
```tsx
interface Props {
  // Required props
  // Optional props with defaults
}

export const ComponentName = ({ prop1, prop2 = 'default' }: Props) => {
  // Hooks
  // Event handlers
  // Render
};
```

### 9.3 API Usage
```tsx
import { apiService } from '../api/service';

// Fetch data
const vehicles = await apiService.getVehicles({ search: 'TS09' });

// Create data
const seizure = await apiService.createSeizure(seizureData);

// Use hooks
const { data, loading, error } = useVehicles(filters);
```

### 9.4 Real-time Usage
```tsx
import { wsService } from '../api/websocket';
import { notificationService } from '../api/notifications';

// Connect
wsService.connect(token);

// Subscribe
wsService.subscribe('auction:bid_placed', (msg) => {
  const bid = msg.payload as Bid;
  // Update UI
});

// Notify
notificationService.notifySeizureCreated(seizureId, regNo, 'SHO');
```

### 9.5 Adding New Screens
1. Create `src/screens/NewScreen.tsx`
2. Add the route to `PROTECTED_ROUTES` in `src/App.tsx` with its `roles`
3. If it is a top-level list/home screen, add it to `NAV_ITEMS` in `src/nav.tsx` (detail `:id` screens are not menu items — see §14.4)
4. Import UI components from `src/shared/ui` (not the legacy `src/components/ui.tsx`)
5. Follow the matching page template in §14.5

---

## 10. Environment Configuration

### Required Variables (`.env`)

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_APP_URL` | Frontend URL | `http://localhost:8443` |
| `VITE_API_URL` | Backend API URL | `http://localhost:3001/api` |
| `VITE_WS_URL` | WebSocket URL | `ws://localhost:3001` |
| `VITE_AUTH_COOKIE_NAME` | Session cookie name | `svams_session` |
| `VITE_SESSION_TIMEOUT` | Session timeout (ms) | `3600000` |
| `VITE_ENABLE_MOCK_API` | Use mock API | `true` |
| `VITE_ENABLE_WEBSOCKETS` | Enable WebSocket | `true` |
| `VITE_MOCK_DELAY_MS` | Simulated latency | `300` |

### External Integration Placeholders
- `VITE_VAHAN_API_URL`, `VITE_VAHAN_API_KEY`
- `VITE_CCTNS_API_URL`, `VITE_CCTNS_API_KEY`
- `VITE_PAYMENT_GATEWAY_URL`, `VITE_PAYMENT_MERCHANT_ID`
- `VITE_SMS_API_URL`, `VITE_SMS_API_KEY`
- `VITE_EMAIL_API_URL`, `VITE_EMAIL_API_KEY`
- `VITE_DOC_STORAGE_URL`, `VITE_DOC_STORAGE_ACCESS_KEY`
- `VITE_ESIGN_API_URL`, `VITE_ESIGN_API_KEY`

---

## 11. Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `dev` | `vite` | Start development server on port 8443 |
| `build` | `vite build` | Build for production |
| `preview` | `vite preview` | Preview production build |
| `format` | `oxfmt` | Format code |

---

## 12. Demo Credentials

v3 has no mock login. Development (`SEED_DEMO=true`) and production sign-in accounts are listed in `SETUP.md` §4.

---

## 13. Appendix

### 13.1 Icon Naming Conventions
- Components exported as `PascalCase` + `Icon` suffix (e.g., `SearchIcon`)
- Some icons have alias exports without `Icon` suffix (e.g., `Search`, `Filter`)
- All icons accept `size` and `className` props

### 13.2 Theme Colors
- Police Green: `#145a43` — Primary actions, active states
- Police Gold: `#d4a017` — Accents, highlights
- Police Light: `#f0fdf4` — Backgrounds, subtle states

### 13.3 Logos
- `public/assets/logos/hyd-city-police.png` — Hyderabad City Police (top-left)
- `public/assets/logos/ts-logo.jpeg` — Telangana State (top-right)

---

## 14. UI/UX Standardization Plan

> **Status:** Proposed (v1.1) — not yet implemented.
> **Goal:** Every role sees the same shell, the same page skeleton, the same button positions and the same interaction patterns, so that an officer who learns one screen has learned all of them.

### 14.1 Audit — what is inconsistent today

Findings from a review of `src/components/AppShell.tsx`, `src/nav.tsx`, `src/App.tsx` and every file in `src/screens/`.

#### A. Shell and navigation

| # | Problem | Where | User impact |
|---|---------|-------|-------------|
| A1 | Menu items are sorted **alphabetically**, not by workflow | `nav.tsx` `getMenuForRole`, duplicated in `AppShell.tsx` | PS sees *Dashboard → New Seizure → Notice Tracking → Vehicle Detail → Vehicle List*; Auction Cell sees *Auction Dashboard → Create Lot → Eligible Vehicles…* — the dashboard is not always first and the order does not follow the work |
| A2 | **Detail routes are in the sidebar** (*Vehicle Detail*, *Review Vehicle*, *Live Auction*, *Sale Confirmation*, *Lot Detail*, *Bidding*) | `nav.tsx` NAV_ITEMS | These routes need an `:id`; clicking them from the menu lands on `/ps-vehicle-detail` (no id) which matches no route and redirects to login |
| A3 | Menu list is **defined twice** (`nav.tsx` and a "mirror" copy in `AppShell.tsx`) | both files | Two sources of truth; they will drift |
| A4 | Dashboard labels differ per role: "Dashboard", "Auction Dashboard", "Bidder Dashboard", "Legal Dashboard"… | `nav.tsx` | Same concept, different words |
| A5 | Logo + "SVAMS" rendered **twice** on desktop (sidebar header *and* topbar) | `AppShell.tsx` | Wasted space, visual noise |
| A6 | Two different mobile toggles (☰ in sidebar, ‹ in topbar); no overlay/backdrop; drawer does not close after a link is tapped | `AppShell.tsx` | Mobile nav is confusing and covers content |
| A7 | Topbar search box has **no handler**; Bell and User icons are **not clickable**; no unread badge | `AppShell.tsx` header | Controls that look interactive but do nothing |
| A8 | User identity and Sign Out sit **inside the scrolling nav list**; name is shown again in the topbar | `AppShell.tsx` | Sign Out moves around as the menu length changes |
| A9 | `NavProvider` + `AppShell` are created **inside each route element** | `App.tsx` | Shell remounts on every navigation: sidebar state, scroll and any shell state reset |
| A10 | Wrong-role access redirects to `/login` instead of the user's home or a 403 page | `routes/AppRoutes.tsx` `RouteGuard` | Logged-in user appears to be logged out |
| A11 | No breadcrumbs or Back on detail screens; `PageHeader.breadcrumbs` exists but is unused | all detail screens | Users rely on browser Back |

#### B. Dashboards

| # | Problem | Where |
|---|---------|-------|
| B1 | Six dashboards, six layouts: PS has KPIs + 3 equal cards; Auction/Finance/Admin/Bidder have KPIs + one table; Legal has 3 KPIs; SHO has **no dashboard** (lands on a table) | `*Dashboard.tsx`, `SHOApprovalQueue.tsx` |
| B2 | Primary action placement varies: PS puts *New Seizure* in the header **and** repeats it in Quick Actions; Bidder puts *Browse Auctions* **below the table** with `onClick={() => {}}`; others have none | `PSDashboard.tsx`, `BIDDashboard.tsx:76` |
| B3 | KPI cards are not clickable — a "Pending Notices: 6" card does not take you to those notices | `KPICard` |
| B4 | Hard-coded/fake trend numbers (`trend={12}`) and `trend={0}` shown as data | PS, Fin, Adm dashboards |
| B5 | KPI grid jumps `1 → 4` columns at `md` (cramped on tablets); PS uses `md:2 lg:4` | all dashboards |
| B6 | Card titles are ad-hoc `<h3 className="text-sm font-bold …">` instead of `Card header` | 8 screens |
| B7 | No "what needs my attention" section — the most important thing for each role (pending approvals, notices due, lots closing) is not surfaced first | all dashboards |

#### C. Buttons and interactions

| # | Problem | Where |
|---|---------|-------|
| C1 | Native `alert()` used for success/error (8 places) and `prompt()` for the SHO rejection reason | `ADMNoticeRules:68`, `AUCCreateLot:53`, `AUCLiveAuction:79`, `AUCSaleConfirmation:46`, `BIDBiddingScreen:35`, `PSNewSeizure:59`, `PSNoticeTracking:112`, `PSVehicleDetail:101`, `SHOApprovalQueue` |
| C2 | Approve executes **immediately** with no confirmation; Reject uses a browser prompt | `SHOApprovalQueue.tsx` |
| C3 | Row actions vary: "Track" (ghost), "Approve/Reject" (primary/danger), "Add to lot" / "View" (primary sm) — primary buttons repeated on every row compete with the page's primary action | Notice Tracking, SHO, Eligible, Browse |
| C4 | Rows are not clickable; no way to open a vehicle/lot from a list | all tables |
| C5 | Filters need an explicit **Apply** button and the list starts empty until clicked | `PSVehicleList.tsx` |
| C6 | Button label styles differ: "+ Register Vehicle" (text plus sign) vs "New Seizure" vs "Record New Seizure" for the same action | PS screens |
| C7 | Wizard Back/Next placement differs between `PSNewSeizure` and `AUCCreateLot`; a ghost button with `onClick={() => {}}` | `PSNewSeizure.tsx:203` |
| C8 | Login uses a raw `<select>` / `<input>` instead of shared `Select`/`Input` | `LoginScreen.tsx` |

#### D. Feedback states

| # | Problem |
|---|---------|
| D1 | Loading is a centred "Loading…" text panel (5 different wordings); the whole page disappears while loading |
| D2 | Empty state is sometimes an `Alert` **above** an empty table (SHO), sometimes nothing |
| D3 | Errors are swallowed (`catch { // fallback }`) or shown with `alert()`; `PSNoticeTracking` has no loading or error state at all |

---

### 14.2 Design principles

1. **One shell, one skeleton.** Every screen = `PageHeader` → (optional filter bar) → content cards. No screen invents its own layout.
2. **Workflow order, not alphabet.** Navigation follows the case lifecycle: *Seize → Approve → Legal → Auction → Pay*.
3. **Attention first.** Each dashboard opens with "what needs me now" before metrics.
4. **One primary action per page**, always at the **top-right of the page header**. Everything else is secondary/ghost.
5. **Lists open details.** Clicking a row opens the record; row buttons are reserved for quick, frequent actions.
6. **Never use browser dialogs.** Confirmation = `Modal`; feedback = `Toast`; input = form inside `Modal`/`Drawer`.
7. **Every async view has four states:** loading (skeleton), empty, error (with Retry), data.
8. **Same word for the same thing.** One label per action across all roles (see 14.6).

---

### 14.3 Application shell

#### Layout (desktop ≥ 1024px)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [HCP logo] SVAMS          [ 🔍 Search vehicles, seizures, lots…  ⌘K ]   🔔3  [RK ▾] [TS logo] │  ← Topbar 64px, sticky
├───────────────┬──────────────────────────────────────────────────────────┤
│ ▣ Home        │  Home / Vehicles / TS09AB1234             ← breadcrumbs  │
│               │  ┌────────────────────────────────────────────────────┐  │
│ WORK          │  │ Page Title                       [Secondary] [Primary]│
│ ▢ Vehicles    │  │ One-line subtitle                                  │  │
│ ▢ New Seizure │  └────────────────────────────────────────────────────┘  │
│ ▢ Notices  ②  │                                                          │
│               │   page content (max-width 1440px, centered)              │
│ REPORTS       │                                                          │
│ ▢ …           │                                                          │
│               │                                                          │
│───────────────│                                                          │
│ « Collapse    │                                                          │
└───────────────┴──────────────────────────────────────────────────────────┘
  Sidebar 256px (72px collapsed, icons only + tooltips)
```

#### Shell rules

| Area | Specification |
|------|---------------|
| **Topbar — left** | HCP logo + "SVAMS" (the only place the brand appears). On `< lg` a single ☰ button precedes it. |
| **Topbar — centre** | Global search (`md+`), opens a results popover grouped by *Vehicles / Seizures / Lots*; `/` or `Ctrl+K` focuses it. On mobile, a 🔍 icon opens a full-width search sheet. |
| **Topbar — right** | 🔔 Notification bell with unread count → opens a `Drawer` (right) listing notifications, "Mark all read". Then the **user menu** (avatar + name + role chip ▾): *Profile*, *Help*, *Sign out*. TS logo last, `lg+` only. |
| **Sidebar** | Navigation only — no user info, no Sign Out. Grouped sections (14.4). Active item: green background + 3px gold left bar. Count badges on queue items (e.g., *Approvals ⑤*). Collapse toggle pinned at the bottom (desktop); preference kept in `localStorage`. |
| **Mobile (< 1024px)** | Sidebar becomes an off-canvas drawer with a dimmed backdrop; closes on link tap, backdrop tap or `Esc`. One toggle only (☰ in topbar). |
| **Content** | `main` padding `p-4 sm:p-6 lg:p-8`; inner wrapper `mx-auto max-w-[1440px]`. |
| **Mounting** | Render `NavProvider` + `AppShell` **once** in a layout route (`<Route element={<ProtectedLayout/>}>` with `<Outlet/>`) instead of per route. |
| **Access denied** | Wrong role → redirect to the user's **home route** with a toast "You don't have access to that page", not to `/login`. |

---

### 14.4 Navigation per role

Rules: Home is always first and always called **Home**; items follow the workflow; detail pages (`:id` routes) are **never** in the sidebar — they are reached from lists and shown in breadcrumbs. One `NAV_ITEMS` source in `nav.tsx` with an explicit `order` and `section`; remove the copy in `AppShell.tsx` and the alphabetical sort.

| Role | Sidebar (top → bottom) | Home route | Detail pages reached from… |
|------|------------------------|-----------|----------------------------|
| **PS** | Home · **Work:** Vehicles, New Seizure, Notices | `/ps-dashboard` | Vehicles row → *Vehicle Detail* |
| **SHO** | Home · **Work:** Approvals ⑤ | `/sho-dashboard` *(new)* | Approvals row → *Review Vehicle* |
| **Legal** | Home · **Work:** Legal Cases, Court Stays | `/legal-dashboard` | Case row → *Vehicle Detail* (read-only) |
| **Auction Cell** | Home · **Work:** Eligible Vehicles, Lots, Create Lot · **Live:** Live Auctions ● | `/auc-dashboard` | Lots row → *Live Auction* / *Sale Confirmation* (by lot status) |
| **Finance** | Home · **Work:** Payments, EMD & Refunds, Reconciliation | `/fin-dashboard` | Payment row → payment drawer |
| **Admin** | Home · **Settings:** Users, Notice Rules | `/adm-dashboard` | User row → edit drawer |
| **Bidder** | Home · **Auctions:** Browse Auctions, My Bids | `/bid-dashboard` | Lot card → *Lot Detail* → *Place Bid* |

New list routes implied above (*Lots*, *Payments*, *My Bids*, *SHO dashboard*) start as filtered views of existing data; until built, omit them rather than showing broken links.

**Breadcrumb format:** `Home / <List> / <Record id>` — e.g., `Home / Vehicles / TS09AB1234`, `Home / Lots / LOT-2026-001 / Live`.

---

### 14.5 Standard page templates

#### T1 — Dashboard (all roles)

```
┌ PageHeader ─────────────────────────────────────────────────────────────┐
│ Good morning, Ravi                                   [+ New Seizure]     │
│ Banjara Hills PS · Thu 6 Nov                                             │
└─────────────────────────────────────────────────────────────────────────┘
┌ Attention strip (only if items exist) ──────────────────────────────────┐
│ ⚠ 3 notices overdue  ·  2 seizures returned by SHO          [Review →]   │
└─────────────────────────────────────────────────────────────────────────┘
┌ KPI ─────┐┌ KPI ─────┐┌ KPI ─────┐┌ KPI ─────┐   ← 4 max, clickable,
│ 128      ││ 6        ││ 14       ││ 2        │     each links to its
│ Seizures ││ Notices  ││ Approved ││ Stays    │     filtered list
└──────────┘└──────────┘└──────────┘└──────────┘
┌ My work queue (2/3 width) ─────────────────┐┌ Side panel (1/3) ─────────┐
│ Table: 5–8 rows needing this user's action  ││ Quick links (secondary)   │
│ row click → record                          ││ Recent activity / alerts  │
│                          [View all →]       ││                           │
└─────────────────────────────────────────────┘└───────────────────────────┘
```

- Grid: KPIs `grid-cols-2 lg:grid-cols-4 gap-4`; body `grid-cols-1 lg:grid-cols-3 gap-6` with queue `lg:col-span-2`.
- Remove fake trends; show a trend only when the API returns one.
- The PS "Status Guide" card moves to a `Tooltip`/help popover on status badges.

| Role | Header primary action | Attention strip | KPIs (→ link) | Work queue |
|------|----------------------|-----------------|---------------|-----------|
| PS | + New Seizure | Overdue notices, returned seizures | Total seizures, Notices pending, Approved, Court stays | Seizures needing PS action |
| SHO | — | Approvals waiting > 48 h | Pending, Approved today, Returned, Avg. turnaround | Approval queue (top 8) |
| Legal | — | New court stays | Under review, Court stays, Cleared, Claims | Cases awaiting legal decision |
| Auction | + Create Lot | Lots closing in < 1 h, unconfirmed sales | Live lots, Scheduled, Closed (30 d), Highest bid | Lots by status |
| Finance | — | Payments overdue | Revenue, EMD held, Pending payments, Refunds due | Payments awaiting reconciliation |
| Admin | + Add User | Failed jobs / locked accounts | Users, Active seizures, Live lots, Pending notices | Recent system activity |
| Bidder | Browse Auctions | Outbid on a lot, payment due | Live lots, My active bids, Wallet, EMD | My bids (winning/outbid) |

#### T2 — List screen

```
PageHeader: Title + count ("Vehicles · 128")                [Export] [+ Primary]
Filter bar (Card): [Search……………] [Type ▾] [Status ▾] [Date ▾]   Clear filters
Table: sortable headers · clickable rows · status Badge · ⋯ row menu (right-most)
Footer: "Showing 1–20 of 128"                         ‹ 1 2 3 … ›
```
- Filters apply **as you type/select** (search debounced 300 ms); no Apply button. Active filters reflected in the URL query string so the view can be shared/bookmarked.
- Data loads on mount (no empty first view).
- Row action rule: at most **one** visible quick action (ghost/secondary `sm`) + a `⋯` overflow menu. No primary buttons inside rows.

#### T3 — Detail screen

```
Breadcrumbs:  Home / Vehicles / TS09AB1234
PageHeader:   TS09AB1234  [Status badge]                [Secondary] [Primary]
              Maruti Swift Dzire · Seized 12 Oct 2026
Tabs:         Overview | Notices | Documents | Legal | Auction | History
Content:      2/3 main + 1/3 sticky summary card (key facts, next step)
```
- Workflow actions (Submit to SHO, Approve, Mark cleared) live in the header right, not at the bottom of a tab.

#### T4 — Wizard (New Seizure, Create Lot)

```
PageHeader:  New Seizure                                     [Save draft]
Stepper (horizontal ≥ md, "Step 2 of 6 · Owner" text on mobile)
Card:        step fields (2-column grid on md+)
Sticky footer:  [← Back]                         [Cancel]   [Next →]
                                    (last step:)  [Cancel]   [Submit for approval]
```
- Back on the left, forward actions on the right, footer sticky to the viewport bottom.
- Validate per step; errors inline under fields; focus moves to the first invalid field.
- Leaving with unsaved data → confirm `Modal`.
- Final step shows a read-only review summary before Submit.

#### T5 — Live screens (Live Auction, Place Bid)

- Countdown and current H1 bid are the **largest elements on the page**, top-left; bid feed on the right updates in place (new rows highlight for 2 s).
- The bid input + **Place Bid** button stay visible without scrolling (sticky on mobile).
- Connection indicator in the header: ● Live / ○ Reconnecting.

---

### 14.6 Button and action rules

#### Placement

| Context | Position | Variant |
|---------|----------|---------|
| Page's main action | `PageHeader` top-right, right-most | `primary` (max **one** per page) |
| Other page actions (Export, Print) | Left of the primary, in the header | `secondary` / `ghost` |
| Form / modal footer | Right-aligned: `[Cancel] [Confirm]` — confirm right-most | Cancel `ghost`, Confirm `primary` or `danger` |
| Wizard footer | Back far-left; Cancel + Next/Submit right | see T4 |
| Table rows | Last column, right-aligned | `ghost sm` + `⋯` menu |
| Destructive | Never the default focus; always behind a confirm Modal | `danger` |

On mobile (`< sm`) header actions collapse: primary stays as a full-width button under the title; secondary actions move into a `⋯` menu.

#### Labels (verb + object, sentence case, no "+" typed into the text — use the `AddIcon`)

| Action | Label | Replaces |
|--------|-------|----------|
| Create seizure | **New seizure** | "New Seizure", "Record New Seizure", "+ Register Vehicle" |
| Create lot | **Create lot** | — |
| Send to SHO | **Submit for approval** | "Submit" |
| SHO decisions | **Approve** / **Return** (with reason) | "Approve" / "Reject" via `prompt()` |
| Open a record | row click (no button) | "View", "Track" |
| Bidding | **Place bid** | — |

#### Interaction patterns

| Need | Use | Never |
|------|-----|-------|
| Success / info after an action | `Toast` (bottom-right, auto-dismiss 4 s, `aria-live="polite"`) | `alert()` |
| Confirm an irreversible action | `Modal` with a summary of what will happen | instant action, `confirm()` |
| Collect a reason / short input | `Modal` with `Textarea`, required validation | `prompt()` |
| Inspect a record without leaving the list | `Drawer` (right, 480px) | new page for small records |
| Edit a full record | Detail page or wizard | — |
| Async button | `Button loading` (disabled + spinner) | double-submits |

---

### 14.7 Feedback states

| State | Component | Rule |
|-------|-----------|------|
| Loading | `Skeleton` (new) — KPI, table-row and card variants | Keep `PageHeader` rendered; skeleton only the data region. Replaces every "Loading…" panel. |
| Empty | `EmptyState` (new): icon, one sentence, optional action | Rendered **inside** the table/card, not as an Alert above it. E.g., "No seizures waiting for approval." |
| Error | `ErrorState` (new) with **Retry** button | No silent `catch {}`. Mutations show an error Toast. |
| Partial / stale | Inline `Alert type="warning"` at top of the card | e.g., "Live updates paused — reconnecting…" |

---

### 14.8 Visual formatting standards

| Element | Standard |
|---------|----------|
| Page title | `text-2xl font-semibold` (PageHeader) |
| Card title | `Card header` prop → `text-base font-semibold` + optional right-side link ("View all →"). Remove ad-hoc `<h3>`s. |
| Section spacing | `space-y-6` between page blocks; `gap-4` inside grids |
| KPI grid | `grid-cols-2 lg:grid-cols-4` |
| Two-pane content | `grid-cols-1 lg:grid-cols-3`, main `lg:col-span-2` |
| Forms | `grid-cols-1 md:grid-cols-2 gap-4`; full-width for textareas/uploads |
| Money | Always `₹` + Indian grouping via one `formatINR()` helper (₹3,80,000) |
| Dates | One `formatDate()` helper: `12 Oct 2026`; times `10:30 AM` |
| Status | One `StatusBadge` mapping every status enum → colour + human label (no `status.replace(/_/g," ")` in screens) |
| Badges | Soft style (`bg-*-50 text-*-700 border`) to match `EligibilityChip`, instead of solid white-on-colour |
| Touch targets | ≥ 40px height for all interactive elements on mobile |
| Focus | Visible `focus-visible:ring-2 ring-police-green` on every control, incl. sidebar links and table rows |

---

### 14.9 Accessibility and keyboard

- Landmarks: `header`, `nav[aria-label="Main"]`, `main`; "Skip to content" link as the first focusable element.
- Active nav item `aria-current="page"`; collapsed sidebar items have tooltips + `aria-label`.
- Clickable rows are focusable (`tabIndex=0`) and open on `Enter`.
- Modal/Drawer trap focus, close on `Esc`, return focus to the trigger.
- Shortcuts: `/` or `Ctrl+K` search, `g h` Home, `Esc` close overlay.
- Colour is never the only status signal — badges always include text.

---

### 14.10 Component work required (`src/shared/ui/`)

| Component | Change |
|-----------|--------|
| `KPICard` | Add `to?: string` (renders as a link) and make `trend` optional/hidden when undefined |
| `Card` | Add `title`, `action` props for a standard header row |
| `Table` | Add `onRowClick`, `rowKey`, built-in `loading` (skeleton rows), `emptyState`, `error` props |
| `PageHeader` | Render `breadcrumbs` from an array `[{label, to}]`; add `count` and mobile action collapse |
| `Toast` + `useToast()` | **New** — global provider in `App.tsx` |
| `ConfirmModal` | **New** — wraps `Modal` with title, body, confirm variant, optional required reason field |
| `Skeleton`, `EmptyState`, `ErrorState` | **New** |
| `StatusBadge` | **New** — single status→label/colour map |
| `DropdownMenu` | **New** — for user menu and row `⋯` menus |
| `FilterBar` | **New** — search + selects + "Clear filters", syncs to URL |
| `WizardFooter` | **New** — sticky Back / Cancel / Next / Submit |
| `formatINR`, `formatDate` | **New** utilities (`src/shared/format.ts`) |

---

### 14.11 Rollout plan

| Phase | Scope | Files | Done when |
|-------|-------|-------|-----------|
| **1. Shell & navigation** | Layout route, single nav source with workflow order + sections, remove detail routes from menu, topbar user menu + bell drawer, mobile drawer with backdrop, 403 → home redirect | `App.tsx`, `nav.tsx`, `AppShell.tsx`, `routes/AppRoutes.tsx` | Every role's menu matches 14.4; no menu link leads to login |
| **2. Feedback primitives** | Toast, ConfirmModal, Skeleton, EmptyState, ErrorState, StatusBadge, formatters | `src/shared/ui/*`, `src/shared/format.ts` | `grep "alert(\|prompt(\|confirm("` in `src/` returns nothing |
| **3. Dashboards** | Apply T1 to all 7 roles; add SHO dashboard; clickable KPIs; remove fake trends | `*Dashboard.tsx`, new `SHODashboard.tsx` | All dashboards share the T1 grid and header-action rule |
| **4. Lists & details** | T2/T3: live filters, row click, breadcrumbs, row action rule | `PSVehicleList`, `PSNoticeTracking`, `SHOApprovalQueue`, `AUCEligibleVehicles`, `BIDBrowse`, `PSVehicleDetail`, `BIDLotDetail` | Every list opens its record by row click |
| **5. Wizards & live** | T4 sticky footer, draft/unsaved guard; T5 layout for live screens | `PSNewSeizure`, `AUCCreateLot`, `AUCLiveAuction`, `BIDBiddingScreen` | Back/Next positions identical in both wizards |
| **6. Polish** | Login with shared inputs, keyboard shortcuts, a11y pass, mobile QA at 375 / 768 / 1280 px | `LoginScreen`, all | Checklist 14.12 passes |

Each phase must pass `npx tsc --noEmit`, `npm run build` and `npm run format` (see CLAUDE.md).

### 14.12 Acceptance checklist (per screen)

- [ ] Uses `PageHeader`; at most one `primary` button, located top-right
- [ ] Detail screens show breadcrumbs
- [ ] Loading = skeleton, empty = `EmptyState`, error = `ErrorState` with Retry
- [ ] No `alert` / `prompt` / `confirm`; destructive actions confirmed via Modal
- [ ] Table rows clickable where a record exists; ≤ 1 visible row action
- [ ] Money via `formatINR`, dates via `formatDate`, statuses via `StatusBadge`
- [ ] Works at 375px with no horizontal page scroll; touch targets ≥ 40px
- [ ] Keyboard reachable with visible focus
