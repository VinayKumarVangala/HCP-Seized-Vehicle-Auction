# SVAMS Changelog

All notable changes to this project are documented here.

---

## [3.0.0-dev] — Unreleased (branch `feat/v3`)

Plan: `docs/FEATv3.md` (rev 2). Branch cut from `v2` at `9def8d5`.

### Planning — 2026-12-04
- **Added** `docs/FEATv3.md`: role consolidation to 5 staff roles (Super Admin, SHO, Police Admin, RTO Inspector, Auction Incharge, Auction Admin) plus a public citizen portal; Traffic / Law & Order as the platform-wide vehicle source; police-to-auction hand-off; per-role dashboards; permission matrix; screen mapping.
- **Rev 2 decisions** recorded in `docs/FEATv3.md`: Observer role dropped (D1); zone scoping built on the official Range → Zone → Division → PS hierarchy from `reference/` (D2); every import uses the PS template pattern with per-row Edit links (D3); scoped activity logs (D4); `/` is the public portal with Login top-right (D5); mandatory security baseline (D6); real PostgreSQL only, production compose profile (D7).
- **Phases** v3.0 – v3.7 defined (`docs/FEATv3.md` §11).
- **Kept** the uncommitted `.dockerignore` fix (nginx.conf was excluded from the web build context, so the image could not copy it).

### v3.0 Platform foundation — 2026-12-04
**Breaking:** the database schema was re-baselined. Existing v2 dev databases must be recreated (`docker compose down -v`); a dump of the previous dev DB was kept in `backups/` (git-ignored).

Server
- **Express 5** (async route errors now reach the error handler instead of crashing the process); `express-rate-limit` added.
- **Config validation** (`server/src/config.ts`): the API refuses to start on missing/invalid env; in production it also rejects placeholder or short `JWT_SECRET`, `CORS_ORIGINS=*`, `SEED_DEMO`, and a missing 32-byte `DATA_ENCRYPTION_KEY`.
- **Roles** reduced to `SuperAdmin, SHO, PoliceAdmin, RTOInspector, AuctionIncharge, AuctionAdmin` (FEATv3 §3).
- **Organisation hierarchy** tables `ranges → zones → divisions → police_stations` (with `wing` Law & Order / Traffic), seeded from `reference/Know Your Police Station.html`: 2 ranges, 7 zones, 26 divisions, 73 L&O stations (`server/src/db/data/hcp-hierarchy.ts`). Users carry `policeStationId` (SHO) or `zoneIds` (Police Admin / Auction Incharge; empty = city-wide).
- **Migrations** regenerated as `server/migrations/0000_v3_baseline.sql` (Drizzle) and applied by the API at startup under a Postgres advisory lock; Postgres init scripts are no longer used. `db:generate` runs drizzle-kit through tsx.
- **Bootstrap** seeds hierarchy, departments, system-config defaults and the first Super Admin from `SUPERADMIN_*` env (forced password change); dev-only demo accounts via `SEED_DEMO` (`server/src/db/seed-demo.ts`).
- **Auth hardening**: bcrypt cost 12; password policy (10+ chars, letter + digit); generic login error with constant-time dummy hash; lockout for 15 min after 5 failures; per-IP login limit; JWT carries a `tokenVersion` so password change / disable revokes old tokens; user re-loaded from the DB on every request; `POST /auth/change-password`, `POST /auth/logout`.
- **Activity log** (`activity_logs`, `server/src/lib/activity.ts`, `GET /api/v1/activity-logs`): append-only; scope per FEATv3 D4 — own actions; Police Admin also sees SHOs in their zones; Auction Admin also sees Auction Incharge and RTO Inspector; Super Admin sees everyone. Login success/failure/lockout are logged.
- Helmet, `x-powered-by` off, `trust proxy`, global API rate limit, 1 MB JSON limit, JSON 404 for unknown `/api` routes, health check pings the DB (503 when down), graceful shutdown.

Docker & deployment
- `docker-compose.yml` (dev/LAN): real API by default (`VITE_ENABLE_MOCK_API=false`), DB published on 127.0.0.1 only, `uploads` volume, api healthcheck gates web start, no init SQL mounts.
- **New** `docker-compose.prod.yml` overlay: mandatory secrets (`:?`), `NODE_ENV=production`, no DB port, demo seeding off, log rotation, nightly `pg_dump` backup service (14-day retention to `./backups`).
- nginx: fixed API proxy (path forwarded unchanged — the earlier `/api/v1/` target produced `/api/v1/v1/...`); `server_tokens off`; CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP; per-IP request limits (stricter on `/api/v1/auth/`); 6 MB body limit; `index.html` never cached; dotfiles and source maps denied. Proxy settings in `nginx-proxy-params.inc`.
- API image runs as the non-root `node` user and ships `migrations/`; healthchecks use `127.0.0.1` (busybox `localhost` resolved to IPv6 and reported the web container unhealthy).
- `.env.docker` template rewritten for the new variables (no secrets).

Frontend
- Real-API login now calls `/api/v1/auth/login`. The UI itself still uses the v2 roles and screens; it moves to the v3 roles and API in v3.1.

Verified: server and web `tsc --noEmit`, `npm run build`, clean `docker compose up --build` (all three containers healthy), login / lockout / activity-log scoping through nginx.

### v3.1 Roles, RBAC and organisation — 2026-12-04
Server
- **Permission matrix** (`server/src/lib/permissions.ts`, FEATv3 §4) with `requirePermission(...)`; `MANAGEABLE_ROLES` (Super Admin: all roles; Auction Admin: Auction Incharge and RTO Inspector only).
- **Scope helpers** (`server/src/lib/scope.ts`): `stationScope()` builds the station / zone condition inside the query; `assertStationInScope()` answers 404 for out-of-scope ids so their existence is not revealed.
- **New APIs**: `GET /org/tree` (ranges → zones → divisions with L&O / Traffic station counts); `GET|POST|PATCH /police-stations` (scoped list and detail, Super Admin create / edit / deactivate); `GET|POST|PATCH /users`, `POST /users/:id/reset-password`, `POST /users/:id/unlock`; `GET /system-config`, `PUT /system-config/:key` (known keys only, each range-checked). Every change writes an activity-log entry with before / after values (no password hashes).
- Accounts get a one-time 12-character temporary password (created or reset) and must change it at first sign-in; role, station, zone or status changes and resets revoke existing sessions. Admins cannot change their own role or deactivate themselves.
- **Forced password change** enforced on the server: while `mustChangePassword` is set, only `/auth/me`, `/auth/change-password` and `/auth/logout` are allowed (403 `PASSWORD_CHANGE_REQUIRED`).
- Non-UUID ids in URLs return 404 instead of a database error (`idParam`). Profile now includes `lockedUntil`.

