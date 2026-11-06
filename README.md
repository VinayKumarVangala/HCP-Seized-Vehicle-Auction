# SVAMS — Seized Vehicle Auction Management System

> **Telangana Police** | A unified digital platform for managing seized vehicle auctions from seizure to sale.

![SVAMS Logo](./public/assets/logos/hyd-city-police.png)

---

## 📋 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Roles & Permissions](#roles--permissions)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [API Layer](#api-layer)
- [Real-time Features](#real-time-features)
- [Authentication](#authentication)
- [Screen Catalog](#screen-catalog)
- [External Integrations](#external-integrations)
- [Development](#development)
- [Deployment](#deployment)
- [Documentation](#documentation)

---

## 🎯 Overview

**SVAMS (Seized Vehicle Auction Management System)** is a multi-role, real-time web application for Telangana Police to manage the complete lifecycle of seized vehicles — from initial seizure entry through notice compliance, legal clearance, auction lot creation, live bidding, to sale confirmation and payment reconciliation.

### Key Capabilities

- **End-to-end workflow**: Seizure → Notices → Legal → Auction → Sale
- **Multi-role access**: 7 distinct roles with tailored dashboards
- **Real-time auction**: WebSocket-powered live bidding with auto-extend timers
- **Notice compliance**: 3-notice tracking with interval validation
- **External integrations**: VAHAN, CCTNS, Payment Gateway, SMS/Email, e-Sign
- **Audit trail**: Complete activity logging for accountability

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        SVAMS Frontend (React 19 + Vite)             │
├─────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌────────────┐  │
│  │ Auth Context│  │ API Service │  │ WS Service  │  │ Notif Svc  │  │
│  │ (Session)   │  │ (Mock/Real) │  │ (WebSocket) │  │ (Real-time)│  │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └─────┬──────┘  │
│         │                │                │                │         │
│         └────────────────┼────────────────┼────────────────┘         │
│                          ▼                ▼                          │
│                 ┌─────────────────────────────────┐                 │
│                 │        Mock Store (In-Memory)   │                 │
│                 │  (Replace with Real API in Prod)│                 │
│                 └─────────────────────────────────┘                 │
└─────────────────────────────────────────────────────────────────────┘
```

### Design Principles

| Principle | Implementation |
|-----------|----------------|
| **Type Safety** | Full TypeScript with strict types in `src/api/types.ts` |
| **Separation of Concerns** | API layer, WebSocket, Auth, Notifications as independent services |
| **Mock-First Development** | `mockStore.ts` provides full backend simulation |
| **Real-time Ready** | WebSocket service with fallback polling |
| **Role-Based** | Context + Nav system enforces role permissions |
| **Config-Driven** | All secrets/endpoints in `.env` |

---

## ✨ Features

### Core Workflow Features
- **7-Step Seizure Entry Wizard** with VAHAN auto-fill & CCTNS validation
- **3-Notice Compliance Tracker** with visual progress dots & interval checks
- **Multi-role Approval Chain**: PS → SHO → Legal → Auction Cell → District Admin
- **6-Step Auction Lot Creation** with pricing, scheduling, terms
- **Live Auction Operator View** with real-time bid feed, timer, H1 pulse
- **Bidder Interface** with auto-bid, wallet, bid history

### UI/UX Features
- **Responsive Layout**: Collapsible sidebar, dark topbar, mobile-first
- **Design System**: Reusable components in `src/components/ui.tsx`
- **Custom Theme**: Police green (`#145A43`) + gold (`#D4A017`)
- **Accessibility**: Focus states, contrast, keyboard navigation
- **Telugu Support**: Language toggle (EN/తె) ready

### Data & Reporting
- **Dashboard KPIs** per role with real-time updates
- **Filterable Data Tables** with bulk actions, pagination, export
- **Audit Log** with timestamp, user, action, IP, severity
- **Rule Impact Preview** for notice configuration changes

---

## 🔄 End-to-End Workflow

SVAMS implements a fully governed lifecycle from physical vehicle seizure through legal clearance to auction and payment. Each stage is gated by role-specific actions.

```
PS Officer                 SHO                  Legal Officer        Auction Cell         Bidder / Finance
    │                       │                        │                    │                    │
    ▼                       │                        │                    │                    │
[1] Seize vehicle           │                        │                    │                    │
    Enter 6-step wizard     │                        │                    │                    │
    (VAHAN fetch, docs,     │                        │                    │                    │
     valuation)             │                        │                    │                    │
    ──────────────────────► │                        │                    │                    │
                        [2] Review seizure           │                    │                    │
                            Approve / Reject         │                    │                    │
                            + SHO sign-off           │                    │                    │
                            ──────────────────────── ► │                    │                    │
                                                 [3] Legal clearance      │                    │
                                                     Check court stays,   │                    │
                                                     ownership claims,    │                    │
                                                     clear for auction    │                    │
    ◄──────────────────────                          │                    │                    │
[4] Record 3 notices                                 │                    │                    │
    (Notice 1 → 30 days →                            │                    │                    │
     Notice 2 → 30 days →                            │                    │                    │
     Notice 3 → 15 days)                             │                    │                    │
    Auto-eligible when                               │                    │                    │
    all 3 notices complete ──────────────────────────────────────────► │                    │
                                                                      [5] Create Lot          │
                                                                          Group vehicles,      │
                                                                          set reserve price,   │
                                                                          schedule date,       │
                                                                          publish              │
                                                                          ────────────────────► │
                                                                                           [6] Browse & Bid
                                                                                               EMD deposit,
                                                                                               live bidding,
                                                                                               auto-bid
                                                                      ◄──────────────────────  │
                                                                      [7] Close auction         │
                                                                          Confirm H1 winner,    │
                                                                          issue sale cert        │
                                                                                           [8] Payment
                                                                                               Winner pays,
                                                                                               non-winners
                                                                                               EMD refunded
```

### Workflow Stage Details

| Stage | Actor | Action | System Event |
|-------|-------|--------|--------------|
| **1 — Seizure Entry** | PS Officer | 6-step wizard: Vehicle → Seizure → Owner → Docs → Valuation → Review | Ticket # generated; SHO notified via WebSocket |
| **2 — SHO Approval** | SHO | Review seizure details; Approve with sign-off or Reject with reason | PS notified; record locked if approved |
| **3 — Legal Clearance** | Legal Officer | Confirm no court stay / ownership claim; mark legally cleared | Record unlocked for notice phase |
| **4 — Notice Compliance** | PS Officer | Record each of 3 notices; upload proof (SMS/registered post) | Auto-eligibility computed when all 3 sent |
| **5 — Lot Creation** | Auction Cell | Group eligible vehicles into a lot; set reserve, schedule, terms | Lot published; Bidders notified |
| **6 — Live Bidding** | Bidder | Browse lots, deposit EMD, place bids in real-time | H1 updated via WebSocket; timer auto-extends 10 min on late bid |
| **7 — Sale Close** | Auction Cell | Confirm H1 winner; issue sale certificate (e-Sign) | Finance alerted; non-winner EMDs queued for refund |
| **8 — Payment & Reconciliation** | Finance | Collect full sale amount from winner; process EMD refunds | Revenue entry created; audit log closed |

---

## 👥 Roles & Permissions

| Role | Code | Dashboard | Primary Screens | Key Permissions |
|------|------|-----------|-----------------|-----------------|
| **Police Station** | `PS` | `ps-dashboard` | Vehicle List, New Seizure, Notice Tracking | Create seizures, record notices, upload docs |
| **SHO** | `SHO` | `sho-approval-queue` | Approval Queue, Review Vehicle | Approve/reject seizures, view compliance |
| **Legal Officer** | `Legal` | `legal-dashboard` | Case Management, Court Stays | Legal clearance, court orders, claims |
| **Auction Cell** | `AuctionCell` | `auc-dashboard` | Eligible Vehicles, Create Lot, Live Auction | Create lots, manage auctions, publish |
| **Finance** | `Finance` | `fin-dashboard` | Payments, EMD, Refunds, Reconciliation | Payment processing, revenue reports |
| **Admin** | `Admin` | `adm-dashboard` | Users, Notice Rules, Master Data, Integrations | Full system config, audit logs |
| **Bidder** | `Bidder` | `bid-dashboard` | Browse Auctions, Lot Detail, Bidding | Place bids, auto-bid, payments |

### Detailed Stakeholder Access

#### 🚔 Police Station Officer (PS)

The PS Officer is the primary data-entry role. They register seized vehicles, track notice compliance, and monitor their station's seizure records.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| PS Dashboard | **Full** | KPIs, search entry, ticket lookup, quick actions, export |
| New Seizure Entry | **Create** | 6-step wizard with VAHAN auto-fill; duplicate detection |
| Vehicle List | **Read / Search** | Filter by status, ticket#, reg no, FIR no |
| Vehicle Detail | **Read + Upload** | 8 tabs; can upload docs and record notices |
| Notice Tracking | **Read / Create** | Record notice events; upload delivery proof |
| SHO Screens | **None** | Cannot approve own seizures |
| Auction / Finance | **None** | — |
| Export Data | **Self** | Can export their station's seized/eligible data |
| Search Entry | **Full** | Inline search by Ticket No / Vehicle No / FIR No |

#### 👮 Station House Officer (SHO)

The SHO is the first approval gatekeeper. They review seizure records submitted by PS Officers and either approve or reject them.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| SHO Approval Queue | **Full** | Pending seizures awaiting review |
| Review Vehicle | **Approve / Reject** | Full record view + decision with reason |
| PS Vehicle List | **Read-only** | View all station records |
| Notice Tracking | **Read-only** | Cannot record notices |
| Auction / Finance | **None** | — |
| Export Data | **Station** | Can export station-level reports |

#### ⚖️ Legal Officer

The Legal Officer assesses whether seizures have outstanding court orders, ownership disputes, or legal encumbrances before they can proceed to auction.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| Legal Dashboard | **Full** | Case list, court-stay tracker, clearance queue |
| Case Management | **Read + Decide** | Mark legally cleared or flag with hold reason |
| Court Stays | **Create / View** | Log new stay orders; set expiry |
| Seizure Records | **Read-only** | View vehicle details, docs, valuation |
| Auction / Finance | **None** | — |
| Export Data | **Legal reports** | Court-stay and clearance data |

#### 🏷️ Auction Cell

The Auction Cell manages the auction pipeline from eligible-vehicle selection through live-auction operation and sale confirmation.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| Auction Dashboard | **Full** | Upcoming lots, active auctions, revenue summary |
| Eligible Vehicles | **Full** | Filter, group, and add to lots |
| Create Lot | **Full** | 6-step lot wizard (vehicles, pricing, schedule, terms, docs, publish) |
| Live Auction | **Operator** | Extend timer, pause/resume, declare H1 winner |
| Sale Confirmation | **Full** | Confirm winner, generate sale certificate |
| Bidder Data | **Read-only** | EMD status, registration, bid history |
| Export Data | **Full** | All data types, all date ranges |

#### 💰 Finance Officer

The Finance Officer handles all money flows: EMD collection, sale amount receipts, refund processing, and revenue reconciliation.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| Finance Dashboard | **Full** | EMD register, pending collections, refund queue |
| Payments | **Full** | Record inward payments; mark sale amount received |
| EMD Management | **Full** | View deposits; trigger refunds for non-winners |
| Refunds | **Full** | Process and track refunds |
| Revenue Reports | **Full** | Auction-wise P&L, period summaries |
| Export Data | **Financial** | Payments, EMD, refunds data types |
| Other Screens | **None** | Cannot view seizure records or auction ops |

#### 🔧 Administrator (Admin)

The Admin has full system access including user management, global configuration, notice rule tuning, and audit log access.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| All Dashboards | **Read** | Cross-role visibility |
| User Management | **Full CRUD** | Create/edit/deactivate officer accounts; assign roles |
| Notice Rules | **Full** | Configure notice intervals, counts, escalation rules |
| Master Data | **Full** | Vehicle categories, court lists, PS registry |
| Integrations | **Configure** | VAHAN/CCTNS/Payment API keys and status |
| Audit Logs | **Read** | Full activity log with IP, timestamp, severity |
| Export Data | **Full** | All data types, all roles |
| Ticket Generation | **Config** | PS-code mapping for ticket # generation |

#### 🧑‍💼 Bidder (Public)

Bidders are externally registered citizens or dealers who participate in auctions. They operate in a sandboxed view with no access to internal police records.

| Screen / Feature | Access | Notes |
|------------------|--------|-------|
| Bidder Dashboard | **Own data** | Active bids, won lots, EMD balance |
| Browse Auctions | **Public** | View all published lots |
| Lot Detail | **Public** | Vehicle specs, inspection dates, terms, floor price |
| Live Bidding | **Full** | Real-time bid placement, auto-bid, timer, bid history |
| EMD Wallet | **Own** | Deposit, view balance, request refund |
| Payment | **Own** | Pay sale amount for won lots |
| Police Records | **None** | Cannot view seizure records, FIR data, officer info |

---

## 🛠️ Tech Stack

| Category | Technology | Version |
|----------|------------|---------|
| **Framework** | React | 19 |
| **Build Tool** | Vite | 8 |
| **Language** | TypeScript | 5.7 |
| **Styling** | Tailwind CSS | v4 |
| **Fonts** | Inter + JetBrains Mono | Google Fonts |
| **Formatting** | oxfmt | 0.2 |
| **Package Manager** | npm/pnpm | 10+ |

---

## 📁 Project Structure

```
Police Seized Vehicle Auction/
├── .env                    # Development config (DO NOT COMMIT SECRETS)
├── .env.example            # Template with all required variables
├── package.json
├── vite.config.ts          # Vite + Figma Make + Tailwind v4
├── tsconfig.json
├── index.html
├── README.md               # This file
├── CLAUDE.md               # Agent instructions
├── AGENTS.md               # Project overview for AI agents
├── SETUP.md                # Setup instructions
├── public/
│   └── assets/logos/       # Hyderabad Police + TS logos
├── src/
│   ├── main.tsx            # React entry point
│   ├── App.tsx             # Root component + routing + AuthProvider
│   ├── index.css           # Tailwind v4 + global styles + theme tokens
│   ├── nav.tsx             # Navigation context, types, role menus
│   ├── contexts/
│   │   └── AuthContext.tsx # Session auth, permissions, roles
│   ├── api/
│   │   ├── types.ts        # All TypeScript interfaces
│   │   ├── mockStore.ts    # In-memory database (full CRUD)
│   │   ├── service.ts      # API service layer (mock/real swappable)
│   │   ├── websocket.ts    # WebSocket client with auto-reconnect
│   │   └── notifications.ts # Cross-role real-time notifications
│   ├── components/
│   │   └── AppShell.tsx    # Layout shell (sidebar + topbar + logos)
│   ├── shared/
│   │   └── ui/             # Shared UI component library (barrel export)
│   │       ├── index.ts
│   │       ├── Button.tsx
│   │       ├── Inputs.tsx
│   │       ├── DataDisplay.tsx
│   │       ├── FormComponents.tsx
│   │       └── Icons.tsx   # 40+ SVG icons
│   ├── routes/
│   │   └── AppRoutes.tsx   # Role-based routing with guards
│   └── screens/            # 20+ screen components
│       ├── LoginScreen.tsx
│       ├── PSDashboard.tsx
│       ├── PSVehicleList.tsx
│       ├── PSNewSeizure.tsx
│       ├── PSVehicleDetail.tsx
│       ├── PSNoticeTracking.tsx
│       ├── SHOApprovalQueue.tsx
│       ├── SHOReviewVehicle.tsx
│       ├── LegalDashboard.tsx
│       ├── AuctionDashboard.tsx
│       ├── AUCEligibleVehicles.tsx
│       ├── AUCCreateLot.tsx
│       ├── AUCLiveAuction.tsx
│       ├── AUCSaleConfirmation.tsx
│       ├── FinDashboard.tsx
│       ├── AdmDashboard.tsx
│       ├── ADMNoticeRules.tsx
│       ├── AdminUsers.tsx
│       ├── BIDDashboard.tsx
│       ├── BIDBrowse.tsx
│       ├── BIDLotDetail.tsx
│       └── BIDBiddingScreen.tsx
└── dist/                   # Production build output
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 22+
- npm 10+ (or pnpm)

### Installation

```bash
# Navigate to project directory
cd "D:\PROJECTS\HCP\Police Seized Vehicle Auction"

# Install dependencies
npm install
```

### Development Server

```bash
# Start development server (runs on http://localhost:8443)
npm run dev
```

The Vite dev server starts on port 8443 by default (configured in `vite.config.ts`).

### Build for Production

```bash
# Build production bundle
npm run build

# Preview production build
npm run preview
```

### Code Formatting

```bash
# Format code with oxfmt
npm run format
```

---

## ⚙️ Environment Configuration

All secrets and API endpoints are configured via `.env` files.

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `VITE_APP_URL` | Frontend URL | `http://localhost:8443` |
| `VITE_API_URL` | Backend API URL | `http://localhost:3001/api` |
| `VITE_WS_URL` | WebSocket URL | `ws://localhost:3001` |
| `VITE_AUTH_COOKIE_NAME` | Session cookie name | `svams_session` |
| `VITE_SESSION_TIMEOUT` | Session timeout (ms) | `3600000` |

### External Integrations (Placeholders)

```env
# VAHAN API (Vehicle Registration)
VITE_VAHAN_API_URL=https://api.vahan.gov.in
VITE_VAHAN_API_KEY=your_vahan_api_key_here
VITE_VAHAN_CLIENT_ID=your_vahan_client_id

# CCTNS (Crime Tracking)
VITE_CCTNS_API_URL=https://api.cctns.gov.in
VITE_CCTNS_API_KEY=your_cctns_api_key_here

# Payment Gateway
VITE_PAYMENT_GATEWAY_URL=https://api.payment-gateway.com
VITE_PAYMENT_MERCHANT_ID=your_merchant_id
VITE_PAYMENT_API_KEY=your_payment_api_key
VITE_PAYMENT_WEBHOOK_SECRET=your_webhook_secret

# SMS/Email Gateway
VITE_SMS_API_URL=https://api.sms-provider.com
VITE_SMS_API_KEY=your_sms_api_key
VITE_EMAIL_API_URL=https://api.email-provider.com
VITE_EMAIL_API_KEY=your_email_api_key

# Document Storage (S3/Azure)
VITE_DOC_STORAGE_URL=https://your-bucket.s3.amazonaws.com
VITE_DOC_STORAGE_ACCESS_KEY=your_access_key
VITE_DOC_STORAGE_SECRET_KEY=your_secret_key

# Digital Signature
VITE_ESIGN_API_URL=https://api.esign.gov.in
VITE_ESIGN_API_KEY=your_esign_api_key
```

### Feature Flags

```env
VITE_ENABLE_REALTIME=true
VITE_ENABLE_MOCK_API=true
VITE_ENABLE_WEBSOCKETS=true
VITE_MOCK_DELAY_MS=300
```

### Copy Template

```bash
cp .env.example .env
# Edit .env with your actual values
```

> **⚠️ Security**: Never commit `.env` with real secrets. Use `.env.example` as template.

---

## 🔌 API Layer

### Core Files

| File | Purpose |
|------|---------|
| `src/api/types.ts` | 200+ TypeScript interfaces |
| `src/api/mockStore.ts` | In-memory database with full CRUD |
| `src/api/service.ts` | API service (swappable mock/real) |
| `src/api/websocket.ts` | WebSocket client |
| `src/api/notifications.ts` | Real-time notification system |

### Mock Store Data

The mock store includes realistic test data:
- **10 Vehicles** (2W, 4W, Commercial)
- **5 Seizures** across different statuses
- **5 Notices** with delivery tracking
- **2 Valuations** + 6 Documents
- **1 Auction Lot** with 3 vehicles
- **4 Bidders** with KYC/EMD status
- **Notice Rules** for Crime & Victim vehicles
- **Audit Logs** with IP tracking

### Switching to Real Backend

Replace `mockStore.ts` methods with `fetch` calls in `service.ts`:

```typescript
// In service.ts - replace mock calls with real API
async getVehicles(filters?: VehicleFilters): Promise<PaginatedResponse<Vehicle>> {
  const res = await fetch(`${API_BASE}/vehicles?${new URLSearchParams(filters)}`);
  return res.json();
}
```

---

## ⚡ Real-time Features

### WebSocket Service (`src/api/websocket.ts`)

| Feature | Implementation |
|---------|----------------|
| **Auto-reconnect** | Exponential backoff (max 10 attempts) |
| **Heartbeat** | 30s ping/pong |
| **Message Queue** | Buffers messages during reconnect |
| **Subscriptions** | Per-channel with filters |
| **Fallback** | Polling if WebSocket unavailable |

### Event Types

```typescript
type WebSocketMessageType =
  | 'auction:bid_placed'      // New bid in live auction
  | 'auction:timer_update'    // Timer sync
  | 'auction:pause'           // Auction paused
  | 'auction:resume'          // Auction resumed
  | 'auction:close'           // Lot closed
  | 'seizure:created'         // New seizure submitted
  | 'seizure:approved'        // SHO approved
  | 'notice:recorded'         // Notice saved
  | 'notice:returned'         // Notice undelivered
  | 'notification:new'        // Cross-role alert
  | 'auth:session_expired'    // Force logout
```

### Notification Service

Cross-role real-time alerts:
- PS creates seizure → SHO notified
- SHO approves → PS notified
- Bid placed → All bidders notified
- Notice returned → PS alerted

```typescript
// Usage in components
notificationService.notifySeizureCreated(seizureId, regNo, 'SHO');
notificationService.notifyBidPlaced(lotId, lotNumber, amount, bidderId, 'Bidder');
```

---

## 🔐 Authentication

### Session-Based Auth (`src/contexts/AuthContext.tsx`)

| Feature | Details |
|---------|---------|
| **Storage** | localStorage (token + CSRF + expiry) |
| **Token Format** | `svams_<timestamp>_<random>` |
| **CSRF** | Double-submit cookie pattern |
| **Expiry** | 1 hour (configurable) |
| **Refresh** | Auto-refresh every 5 minutes |
| **Roles** | 7 roles with granular permissions |

### Demo Credentials

| Role | User ID | Password |
|------|---------|----------|
| PS Officer | TS-PS-0312 | any |
| SHO | TS-SHO-0087 | any |
| Legal | TS-LEG-0024 | any |
| Auction Cell | TS-AUC-0011 | any |
| Finance | TS-FIN-0033 | any |
| Admin | TS-ADM-0001 | any |
| Bidder | TS-BID-0247 | any |

> Any password works in mock mode. Select role from dropdown.

---

## 📱 Screen Catalog

### Police Station (PS)
| Screen | Route | Description |
|--------|-------|-------------|
| Dashboard | `ps-dashboard` | KPIs, recent seizures, quick actions |
| Vehicle List | `ps-vehicle-list` | Filterable registry with bulk actions |
| New Seizure | `ps-new-seizure` | 6-step wizard with VAHAN/CCTNS |
| Vehicle Detail | `ps-vehicle-detail` | 8 tabs: Overview, Notices, Docs, etc. |
| Notice Tracking | `ps-notice-tracking` | 3-notice compliance table + drawer |

### SHO
| Screen | Route | Description |
|--------|-------|-------------|
| Approval Queue | `sho-approval-queue` | Pending seizures with approve/reject |

### Auction Cell
| Screen | Route | Description |
|--------|-------|-------------|
| Eligible Vehicles | `auc-eligible` | Vehicles cleared for auction |
| Create Lot | `auc-create-lot` | 6-step lot wizard |
| Live Auction | `auc-live-auction` | Real-time operator view |
| Sale Confirmation | `auc-sale-confirmation` | Post-auction payment flow |

### Bidder
| Screen | Route | Description |
|--------|-------|-------------|
| Browse Auctions | `bid-browse` | Public auction listing |
| Lot Detail | `bid-lot-detail` | Vehicle specs, inspection, terms |
| Bidding | `bid-bidding` | Real-time bidder interface |

### Admin
| Screen | Route | Description |
|--------|-------|-------------|
| Notice Rules | `adm-notice-rules` | Configurable compliance rules |
| User Management | `adm-users` | Officer accounts + roles |

---

## 🔗 External Integrations

### VAHAN API (Vehicle Registration)
- **Endpoint**: `VITE_VAHAN_API_URL`
- **Features**: Owner lookup, RC status, insurance, fitness, hypothecation
- **Used In**: PS New Seizure Step 1 & 3

### CCTNS (Crime & Criminal Tracking)
- **Endpoint**: `VITE_CCTNS_API_URL`
- **Features**: FIR status, court stay check, stolen vehicle check
- **Used In**: PS New Seizure Step 2

### Payment Gateway
- **Endpoint**: `VITE_PAYMENT_GATEWAY_URL`
- **Features**: EMD collection, sale payments, refunds, webhooks
- **Used In**: Bidder wallet, Finance reconciliation

### SMS/Email Gateway
- **Endpoints**: `VITE_SMS_API_URL`, `VITE_EMAIL_API_URL`
- **Features**: Notice delivery, auction alerts, OTP
- **Used In**: Notice tracking, Bidder notifications

### Document Storage
- **Endpoint**: `VITE_DOC_STORAGE_URL` (S3/Azure)
- **Features**: Upload/download, presigned URLs, versioning
- **Used In**: All document uploads (seizure memo, photos, valuation)

### e-Sign (Digital Signature)
- **Endpoint**: `VITE_ESIGN_API_URL`
- **Features**: Aadhaar eSign, DSC, approval signatures
- **Used In**: SHO approval, Sale certificate, Legal clearance

---

## 🧪 Development

### Adding New Screens

1. Create `src/screens/NewScreen.tsx`
2. Add to `ROUTES` in `src/App.tsx` with `roles` guard
3. Add to `roleMenus` in `src/nav.tsx`
4. Import shared UI from `src/shared/ui/` (barrel export via `src/shared/ui/index.ts`)

### Using API Service

```typescript
import { apiService } from '../api/service';

// In component
const vehicles = await apiService.getVehicles({ search: 'TS09' });
const seizure = await apiService.createSeizure(seizureData);
```

### Subscribing to Real-time Events

```typescript
import { wsService } from '../api/websocket';

// In useEffect
wsService.connect(token);
wsService.subscribe('auction:bid_placed', (msg) => {
  const bid = msg.payload as Bid;
  // Update UI
});
```

### Dispatching Notifications

```typescript
import { notificationService } from '../api/notifications';

notificationService.notifySeizureCreated(seizureId, regNo, 'SHO');
notificationService.notifyLotPublished(lotNumber, title, 'Bidder');
```

---

## 🚀 Deployment

### Build Output

```
dist/
├── index.html
├── robots.txt
└── assets/
    ├── index-<hash>.js
    └── index-<hash>.css
```

### Production Checklist

- [ ] Set `VITE_ENABLE_MOCK_API=false`
- [ ] Configure real `.env` with production API keys
- [ ] Deploy WebSocket server (Node.js/Go/Python)
- [ ] Set up HTTPS, CSP headers, HSTS
- [ ] Configure reverse proxy (Nginx/Apache)
- [ ] Set up database (PostgreSQL) + Redis (sessions)
- [ ] Enable VAHAN/CCTNS/Payment integrations
- [ ] Configure monitoring (Sentry, analytics)
- [ ] Set up CI/CD pipeline

### Docker Example

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
RUN npm run build
EXPOSE 8443
CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "8443"]
```

---

## 📚 Documentation

| File | Description |
|------|-------------|
| **README.md** | This file - complete project documentation |
| **PRD.md** | Product Requirement Document |
| **FRONTEND_DOC.md** | Frontend technical documentation |
| **RULES_AND_CONSTRAINTS.md** | Mandatory development rules & standards |
| **SETUP.md** | Installation & setup instructions |
| **AGENTS.md** | Project overview for AI agents |
| **CLAUDE.md** | AI agent instructions |

> `src/imports/Auction.md` (Figma design specification) is referenced in the PRD but not yet committed to this repository. The implemented UI follows the design tokens and component structure described in `FRONTEND_DOC.md` and `src/index.css`.

---

## 📄 License

Telangana Police — Internal Government System

---

## 🤝 Contributing

1. Follow the existing code style (oxfmt)
2. Maintain TypeScript strict mode
3. Add types to `src/api/types.ts` for new entities
4. Update mock store if adding new data
5. Document API changes in this README

---

## 📞 Support

- **IT Helpdesk**: 040-2329-0000
- **Email**: it-support@telangana.gov.in
- **Project**: SVAMS v1.0 — Seized Vehicle Auction Management System

---

*Last updated: October 2026*
*Built with React 19 + Vite 8 + Tailwind CSS v4*