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
