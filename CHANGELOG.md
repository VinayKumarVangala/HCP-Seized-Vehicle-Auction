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
