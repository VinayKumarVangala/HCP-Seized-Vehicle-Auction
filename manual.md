# SVAMS — Operations & Technical Manual

**Document ID:** SVAMS-MAN-2026-001  
**Version:** 1.0  
**Date:** November 7, 2026  
**Project:** Seized Vehicle Auction Management System (SVAMS)  
**Owner:** Telangana Police — IT Division  
**Applies To:** All operators, officers, developers, and administrators

---

## 1. System Overview

### 1.1 Vision
SVAMS is a multi-role, real-time web application that digitizes the complete lifecycle of seized vehicle management for Telangana Police — from initial seizure entry through notice compliance, legal clearance, auction lot creation, live bidding, to sale confirmation and payment reconciliation. The system replaces manual paper-based processes with a secure, auditable, and transparent digital platform.

### 1.2 Core Workflow
Seizure → Notices → Legal Clearance → Auction Lot Creation → Live Bidding → Sale Confirmation → Payment Reconciliation

### 1.3 Non-Goals (v1)
- Physical vehicle inspection scheduling
- Integration with state-level e-courts (planned for v2)
- Mobile native applications (web-responsive only)
- Cryptocurrency payments

---

## 2. Data Flow Architecture

### 2.1 High-Level Data Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER (React 19)                          │
│  AuthContext → AppRouter → RoleGuard → AppShell → Screen Components     │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      API SERVICE LAYER (src/api/service.ts)             │
│  Mock-first (VITE_ENABLE_MOCK_API=true) → Swappable to real backend     │
│  All component API calls route through this service; no direct fetch    │
└─────────────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
┌──────────────────┐ ┌──────────────┐ ┌─────────────────┐
│  mockStore.ts    │ │ websocket.ts │ │ notifications.ts│
│  (In-memory DB)  │ │ (Real-time)  │ │ (Cross-role alert)│
└──────────────────┘ └──────────────┘ └─────────────────┘
```

### 2.2 Data Flow by Domain

#### 2.2.1 Seizure Entry Data Flow
1. PS Officer logs in → AuthContext validates session
2. Navigates to `/ps-new-seizure` → Stepper renders Step 1 (Vehicle Details)
3. User enters vehicle details → Form state stored in React component state
4. On "Next" → Progresses to Step 2 (Seizure Details)
5. On "Submit" → `apiService.createSeizure()` → `mockStore.createSeizure()`
6. `notificationService.notifySeizureCreated()` → SHO notified via WebSocket
7. Seizure status = `pending_approval`, appears in SHO Approval Queue

#### 2.2.2 Notice Compliance Data Flow
1. PS Officer records notices → `apiService.createNotice()` per notice type
2. Three notice types: Registered Post, Speed Post, Newspaper
3. `complianceNoticeCount` incremented on each recorded notice
4. When count ≥ 3 → Vehicle eligible for auction (`eligibleForAuction = true`)
5. Notice delivery status tracked: pending → sent → delivered/returned/failed
6. Returned notices → `notificationService.notifyNoticeReturned()` → PS alerted

#### 2.2.3 Approval Data Flow (SHO)
1. SHO logs in → Navigates to `/sho-approval-queue`
2. Queue lists seizures with `status = pending_approval`
3. SHO reviews details → `/sho-review-vehicle/:id`
4. SHO Approves → `apiService.updateSeizure(id, { status: 'approved' })`
5. SHO Rejects → `apiService.updateSeizure(id, { status: 'rejected', rejectionReason })`
6. Approved seizures → Legal Officer review → Legal Dashboard

#### 2.2.4 Legal Clearance Data Flow
1. Legal Officer logs in → `/legal-dashboard`
2. Lists seizures with `courtStay` or `status = legal_review`
3. Grants legal clearance → `status = legally_cleared`
4. Legally cleared vehicles → Auction Cell Eligible Vehicles list

#### 2.2.5 Auction Lot Creation Data Flow
1. Auction Cell Officer logs in → `/auc-eligible` (legally cleared vehicles)
2. Selects vehicles → `/auc-create-lot` (6-step wizard)
3. Lot created → `apiService.createLot()` → `status = draft`
4. Lot published → `status = published` → Bidder can see it
5. Lot goes live → `status = live` → Real-time bidding enabled

#### 2.2.6 Live Bidding Data Flow
1. Bidder logs in → `/bid-browse` → selects lot → `/bid-lot-detail/:id`
2. Places bid → `/bid-bidding/:id` → WebSocket `auction:bid_placed`
3. All connected bidders see bid update in real-time (<2 second latency)
4. Auto-extend: If bid in last 10 minutes → timer extends by 10 minutes
5. Lot closes → `status = closed`, winner declared → Sale Confirmation

#### 2.2.7 Sale & Payment Data Flow
1. Auction Cell → `/auc-sale-confirmation/:id` → confirms winner
2. Bidder pays → Finance Officer records payment → `/fin-dashboard`
3. EMD collected → Refund to non-winning bidders → Revenue reconciliation
4. Audit log records: who, what, when, where, IP, severity

---

## 3. Control Flow

### 3.1 Authentication Control Flow
```
User visits / → Redirect to /login
  │
  ▼