Web
- **Six v3 roles** replace the ten v2 roles in `RoleCode`; v2 roles survive only as `LegacyRoleCode` for the mock store and unrouted legacy screens (removed in v3.7). Mock login and mock passwords removed — sign-in is always against the API.
- **Public portal at `/`** (D5): Home with search, Unclaimed vehicles, Auctions, Track request (empty states until the public API in v3.6), How to claim; **Login** top-right, **Go to dashboard** when signed in. `/login` has "Back to public portal", returns the user to the page they asked for (same-app paths only), and shows a notice when a session expired.
- **Staff route trees** `/admin`, `/sho`, `/uv`, `/rto`, `/auction`, `/auction/desk`, `/account`; each role sees only its own sidebar. v2 routes are no longer routed.
- **AuthContext** rewritten: JWT session re-validated with `/auth/me` on load, cleared on any 401 or token expiry, `can(permission)` from the mirrored matrix (`src/api/permissions.ts`); `staffApi` + `ApiError` in `src/api/service.ts`.
- **AppShell** rewritten lean: logos, role and scope (station or zones), account menu (My account, Change password, Public portal, Sign out). The v2 mock notification drawer, mock export / import and global search were removed; real versions come in v3.2.
- **Screens**: role dashboards (scope card + server-scoped recent activity; Super Admin tiles from live data), Users and Access (filters, create / edit with station or zone scope, reset password with one-time display, unlock, deactivate, `?edit=<id>` deep links), Police Stations master (filters, add Traffic stations, edit, deactivate), Workflow Settings, My account, Change password (also the forced first-login step).
- **Fixes**: shared icons rendered their SVG markup as text (all `shared/ui` icons were blank); shared `Checkbox` printed its label twice.
- Removed superseded `AdmDashboard` and v2 `AdminUsers` screens.

Docs: FEATv3 rev 2.1 note — bulk user / station import moves to v3.2 to be built on the shared ImportFlow. SETUP §4 now describes real sign-in and the demo accounts.

Tooling note: `oxfmt` with the repo's no-semicolon setting removes the `;` separators inside one-line type literals (`{ a: string; b: number }`) and the parentheses in `(A & B)[]`, producing invalid TypeScript. Formatted files were repaired with comma separators and named types; run `npx tsc --noEmit` after formatting.

Verified: server and web `tsc --noEmit`, `npm run build`, Docker rebuild; API checks through nginx — zone-scoped Police Admin lists only its zones' stations and gets 404 for another zone's station, SHO sees one station, SHO is refused user / station management, Auction Admin sees and manages only its staff, temporary password blocks other APIs until changed, role change revokes the old token, self-lockout refused, setting range check; browser checks — public home, login redirect and return, Super Admin users / stations / dashboard, SHO dashboard on mobile, sign-out back to `/`, no console or CSP errors.

---

### v3.2 Shared building blocks — 2026-12-04
Exit check passed on Docker. A station import and a user import each went through template → upload → fix rows → import → job page → activity entry → "Edit" link, which opened the created record. Rollback, approval orders and exports were also checked per role.

Server
- **Bulk import framework** (`server/src/lib/imports.ts`, `routes/imports.ts`). Each import type declares its columns once, and the template, the checks, the row editor and the apply step all follow from that declaration.
  - Tables: `import_jobs`, `import_job_rows`.
  - Endpoints: `GET /imports/types`, `GET /imports/:type/template`, `POST /imports/:type/preview`, `GET /imports/jobs[/:id]`, `PUT /imports/jobs/:id/rows/:rowNo`, `POST /imports/jobs/:id/apply|rollback|cancel`.
  - **Template:** a CSV with the header, one example row and `#` column notes. If the example row is left in, it is flagged.
  - **Limits:** RFC 4180 parsing, at most 2000 rows, and a 5 MB JSON limit on `/imports` only.
  - **Checks:** within-file duplicate detection. Rows are re-checked whenever any row is edited, and again immediately before they are written.
  - **Apply:** each row is claimed atomically, so a double click or a second tab cannot create a record twice.
  - **Logging:** every created record is logged with `importJobId` and an entity link.
  - **Rollback:** within 24 h; it deactivates the created records.
- **Import types:**
  - **Police stations:** wing aliases `L&O` / `TRF`; division by code.
  - **User accounts:** roles limited to the ones the importer may manage; SHO station code; zone codes separated by `;`. A one-time temporary password is returned per account and not stored.
- **File uploads** (`lib/files.ts`, `POST /files`, `GET /files/:id`):
  - Raw body, at most 5 MB.
  - The file type comes from its content (PDF/JPEG/PNG); the name and browser type are ignored.
  - Files are stored under random names in `UPLOAD_DIR`, with a SHA-256 hash.
  - JPEG EXIF/XMP/IPTC segments are removed, which drops GPS location.
  - Downloads need sign-in and permission, and are sent as attachments with `no-store` and a sandbox CSP.
  - Table: `stored_files`.
- **Approval orders** (`routes/approval-orders.ts`, table `approval_orders`):
  - Type, reference, date (not in the future), authority, outcome, remarks, optional link to a record, and a mandatory scanned copy.
  - Police and auction registers are kept separate; Super Admin reads both. Create and edit need `approval-order:record`.
  - Edits are logged with before/after values and `approvalOrderId`.
- **Export Builder** (`lib/reports.ts`, `lib/export-writers.ts`, `routes/exports.ts`, table `export_logs`):
  - Reports: users, police stations, activity log, approval orders, import history. Each report applies the same scope as its screen.
  - 20-row preview; downloads of at most 10 000 rows.
  - Formats: CSV with a BOM, XLSX (exceljs: frozen header, filter, "About" sheet) and landscape PDF (pdfkit: letterhead logos, repeated header row, page numbers).
  - Spreadsheet formula injection is neutralised in CSV and XLSX.
  - Every download is logged.
- `temporaryPassword()` moved to `lib/password.ts` (shared by user create and import). Letterhead logos are copied to `server/assets/` and shipped in the API image.
- Migration `0001_v3_2_platform.sql` adds the five tables.

Frontend
- **Bulk imports** (`/imports`, `/imports/:id`; Super Admin and Auction Admin):
  - Per-type cards with the accepted columns, a template download and CSV upload.
  - Import history.
  - The job page shows a lifecycle stepper, counts, row filters, a check-report CSV and an import button (with optional "Check" rows).
  - **Row editor** follows the station CSV flow: a row strip to jump between rows, field-level errors, and Previous / Save / Save & next.
  - Imported rows link to "Edit account" / "Edit station".
  - Rollback asks for confirmation.
  - **One-time temporary passwords:** shown once in a dialog that can be downloaded as CSV.
