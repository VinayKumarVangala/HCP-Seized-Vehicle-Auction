# SVAMS — Setup Instructions

**Document ID:** SVAMS-SETUP-2026-001  
**Version:** 3.7  
**Date:** December 5, 2026  
**Project:** Seized Vehicle Auction Management System (SVAMS)

---

## 1. Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Docker Desktop / Docker Engine | 24+ with Compose v2 | Runs the database, API and web app |
| Node.js | 22+ | Local development, type checks, `scripts/smoke.mjs` |
| npm | 10+ | Package manager |
| Git | 2.40+ | Version control |

---

## 2. Quick start (Docker)

```bash
cp .env.docker .env           # optional for a dev box; the defaults work
docker compose up -d --build
```

Open `http://localhost:8080` (or `http://<this-machine-ip>:8080` from the LAN). `/` is the public citizen portal; staff sign in from **Login** (top right) at `/login` with the accounts in §4. The API creates and migrates the schema at startup (`server/migrations`) and seeds the HCP hierarchy and the development accounts.

Check the stack:

```bash
node scripts/smoke.mjs                # read-only checks
node scripts/smoke.mjs --workflow     # + a full police → auction run (creates test vehicles)
```

> **Security**: never commit `.env`. `.env.docker` is the committed template.

---

## 3. Local development (without the app containers)

```bash
npm install && (cd server && npm install)
docker compose up -d db                       # PostgreSQL on 127.0.0.1:5432
cp server/.env.example server/.env            # set DATABASE_URL, JWT_SECRET, DATA_ENCRYPTION_KEY, SEED_DEMO=true
(cd server && npm run dev)                    # API on http://localhost:3001
npm run dev                                   # web on http://localhost:8443
```

The web client reads `VITE_API_URL` (see `.env.example`; default `http://localhost:3001/api`). Add `http://localhost:8443` to `CORS_ORIGINS` in `server/.env`.

### Checks before a commit

```bash
npx tsc --noEmit && (cd server && npx tsc --noEmit)
npm run build
npm run format
```

Database changes: edit `server/src/db/schema/*`, then `cd server && npm run db:generate -- --name <change>`; the migration runs at the next API start.

---

## 4. Login credentials

Sign-in always goes to the API (v3 has no mock login). Staff sign in at `/login` with their **Employee ID** and password; the public citizen portal is at `/` and needs no login. Five wrong passwords lock an account for a while. Sign-ins are also rate-limited per address: the API allows 10 in 15 minutes (restart the `api` container to clear it on a dev box) and nginx 10 auth requests a minute. A **429 Too many requests** means wait, not a wrong password.

### 4.1 Development mode (`docker compose up`, `NODE_ENV=development`, `SEED_DEMO=true`)

Like production, every account has **its own password**; unlike production, nobody has to change it at first sign-in. Each start of the `api` container resets these accounts to the passwords below (and clears lock-outs), so they always work on a dev box. A password changed in the app lasts until the next restart.

| Employee ID | Password | Role | Home after login | Scope |
|---|---|---|---|---|
| `SUPERADMIN` | `SuperAdmin@2026` (from `SUPERADMIN_PASSWORD` in `.env`) | Super Admin | `/admin` | everything |
| `SHO-CHARMINAR` | `Charminar@2026` | SHO | `/sho` | Charminar PS |
| `SHO-BANJARAHILLS` | `Banjara@2026` | SHO | `/sho` | Banjara Hills PS |
| `PA-CITY` | `PaCity@2026` | Police Admin (UV Cell) | `/uv` | city-wide |
| `PA-SOUTH` | `PaSouth@2026` | Police Admin (UV Cell) | `/uv` | Charminar + Golconda zones |
| `RTO-01` | `Inspector@2026` | Auction Inspector | `/rto` | batches forwarded to them |
| `AI-01` | `Incharge@2026` | Auction Incharge | `/auction/desk` | city-wide auction stage |
| `AA-01` | `AucAdmin@2026` | Auction Admin | `/auction` | city-wide auction stage |

The Super Admin password comes from `SUPERADMIN_PASSWORD` in `.env`; it must have at least 10 characters including a letter and a digit, or it is ignored. Change it there and restart the `api` container to use another one. The demo passwords are set in `server/src/db/seed-demo.ts`.

Other accounts on the dev database (`AI-BROWSER*`, `RTO-BROWSER2`, `*-SMOKE`, `SHO-TEST`) were made by tests. They have one-time passwords or are inactive; ignore them, or reset them from **Users and Access**.

### 4.2 Production mode (`docker-compose.prod.yml`, `NODE_ENV=production`)

There are **no demo accounts**; the server refuses to start with `SEED_DEMO=true`. Only one account exists after the first start:

| Employee ID | Password | Notes |
|---|---|---|
| value of `SUPERADMIN_EMPLOYEE_ID` | value of `SUPERADMIN_PASSWORD` | both required in `.env`; must be changed at first sign-in |

The Super Admin then creates every other account (SHO, Police Admin, Auction Inspector, Auction Incharge, Auction Admin) under **Users and Access**. The Auction Admin can also create Auction Incharge and Auction Inspector accounts. Each new account gets a one-time temporary password, shown once, which the user must change at first sign-in. Never use any password from this file in production. After the first start, `SUPERADMIN_PASSWORD` can be removed from `.env`, because it is only read when no Super Admin exists.

---

## 5. Project structure

```
src/            React app — screens/, components/, api/ (service.ts, types.ts), shared/ui/, nav.tsx, App.tsx
server/         API — src/routes, src/lib, src/db/schema, migrations/
scripts/        smoke.mjs
docs/           FEATv3.md (plan and change notes), DEPLOYMENT.md
nginx.conf      Web container: static files, /api proxy, security headers, rate limits
docker-compose.yml, docker-compose.prod.yml, Dockerfile, server/Dockerfile
```

`FRONTEND_DOC.md` describes the screens and shared components.

---

## 6. Docker (v3)

### Development / LAN

```bash
cp .env.docker .env          # optional; defaults work for a dev box
docker compose up -d --build
```

Open `http://<this-machine-ip>:8080` from any device on the network. The API creates the schema (`server/migrations`) and seeds the HCP Range → Zone → Division → PS hierarchy at startup.

Demo accounts (dev only, `SEED_DEMO=true`): each has its own password, with no forced change at first login; see [4.1](#41-development-mode-docker-compose-up-node_envdevelopment-seed_demotrue) for the list.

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

## 7. Production deployment

Follow `docs/DEPLOYMENT.md`. In short:

- [ ] `.env` from `.env.docker` with `POSTGRES_PASSWORD`, `JWT_SECRET`, `DATA_ENCRYPTION_KEY`, `SUPERADMIN_EMPLOYEE_ID`, `SUPERADMIN_PASSWORD` (and the SMS webhook for citizen one-time codes)
- [ ] `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`
- [ ] TLS in front of the web container; `TRUST_PROXY` set to the number of proxies
- [ ] `node scripts/smoke.mjs https://<host>` passes
- [ ] Super Admin signs in, sets a new password and creates the staff accounts
- [ ] Nightly backups appear in `./backups` and are copied off the host; a restore was tested

---

## 8. Support

- **IT Helpdesk**: 040-2329-0000
- **Email**: it-support@telangana.gov.in
- **Project**: SVAMS v3 — Seized Vehicle Auction Management System