LoginScreen: Select role (PS/SHO/Legal/AuctionCell/Finance/Admin/Bidder) + password
  │
  ▼
AuthContext.login() → mockStore.login() validates employeeId + role
  │
  ├─ Invalid → Error message, stay on login
  │
  ├─ Valid → Token stored in localStorage (svams_token)
  │         CSRF stored (svams_csrf)
  │         User stored (svams_user)
  │         Expiry stored (svams_expires, 1 hour)
  │         Session auto-refresh every 5 minutes
  │
  ▼
Redirect to role's default dashboard
  │
  ▼
RouteGuard checks role on every route change
  │
  ├─ Unauthorized → Redirect to /login
  ├─ Authorized → Render screen within AppShell
```

### 3.2 Session Management Control Flow
```
App mounts → AuthContext useEffect restores session from localStorage
  │
  ├─ Token exists & not expired → isAuthenticated = true, loading = false
  ├─ Token expired → logout() → clear localStorage → redirect /login
  └─ No token → loading = false, isAuthenticated = false
      │
      ▼
Interval: refreshSession() every 5 minutes (extends expiry by 1 hour)
WebSocket: auto-reconnect with exponential backoff (max 10 attempts)
Heartbeat: ping/pong every 30 seconds
```

### 3.3 Seizure Eligibility Control Flow (Notice Count Rule)
```
New Seizure Created
  │
  ▼
complianceNoticeCount = 0
eligibleForAuction = false
  │
  ▼
PS Officer records Notice 1 (Registered Post)
  │
  ▼
complianceNoticeCount = 1
  │
  ▼
PS Officer records Notice 2 (Speed Post)
  │
  ▼
complianceNoticeCount = 2
  │
  ▼
PS Officer records Notice 3 (Newspaper)
  │
  ▼
complianceNoticeCount = 3
eligibleForAuction = true
  │
  ▼
Vehicle appears in AUC Eligible Vehicles list
  │
  ▼
Legal Officer reviews → Legal Clearance
  │
  ▼
Legally Cleared → Ready for Auction Lot
```

**Business Rule C-008:** Minimum 3 notices required before vehicle can be auctioned.

### 3.4 Live Auction Timer Control Flow
```
Lot status = live
  │
  ▼
Countdown timer from endDate
  │
  ├─ Bid placed in last 10 minutes (autoExtendWindowMinutes)
  │  └─ Timer extends by autoExtendMinutes (10 min)
  │
  ├─ Timer reaches 0
  │  └─ Lot status = closed, winner = highest bidder
  │
  ├─ Auction paused by operator
  │  └─ Timer stops, resume on operator action
  │
  └─ WebSocket disconnect
     └─ Fallback polling every 30 seconds