- **Activity log** (`/activity`, every role), with the scope described in the subtitle:
  - Filters: action group, record type, IST date range, import job.
  - Entries link to the record's edit screen.
  - The detail dialog shows before/after values (secrets hidden), the client address and links to the import or approval order.
- **Approval orders** (`/orders`; Police Admin, Auction Admin, Super Admin read-only):
  - Register with search and filters; `?open=<id>` deep link.
  - Shared `ApprovalOrderForm` / `ApprovalOrderCard` (`src/components/ApprovalOrder.tsx`) with upload and a scanned-copy download.
- **Export builder** (`/exports`, every role): report, filters, column picker, format, live preview, row-limit guard.
- **Source filter:** an `All · L&O · TRF` switch in the staff header, saved per user on the device and hidden for SHO (`SourceFilterContext`). The police-station list and the export Wing filter follow it.
- **`LifecycleStepper`** shared component (`src/shared/ui`): horizontal on desktop, vertical on phones, with done / current / stopped states and screen-reader labels.
- `staffApi` gains import, file, approval-order and export calls, plus `requestFile()` for binary responses. Helpers: `shared/download.ts` (save a blob, a formula-safe CSV), `shared/entityLinks.ts` (role-aware edit links).
- **Navigation:** Bulk Imports (Super Admin, Auction Admin), Approval Orders (Police Admin, Auction Admin, Super Admin), Activity Log and Export Builder (all roles).

Plan changes: `docs/FEATv3.md` §11 Rev 2.2 note. The Vehicle Detail page moves to v3.3. The note also records import permissions, rollback semantics, approval registers and the report scope.

Known: `npm audit` on the API reports pre-existing advisories in `drizzle-orm` (<0.45.2) and `zod` (<4.6.6), and a moderate `uuid` advisory pulled in by `exceljs`. Each fix needs a major upgrade, so it is left for a dedicated dependency update.

### v3.3 Police stage — 2026-12-05
Exit check passed on Docker: using only the SHO account, a vehicle was registered in the wizard with four photos, cleared by TGPAU, given three notices (with service recorded, one through the notice-service import) and recommended as unclaimed. Claims (register → verify → Police Admin decision with an order → handover), scoping, imports with rollback and exports were also checked.

**Database:** migration `0002_v3_3_police_stage` (applied at start-up). Vehicle source becomes `Traffic | LawAndOrder` taken from the station's wing, plus a collection nature (Seized, Abandoned, Deposited, Accident). The status set is replaced by the v3 lifecycle. Registration, engine number, model, year, fuel and owner details are now optional (abandoned vehicles). Claims are rebuilt (encrypted ID number, verification, decision order, handover). New `vehicle_documents` table links stored files to a vehicle.

Server
- **Vehicle API** (`/api/v1/vehicles`): scoped list with search and filters, dashboard summary with Traffic / L&O split and task counts, live duplicate check, register (SHO, own station), detail with allowed actions, history, edit (SHO before hand-off; Police Admin / Super Admin corrections need a reason), photos and documents, TGPAU result, notices (issue, service, owner response, printable PDF letter), unclaimed recommendation, notice board.
- **Claims API** (`/api/v1/claims`): register, verify documents, decision by Police Admin through an approval order, handover, withdraw. Claimant ID numbers are encrypted with AES-256-GCM (`lib/crypto.ts`); only the last 4 characters are returned.
- **Rules** in `lib/vehicle-stage.ts` (status labels, stage groups, notice schedule) and `lib/vehicles.ts` (scope, numbering, register, notice service). Every state change uses a conditional update, so two tabs cannot move the same vehicle twice.
- **Scope:** SHO sees their station, Police Admin their zones, Super Admin all; auction-side roles only see vehicles after the hand-off. Other stations' duplicates are named but not linked.
- **Uploads** take a purpose (`?purpose=vehicle_document`), each with its own permission; vehicle files can be read by anyone who can see the vehicle.
- **Imports:** `vehicles` and `notice_service` types. Per-row errors now show the service's own message (duplicate, wrong stage). Rollback undoes row by row and keeps records already worked on, reporting why.
- **Exports:** `vehicles` and `notices` reports.
- Legacy v2 vehicle, collection-record, TGPAU, notice, unclaimed and claim routes removed; auction-stage routes moved to the new status names.

Web
- **SHO dashboard:** stage tiles and a "work waiting for you" panel (TGPAU checks, notices due, service to record, ready to recommend, claims to verify, handovers) that link to the queues.
- **Register vehicle** (`/sho/register`): six steps with live duplicate check, camera capture for the four required photos, and a draft kept in the browser until submitted.
- **Vehicles** list (`/sho/vehicles`, `/uv/vehicles`, `/admin/vehicles`) with search, stage and nature filters and the header source switch.
- **Vehicle detail** (`/records/:id`, every role): lifecycle stepper, overview, photos and documents, TGPAU, notices (PDF, service, response), claims (verify, decide, hand over, withdraw), history; buttons follow the allowed actions; `?edit=1` opens the edit form.
- **Queues:** TGPAU checks, Notice board (with filters and PDF), Unclaimed, Claims (SHO and Police Admin).
- Shared vehicle building blocks in `src/components/VehicleCase.tsx`. SHO can open Station Imports; activity entries of type `vehicle` link to the vehicle.

Plan changes: `docs/FEATv3.md` §11 Rev 2.3 note.

Known: the web bundle passed Vite's 500 kB warning (500.5 kB); route-level code splitting is planned with the v3.7 clean-up.

### v3.4 UV Cell — Police Admin — 2026-12-05
Server
- **Proclamation batches** (`/api/v1/proclamation-batches`, replaces the v2 route): draft → submitted to the CP → CP approved / rejected → claim period → claim period over. Numbered `PB/YYYY/NNN`. Police Admin manages (creator or a city-wide Police Admin may change a batch); Super Admin reads. A zone-scoped Police Admin sees batches they created or that hold a vehicle of their zones; vehicles outside their zones show only their number.
  - **Eligible vehicles**: unclaimed, in scope, not in another open batch, with eligibility ticks (TGPAU clear, notices issued / served, unclaimed since). Adding sets `proclamation_pending`; removing or deleting the draft sets `unclaimed` again.
  - **Consolidated sheet**: draft preview as PDF or XLSX; **Submit** generates both, stamps them ("Submitted to the Commissioner of Police", officer, time), stores them (`stored_files`, purpose `batch_export`, SHA-256) and locks the batch. **Reopen** is possible until the CP order is recorded.
  - **CP order**: an approval order from the police register (scanned copy mandatory, outcome approved or rejected, dated on or after submission, used for one batch only). Approved → vehicles `proclaimed`; rejected → back to `unclaimed`.
  - **Publication**: publication date (not in the future, not before the order), press-note reference and claim period days (default from Workflow Settings) → batch and vehicles `claim_period_active`.
  - **Public portal flag** (`public:publish`) on CP-approved or running batches; removed automatically at expiry. The public listing itself arrives with the portal in v3.6.
  - **Hand-off**: an hourly sweep (and once at API start) moves batches whose claim period ended to `claim_period_expired` and their still-proclaimed vehicles to `claim_period_expired`, which hands them to the auction side. The Police Admin can also hand off at once after the end date. Vehicles under claim or court hold stay put and follow the batch when the claim is rejected or the hold lifted.
