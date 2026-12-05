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

Sign-in always goes to the API (v3 has no mock login). Staff sign in at `/login` with their **Employee ID** and password; the public citizen portal is at `/` and needs no login. Five wrong passwords lock an account for a while, and repeated attempts from one address are rate-limited (restart the `api` container to clear the limit on a dev box).

### 4.1 Development mode (`docker compose up`, `NODE_ENV=development`, `SEED_DEMO=true`)

Demo accounts are created at startup. Password for all of them: **`Demo@2026svams`**.

| Employee ID | Role | Home after login | Scope |
|---|---|---|---|
| `SUPERADMIN` | Super Admin | `/admin` | everything (see note below) |
| `SHO-CHARMINAR` | SHO | `/sho` | Charminar PS |
| `SHO-BANJARAHILLS` | SHO | `/sho` | Banjara Hills PS |
| `PA-CITY` | Police Admin (UV Cell) | `/uv` | city-wide |
| `PA-SOUTH` | Police Admin (UV Cell) | `/uv` | Charminar + Golconda zones |
| `RTO-01` | RTO Inspector | `/rto` | batches forwarded to them |
| `AI-01` | Auction Incharge | `/auction/desk` | city-wide auction stage |
| `AA-01` | Auction Admin | `/auction` | city-wide auction stage |

Super Admin note: on a fresh database `SUPERADMIN` signs in with `SUPERADMIN_PASSWORD` from `.env` (default `Demo@2026svams` when unset) and must set a new password at first sign-in. On the current shared dev database it was already changed during testing to **`SuperAdmin2026x`**. To start over with the defaults, run `docker compose down -v` and `docker compose up -d --build`; this deletes all data.

Other accounts on the dev database (`AI-BROWSER*`, `RTO-BROWSER2`, `*-SMOKE`, `SHO-TEST`) were made by tests. They have one-time passwords or are inactive; ignore them, or reset them from **Users and Access**.

### 4.2 Production mode (`docker-compose.prod.yml`, `NODE_ENV=production`)

There are **no demo accounts**; the server refuses to start with `SEED_DEMO=true`. Only one account exists after the first start:

| Employee ID | Password | Notes |
|---|---|---|
| value of `SUPERADMIN_EMPLOYEE_ID` | value of `SUPERADMIN_PASSWORD` | both required in `.env`; must be changed at first sign-in |

The Super Admin then creates every other account (SHO, Police Admin, RTO Inspector, Auction Incharge, Auction Admin) under **Users and Access**. The Auction Admin can also create Auction Incharge and RTO Inspector accounts. Each new account gets a one-time temporary password, shown once, which the user must change at first sign-in. Never use `Demo@2026svams` or any value from this file in production. After the first start, `SUPERADMIN_PASSWORD` can be removed from `.env`, because it is only read when no Super Admin exists.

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

### Citizen portal: one-time codes (v3.6)

Reclaim requests and Track on the public portal send a 6-digit code by SMS.

| Variable | Purpose |
|---|---|
| `SMS_WEBHOOK_URL` | The API POSTs `{"to":"+91XXXXXXXXXX","message":"..."}` here (the department's SMS gateway, or a small adapter in front of it). A 2xx answer means sent. |
| `SMS_WEBHOOK_TOKEN` | Optional; sent as `Authorization: Bearer <token>`. |
| `PUBLIC_BASE_URL` | Optional public address (e.g. `https://svams.example.gov.in`) used for the Track link in SMS. |

- **Development, no webhook:** the code is written to the API log (`[sms:dev]`) and shown on the page as "Test mode". Any 10-digit mobile starting 6–9 works.
- **Production, no webhook:** online requests are switched off; the portal tells citizens to visit the police station. Listing, search and auctions still work.
- Limits: 6 code requests per address per 10 minutes, 3 per mobile per 15 minutes. On a dev box, `docker compose restart api` clears the in-memory limits.
- Portal settings (Super Admin → Workflow Settings): documents to bring, helpline number, whether reserve prices are public, days to visit the station.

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