```

---

## 4. Roles & Permissions

### 4.1 Role Matrix

| Role | Code | Dashboard Route | Primary Responsibility |
|------|------|-----------------|----------------------|
| Police Station | PS | /ps-dashboard | Record seizures, track notices, submit docs |
| Station House Officer | SHO | /sho-approval-queue | Approve/reject seizures |
| Legal Officer | Legal | /legal-dashboard | Legal clearance, court stays |
| Auction Cell | AuctionCell | /auc-dashboard | Create lots, conduct live auctions |
| Finance Officer | Finance | /fin-dashboard | EMD, sale payments, refunds |
| Admin | Admin | /adm-dashboard | Users, notice rules, audit logs |
| Bidder | Bidder | /bid-dashboard | Browse lots, place bids, wallet |

### 4.2 Permission Rules (RBAC-001 to RBAC-004)

- **RBAC-001 Route Protection:** All routes check user role before rendering
- **RBAC-002 Menu Filtering:** Navigation menu only shows authorized items per role
- **RBAC-003 Action Buttons:** Approve/delete/publish buttons check permissions
- **RBAC-004 Data Filtering:** Data queries filter by user's station/role where applicable

### 4.4 Role Hierarchy

| Role | Can Approve | Can Create | Can Delete | Can View All |
|------|-------------|------------|------------|--------------|
| Admin | All | All | All | Yes |
| AuctionCell | Auction lots | Lots, bids | Own lots | Auction-related |
| Finance | Payments | Payment records | Refunds | Financial data |
| Legal | Legal clearance | Legal documents | None | Legal cases |
| SHO | Seizures | None | None | Station seizures |
| PS | None | Seizures, notices, docs | Own drafts | Station vehicles |
| Bidder | None | Bids | Own bids | Public lots |

---

## 5. Screens & Routes

### 5.1 Route Table

| Path | Component | Roles |
|------|-----------|-------|
| /login | LoginScreen | All (public) |
| /ps-dashboard | PSDashboard | PS |
| /ps-vehicle-list | PSVehicleList | PS |
| /ps-new-seizure | PSNewSeizure | PS |
| /ps-vehicle-detail/:id | PSVehicleDetail | PS |
| /ps-notice-tracking | PSNoticeTracking | PS |
| /sho-approval-queue | SHOApprovalQueue | SHO |
| /sho-review-vehicle/:id | SHOReviewVehicle | SHO |
| /legal-dashboard | LegalDashboard | Legal |
| /auc-dashboard | AuctionDashboard | AuctionCell |
| /auc-eligible | AUCEligibleVehicles | AuctionCell |
| /auc-create-lot | AUCCreateLot | AuctionCell |
| /auc-live-auction/:id | AUCLiveAuction | AuctionCell |
| /auc-sale-confirmation/:id | AUCSaleConfirmation | AuctionCell |
| /fin-dashboard | FinDashboard | Finance |
| /adm-dashboard | AdmDashboard | Admin |
| /adm-notice-rules | ADMNoticeRules | Admin |
| /adm-users | AdminUsers | Admin |
| /bid-dashboard | BIDDashboard | Bidder |
| /bid-browse | BIDBrowse | Bidder |
| /bid-lot-detail/:id | BIDLotDetail | Bidder |
| /bid-bidding/:id | BIDBiddingScreen | Bidder |

### 5.2 Route Guard Logic
- Public routes: /login (no auth wrapper)
- Protected routes: All others wrapped in RequireAuth + RouteGuard + NavProvider + AppShell
- RequireAuth checks `isAuthenticated`; redirects to /login if false
- RouteGuard checks `allowed.includes(user.role)`; redirects to /login if false

---

## 6. Field Definitions

### 6.1 Vehicle Fields (New Seizure Step 1)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| Registration Number | Text | Yes | Vehicle registration (e.g., TS09AB1234) |
| Chassis Number | Text | Yes | Unique chassis identifier |
| Engine Number | Text | Yes | Unique engine identifier |
| Make / Manufacturer | Text | Yes | Vehicle manufacturer |
| Model | Text | Yes | Vehicle model |
| Year of Manufacture | Number | Yes | Manufacturing year |
| Vehicle Type | Select | Yes | 2-Wheeler, 4-Wheeler, Commercial |
| Color | Text | Yes | Vehicle color |
| Fuel Type | Select | Yes | Petrol, Diesel, EV, CNG |
| Odometer Reading (km) | Number | No | Current odometer value |

### 6.2 Seizure Fields (New Seizure Step 2)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| Seizure Location | Text | Yes | Where vehicle was seized |
| Seizure Date | Date | Yes | Date of seizure |
| FIR Number | Text | Yes | FIR reference number |
| Seizure Reason | Textarea | Yes | Reason for seizure |

### 6.3 Owner Fields (New Seizure Step 3)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| Owner Name | Text | Yes | Vehicle owner name |
| Owner Address | Text | Yes | Vehicle owner address |

### 6.4 Notice Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| Notice Type | Select | Yes | Registered Post, Speed Post, Newspaper |
| Issue Date | Date | Yes | Date notice issued |
| Due Date | Date | Yes | Date notice response due |
| Delivery Mode | Text | No | How notice delivered |
| Status | Select | Yes | Pending, Sent, Delivered, Returned, Failed |

### 6.5 Auction Lot Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| Lot Title | Text | Yes | Auction lot title |
| Description | Textarea | Yes | Lot description |
| Reserve Price | Number | Yes | Minimum acceptable bid |
| Starting Bid | Number | Yes | Opening bid amount |
| Bid Increment | Number | Yes | Minimum bid increase |
| Vehicle Selection | Multi-select | Yes | Vehicles in lot |
| Start Date | Datetime | Yes | Auction start |
| End Date | Datetime | Yes | Auction end |
| Auto-Extend Minutes | Number | No | Extension minutes (default 10) |
| Auto-Extend Window | Number | No | Window for extension (default 10) |
| Terms | Textarea | Yes | Auction terms & conditions |
| Location | Text | Yes | Auction location |

### 6.6 Notice Rule Fields (Admin)

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| Vehicle Type | Select | Yes | 2-Wheeler, 4-Wheeler, Commercial |
| Crime Type | Text | Yes | Type of crime |
| Notices Required | Number | Yes | Minimum notices (default 3) |
| Intervals | Number[] | Yes | Days between notices |
| Delivery Methods | Multi-select | Yes | Notice delivery methods |
| Escalation Days | Number | Yes | Days before escalation |
| Is Active | Boolean | Yes | Rule active status |

---

## 7. User Responsibilities by Role

### 7.1 PS Officer (Police Station)
- Record new seizures with all documents
- Upload seizure memo, RC, insurance, photos, FIR
- Track 3-notice compliance (Registered Post, Speed Post, Newspaper)
- Submit seizures for SHO approval
- View dashboard KPIs and recent seizures

### 7.2 SHO (Station House Officer)
- Review approval queue of pending seizures
- Approve or reject seizures with reason
- Review vehicle details before decision

### 7.3 Legal Officer
- View legal dashboard with cases under review
- Grant legal clearance for auction-eligible vehicles
- Manage court stays affecting vehicle auction

### 7.4 Auction Cell Officer
- View eligible vehicles for auction
- Create auction lots (6-step wizard)
- Set reserve price and starting bid
- Conduct live auctions with real-time bidding
- Close and finalize lots
- Manage sale confirmation and payment flow

### 7.5 Finance Officer
- View finance dashboard with revenue metrics
- Process EMD payments from bidders
- Process sale payments from winners
- Process refunds to non-winning bidders
- Reconciliation of payments with auction lots

### 7.6 Admin
- Manage user accounts and roles
- Configure notice rules and intervals
- Manage master data (vehicle types, stations, locations)
- Review audit logs
- Configure external integrations

### 7.7 Bidder
- Browse active auction lots
- Register for auctions (KYC, EMD)
- Place bids in real-time
- Set auto-bid with maximum amount
- Manage wallet and EMD
- View bid history

---

## 8. Rules & Constraints Followed

### 8.1 Development Rules (R-001 to R-022)

| Rule ID | Rule | Implementation |
|---------|------|----------------|
| R-001 | TypeScript Strict Mode | `strict: true` in tsconfig.json |
| R-002 | No `any` Type | All interfaces defined in types.ts |
| R-003 | Code Formatting | oxfmt formatter |
| R-004 | Functional Components | Hooks only, no class components |
| R-005 | No Inline Styles | Tailwind CSS utility classes |
| R-006 | Type Exports | `export type` for type-only exports |
| R-007 | Error Boundaries | ErrorBoundary component wraps app |
| R-008 | Loading States | Spinner during async operations |
| R-009 | Component Location | Shared UI in `src/shared/ui/` |
| R-010 | Screen Location | Screens in `src/screens/` |
| R-011 | Icon Usage | Icons from `src/shared/ui/Icons.tsx` |
| R-012 | Button Component | Shared Button, no raw `<button>` |
| R-013 | Form Fields | Shared Field wrapper for inputs |
| R-014 | Prop Drilling | Max 3 levels; Context used |
| R-015 | Tailwind v4 | All styling via Tailwind v4 |
| R-016 | Theme Tokens | Police green/gold/light CSS variables |
| R-017 | Responsive Design | `sm:`, `md:`, `lg:` prefixes |
| R-018 | No Custom CSS | Tailwind utilities only |
| R-019 | Mock-First | Features work with mock API |
| R-020 | Service Layer | All API via service.ts |
| R-021 | Type Safety | Responses match types.ts interfaces |
| R-022 | WebSocket Fallback | Polling when WebSocket unavailable |

### 8.2 Security Rules (S-001 to S-011)

| Rule ID | Rule | Implementation |
|---------|------|----------------|
| S-001 | Session Storage | localStorage for token |
| S-002 | CSRF Protection | Double-submit cookie pattern |
| S-003 | Role-Based Access | Route guards on all routes |
| S-004 | Session Expiry | 1 hour configurable |
| S-005 | Auto-Refresh | Every 5 minutes |
| S-006 | Environment Variables | Secrets in .env, never committed |
| S-007 | No Committed Secrets | .env gitignored |
| S-008 | Environment Template | .env.example committed |
| S-009 | HTTPS Only | Production HTTPS required |
| S-010 | CSP Headers | Production deployment |
| S-011 | Audit Logging | All actions logged |

### 8.3 Constraints (C-001 to C-014)

| Constraint ID | Constraint | Value |
|---------------|------------|-------|
| C-001 | React Version | React 19 |
| C-002 | Build Tool | Vite 8 |
| C-003 | Styling | Tailwind CSS v4 |
| C-004 | TypeScript | 5.7+ |
| C-005 | Port | 8443 |
| C-006 | Mobile | Web-responsive only |
| C-007 | Roles | Exactly 7 roles |
| C-008 | 3-Notice Rule | Minimum 3 notices for auction |
| C-009 | Mock-First | Mock API fully functional |
| C-010 | Demo Credentials | All 7 roles have credentials |
| C-011 to C-014 | Integrations | VAHAN, CCTNS, Payment, Storage (placeholders v1) |

### 8.4 Real-Time Rules (RT-001 to RT-005, NT-001 to NT-003)

| Rule ID | Rule | Value |
|---------|------|-------|
| RT-001 | Auto-Reconnect | Exponential backoff, max 10 attempts |
| RT-002 | Heartbeat | Ping/pong every 30 seconds |
| RT-003 | Message Queue | Queued during reconnection |
| RT-004 | Fallback Polling | Every 30 seconds |
| RT-005 | Bid Propagation | <2 seconds |
| NT-001 | Cross-Role | Correct role routing |
| NT-002 | Real-Time | WebSocket delivery |
| NT-003 | Persistence | In-memory for session |

### 8.5 Testing Rules (T-001 to T-008)

| Rule ID | Rule |
|---------|------|
| T-001 | Build Success | `npm run build` passes |
| T-002 | No Console Errors | Clean browser console |
| T-003 | Role Testing | Each role tested with demo credentials |
| T-004 | Responsive Testing | Mobile and desktop |
| T-005 | Offline Handling | WebSocket disconnection graceful |
| T-006 | Mock Data | No real PII in development |
| T-007 | Demo Credentials | Provided credentials used |
| T-008 | No Production Data | Never in development |

---

## 9. Demo Credentials

| Role | Employee ID | Password | Dashboard |
|------|-------------|----------|-----------|
| PS Officer | TS-PS-0312 | any | /ps-dashboard |
| SHO | TS-SHO-0087 | any | /sho-approval-queue |
| Legal | TS-LEG-0024 | any | /legal-dashboard |
| Auction Cell | TS-AUC-0011 | any | /auc-dashboard |
| Finance | TS-FIN-0033 | any | /fin-dashboard |
| Admin | TS-ADM-0001 | any | /adm-dashboard |
| Bidder | TS-BID-0247 | any | /bid-dashboard |

> Any password works in mock mode. Select role from dropdown on login screen.

---

## 10. Technology Stack

| Layer | Technology | Version |
|-------|------------|---------|
| Framework | React | 19 |
| Build Tool | Vite | 8 |
| Language | TypeScript | 5.7 |
| Styling | Tailwind CSS | v4 |
| Icons | Lucide React | Latest |
| Routing | React Router DOM | 7+ |
| State | React Context + Hooks | — |
| HTTP | Fetch API (via service layer) | — |
| Real-time | WebSocket (native) | — |
| Formatting | oxfmt | 0.2 |
| Package Manager | npm/pnpm | 10+ |

### 10.1 Theme Tokens (CSS Custom Properties)

| Token | Value | Usage |
|-------|-------|-------|
| `--color-police-green` | `#145a43` | Primary actions, active states |
| `--color-police-gold` | `#d4a017` | Accents, highlights |
| `--color-police-light` | `#f0fdf4` | Backgrounds, subtle states |
| `--color-police-dark` | `#0b3328` | Dark variants |
| `--color-police-border` | `#d1e7dd` | Border colors |
| `--color-police-danger` | `#dc2626` | Errors, danger |
| `--color-police-success` | `#059669` | Success states |
| `--color-police-warning` | `#d97706` | Warnings |
| `--color-police-info` | `#0891b2` | Info states |