- **Court holds** (`/api/v1/court-holds`): the SHO (own station) or Police Admin places a hold on a vehicle in any police stage (court, case number, order date, next hearing, what was ordered); the previous status is kept and restored by the Police Admin when lifting (reason required). The vehicle's batch stage wins if the batch moved on meanwhile.
- `GET /vehicles/heatmap` (stations in scope × stage groups, TGPAU checks older than 15 days and notice steps due) and `GET /vehicles/uv-summary` (dashboard tiles). Vehicle detail now includes court holds, batches and the court-hold actions. New stage group `held`.
- Export Builder: **Proclamation batches** and **Court holds** reports. Excel sheet names are cleaned of characters Excel rejects (a `/` in a title made XLSX exports fail).
- Activity: every batch step is logged against the batch and each vehicle (vehicle History shows add, proclaimed, claim period, hand-off). The scheduled sweep logs as `SVAMS (scheduled)`.
- Migration `0003_v3_4_uv_cell`: batch export file ids, CP order id, portal flag, expiry time, creator name; court-hold previous status and officer names; unique vehicle per batch.

Web
- **UV Cell dashboard** (`/uv`): KPI strip with the TRF / L&O split, work tiles (unclaimed not yet in a batch, batches awaiting the CP order, to publish, claim decisions, claim periods ending in 30 days, due for hand-off, court holds, drafts) and the **station heatmap** (station × stage, sortable by lagging); each cell opens the City Register filtered by station and stage.
- **Proclamation batches** (`/uv/batches`, `/uv/batches/new`, `/uv/batches/:id`): two-pane builder (eligible vehicles with ticks on the left, the batch on the right), sheet preview / submitted sheet downloads, submit, reopen, CP order (approval-order form), publication, portal listing, hand-off, delete draft.
- **Claim Period & Portal** (`/uv/claim-period`): timeline bars with days left, open claims, portal listing and hand-off.
- **Court Holds** (`/uv/court-holds`, `/sho/court-holds`) and court-hold place / lift buttons on the vehicle page, which also shows the active hold and the vehicle's batch. A held vehicle's lifecycle shows the stage where it was held.
- City Register accepts a station filter (`?stationId=`). Police Admin sidebar: Dashboard, City Register, Proclamation Batches, Claim Period & Portal, Claims & Decisions, Court Holds, Approval Orders, Activity Log, Export Builder. Activity entries of a batch link to it.
- Shared `Checkbox`: clicking the label now toggles the box when no `id` is given.

Plan changes: `docs/FEATv3.md` §11 Rev 2.4 note.

Verified: server and web `tsc --noEmit`, `npm run build`, Docker rebuild; exit check on Docker — batch built in the UI, sheets stored, CP order recorded, publication recorded in the UI, claim period end moved into the past, API restarted → the sweep handed both vehicles off and unlisted the batch; Auction Admin can open the vehicle only after hand-off; CP rejection, court hold place / lift, scope and stage errors checked through the API.


### v3.5 Auction stage — 2026-12-05
Server
- **RTO batches** (`/api/v1/rto-batches`, replaces the v2 `rto` route): Auction Admin builds a draft of handed-off vehicles (`claim_period_expired`), previews or downloads the **forwarding letter** (PDF) and forwards the batch to an RTO Inspector (letter stored with the batch, purpose `auction_export`) → vehicles `rto_forwarded`. Numbered `RTO/YYYY/NNN`. Forwarding is refused if a vehicle left `claim_period_expired` meanwhile (e.g. a re-claim). The RTO Inspector sees only batches forwarded to them.
- **Classification**: the assigned inspector records roadworthy / scrap per vehicle (inspection date, certificate number / date / scan, chassis match, remarks) → vehicle `roadworthy` / `scrap`; the batch completes when every vehicle is classified. Changing a classification needs a reason. `GET /rto-batches/mine/summary` and `/mine/inspections` feed the RTO dashboard.
- **Imports** `rto_scrap` and `rto_roadworthy` (D3 pattern): the template is **prefilled** with the batch's vehicles (`?batchId=`); rows match by vehicle id or registration + chassis last 5; per-row edit, rollback. The import template route now accepts prefill for any import type.
- **Disposal proposals** (`/api/v1/disposal-proposals`, replaces `auction-proposals`): classified vehicles with a reserve price each (roadworthy > 0) → `proposal_pending`; report preview (PDF / XLSX); **Submit** stores both; reopen until the order; **CP order** from the auction-side order register: approved → `auction_approved` (category kept per vehicle), rejected → back to `roadworthy` / `scrap`. Numbered `DP/YYYY/NNN`.
- **Auction events** (`/api/v1/sale-events`, replaces `auction-events`, `sale-confirmations`, `emd-refunds`): draft event → lots from CP-approved roadworthy vehicles (reserve defaults to the last lot or the proposal) → **schedule** (`in_auction`) → results from the auction date: **sold** (buyer name, phone, ID type; ID number stored encrypted, last 4 shown; amount ≥ reserve) or **unsold** → **payment** by the Auction Incharge (amount must equal the sale) → **verification** by the Auction Admin → **handover** by the Incharge (`handed_over`). Catalogue publish flag (`public:publish`). Close needs every lot decided. Numbered `AE/YYYY/NNN`. Queues: awaiting results, payment due (with due date / overdue), to verify, to hand over, unsold.
- **Lot results import** `lot_results`: template prefilled with an event's open lots (`?eventId=`); only the last 4 of the buyer ID are imported.
- **Incharge requests** (`/api/v1/auction-requests`): carry forward (unsold → `auction_approved`, the lot keeps its history and the next lot shows where it came from), withdrawal (scheduled lot → withdrawn) and reserve change; the Auction Admin approves or rejects with a note; the Incharge can cancel. `GET /dashboard` and `GET /inbox` (requests, proposals awaiting the order, auction-stage re-claims).
- **Scrap disposal** (`/api/v1/scrap-disposals`): CP-approved scrap → disposal record (facility, receipt, amount, certificate) → `scrap_disposed`; corrections are logged.
- **Re-claims after hand-off**: the Auction Incharge registers a claim on a vehicle at the auction stage (`on_hold_reclaim`, claim stage `auction`), releasing it from a draft proposal or draft event; the station verifies, the Auction Admin decides with an auction-side order. **Court holds** can be placed by the auction roles on auction-stage vehicles and are lifted by the Auction Admin. Both are refused while the vehicle is in a submitted proposal or a scheduled event.
- Scope: auction roles see handed-off vehicles (and their holds); RTO Inspector only the vehicles of their batches. Vehicle detail adds an `auction` history (inspections, proposals, lots, scrap disposal, requests).
- Export Builder: **RTO inspections**, **Auction sales** and **Scrap disposals** reports.
- Upload purpose `auction_document` (certificates, receipts); auction files readable by the auction roles and RTO Inspector.
- Migration `0004_v3_5_auction_stage`: `rto_batches`, `rto_batch_vehicles`, `disposal_proposals`, `disposal_proposal_vehicles`, `sale_events`, `sale_lots`, `sale_payments`, `scrap_disposals`, `auction_requests`; `ownership_claims.stage`.

