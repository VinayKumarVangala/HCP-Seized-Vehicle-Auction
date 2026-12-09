# SVAMS — Seized Vehicle Auction Management System

> **Hyderabad City Police** | One platform for unclaimed and seized vehicles, from the station register to auction or scrap disposal, with a public portal for citizens.

![SVAMS Logo](./public/assets/logos/hyd-city-police.png)

---

## Contents

1. [Overview](#overview)
2. [Workflow](#workflow)
3. [Roles](#roles)
4. [Proofs before an auction](#proofs-before-an-auction)
5. [Architecture](#architecture)
6. [Getting started](#getting-started)
7. [Deployment](#deployment)
8. [Security](#security)
9. [Documentation](#documentation)

---

## Overview

SVAMS replaces the paper registers for vehicles that police stations hold without a claimant. Each vehicle gets a lifecycle that the system enforces:

- **Police stage**: registration with photos, TGPAU (stolen-vehicle) check, three notices, unclaimed recommendation, ownership claims.
- **UV Cell**: proclamation batches with the Commissioner's order, publication, claim period, hand-off to the auction side, court holds.
- **Auction stage**: RTO batches, classification as scrap or roadworthy by the Auction Inspector, valuation, disposal proposal and CP order, auction events with lots, results, payments, handover, scrap disposal, re-claims.
- **Citizen portal** (no login, English / Telugu): search listed vehicles (masked), see auctions, request a vehicle back with a one-time code, track the request.

Every list can be filtered by source (Traffic / Law & Order), every import has a downloadable template and a review-and-fix step, every change is in the activity log, and exports are available as CSV, XLSX and PDF.

---

## Workflow

```
Registered → TGPAU → Notice 1–3 → Unclaimed → Proclamation (CP order) → Claim period
   │                                                                      │
   └──── claim / court hold at any stage ────────────────┐                ▼
                                                         │      Hand-off to auction
                                                         ▼                │
RTO batch → Auction Inspector: scrap / roadworthy + certificate → Valuation (roadworthy)
   → Disposal proposal → CP order → Auction event → Sold (payment, handover) / Unsold
                                  └→ Scrap disposal
```

The full plan, rules and change notes are in [`docs/FEATv3.md`](docs/FEATv3.md).

---

## Roles

| Role | Works on | Home |
|---|---|---|
| **Super Admin** | Users, masters, settings; reads everything; full activity log | `/admin` |
| **SHO** | Own station: registration, TGPAU, notices, unclaimed, claims, online requests | `/sho` |
| **Police Admin** (UV Cell) | City or assigned zones: proclamations, CP orders, claim period, hand-off, court holds | `/uv` |
| **Auction Inspector** (code `RTOInspector`) | Batches forwarded to them: classification and certificate proof | `/rto` |
| **Auction Incharge** | Valuations, results, sale proof, bid evaluation, payments, handover, scrap disposal, re-claims | `/auction/desk` |
| **Auction Admin** | RTO batches, proposals, CP orders, auction events, approvals; auction-stage activity log | `/auction` |

Citizens use the portal at `/` without an account. Staff sign in from **Login** (top right) at `/login`.

---

## Proofs before an auction

| Proof | Uploaded by | When |
|---|---|---|
| Classification certificate (scrap / roadworthy) | Auction Inspector assigned to the batch | After classifying |
| Valuation report with assessed value | Auction Incharge (**Valuations**) | Roadworthy vehicles, before the proposal |
| Sale proof | Auction Incharge | Each sold lot |
| Bid evaluation sheet | Auction Incharge | Each auction, once held |

Uploads are optional when the step is recorded, and anything missing carries a **“… missing”** badge. Submitting a proposal, applying the CP order and closing an event show a caution listing what is missing (continue or go back). An auction **cannot be scheduled** while any lot lacks its certificate or, for roadworthy vehicles, the valuation report.

---

## Architecture

```
Browser ──► web (nginx: React app, security headers, rate limits) ──/api──► api (Express 5) ──► PostgreSQL 16
                                                                          └─► uploads volume
backup (nightly pg_dump + uploads archive → ./backups)                 [production overlay]
```

| Layer | Technology |
|---|---|
| Web | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, React Router 7 |
| API | Node 22, Express 5, Drizzle ORM, zod validation, PDFKit / ExcelJS exports |
| Data | PostgreSQL 16; field encryption for phone numbers and buyer IDs |
| Delivery | Docker Compose; `docker-compose.prod.yml` for production |

```
src/        React app (screens/, components/, api/service.ts, shared/ui/)
server/     API (src/routes, src/lib, src/db/schema, migrations/)
scripts/    smoke.mjs
docs/       FEATv3.md, DEPLOYMENT.md
```

---

## Getting started

```bash
docker compose up -d --build        # http://localhost:8080
node scripts/smoke.mjs --workflow   # optional: check the whole workflow
```

Development accounts (each with its own password, no forced change) are listed in [`SETUP.md` §4.1](SETUP.md#41-development-mode-docker-compose-up-node_envdevelopment-seed_demotrue). Local development without the app containers, checks and formatting: [`SETUP.md`](SETUP.md).

---

## Deployment

```bash
cp .env.docker .env    # set the [prod] secrets
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
node scripts/smoke.mjs https://<host>
```

Secrets, TLS, backups and restore, upgrades and troubleshooting: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

---

## Security

- Staff passwords hashed with bcrypt; lock-out after repeated failures; forced change of one-time passwords; sessions revoked on role or password changes.
- Role permissions and station / zone scope checked by the API on every request; the UI only hides what the API would refuse.
- Public API returns masked data only; exact registration or chassis search reveals one vehicle; CAPTCHA and SMS one-time codes for requests; per-IP rate limits in nginx and the API.
- CSP, X-Frame-Options, nosniff, Referrer-Policy and Permissions-Policy headers; the database is never published in production.
- Uploads limited to 5 MB and to allowed types, served only to roles that may read them.
- Every change, import and upload is in the activity log with before / after values.

---

## Documentation

| File | Description |
|---|---|
| [`USERSMANUAL.md`](USERSMANUAL.md) | User manual for every role, with screenshots (knowledge transfer) |
| [`mobile/README.md`](mobile/README.md) | SVAMS Field Android app: plan, review, decisions, build and release |
| [`SETUP.md`](SETUP.md) | Setup, development accounts, Docker |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Production deployment |
| [`docs/FEATv3.md`](docs/FEATv3.md) | v3 plan, rules and change notes |
| [`FRONTEND_DOC.md`](FRONTEND_DOC.md) | Screens and shared components |
| [`RULES_AND_CONSTRAINTS.md`](RULES_AND_CONSTRAINTS.md) | Development rules |
| [`CHANGELOG.md`](CHANGELOG.md) | Changes per phase |
| [`PRD.md`](PRD.md) | Original product requirements (v1) |
| [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) | Guidance for AI agents |

---

Hyderabad City Police — internal government system. *Last updated: December 2026.*