---

## 11. File Structure

```
Police Seized Vehicle Auction/
├── .env                          # Development config (gitignored)
├── .env.example                  # Template with all variables
├── .gitignore                    # Git ignore rules
├── AGENTS.md                     # AI agent instructions
├── CLAUDE.md                     # AI agent instructions
├── FRONTEND_DOC.md               # Frontend technical documentation
├── PRD.md                        # Product requirements
├── README.md                     # Complete project documentation
├── RULES_AND_CONSTRAINTS.md      # Mandatory rules & standards
├── SETUP.md                      # Installation & setup
├── index.html                    # HTML entry point
├── package.json                  # npm dependencies & scripts
├── package-lock.json             # Locked dependencies
├── tsconfig.json                 # TypeScript config
├── tsconfig.node.json            # Node TypeScript config
├── vite.config.ts                # Vite config (port 8443)
├── public/
│   └── assets/logos/
│       ├── hyd-city-police.png   # Hyderabad City Police logo
│       └── ts-logo.jpeg          # Telangana State logo
├── src/
│   ├── main.tsx                  # React entry point
│   ├── App.tsx                   # Root, routing, AuthProvider
│   ├── index.css                 # Tailwind v4 + theme tokens
│   ├── nav.tsx                   # Navigation context, role menus
│   ├── vite-env.d.ts             # Vite types
│   ├── contexts/
│   │   └── AuthContext.tsx       # Session auth, permissions
│   ├── api/
│   │   ├── types.ts              # 200+ TypeScript interfaces
│   │   ├── mockStore.ts          # In-memory database (seed data)
│   │   ├── service.ts            # API service (mock/real swappable)
│   │   ├── websocket.ts          # WebSocket client (reconnect/heartbeat)
│   │   └── notifications.ts      # Cross-role notification service
│   ├── components/
│   │   └── AppShell.tsx          # Layout shell (sidebar + topbar)
│   ├── routes/
│   │   └── AppRoutes.tsx         # Role-based route guards
│   ├── screens/                  # 17+ screen components
│   │   ├── LoginScreen.tsx
│   │   ├── PSDashboard.tsx
│   │   ├── PSVehicleList.tsx
│   │   ├── PSNewSeizure.tsx
│   │   ├── PSVehicleDetail.tsx
│   │   ├── PSNoticeTracking.tsx
│   │   ├── SHOApprovalQueue.tsx
│   │   ├── SHOReviewVehicle.tsx
│   │   ├── LegalDashboard.tsx
│   │   ├── AuctionDashboard.tsx
│   │   ├── AUCEligibleVehicles.tsx
│   │   ├── AUCCreateLot.tsx
│   │   ├── AUCLiveAuction.tsx
│   │   ├── AUCSaleConfirmation.tsx
│   │   ├── FinDashboard.tsx
│   │   ├── AdmDashboard.tsx
│   │   ├── ADMNoticeRules.tsx
│   │   └── AdminUsers.tsx
│   └── shared/
│       └── ui/                   # Shared UI component library
│           ├── index.ts          # Barrel export
│           ├── Button.tsx
│           ├── Inputs.tsx
│           ├── DataDisplay.tsx
│           ├── FormComponents.tsx
│           ├── Icons.tsx         # 40+ SVG icons
│           └── ErrorBoundary.tsx
└── dist/                         # Production build output
```

---

## 12. Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start dev server on port 8443 |
| `npm run build` | Type-check + production build |
| `npm run preview` | Preview production build |
| `npm run format` | Format code with oxfmt |

---

This manual covers the complete dataflow, control flow, business rules, field definitions, role responsibilities, and all constraints followed in the SVAMS project. The system is built mock-first per PRD Phase 1 and is ready for real backend integration per the swappable service layer architecture.