Web
- **RTO Inspector**: dashboard (assigned / pending / inspected / today / certificate missing), RTO batches, **inspection cards** (keys R / S, ← →; save and next), prefilled CSV import cards per batch, My Inspections.
- **Auction Admin**: dashboard (work tiles, vehicles-by-stage funnel with TRF / L&O split, events, inspector progress), Approvals Inbox, RTO batches (two-pane builder, letter, forward), Disposal proposals (picker with reserve prices, inline reserve edit, reports, submit / reopen, CP order), Auction events (edit, lots picker, schedule, catalogue, close, per-lot actions), Lots & Payments (verify), Scrap Disposal, Incharge Requests, Re-claims, Court Holds, Auction Register.
- **Auction Incharge**: desk, Auction events (enter / correct results, results CSV for the event), Lots & Payments (results, payment with receipt, handover, carry-forward request), Scrap Disposal, My Requests, Re-claims, Court Holds, Result Imports.
- Vehicle page: **Auction** tab with the full auction history; re-claim decision for the Auction Admin, withdraw for the Incharge.
- Placeholder dashboards removed. Imports open to the RTO Inspector and Auction Incharge. Activity entries link to RTO batches, proposals and events. City / Auction Register accepts `?status=`.

Docs: `SETUP.md` §4 lists the development and production sign-in accounts.

Plan changes: `docs/FEATv3.md` §11 Rev 2.5 note.

Verified: server and web `tsc --noEmit`, `npm run build`, Docker rebuild. Exit check on Docker:
- through the API: a handed-off vehicle → RTO batch (forward first blocked by a re-claim, then restored) → classified by card and by both imports → proposal → CP order → one vehicle **scrap disposed**, one **sold → paid → verified → handed over**, one **unsold → carry-forward approved** into a new event with its earlier lot in its history;
- in the UI: the carried-forward vehicle was rescheduled, sold (below-reserve error shown on the field), paid, verified and **handed over**, and its Auction tab shows both lots and the request. The RTO Inspector, Auction Admin and Auction Incharge screens were checked.

### v3.6 Citizen portal — 2026-12-05
Server
- **Public API** `/api/v1/public/*` (`server/src/routes/public.ts`), no session, built only from whitelisted columns: `GET /meta` (helpline, visit days, documents list, filters), `GET /vehicles` (listed vehicles, filters, 24 per page), `GET /vehicles/:publicRef`, `GET /photos/:id`, `GET /auctions`, `GET /captcha`, `POST /otp`, `POST /reclaim`, `POST /track`. Owner details, full chassis / engine numbers, case and FIR references, documents, officer names and internal remarks are never returned. Responses are `Cache-Control: no-store` (photos: 5 min). Limits: 120 requests/min per IP on the router, 30 searches/min, 6 one-time codes / 10 min, 10 reclaim requests / hour, 20 tracks / hour, plus 3 codes per mobile / 15 min and 10 per IP / hour in the database.
- **Visibility** (`server/src/lib/public-portal.ts`): Unclaimed vehicles = `proclaimed` / `claim_period_active` / `claim_under_review` in a batch with the portal flag on and status `cp_approved` or `claim_period_active` (never court holds). Auctions = open lots of a scheduled event whose catalogue is published. Only **front and rear photos** are public, served without a file extension.
- **Public reference** `HCP-UV-YYYY-NNNNNN` on every vehicle (`vehicle_collection_records.public_ref`, sequence `public_ref_seq`; migration `0005_v3_6_citizen_portal`). Existing vehicles get one when migrated.
- **Masking and search-to-reveal**: registration shown as `TS09 ** **34`. `q` must be the full registration (exact, spaces ignored) or exactly the last 5 of the chassis; then that vehicle's full registration and chassis last 5 are shown. Other queries are refused (400).
- **CAPTCHA**: a signed arithmetic question, valid 10 minutes, usable once (`/captcha`).
- **One-time codes**: 6 digits, only an HMAC is stored (`public_otps`), 10 minutes, 5 checks per code (a wrong vehicle identity counts as a check), purged by the hourly sweep. SMS goes to `SMS_WEBHOOK_URL` (`server/src/lib/sms.ts`, POST `{to, message}`, optional Bearer token). Without a webhook, development logs the code and returns it as `devCode` (shown on screen as test mode); production answers 503 and the portal tells citizens to visit the station.
- **Reclaim requests** (`public_reclaim_requests`, `RCL-YYYY-NNNNNN`): only for publicly visible vehicles; full registration (when the vehicle has one) and chassis last 5 must match; one open request per mobile per vehicle; mobile and email stored encrypted with a keyed hash for lookup. Stage `police` (listed vehicle) or `auction` (catalogue lot). Logged as an anonymous `public` activity entry; confirmation SMS with the visit-by date.
- **Track**: request ID + mobile + one-time code → steps Received → Documents verified → Under review → Decision (approved / rejected / handed over / withdrawn, or closed as invalid with the reason). The same answer is given for an unknown ID and for another mobile's ID.
- **Staff queue** `/api/v1/reclaim-requests` (list, detail with the decrypted mobile, `POST /:id/close`). Scope: SHO own station (both stages; handles police stage), Police Admin police stage in their zones, Auction Incharge / Auction Admin auction stage (Incharge handles), Super Admin all. `POST /claims` takes `publicRequestId` and marks the request `claim_registered` in the same transaction (same vehicle, still open).
- **Hold**: a vehicle with an open online request is left out of the proposal and event-lot pickers and refused by their add endpoints.
- **Settings** (Super Admin, Workflow Settings): `claim_documents` (`;`-separated, shown on the portal), `public_helpline`, `public_show_reserve` (yes / no; default no).
- New optional env: `SMS_WEBHOOK_URL`, `SMS_WEBHOOK_TOKEN`, `PUBLIC_BASE_URL` (compose and `.env.docker`).

