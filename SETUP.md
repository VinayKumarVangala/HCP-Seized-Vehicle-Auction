# SVAMS — Setup Instructions

**Document ID:** SVAMS-SETUP-2026-001  
**Version:** 1.0  
**Date:** November 6, 2026  
**Project:** Seized Vehicle Auction Management System (SVAMS)

---

## 1. Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | 22+ | Required for Vite + React 19 |
| npm | 10+ | Package manager (pnpm also supported) |
| Git | 2.40+ | Version control |

Verify installation:

```bash
node --version   # v22.x or higher
npm --version    # 10.x or higher
```

---

## 2. Installation

### Clone / Open the project

```bash
cd "D:\PROJECTS\HCP\Police Seized Vehicle Auction"
```

### Install dependencies

```bash
npm install
```

### Environment configuration

Copy the template and fill in your values:

```bash
cp .env.example .env
# Edit .env with your actual values (API keys, URLs, etc.)
```

> **⚠️ Security**: Never commit `.env` with real secrets. Only `.env.example` is committed to version control. `.env` is gitignored.

### Required environment variables

| Variable | Description | Example | Required |
|----------|-------------|---------|----------|
| `VITE_APP_URL` | Frontend URL | `http://localhost:8443` | Yes |
| `VITE_API_URL` | Backend API URL | `http://localhost:3001/api` | Yes |
| `VITE_WS_URL` | WebSocket URL | `ws://localhost:3001` | Yes |
| `VITE_AUTH_COOKIE_NAME` | Session cookie name | `svams_session` | Yes |
| `VITE_SESSION_TIMEOUT` | Session timeout (ms) | `3600000` | Yes |
| `VITE_ENABLE_MOCK_API` | Use mock API | `true` | Yes (v1) |
| `VITE_ENABLE_WEBSOCKETS` | Enable WebSocket | `true` | Yes |
| `VITE_MOCK_DELAY_MS` | Simulated latency | `300` | No |

External integration placeholders (VAHAN, CCTNS, Payment, SMS, Email, Storage, e-Sign) are in `.env.example` and are not required for v1 mock development.

---

## 3. Running the application

### Development server

```bash
npm run dev
```

The Vite dev server starts on `http://localhost:8443` (configured in `vite.config.ts`).

### Production build

```bash
# Type-check + bundle for production
npm run build

# Preview production build locally
npm run preview
```

### Code formatting

```bash
npm run format
```

> Note: The project uses `oxfmt`. Run this before committing (enforced by R-003 / V-003).

---

## 4. Login credentials

Enter the **Employee ID** and **Password** manually on the login screen. The system auto-determines the role from the Employee ID.

| Role | Employee ID | Password | Name | Home Route |
|------|-------------|----------|------|------------|
| PS Officer | `TS-PS-0312` | `PS@2026` | Ravi Kumar | `/ps-dashboard` |
| SHO | `TS-SHO-0087` | `SHO@2026` | Suresh Reddy | `/sho-approval-queue` |
| Legal Officer | `TS-LEG-0024` | `Legal@2026` | Anita Rao | `/legal-dashboard` |
| Auction Cell | `TS-AUC-0011` | `AUC@2026` | Karthik Naidu | `/auc-dashboard` |
| Finance Officer | `TS-FIN-0033` | `Fin@2026` | Lakshmi Devi | `/fin-dashboard` |
| Admin | `TS-ADM-0001` | `Admin@2026` | Srinivas IPS | `/adm-dashboard` |
| Bidder | `TS-BID-0247` | `Bid@2026` | Mohammed Ismail | `/bid-dashboard` |

> These credentials are defined in `src/api/mockStore.ts` (`USER_PASSWORDS`).  
> They are mock-only and have no connection to any real authentication system.

---

## 5. Project structure

```
src/
├── main.tsx              # React entry point
├── App.tsx               # Root component, routing, AuthProvider
├── index.css             # Tailwind v4 + global styles + theme tokens
├── nav.tsx               # Navigation context, types, role menus
├── contexts/
│   └── AuthContext.tsx   # Session auth, permissions, roles
├── api/
│   ├── types.ts          # All TypeScript interfaces
│   ├── mockStore.ts      # In-memory database (full CRUD)
│   ├── service.ts        # API service layer (mock/real swappable)
│   ├── websocket.ts      # WebSocket client with reconnect/heartbeat
│   └── notifications.ts  # Cross-role real-time notification service
├── components/
│   └── AppShell.tsx      # Layout shell (sidebar + topbar + logos)
├── shared/
│   └── ui/               # Shared UI component library
│       ├── index.ts      # Barrel export
│       ├── Button.tsx
│       ├── Inputs.tsx
│       ├── DataDisplay.tsx
│       ├── FormComponents.tsx
│       └── Icons.tsx     # 40+ SVG icons
├── routes/
│   └── AppRoutes.tsx     # Role-based routing with guards
└── screens/              # All role-based screens
```

---

## 6. Docker (v3)

### Development / LAN

```bash
cp .env.docker .env          # optional; defaults work for a dev box
docker compose up -d --build
```

Open `http://<this-machine-ip>:8080` from any device on the network. The API creates the schema (`server/migrations`) and seeds the HCP Range → Zone → Division → PS hierarchy at startup.

Demo accounts (dev only, `SEED_DEMO=true`), password `Demo@2026svams`:

| Employee ID | Role | Scope |
|---|---|---|
| `SUPERADMIN` | Super Admin | all (must change password at first login) |
| `SHO-CHARMINAR`, `SHO-BANJARAHILLS` | SHO | own station |
| `PA-CITY` | Police Admin | city-wide |
| `PA-SOUTH` | Police Admin | Charminar + Golconda zones |
| `RTO-01` | RTO Inspector | — |
| `AI-01` | Auction Incharge | city-wide |
| `AA-01` | Auction Admin | — |

Upgrading from a v2 database: the v3 schema is a new baseline, so recreate the volume with `docker compose down -v`.

### Production

```bash
cp .env.docker .env   # set NODE_ENV=production, POSTGRES_PASSWORD, JWT_SECRET,
                      # DATA_ENCRYPTION_KEY, SUPERADMIN_EMPLOYEE_ID, SUPERADMIN_PASSWORD
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

The overlay refuses to start without those secrets, removes the DB port, disables demo data, rotates logs and runs a nightly `pg_dump` into `./backups`. Terminate TLS in front of the web container (load balancer or outer reverse proxy) and set `TRUST_PROXY=2` when you add that extra hop.

---

## 7. Production deployment checklist

- [ ] `npm run build` completes without errors
- [ ] `VITE_ENABLE_MOCK_API=false` in production `.env`
- [ ] Production `.env` configured with real API keys
- [ ] WebSocket server running and accessible
- [ ] PostgreSQL database provisioned
- [ ] Redis provisioned for session storage
- [ ] HTTPS with valid SSL certificate
- [ ] Content Security Policy headers configured
- [ ] Reverse proxy (Nginx/Apache) configured
- [ ] VAHAN/CCTNS/Payment integrations enabled
- [ ] Monitoring (Sentry, analytics) configured
- [ ] CI/CD pipeline set up

See `RULES_AND_CONSTRAINTS.md` section 8 for the full pre-deployment checklist.

---

## 8. Support

- **IT Helpdesk**: 040-2329-0000
- **Email**: it-support@telangana.gov.in
- **Project**: SVAMS v1.0 — Seized Vehicle Auction Management System