Web
- **Portal pages** (`src/screens/PublicPortal.tsx`): Home (search, find / auctions / track cards, steps), Unclaimed vehicles (search, station / type / colour / make / source filters, pages), vehicle page (photo gallery with a visible identification mark, details, claim deadline, station, auction lot, share: native share, WhatsApp, copy link), Upcoming auctions (events and lot cards), Reclaim request (3-step: details + CAPTCHA → code → confirmation with station, visit-by date and documents, print), Track request, How to claim (documents from settings).
- **Telugu / English** toggle in the header (`src/components/PublicI18n.tsx`), kept in localStorage; sets `<html lang>`. Server error messages stay English.
- **Citizen requests** screen (`src/screens/CitizenRequests.tsx`) at `/sho/citizen-requests`, `/uv/citizen-requests`, `/auction/citizen-requests`, `/admin/citizen-requests` with nav items: status filter, search, detail, **Register claim** (claim form prefilled from the request) and **Close as invalid** (reason shown to the citizen). The vehicle page shows a banner while a request is waiting.
- `publicApi` client (never sends the staff token) and portal types.

Fix during the phase: request numbers were computed with `substring(... from $1)` where the offset went as a text parameter, which Postgres reads as a regex, so every request got number 1.

Plan changes: `docs/FEATv3.md` Rev 2.6 note; open questions 4 and 5 resolved.

Verified: server and web `tsc --noEmit`, `npm run build`, Docker rebuild. Exit check on Docker through the API (`smoke36`): two vehicles proclaimed and listed, one handed off, classified, proposed, approved and put in a published catalogue; masked list, exact search reveal, 4-character search refused, photo served, CAPTCHA wrong / reused refused, wrong chassis and wrong code refused with attempts counted, code reuse refused. Requests: police stage → **SHO-CHARMINAR and PA-SOUTH** (not SHO-BANJARAHILLS, AI, AA or RTO); auction stage → **AI-01** (handles), AA and the SHO view only. SHO registered a claim from a request, closed another as invalid, verified the claim; **Track** showed Received → Verified → Under review, and the closed request with its reason; another mobile's request answered 404. In the UI: queue, detail, prefilled claim form, close as invalid, vehicle banner, the citizen 3-step request (RCL-2026-000005) in English, vehicle page in Telugu, auctions page, mobile layout.

### v3.7 Clean-up and release — 2026-12-05

**Auction Inspector (renamed)**
- **Changed** the RTO Inspector is shown as **Auction Inspector** in menus, screens, messages, activity text and docs. The role code `RTOInspector`, routes (`/rto`) and “RTO batch” naming are unchanged.
- **Added** certificate proof: the inspection card uploads the scrap / roadworthy certificate with the classification; for classified vehicles the card, the batch table and **My inspections** upload or replace it at once (`PUT /rto-batches/:id/vehicles/:caseId/certificate`, assigned inspector only, logged as `rto.certificate`). A “Proof missing” badge marks vehicles without it, and the dashboard and batch counts now count missing files instead of missing numbers.

**Auction Incharge proofs**
- **Added** **Valuations** (`/auction/valuations`, Auction Incharge records, Auction Admin views): assessed value, date, valuer, remarks and valuation report for every roadworthy auction-stage vehicle, with Not valued / Report not uploaded / Done filters and counts (`GET/PUT /valuations`, permission `valuation:record`, table `vehicle_valuations`, logged as `valuation.record` / `valuation.update`). The proposal and event lot pickers and the proposal show the assessed value.
- **Added** sale proof of a sold lot: optional in the result dialog and uploadable later from the lot table (`PUT /sale-events/:id/lots/:lotId/sale-proof`, logged as `lot.sale-proof`).
- **Added** bid evaluation sheet of a held auction on the event page (`PUT /sale-events/:id/bid-evaluation`, logged as `event.bid-evaluation`).
- **Added** proof badges (“Classification certificate / Valuation report / Sale proof missing”) on proposals, pickers, lots and valuations.
- **Added** missing-proof caution: proposal submit, approving CP order and event close answer `409 PROOF_MISSING` with the list; the dialog offers “Go back and upload” or “Continue without them” (`acknowledgeMissingProof`).
- **Added** rule: an event cannot be scheduled while a lot lacks its certificate or, for roadworthy vehicles, its valuation report (button disabled with a warning; the API refuses with the list).

**Clean-up**
- **Removed** 34 v2 screens (PS*, SHO approval, Legal, Auction Cell live auction, Finance / EMD, Bidder, DCP, placeholders), `src/api/mockStore.ts`, `websocket.ts`, `notifications.ts`, the `ApiService` class and 98 unused types; `VITE_ENABLE_MOCK_API` / `VITE_MOCK_DELAY_MS` from the Dockerfile, compose files and `.env.example`.
- **Changed** migration `0006`: the 20 unused v2 tables and 11 enum types move to an `archive` schema (not dropped); adds `vehicle_valuations`, `sale_lots.sale_proof_file_id`, `sale_events.bid_evaluation_file_id`.
- **Changed** development sign-in (`SEED_DEMO=true`): every demo account has its own password instead of one shared password, and none (Super Admin included) must change it at first sign-in. Each `api` start resets the demo accounts and the Super Admin (from `SUPERADMIN_PASSWORD`) to the passwords in `SETUP.md` §4.1 and clears lock-outs. Production is unchanged: the first Super Admin and every new account must still change the password at first sign-in.

**Release**
- **Added** `scripts/smoke.mjs`: read-only checks safe for production (portal, security headers, health, public masking, auth refusals, optional staff sign-in) and `--workflow` for a full police → auction run with the proof rules on a development stack. Auth calls are paced for the nginx limit.
- **Added** `docs/DEPLOYMENT.md`: secrets, configuration, TLS in front, verification, backups and restore, upgrades, operations, security checklist, troubleshooting.
- **Changed** the production backup job also archives the uploads volume nightly next to the `pg_dump`.
- **Changed** README rewritten for v3; SETUP (quick start, local development, checks, deployment), FRONTEND_DOC (stack, structure, API layer, routing, §8.7e), RULES_AND_CONSTRAINTS (roles, API-backed, proof and activity rules, deployment rules), AGENTS and CLAUDE updated.

Plan changes: `docs/FEATv3.md` Rev 2.7 note.

Verified: web and server `tsc --noEmit`, `npm run build` (web and server), Docker rebuild with migration 0006. API: `smoke37` 68/68 and `scripts/smoke.mjs --workflow` 72/72 on the development stack (certificate by the wrong role / someone else's file refused, valuation of scrap refused, cautions on submit / CP order / close, schedule refused until the valuation report, activity entries). Production overlay on a fresh volume with generated secrets: schema migrated from scratch, database port not published, no demo accounts, Super Admin forced to change the password, backup wrote the dump and the uploads archive, `scripts/smoke.mjs` 19/19. In the UI: Valuations page and dialog as AI-01, event proofs column and bid evaluation, proposal warning, caution dialog and “Continue without them” as AA-01.

### v3.7.1 Progress strips and user manual — 2026-12-05
- **Changed** `Stepper` (`src/shared/ui/FormComponents.tsx`) is now a compact horizontal strip of numbered nodes, built on `LifecycleStepper`. The Register vehicle page (`/sho/register`) no longer shows the tall vertical step list. The active node showed a fixed "1"; it now shows its own number. The unused `vertical` prop was removed; `ariaLabel` was added.
- **Changed** `LifecycleStepper` stays horizontal on phones too: labels are hidden below `sm:` and one line under the strip names the current step ("Step 2 of 6 · Vehicle", "Completed", "Stopped at"). Applies to the vehicle page, proclamation batch page and import page.
- **Changed** the citizen reclaim request (`/reclaim/:ref`) uses the shared `Stepper` instead of its own pill row.
- **Added** `USERSMANUAL.md`: knowledge-transfer manual for every role (citizen, SHO, Police Admin, Auction Inspector, Auction Incharge, Auction Admin, Super Admin) with every screen, its actions and rules, an end-to-end walkthrough, settings reference, troubleshooting, glossary, training checklists, a permission table and a screen index. 78 screenshots in `docs/manual/images/` (1280 × 860, test data).
- **Added** `DEMO_DEPLOY.md`: options for hosting a free online demo, checked December 2026. It recommends an Oracle Cloud Always Free VM (or Google Cloud e2-micro) running the existing Docker Compose stack, or Cloudflare Tunnel for one-off demos. It explains why free PaaS tiers (Render, Vercel, Neon/Supabase) do not fit without code changes, lists demo safety rules, and points to government hosting for the real deployment. No code changed.

Verified: `tsc --noEmit` (web and server), `npm run build`; Register vehicle at desktop and phone width, vehicle page lifecycle strip, reclaim request strip (screenshots in the manual).

### Mobile 0.1.1 SVAMS Field — 2026-12-09
- **Changed** screenshot and screen-recording block limited to screens with owner details or evidence (vehicle page, register, attach, notice service, TGPAU, inspection card, camera) via `useSensitiveScreen` (`mobile/src/lib/secure.ts`), applied while the screen is in focus. Task lists, search, Outbox and Me can be captured. Version 0.1.1 (versionCode 2).
- **Added** `.gitattributes`: `*.patch` kept with LF endings so `patch-package` applies `mobile/patches/` on Windows clones.
- **Added** `docs/pitch/svams-flow-mindmap.html`: one-page mind map of the whole flow (web, citizen portal, SVAMS Field), nine numbered stages with every action, Web / Phone / Public tags and special-feature chips, filters and a step-by-step walkthrough for pitching. Opens offline in any browser.
- **Verified** on SM-A235F (signed release, same key as 0.1.0, installs over it): vehicle page and Register cannot be captured; sign-in, My Tasks, Find, Outbox and Me can, and Find is capturable again after leaving a vehicle page. APK SHA-256 `02ef460b1be36305385f902a0f35b5cf7dc830d54dab48a927b1bf220b88fb7c`.

### Mobile 0.1.0 SVAMS Field (pilot) — 2026-12-08
Plan: `mobile/FEAT_MOBILE.md`. No web or API code changed; the app uses existing endpoints only.
- **Added** `mobile/`: SVAMS Field, an internal Android app (Expo SDK 58, React Native 0.88, TypeScript strict). API types and the permission list are imported from `src/api/` (`@shared/*`), not copied.
- **Added** sign-in, forced temporary-password change, app lock with biometric or phone PIN (on start and after 2 min in the background); Super Admin refused on the phone.
- **Added** SHO field work: register a vehicle with guided photos and a scanned seizure memo, duplicate check, add photos or documents, record notice service with acknowledgement photo, record TGPAU result with scan.
- **Added** Auction Inspector: assigned batches, yard run card by card, inspection card with chassis match, Scrap / Roadworthy and certificate scan.
- **Added** vehicle look-up (status, photos, history) and court hold (online only) for every field role. Buttons come from the server's `actions`.
- **Added** Outbox: encrypted queue (SQLCipher) that sends when online, shows Waiting / Sending / Accepted / Needs attention with the server's reason, checks the server before re-sending after a lost answer, keeps evidence until accepted, and blocks sign-out while items are unsent.
- **Added** on-phone controls: no gallery or audio permissions, no backup, screenshots blocked in release builds, files hashed (SHA-256) with capture time and GPS kept locally.
- **Added** release signing with a key kept outside the repository (`mobile/plugins/withReleaseSigning.js`, `mobile/scripts/build-apk.mjs`); APKs published as GitHub releases `mobile-v<version>`.
- **Added** `docs/mobile/REVIEW.md` (plan corrections, risks, proposed server work), `DECISIONS.md`, `BUILD.md`, `RELEASE_NOTES.md`; `mobile/README.md`.
- **Added** server address made tunnel-friendly: paste a bare host such as a Cloudflare quick-tunnel address (the app adds `https://` and `/api`), with **Test connection** against `/v1/health` before saving.
- **Added** Police Admin, Auction Incharge and Auction Admin: My Tasks shows the work waiting on the web app (`/vehicles/uv-summary`, `/auction-requests/dashboard`) and the open auction events.
- **Added** Auction Inspector certificate mode: a classified vehicle opens with its earlier result and takes only the certificate (Outbox kind `certificate`, `PUT …/certificate`), so certificates can be added after the vehicle has moved to the auction stage.
- **Fixed** (device testing on a Galaxy A23): the document scanner offered **Import from gallery**. expo-camera is patched (`mobile/patches/`, applied by `patch-package`, built from source) to turn it off.
- **Fixed** the Outbox showed other officers' items on a shared phone; each officer now sees and clears only their own.
- **Fixed** My Tasks and the vehicle page kept old counts and stages after the Outbox sent work or a court hold was recorded; they now reload.
- **Fixed** the inspection card ignored the saved inspection date and remarks. Date mistakes the server would refuse (inspection before the batch was forwarded, certificate before the inspection) are now caught on the phone.
- **Fixed** camera photos were 1440×1080 (the camera's default); the largest size is used, then scaled to 2048 px.
- **Fixed** layout: status bar icons on the sign-in and lock screens, tab bar under the gesture bar, raw ISO dates, double spaces when the model is unknown, vehicle type codes, plate missing on notice / TGPAU / court-hold screens and their Outbox items, cramped events list, repeated role name, Find tab label.
- **Changed** sign-out asks for confirmation; password fields are excluded from Samsung Pass / Google autofill.
- **Added** `USERSMANUAL.md` Part O (SVAMS Field) with phone screenshots (`docs/manual/images/mobile-*.png`); `docs/mobile/BUILD.md` covers the CMake / ninja setup, the scanner patch and the quick-tunnel demo.
- **Verified** on a Samsung Galaxy A23 (SM-A235F) with the Docker stack:
  - SHO register, offline Outbox and resend, notice service, station scope;
  - Inspector certificate mode;
  - Police Admin court hold;
  - the Auction Incharge and Auction Admin summaries.
  The release APK `svams-field-0.1.0.apk` is signed with the department key (certificate SHA-256 `32:51:AD:20…D6:3E`) and blocks screenshots on the phone (`FLAG_SECURE`).
  The Super Admin refusal and the yard run with pending vehicles were reviewed in code only.

---

## [2.x] — `v2` branch

Phases 01–10 (domain model, TGPAU, notices, unclaimed/proclamation, claims, RTO, auction proposals/events, finance, vehicle taxonomy, real-DB wiring, Docker). See `git log v2` for details; they were not recorded here at the time.

---

## [1.1.0] — 2026-11-08

### Sprint A — P0 Missing Features

#### `qrcode.react` installed
- Added `qrcode.react` as a production dependency for QR code generation on printed memos.

#### Print Memo Route (`/ps-print-memo/:id`)
- **New screen:** `src/screens/PSPrintMemo.tsx` — government-formatted A4 seizure memo with:
  - Telangana Police letterhead
  - `QRCodeSVG` encoding `SVAMS:{seizureNumber}:{registrationNumber}`
  - Structured grids for vehicle details, seizure details, and notice status
  - Officer certification block with signature and seal placeholders
  - Footer with generation timestamp, printed-by user, and seizure reference
- **New layout:** `ProtectedPrintLayout` in `App.tsx` — renders print routes without AppShell (no sidebar / topbar), satisfying R-023.
- **Route added:** `GET /ps-print-memo/:id` under `ProtectedPrintLayout`, role-guarded to `['PS']`.
- **Print controls** hidden via `print:hidden` Tailwind class — only the A4 document renders on print.

#### `@media print` styles (`src/index.css`)
- Added R-023-compliant print block: `body { background: white }`, `.print:hidden { display: none }`, `@page { size: A4; margin: 0 }`.

#### SHO Reject — Replace `window.prompt()` with Modal
- **Removed** `window.prompt()` from `SHOApprovalQueue.tsx` (R-012 / UX violation).
- **Added** `rejectModal` / `rejectReason` state and `Modal` + `Textarea` from shared UI.
- Modal displays a reason textarea with Confirm / Cancel buttons; confirm is disabled until reason is non-empty.
- Both `approve()` and `reject()` now call `apiService.addActivityLog()` with appropriate severity (S-011).

#### `PSVehicleDetail` — Edit + Print buttons
- Added **Edit Seizure** button: navigates to `/ps-new-seizure` with `state: { prefillSeizure: seizure }`.
- Added **Print Memo** button: navigates to `/ps-print-memo/:id`.
- Fixed `seizure: any` state → `seizure: Seizure | null` (R-002).
- Fixed document mapping `any` casts to `Record<string, unknown>` casts (R-002).

#### `PSVehicleList` — Sortable columns + pagination + actions
- Columns now typed as `TableColumn<Vehicle>[]`; `render` lambdas use `Vehicle` parameter (R-002).
- Fixed `vehicleType: typeFilter as any` → `typeFilter` state typed `VehicleType | ""`, passed as `typeFilter || undefined` (R-002).
- Columns `Registration No.`, `Make`, `Model`, `Type`, `Owner` marked `sortable: true`.
- Added **Actions** column with View and Edit buttons per row.
- Table now rendered with `pageSize={25}` (client-side pagination via upgraded Table component).
- Raw `<button>` for "Clear filter" replaced with shared `Button` (R-012).

#### `DataDisplay.tsx` — Table upgrade
- Added `sortable?: boolean` and `width?: string` to `TableColumn<T>`.
- Added `pageSize?: number` and `onRowClick?: (row: T) => void` to `TableProps<T>`.
- Internal sort state: click sortable column header to toggle asc/desc; resets page on sort change.
- Internal pagination: slices sorted data to `pageSize` rows; shows Prev/Next controls and "X–Y of Z" label.
- Table density: header `py-3` → `py-2.5`, cell `py-3` → `py-2`.
- Header row now has `bg-slate-50/50` background and `font-semibold` weight.

---

### Sprint B — UI Authenticity

#### `PSDashboard` — Station context bar + compliance click
- Added a **station context bar** strip (`bg-police-dark text-white`) above the KPI grid, showing the duty officer name (from `useAuth()`) and current date/time.
- `ComplianceItem` rows are now `<Link>` elements pointing to `/ps-notice-tracking?filter={filterKey}`, with hover green text.
- Added `filterKey` field to `COMPLIANCE_BREAKDOWN` items: `complete`, `2of3`, `1of3`, `none`.

#### `SHOApprovalQueue` — Sprint B UI fixes
- **KPI cards:** removed `rounded-xl` → `rounded-md`, removed `shadow-sm`, removed `iconBg`/`iconColor` colored pill, removed top-bar `h-1` accent. `Icon` passed as plain monochrome `text-slate-400`.
- **Loading state:** replaced animate-spin circle with plain `<p className="text-sm text-slate-500">Loading, please wait…</p>`.
- **Empty state:** replaced circular icon illustration with `<p className="text-sm text-slate-500 py-6 text-center">No seizures pending approval.</p>`.
- **Category badges:** `rounded-full` → `rounded-sm`.
- **Table density:** `py-3.5` → `py-2` on all `<th>` and `<td>` elements.
- **`any` types fixed:** `data.filter((s: any) => ...)` and `data.map((s: any) => ...)` → type inferred from `apiService.getSeizures` return type (R-002).

---

### Constraints / Docs

#### `RULES_AND_CONSTRAINTS.md` — R-023 added
- Added rule **R-023 (Print Styles):** Screens with printable content must use `ProtectedPrintLayout` and define `@media print` styles in `index.css`; A4 format enforced with `@page { size: A4; margin: 0 }`.
- Version bumped from `1.0` → `1.1`, date updated to November 8, 2026.

---

## [1.0.0] — 2026-11-06

Initial release. See `README.md` for full feature list.

### UI/UX enterprise overhaul (committed `55bd159`)
- `PSDashboard`: flat earthy-colored compliance bars, no icon pill containers, left-border active sidebar, structured alert board, red accent on overdue notices KPI card.
- `AppShell` sidebar: `border-l-4` active state, `bg-police-green/10` active background, `hover:bg-slate-100` for inactive items, `border-slate-200` for footer/export borders.
