# FEAT v3 — Role Consolidation, Dashboards and Citizen Portal

**Project:** SVAMS — Unclaimed Vehicle Auction Management System, Hyderabad City Police
**Document type:** Feature plan and delivery phases
**Version:** 3.0 rev 2 (approved with changes, 2026-12-04)
**Branch:** `feat/v3` (cut from `v2` at `9def8d5`)
**Reference:** `docs/CASE_STUDY.md`, `docs/architecture/WORKFLOW_STATES.md`, `reference/Know Your Police Station.html`

---

## Rev 2 — decisions recorded after review (2026-12-04)

These override anything below that disagrees with them.

| # | Decision | Where it applies |
|---|---|---|
| D1 | **S1 (Observer role) is dropped.** It will not be built. | §2.2, §9 |
| D2 | **S3 (zone scoping) is in scope**, using the official hierarchy from `reference/Know Your Police Station.html`: **Range → Zone (DCP) → Division (ACP) → Police Station**. | §2.4 (new) |
| D3 | **Every import across the app follows the existing PS import pattern**: *Download Template CSV* → *Upload (.csv)* → preview → per-row **Edit** that opens the prefilled form, with *Save & Next Row*. Every imported or changed record stays reachable from the import job and the activity log through an **Edit / View link**. | §7.6 (rewritten) |
| D4 | **Activity logs are scoped**: every user sees their own activity; **Police Admin** sees all police-side users in their zones; **Auction Admin** sees all auction-side users; **Super Admin** sees everyone. | §7.9 (new) |
| D5 | **`/` is the public citizen portal.** The **Login** button sits top-right and goes to `/login`. Signed-in users see **Go to dashboard** in its place. | §6.0 (new) |
| D6 | The site is exposed to the public, so the **security baseline in §10 is mandatory**, not advisory. | §10 (expanded) |
| D7 | Must be **fully functional on Docker and in production**: real PostgreSQL only (mock API removed), automatic migrations, bootstrap seed, production compose profile. | §11 (rewritten), §13 (new) |
| D8 | All suggestions S2–S6 are accepted (S2 Station Staff is deferred to after v3, as written). | §2.2 |

---

## 0. Summary

v3 cuts the application from **10 login roles to 5 login roles plus a public (no login) citizen portal**. It also makes **Traffic vs Law & Order** the main way vehicles are classified across the whole platform.

| Level | Roles | Login |
|---|---|---|
| Super | **Super Admin** | Yes |
| Police | **SHO**, **Police Admin** (Unclaimed Vehicles Cell) | Yes |
| Auction | **RTO Inspector**, **Auction Incharge**, **Auction Admin** | Yes |
| Public | **Citizen** | No (OTP only to raise a reclaim request) |

CP, DCP and the Unclaimed Vehicles Committee **no longer log in**. Their decisions are taken offline, as they are today, on consolidated sheets that the admins export. The admins then record the signed order (reference number, date and scanned PDF) back in the system. This keeps every approval traceable (Case Study §10.3) without forcing senior officers to use a new application.

The rule behind every dashboard: **each user sees only their own work queue, their own counts and links to their own screens.** No dashboard shows a tile or link that leads to someone else's work.

---

## 1. Answers to the review questions

### Q1. Do we need both PS and SHO? They do the same work.

**No. Merge them into a single `SHO` role (station level).**

Today PS enters the vehicle and SHO approves it. In practice both sit at the same station and look at the same record, so the approval step adds clicks without adding a real check. The case study (§6) also treats the "Concerned Police Station" as one stakeholder.

What changes:
- The `draft → submitted → pending_sho_approval → sho_approved / sho_rejected` statuses collapse into **`registered`**. The SHO saves the record, and the audit log captures who registered it and when.
- Accountability stays in the **audit trail** (who created or edited each field) rather than in an approval gate.
- **Optional suggestion:** if a station wants a writer or constable to do the typing, add a *Station Staff* delegate account later. It would have the same screens with "Save as draft" only, and the SHO would finalise. This is not needed for v3, so keep the role model small.

### Q2. Traffic vs Law & Order everywhere

**Agreed. `sourceDepartment` becomes a two-value field: `Traffic` | `LawAndOrder`.**

- The current third value, `Abandoned`, is **not a department**. It describes how the vehicle came in. Move it into a separate field, **`collectionNature`**: `Seized` | `Abandoned` | `Deposited` | `Accident`. A Traffic vehicle can be abandoned, and so can a Law & Order vehicle.
- **Police stations carry a `wing` attribute** (`Traffic` or `LawAndOrder`). When the SHO of a Traffic PS registers a vehicle, the source is filled in and locked to `Traffic`. This removes a whole class of data-entry mistakes.
- The source shows as a **colour-coded badge** on every list, card, export and public page:
  - Traffic: amber badge `TRF`
  - Law & Order: blue badge `L&O`
- Every register, dashboard KPI and export has a **Source** filter (All / Traffic / L&O), and every count tile shows the split (for example "Unclaimed: 312 · TRF 241 · L&O 71").
- **Terminology rule (enforced in the UI copy):** a vehicle is called **"Seized / Collected Vehicle"** until three notices have gone unanswered and it is classified. Only then is it labelled **"Unclaimed Vehicle"**. The status chip, page titles and exports must follow this rule. This matches Case Study Phase 01: "Registration and unclaimed classification are separate procedural events."

### Q3. Do we need DCP or CP login roles?

**No. Remove `DCP`, `CommitteeMember` (and the CP concept) as login roles.**

Their only job is to look at consolidated sheets and sign orders. The plan:

- **Police Admin** has the **only city-wide export** of police-stage data (all stations). It produces:
  - the consolidated unclaimed list for the **CP proclamation order**
  - the claim file for the **Committee / DCP decision**
- After the offline signature, Police Admin uses an **"Record Approval Order"** form: order type, reference number, date, signing authority (CP / DCP / Committee, picked from a list rather than a user account), outcome (Approved / Rejected / Returned for correction / Pending), remarks and a required PDF upload.
- The same "Record Approval Order" component is reused by **Auction Admin** for the **CP auction approval** (Phase 09).
- SHO can only export **their own station's** lists, for local records and printing notices.

### Q4. Auction-level roles

**Agreed, with responsibilities defined below.** The police-to-auction hand-off is an explicit status boundary:

> **Hand-off point:** a vehicle moves from the police side to the auction side when its proclamation claim period expires with no open claim (`claim_period_expired`). From that moment Police Admin and SHO have **read-only** access to it, and the auction roles own it.

| Role | Owns |
|---|---|
| **RTO Inspector** | Classifying each vehicle as **Scrap** or **Roadworthy** after the claim period, one card at a time or through **two separate CSV imports** (one for the Scrap list, one for the Roadworthy list). Recording certificate details. |
| **Auction Incharge** | All operational data updates after hand-off: re-claims received after the proclamation, holds and withdrawals, custody moves (to RTO yard or auction venue), lot results (sold / unsold / withdrawn), buyer and payment details, handover, scrap disposal records. |
| **Auction Admin** | Supervises both roles above. Creates RTO forwarding batches, auction proposals and auction events. Has the **only city-wide export** of auction-stage data (the report for CP/DCP approval). Records the CP approval order. Approves Incharge actions that need sign-off (withdrawal, carry-forward, reserve price change). Manages Incharge and RTO Inspector accounts. |

### Q5. Public citizen landing page

**Agreed.** See §6. In short:
- no login to browse
- masked, non-sensitive vehicle details and photos
- search by registration or chassis to find your own vehicle
- a **"Raise reclaim request — is this yours?"** button, verified by mobile OTP
- a separate **Upcoming Auctions** catalogue for people who want to buy
- a **Track my request** page

### Q6. Final role set

Accepted as proposed, plus the additions in §2.2.

---

## 2. Role model

### 2.1 Roles and scope

| Role code | Display name | Data scope | Lifecycle stages it **acts** on | Typical user |
|---|---|---|---|---|
| `SuperAdmin` | Super Admin | All data, all stations | Configuration only; can make audited corrections | IT cell / nodal officer |
| `SHO` | Station House Officer | **Own police station only** | Registration → TGPAU → notices → unclaimed classification → claim document verification | One per PS (the account belongs to the post, not the person) |
| `PoliceAdmin` | Police Admin (UV Cell) | All stations, police stages | Proclamation batches → CP order → claim period → claim decisions (Committee/DCP orders) | Unclaimed Vehicles Cell, Commissionerate |
| `RTOInspector` | RTO Inspector | Vehicles in RTO forwarding batches assigned to them | RTO inspection and classification | Transport Department MVI |
| `AuctionIncharge` | Auction Incharge | All vehicles after hand-off (optionally limited to an assigned yard or venue) | Post-hand-off updates, re-claims, results, payment, handover, scrap disposal | Auction cell staff |
| `AuctionAdmin` | Auction Admin | All vehicles after hand-off | RTO batches, proposals, events, CP auction approval, final exports | Auction cell head |
| *(public)* | Citizen | Published, masked fields only | Browse, reclaim request, track request | General public |

**Naming suggestion:** do **not** use the bare word "Admin" for the police role. It gets confused with Super Admin and Auction Admin. Use **"Police Admin (UV Cell)"** in the UI and `PoliceAdmin` in code.

### 2.2 Suggestions beyond your list

| # | Suggestion | Why |
|---|---|---|
| ~~S1~~ | ~~Optional read-only "Observer" role~~ — **dropped (D1)** | — |
| S2 | **Station Staff** delegate under SHO (draft-only) | See Q1. Optional, for later. |
| S3 | **Zone scoping for Police Admin** (`zoneIds[]`) | Hyderabad has several police zones. One Police Admin per zone may be how the cell actually works. If the field is empty, the admin is city-wide. |
| S4 | **Approval Order register** as a first-class object | Every CP, DCP or Committee decision is one record with a PDF, linked to the batch, claim or proposal. This gives the audit trail one place for every approval. |
| S5 | **Remove online bidding, Bidder, Finance and EMD** for v3 | The case study describes an auction "conducted according to the applicable departmental procedure" (physical or Transport Department auction). Recording results is required; running live online bidding is not. This removes about 8 screens and a lot of risk. It can come back later as an add-on. |
| S6 | **Legal / court stay handled by an action, not a role** | SHO (police stage) or Auction Incharge (auction stage) can place a **Court Hold** with the court order attached. Police Admin or Auction Admin lifts it. |

### 2.3 Roles to remove or merge

| Current role | v3 outcome |
|---|---|
| `PS` | Merged into **SHO** |
| `SHO` | Kept: **SHO** (now also registers vehicles) |
| `Admin` | Split into **SuperAdmin** (system) and **PoliceAdmin** (operations) |
| `Legal` | Removed; court holds become an action (S6); claim review moves to SHO and Police Admin |
| `CommitteeMember` | Removed; decision recorded by Police Admin as an Approval Order |
| `DCP` | Removed; decision recorded by Police Admin as an Approval Order |
| `AuctionCell` | Split into **AuctionAdmin** and **AuctionIncharge** |
| `Finance` | Removed; payment receipt recorded by Auction Incharge, verified by Auction Admin |
| `Bidder` | Removed (S5); buyers see the public auction catalogue |
| `RTOInspector` | Kept, with new CSV import features |
| *(new)* | **Citizen** (public, no account) |

### 2.4 Organisation hierarchy and zone scoping (S3, D2)

Source: `reference/Know Your Police Station.html` (Hyderabad City Police, "Know Your PS").

```text
Range (Addl. CP / Jt. CP)
 └── Zone (DCP)
      └── Division (ACP)
           └── Police Station  ── wing: Law & Order | Traffic
```

| Range | Zones (DCP) |
|---|---|
| South Range (Addl. CP) | Charminar · Shamshabad · Golconda · Rajendranagar |
| North Range (Jt. CP) | Secunderabad · Jubilee Hills · Khairatabad |

The seed loads all 7 zones, their ACP divisions and ~70 **Law & Order** police stations exactly as listed on the reference page (the source spellings, such as "OU Sity PS" and "Jubille Hills PS", are corrected in the display name and kept in `sourceName` for traceability). The reference page only *links* to the Traffic PS list, so **Traffic police stations are not seeded**. Super Admin adds them through **Masters → Police Stations → Import** (same template pattern, D3), choosing `wing = Traffic` and the zone/division.

**Scoping rules**

| Role | Scope field | Rule |
|---|---|---|
| SHO | `policeStationId` (required) | Own station only |
| Police Admin | `zoneIds[]` (optional) | Empty = whole city. Otherwise only stations whose zone is in the list. Applies to registers, dashboards, exports, activity logs and claims. |
| Auction Incharge | `zoneIds[]` (optional) | Same rule, applied to the vehicle's police station, for cells that split work by zone |
| Auction Admin, RTO Inspector, Super Admin | — | City-wide (RTO Inspector is further limited to batches assigned to them) |

Proclamation batches may mix zones only when created by a city-wide Police Admin. A zone-scoped Police Admin can add only their zones' vehicles.

---

## 3. Lifecycle ownership (who acts at each stage)

Statuses below are the simplified v3 set. Legend: **A** = acts and edits, **R** = read-only, — = not visible.

| # | Stage (Case Study phase) | v3 status | SHO | Police Admin | RTO Insp. | Auction Inch. | Auction Admin | Super Admin | Citizen |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Registration (01) | `registered` | **A** | R | — | — | — | R | — |
| 2 | TGPAU verification (02) | `tgpau_pending` / `tgpau_cleared` / `tgpau_blocked` | **A** | R | — | — | — | R | — |
| 3 | Three notices (03) | `notice_1` / `notice_2` / `notice_3` / `notices_complete` | **A** | R | — | — | — | R | — |
| 4 | Unclaimed classification (04) | `unclaimed` | **A** (recommend) | R | — | — | — | R | — |
| 5 | Proclamation batch and CP order (05) | `proclamation_pending` / `proclaimed` | R | **A** | — | — | — | R | Visible after `proclaimed` |
| 6 | Claim period, 6 months (06) | `claim_period_active` | R | **A** | — | — | — | R | Visible + reclaim |
| 7 | Ownership claim (07) | `claim_under_review` / `returned_to_owner` | **A** (document check, handover) | **A** (Committee/DCP order) | — | — | — | R | Track request |
| ⇢ | **Hand-off** | `claim_period_expired` | R | R | — | **A** | **A** | R | — |
| 8 | RTO inspection (08) | `rto_forwarded` / `scrap` / `roadworthy` | R | R | **A** | R | **A** (batches) | R | — |
| 9 | Auction proposal and CP approval (09) | `proposal_pending` / `auction_approved` | R | R | — | R | **A** | R | — |
| 10 | Auction and disposal (10) | `in_auction` / `sold` / `handed_over` | R | R | — | **A** | **A** (approve) | R | Catalogue |
| 11 | Unsold and carry-forward (11) | `unsold` → next event | R | R | — | **A** (propose) | **A** (approve) | R | Catalogue |
| — | Scrap disposal | `scrap_disposed` | R | R | — | **A** | **A** | R | — |
| — | Re-claim after proclamation | `on_hold_reclaim` | **A** (document check) | R | — | **A** (record + hold) | **A** (decision order) | R | Raise / track |
| — | Court hold (any stage) | `court_hold` | **A** (police stages) | **A** (lift) | — | **A** (auction stages) | **A** (lift) | R | — |

After the hand-off, SHO keeps **read-only** access to their own station's vehicles. Officers can then answer a walk-in citizen ("your vehicle is with the RTO / in auction #4").

### 3.1 Re-claim after proclamation (detailed flow)

```text
Citizen (portal) or walk-in at PS / auction cell
        │
        ▼
Auction Incharge records the re-claim  ──►  vehicle status: on_hold_reclaim
        │                                     (removed from any draft lot or proposal;
        │                                      if already in a published lot → flagged for withdrawal)
        ▼
Routed to concerned SHO inbox: "Verify claimant documents"
        │
        ▼
SHO records document verification (verified / discrepancy / documents pending)
        │
        ▼
Auction Admin exports the claim file → DCP/Committee decision offline
        │
        ▼
Auction Admin records Approval Order
        ├── Approved  → return authorised → SHO records owner handover → closed
        └── Rejected  → hold lifted → vehicle resumes its previous status
```

The system never decides who owns a vehicle (Case Study §9). It only records orders.

---

## 4. Permission matrix (actions)

The permission strings replace `ROLE_PERMISSIONS` in `AuthContext`. `*` is removed; Super Admin gets an explicit list.

| Permission | SHO | Police Admin | RTO Insp. | Auction Inch. | Auction Admin | Super Admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `vehicle:create` | ✔ (own PS) | | | | | |
| `vehicle:edit` | ✔ (own PS, before hand-off) | ✔ (correction, with reason) | | ✔ (custody fields after hand-off) | | ✔ (audited correction) |
| `vehicle:view` | own PS | all | assigned batch | after hand-off | after hand-off | all |
| `vehicle:import-csv` | ✔ (own PS) | | | | | |
| `tgpau:record` | ✔ | | | | | |
| `notice:issue` / `notice:record-service` | ✔ | | | | | |
| `unclaimed:recommend` | ✔ | | | | | |
| `proclamation:manage` | | ✔ | | | | |
| `approval-order:record` | | ✔ (CP proclamation, DCP claim) | | | ✔ (CP auction, DCP re-claim) | |
| `claim:register` | ✔ | ✔ | | ✔ (re-claim) | | |
| `claim:verify-documents` | ✔ | | | | | |
| `claim:handover` | ✔ | | | | | |
| `court-hold:place` | ✔ | ✔ | | ✔ | ✔ | |
| `court-hold:lift` | | ✔ | | | ✔ | |
| `rto-batch:manage` | | | | | ✔ | |
| `rto:classify` | | | ✔ | | | |
| `rto:import-csv` | | | ✔ | | | |
| `proposal:manage` | | | | | ✔ | |
| `auction-event:manage` | | | | | ✔ | |
| `lot:record-result` | | | | ✔ | ✔ | |
| `payment:record` | | | | ✔ | | |
| `payment:verify` | | | | | ✔ | |
| `handover:record` | | | | ✔ | | |
| `carry-forward:approve` | | | | | ✔ | |
| `export:station` | ✔ (own PS) | | | | | |
| `export:police-global` | | ✔ | | | | ✔ |
| `export:auction-global` | | | | | ✔ | ✔ |
| `user:manage` | | | | | ✔ (Incharge, RTO accounts only) | ✔ (all) |
| `config:manage` | | | | | | ✔ |
| `audit:view` | own actions | police stages | | | auction stages | all |
| `public:publish` | | ✔ (unclaimed list) | | | ✔ (auction catalogue) | |

**Enforcement rule:** every permission is checked **on the server** (JWT role plus `policeStationId` or zone scope). The frontend check only hides UI. Today scoping exists only for PS on `collection-records`; v3 must apply it to every route.

---

## 5. Dashboards — role by role

### 5.0 Shared dashboard structure (all logged-in roles)

All dashboards use one layout so users who change roles know where things are:

```text
┌───────────────────────────────────────────────────────────────────────┐
│ Header: logos · role badge · station/zone · Source filter (All|TRF|L&O)│
├───────────────────────────────────────────────────────────────────────┤
│ Row 1  "Needs your action"  – 3–5 action tiles, each = a filtered queue │
│ Row 2  KPI strip            – counts with TRF / L&O split              │
│ Row 3  Main work queue      – table/cards, bulk-select toolbar         │
│ Row 4  Deadlines / alerts   – due-soon list (notices, claim expiry…)   │
│ Side   Quick actions        – 2–4 primary buttons for this role only   │
└───────────────────────────────────────────────────────────────────────┘
```

- Every tile **opens a pre-filtered register**; nothing is just for display.
- **Sidebar nav contains only that role's screens** (see each section). No hidden or disabled links to other roles' pages.
- The **Source filter** in the header is global: it applies to every tile, table and export on the page and is remembered per user.
- Overdue counts are shown in red, due within 3 days in amber, everything else in neutral.

---

### 5.1 SHO dashboard (station level)

**Purpose:** get each station vehicle from collection to "Unclaimed", and handle owners who turn up.

**Action tiles (Needs your action)**
| Tile | Opens |
|---|---|
| TGPAU pending | Vehicles registered but not yet verified |
| Notice due today / overdue | Next notice due by schedule (interval from Super Admin config) |
| Service not confirmed | Notices sent with no service or acknowledgement recorded |
| Ready to classify Unclaimed | 3 notices complete, no response |
| Claims to verify | Claims and re-claims routed to this station |
| Handover pending | Approved claims awaiting owner handover |

**KPI strip:** Total in custody · Registered this month · In notice process · Unclaimed (awaiting proclamation) · Proclaimed (claim period) · Moved to auction stage · Returned to owners. Each shows the TRF / L&O split.

**Sidebar**
- Dashboard
- Register Vehicle (single, 6-step wizard; source auto-filled from station wing)
- Bulk Import (CSV of station vehicles, with a validation preview)
- Station Vehicles (register for own PS only, every status, read-only after hand-off)
- TGPAU Verification
- Notices (schedule board: 3 columns Notice 1 / 2 / 3, cards move right)
- Unclaimed Recommendations
- Claims (verify documents, record handover)
- Station Reports (own-PS export: notice letters, register, vehicle history PDF)

**Screens kept or merged from today:** `PSDashboard` + `SHOApprovalQueue` → SHO Dashboard; `PSNewSeizure` (drop the SHO-approval submit and change the text to "Register vehicle"); `PSVehicleList` + `PSVehicleDetail` + `SHOReviewVehicle` → Station Vehicles; `PSNoticeTracking`; `PSUnclaimedRegister` (station-scoped); `ClaimRegister` (station-scoped); `PSPrintMemo`; `PSActivityLog` → part of Vehicle Detail history.

**UX notes**
- **Mobile first.** SHOs often work from the yard. The registration wizard needs a camera capture step (minimum 4 photos: front, rear, chassis plate, odometer) and must survive a dropped connection by saving a draft locally.
- **Duplicate check while typing** (registration, chassis and engine numbers, which already exists in the API). Show "Already registered at Begumpet PS — view" inline.
- **Notice schedule board**: each card shows the days left to the next notice, a one-click "Generate Notice PDF", and "Record service" with acknowledgement upload.
- The vehicle detail page shows a **lifecycle stepper** (§7.3), so the SHO can tell a walk-in citizen exactly where the vehicle is.

---

### 5.2 Police Admin (UV Cell) dashboard

**Purpose:** consolidate across stations, run proclamations, manage the 6-month claim window and record CP/DCP/Committee orders.

**Action tiles**
| Tile | Opens |
|---|---|
| Unclaimed, not yet in a batch | Station recommendations ready to consolidate |
| Batches awaiting CP order | Batches exported but no order recorded |
| Claim decisions pending | Claims verified by SHO and awaiting a Committee/DCP order |
| Claim period ending (30 days) | Batches or vehicles about to hand off |
| Stations lagging | Stations with overdue notices or TGPAU (shown as a heatmap) |

**KPI strip:** City-wide in custody · Unclaimed pool · Proclaimed (active claim periods) · Claims open · Returned to owners (this year) · Handed off to auction stage, each with the TRF / L&O split.

**Widgets**
- **Station heatmap**: rows are police stations and columns are lifecycle stages. Cell colour shows volume or overdue count. Clicking a cell opens that station's register filtered to that stage. This is the main oversight tool.
- **Claim period timeline**: a horizontal bar for each proclamation batch, with a "today" marker and the hand-off date.

**Sidebar**
- Dashboard
- City Register (all stations, police stages; read-only after hand-off)
- Proclamation Batches (create → add vehicles → export consolidated sheet → record CP order → publish to portal)
- Claim Period Monitor
- Claims and Decisions (record Committee/DCP Approval Orders)
- Approval Orders (register of all orders recorded by this role)
- Court Holds (police stage)
- Reports and Export Builder (global police-stage export; §7.5)
- Public Portal: Unclaimed list (preview what citizens see, then publish or unpublish a batch)

**UX notes**
- The **proclamation batch builder** is a two-pane screen: eligible vehicles on the left (filter by station, source and date) and the batch on the right. Each vehicle row shows the eligibility checks as small ticks. A vehicle that fails a check cannot be added, and hovering shows the reason.
- **Export consolidated sheet** opens a preview first (PDF in the official format plus XLSX). The export is stamped with the batch reference, generated-by user and timestamp, and is stored against the batch so the version CP signed can always be found again.
- The "Record Approval Order" form cannot be submitted without a PDF.

---

### 5.3 RTO Inspector dashboard

**Purpose:** classify every vehicle in the assigned batches as Scrap or Roadworthy, quickly and in the field.

**Action tiles:** Assigned and not inspected · Inspected today · Certificates missing (classified but no certificate number or PDF) · Import issues to fix.

**KPI strip:** Assigned · Inspected · Roadworthy · Scrap · Pending, per batch and with the TRF / L&O split.

**Sidebar**
- Dashboard
- My Batches (RTO forwarding batches assigned by Auction Admin)
- Inspect: Card View (one vehicle at a time)
- Import Classification (CSV)
- My Inspections (history and certificates)

**Feature: individual card verification**
- A full-screen **vehicle card** shows photos (swipe), registration, chassis (full, for physical matching), make/model, colour, storage yard and slot.
- A **"Chassis matches?"** check with the option to capture a fresh chassis photo.
- Two large buttons: **Roadworthy** (green) and **Scrap** (grey). Then a small sheet for the certificate number, date, condition notes and optional certificate PDF.
- **Next vehicle** moves on automatically. The keyboard works on desktop: `R` / `S` / `→`.
- Works offline. Results queue and sync when the connection returns, with a visible "3 pending sync" badge.

**Feature: CSV import (two separate uploads, as requested)**

```text
[ Import Scrap List ]          [ Import Roadworthy List ]
        │                               │
        ▼                               ▼
  Download template (pre-filled with this batch's vehicles)
        │
        ▼
  Upload CSV → Validation preview
    ✔ Matched (Vehicle ID or Reg No + last 5 of Chassis)
    ⚠ Already classified differently  → must tick "override" with reason
    ✖ Not in my assigned batches        → rejected
    ✖ Unknown vehicle / duplicate row   → rejected
        │
        ▼
  Confirm import (only ✔ and approved ⚠ rows are applied)
        │
        ▼
  Optional: attach one consolidated certificate PDF for the whole import
```

- Template columns: `vehicle_id, registration_number, chassis_last5, certificate_number, certificate_date, inspection_date, remarks`.
- One import file is **one category**. A Scrap file can never mark a vehicle Roadworthy, which avoids mix-ups from a column error.
- Each import is saved as an **Import Job** (file, user, time, rows applied or rejected) for audit, and can be **rolled back** within 24 hours if nothing downstream has used it yet.

---

### 5.4 Auction Incharge dashboard

**Purpose:** keep auction-stage data correct day to day.

**Action tiles:** Re-claims to record or route · Vehicles on hold · Lots awaiting results (event over, results not entered) · Payments pending (sold, unpaid, deadline approaching) · Handovers pending · Scrap disposals pending.

**KPI strip:** Vehicles in auction stage · Roadworthy pool · Scrap pool · In current event · Sold · Unsold (carry-forward candidates) · On hold. Each shows the TRF / L&O split.

**Sidebar**
- Dashboard
- Auction-Stage Register (all vehicles after hand-off)
- Re-claims and Holds
- Custody Movements (yard → RTO yard → venue → buyer or scrap facility)
- Lot Results (enter Sold / Unsold / Withdrawn per lot, singly or by CSV)
- Payments and Handover (buyer details, receipt number, amount, handover acknowledgement)
- Scrap Disposal (disposal record and certificate)
- Carry-Forward Proposals (unsold → propose for next event, which Auction Admin approves)

**UX notes**
- **Result entry grid** for an event: spreadsheet-style rows (lot, vehicle, result dropdown, buyer, amount) with keyboard entry and bulk paste from Excel. Validation: amount ≥ reserve, and buyer required when Sold.
- Withdrawal, carry-forward and reserve changes are **requests**, shown as "Pending Auction Admin approval" chips, not direct edits.

---

### 5.5 Auction Admin dashboard

**Purpose:** plan and govern the auction stage and produce the reports CP/DCP sign.

**Action tiles:** Vehicles ready for RTO forwarding (just handed off) · RTO batches in progress · Roadworthy not yet in a proposal · Proposals awaiting CP order · Incharge requests to approve · Events to schedule or close.

**KPI strip:** Pipeline funnel: Handed off → RTO forwarded → Classified (Roadworthy / Scrap) → In proposal → CP approved → In event → Sold / Unsold → Closed. Each stage is clickable and shows the TRF / L&O split.

**Widgets**
- **Funnel chart** (as above) with stage-to-stage conversion and median days per stage.
- **Event calendar** (upcoming auction events, venue, lot count).
- **Inspector progress** (per RTO Inspector: assigned vs inspected).

**Sidebar**
- Dashboard
- RTO Forwarding Batches (create, assign to an inspector, export forwarding letter)
- Classification Review (Scrap / Roadworthy lists, certificate completeness)
- Auction Proposals (build → export final report → record CP approval order)
- Auction Events (create from an approved proposal, lots, schedule, publish catalogue to portal, close)
- Approvals Inbox (Incharge requests: withdrawal, carry-forward, reserve change)
- Re-claim Decisions (record DCP/Committee order for post-proclamation claims)
- Reports and Export Builder (global auction-stage export)
- Team (manage Auction Incharge and RTO Inspector accounts)

**Final report for CP/DCP approval (export)**
- Formats: PDF (official layout, signature block for CP/DCP) and XLSX.
- Contents: proposal reference; vehicle list with Vehicle ID, registration, chassis, engine, category and sub-category, source (TRF / L&O), police station, proclamation reference and date, claim-period end date, RTO certificate number and date, classification, proposed reserve price; summary counts by category and source.
- The exported file is saved against the proposal as "version sent for approval". The recorded CP order must point to this version.

---

### 5.6 Super Admin dashboard

**Purpose:** run the system: users, access, configuration and the full audit trail. Can see all data.

**Tiles:** Active users by role · Locked or inactive accounts · Failed logins (24 h) · Import jobs with errors · Background jobs (exports, notifications) failing · Storage used.

**Sidebar**
- Dashboard
- Users and Access (create, assign role and station or zone, reset password, deactivate; bulk create SHO accounts from a station list)
- Masters: Police Stations (with **wing** TRF / L&O and zone), Storage Yards, Vehicle Categories and Sub-categories, Document Checklists, Notice templates
- Workflow Settings: notice interval (days, and whether counted from issue or service), claim period length, payment deadline days, OTP and portal settings
- Public Portal Settings (which fields are visible, masking rules, banner and help text, Telugu/English copy)
- Global Register (read-only view of every vehicle at every stage)
- Audit Log (filter by user, role, vehicle, action and date; export)
- Data Corrections (break-glass edit of any field: requires a reason, shows before and after, and notifies the owning role's admin)

**Rule:** Super Admin does **not** do operational work (no registering, classifying or recording results). That keeps duties separate and the audit trail clean.

---

## 6. Citizen portal (public, no login)

### 6.0 Entry point (D5)

- `https://<host>/` **is** the citizen portal home. There is no separate staff landing page.
- Top-right of the public header: **Login** → `/login`. When a valid staff session exists, the same slot shows **Go to dashboard** → the role's home route.
- `/login` has a **← Back to public portal** link.
- Staff routes (`/sho/*`, `/uv/*`, `/rto/*`, `/auction/*`, `/admin/*`) redirect to `/login` when signed out. Public routes never require a session.

| Path | Page |
|---|---|
| `/` | Home |
| `/vehicles` | Unclaimed vehicles (claim period open) |
| `/vehicles/:publicRef` | Vehicle page |
| `/auctions` | Upcoming auctions and catalogue |
| `/reclaim/:publicRef` | Raise reclaim request |
| `/track` | Track my request |
| `/how-to-claim` | How to claim / FAQ |
| `/login` | Staff login |

### 6.1 Pages

| Page | Content |
|---|---|
| **Home** | What the portal is · search box ("Enter vehicle registration or last 5 digits of chassis") · two large entry cards: **Find my vehicle** / **Upcoming auctions** · how-to-claim steps · helpline |
| **Unclaimed Vehicles** | Grid of proclaimed vehicles with an **open claim period** · filters: category, source (TRF / L&O), police station, colour, make · each card: photo, category, make/model, colour, masked registration, police station, **claim deadline countdown** |
| **Vehicle page** | Photo gallery (watermarked "Hyderabad City Police") · non-sensitive fields · proclamation reference and date · claim deadline · police station address and map · **"Is this your vehicle? Raise reclaim request"** button |
| **Upcoming Auctions** | Events with date, venue and lot count · catalogue of roadworthy lots (photos, category, make/model, year, colour, lot number, inspection date, reserve price only if the department wants it public) · terms and conditions PDF · how to participate (offline process) |
| **Raise reclaim request** | Form (§6.3) |
| **Track my request** | Request ID + mobile → OTP → status timeline |
| **How to claim / FAQ** | Required documents (from the Super Admin checklist), process steps, timelines |

### 6.2 What citizens can and cannot see

| Shown | Hidden |
|---|---|
| Public Vehicle Ref (`HCP-UV-2026-001234`, not the internal UUID) | Owner name, address, phone |
| Category, sub-category, make, model, colour, approximate year | Full registration number (masked as `TS09 ** **34`) |
| Masked registration, last 5 of chassis **only after an exact search match** | Full chassis and engine numbers |
| Source badge (TRF / L&O) | FIR number, case reference, seizure reason |
| Police station name and address | TGPAU results, notice records, internal remarks |
| Proclamation reference, date and claim deadline | Officer names, storage slot details |
| Photos (no people's faces) | Documents |

**Search-to-reveal:** the list shows only masked registrations. If a citizen types the **full** registration number, or registration plus last 5 of chassis, and it matches exactly, the result card shows the full registration for that one vehicle. Owners can confirm their vehicle without the portal exposing every number to scraping. Searches are rate-limited per IP.

Visibility rules:
- A vehicle appears in **Unclaimed Vehicles** only from `proclaimed` until the claim period ends or a claim is approved.
- It appears in **Upcoming Auctions** only after Auction Admin publishes the event catalogue.
- Vehicles under court hold are never shown.

### 6.3 Raise reclaim request

```text
Vehicle page → "Is this yours?"
   │
   ▼
Step 1  Claimant: name, mobile (OTP verify), email (optional)
Step 2  Relationship: Registered owner / Financier (hypothecation) / Legal heir / Authorised person
Step 3  Identify: full registration number + last 5 of chassis (must match the record)
Step 4  Optional uploads: RC copy, ID proof (images/PDF, size-limited, virus-scanned)
Step 5  Declaration checkbox + CAPTCHA
   │
   ▼
Request ID issued (SMS + on screen): RCL-2026-000123
   │
   ▼
Routed automatically:
   • before hand-off → concerned SHO "Claims to verify" + Police Admin
   • after hand-off  → Auction Incharge "Re-claims" + concerned SHO
Vehicle is flagged "Claim received" (an internal hold, so it cannot be added to a lot while a claim is open)
```

- The online request is **an intimation, not a claim decision**. The confirmation page says clearly: "Visit {Police Station} with original documents within 15 days. Bring Request ID RCL-…". This matches Case Study Phase 07 ("claimant approaches the police station").
- **Track my request** shows the timeline: Received → Documents verified at PS → Under Committee/DCP review → Approved (collect from PS) / Rejected (reason). No internal remarks are shown.
- Abuse controls: OTP, one open request per mobile per vehicle, CAPTCHA, IP rate limits, and staff can close spam requests as "Invalid".

### 6.4 Portal UX
- **Bilingual: Telugu / English** toggle; Hindi optional later.
- Mobile first. Most citizens will arrive from a link shared on WhatsApp or social media. Each vehicle page has a share link.
- Accessible: WCAG 2.1 AA, large tap targets, alt text on photos, works on low bandwidth (thumbnails first, lazy-loaded).
- Government look: HCP and TS logos (already in `public/assets/logos`), plain language, no marketing tone.
- The portal runs on a separate route tree (`/public/*` or a subdomain) with a separate, read-only API (`/api/v1/public/*`). That API returns **only** the whitelisted fields. It never re-uses internal endpoints with filtering added afterwards.

---

## 7. Cross-cutting UI/UX design

### 7.1 Visual language
- **Colour by meaning, not decoration:**
  - Source: TRF amber, L&O blue (consistent everywhere)
  - Stage groups: Police stage slate, Claim stage violet, RTO stage teal, Auction stage indigo, Closed green, Hold red
  - Due state: overdue red, ≤3 days amber
- **Status chips** use the stage-group colour and a short label ("Notice 2 of 3", "Claim period · 41 days left").
- Typography and spacing come from `src/shared/ui`. No per-screen styling.

### 7.2 Navigation
- Left sidebar with only that role's items (maximum about 9). Collapsible on mobile into a bottom bar with the top 4.
- A global **search** (Ctrl+K) by Vehicle ID, registration, chassis or Request ID, scoped to what the user may see.
- Notification bell lists only items for that role's queues.

### 7.3 Vehicle detail page (shared, permission-aware)
One page for every role. Sections appear or become editable based on permissions.

```text
┌ Header: Vehicle ID · Reg No · Make/Model · [TRF] badge · status chip · Court-hold banner if any ┐
├ Lifecycle stepper:  Registered ─ TGPAU ─ Notices ─ Unclaimed ─ Proclaimed ─ Claim period ─      │
│                     RTO ─ Classified ─ Proposal ─ Approved ─ Auction ─ Sold/Unsold ─ Closed     │
│                     (completed = filled, current = pulsing, skipped/exited = grey with reason)  │
├ Tabs: Overview · Photos & Documents · Notices · Claims · RTO · Auction history · Custody · Audit │
└ Action bar (sticky, bottom): only actions the user can take at this stage                       ┘
```

The **Auction history** tab keeps every previous event attempt (Case Study §10.2): the same Vehicle ID with a list of events, results and carry-forward reasons.

### 7.4 Registers (lists)
- Server-side pagination, filter chips (source, station, stage, date range, category), saved filters per user.
- **Bulk-select toolbar** appears when rows are selected: actions available to this role (add to batch, export selection, generate notices).
- Table on desktop, card list on mobile. The same filters work on both.

### 7.5 Export Builder (Police Admin, Auction Admin, Super Admin; SHO limited to own PS)
Case Study §8.2 asks for "dynamic selection and filtering". So instead of fixed reports:

1. Pick a **report type** (presets from Case Study §8: Traffic report, L&O report, Unclaimed register, Proclamation report, Claim report, RTO forwarding, Scrap, Roadworthy, Auction proposal, Catalogue, Results, Carry-forward, Final disposal).
2. Adjust **filters** (source, station, stage, dates, batch or event).
3. Choose **columns** (preset defaults that can be ticked on or off).
4. Choose a **format**: PDF (official header with logos, reference number, generated-by, page numbers), XLSX or CSV.
5. **Preview** the first 20 rows, then generate. Large exports run in the background with a notification when ready.

Every export is logged (who, what filter, row count, time) in the audit trail.

### 7.6 Imports — one pattern everywhere (D3)

Every import in the app reuses **one `ImportFlow` component and one server import-job API**, modelled on the existing PS seizure import.

```text
[ Import ▾ ]
   ├── Download Template CSV   ← headers + 1 example row + a "README" comment row
   └── Upload Record (.csv)
            │
            ▼
   Preview modal — one row per CSV line
     #  key fields  ·  status ✔ ready / ⚠ warning / ✖ error (reason)  ·  [ Edit ]
            │
            ├── [ Edit ] → opens the normal form for that record, prefilled
            │              → "Save & Next Row (3/12)" walks the remaining rows
            │
            └── [ Import all ready rows ] → applies ✔ rows (⚠ rows only if ticked)
            │
            ▼
   Import Job saved: file name, who, when, rows applied / skipped / failed
     └── Import Job page lists every row with  [ View ]  [ Edit ]  links
         to the record it created or changed, plus "Roll back" (24 h, if unused downstream)
```

| Import | Who | Template columns (summary) | Record it opens on Edit |
|---|---|---|---|
| Vehicles (station) | SHO | registration, chassis, engine, TR, type, sub-category, make, model, year, colour, fuel, owner, address, phone, collection date, place, nature, FIR, case ref, storage | Register Vehicle form |
| Notice service results | SHO | vehicle ID / reg no, notice no., served on, method, acknowledgement no., status | Notice record |
| Police stations (master) | Super Admin | station code, name, wing, zone, division, address, phone | Police Station form |
| Users (bulk) | Super Admin, Auction Admin (own team) | employee ID, name, role, station code / zone codes, email, phone | User form |
| RTO — Scrap list | RTO Inspector | vehicle ID, registration, chassis last 5, certificate no., certificate date, inspection date, remarks | Inspection card |
| RTO — Roadworthy list | RTO Inspector | same as Scrap | Inspection card |
| Lot results | Auction Incharge | event ref, lot no., vehicle ID, result, buyer name, buyer ID no., amount, remarks | Lot result row |
| Payments | Auction Incharge | lot no., receipt no., amount, paid on, mode | Payment record |

Rules:
- The template is generated by the server from the same column definition the validator uses, so they can never drift apart.
- Validation runs on the server; the preview shows its result per row. Nothing is written until **Import** is pressed.
- Every applied row writes an activity-log entry (§7.9) that links back to both the record and the import job.
- Imports are scoped like every other write: an SHO's file cannot create a vehicle for another station; an RTO file cannot touch vehicles outside the inspector's batches.

### 7.9 Activity log (D4)

One server-side log (`activity_logs`) records every create, edit, status change, import, export, login and approval-order entry.

| Field | Content |
|---|---|
| who | user ID, name, role, station/zone at the time |
| what | action code (`vehicle.create`, `notice.service.record`, `import.apply`, `export.generate`, …) and a one-line summary |
| on | entity type + ID + a human reference (Vehicle ID, batch ref, request no.) |
| change | before / after values for edits |
| context | import job ID or approval order ID when applicable, IP address, timestamp |

**Who can see what**

| Viewer | Sees |
|---|---|
| SHO, RTO Inspector, Auction Incharge | Their own actions only |
| Police Admin | Their own actions + every SHO in their zones (all stations if city-wide) |
| Auction Admin | Their own actions + every Auction Incharge and RTO Inspector |
| Super Admin | Everyone, including logins, failed logins and configuration changes |

Every entry has a **View** link to the record and an **Edit** link when the viewer is still allowed to edit it at its current stage. Filters: user, action, entity, date range, import job. Export to CSV follows the same scope. The log is append-only; nobody, including Super Admin, can edit or delete entries.

### 7.7 Approval Order component (reused)
Fields: order type · reference number · date · authority (CP / DCP / Committee) · outcome · remarks · PDF (required) · linked object (batch, claim or proposal). It is shown as a card in the linked object's timeline, and the PDF opens inline.

### 7.8 Feedback and empty states
- Every async action shows a loading state, a success toast with an undo link where safe, and an error explained in plain words (R-007, R-008).
- Empty queues say "Nothing pending, well done" and suggest the next useful action, rather than showing a blank table.

---

## 8. Screen mapping (current → v3)

| Current screen | v3 | Owner role |
|---|---|---|
| `PSDashboard`, `SHOApprovalQueue` | Merge → **SHO Dashboard** | SHO |
| `PSNewSeizure` | Keep (remove SHO-approval step; source locked from station wing; add `collectionNature`) | SHO |
| `PSVehicleList`, `PSVehicleDetail`, `SHOReviewVehicle` | Merge → **Station Vehicles** + shared **Vehicle Detail** | SHO (+ all, permission-aware) |
| `PSNoticeTracking` | Keep → **Notices board** | SHO |
| `PSUnclaimedRegister` | Keep (station-scoped) / City view for Police Admin | SHO, Police Admin |
| `PSPrintMemo` | Keep | SHO |
| `PSActivityLog` | Fold into Vehicle Detail → Audit tab | — |
| `ClaimRegister` | Keep, split views: SHO (verify, handover) / Police Admin (decisions) | SHO, Police Admin |
| `DCPApprovalQueue` | Replace → **Claims and Decisions** with Approval Order form | Police Admin |
| `AUCProclamationMgmt` | Move → **Proclamation Batches** | Police Admin |
| `CourtStayRegister`, `LegalDashboard` | Replace → **Court Holds** action + register | Police Admin, Auction Admin |
| `RTOForwarding` | Keep → **RTO Forwarding Batches** | Auction Admin |
| `RTOInspectionRegister` | Extend → **Card View** + **CSV Import** | RTO Inspector |
| `AUCAuctionProposal` | Keep + final report export + CP Approval Order | Auction Admin |
| `AuctionDashboard` | Split → Auction Admin / Auction Incharge dashboards | both |
| `AUCEligibleVehicles` | Fold into Auction Admin → Classification Review | Auction Admin |
| `AUCCreateLot` | Fold into **Auction Events** | Auction Admin |
| `AUCLiveAuction` | Replace → **Lot Results** entry grid | Auction Incharge |
| `AUCSaleConfirmation`, `FinSaleRegister` | Merge → **Payments and Handover** | Auction Incharge (record), Auction Admin (verify) |
| `FinDashboard`, `FinEMDRefundQueue`, `FinPaymentDefaults` | Remove (v3); defaults become an Incharge "payment overdue" queue | — |
| `BIDDashboard`, `BIDBrowse`, `BIDLotDetail`, `BIDBiddingScreen` | Remove; replaced by the public **Upcoming Auctions** catalogue | Citizen |
| `AdmDashboard`, `AdminUsers`, `ADMNoticeRules`, `AdmAuctionParameters` | Move → **Super Admin** (Users, Masters, Workflow Settings) | Super Admin |
| `LoginScreen` | Keep; add "Citizen? Visit the public portal" link | — |
| *(new)* | Public portal: Home, Unclaimed list, Vehicle page, Auctions, Reclaim form, Track request | Citizen |
| *(new)* | Export Builder, Import wizard, Approval Order register, Station heatmap | shared |

---

## 9. Data model changes (for planning only)

| Area | Change |
|---|---|
| `role_code` enum | → `SuperAdmin, SHO, PoliceAdmin, RTOInspector, AuctionIncharge, AuctionAdmin` |
| new `ranges`, `zones`, `divisions` | org hierarchy from the reference page (§2.4) |
| `users` | add `zoneIds` (optional, Police Admin / Auction Incharge); keep `policeStationId` for SHO; add `tokenVersion`, `failedLoginCount`, `lockedUntil`, `lastLoginAt`, `mustChangePassword` |
| `police_stations` | add `wing` (`Traffic` \| `LawAndOrder`), `divisionId` (→ zone → range), `sourceName` |
| new `activity_logs` | §7.9 (replaces the unused `audit_events`) |
| `source_department` enum | → `Traffic, LawAndOrder` (migrate `Abandoned` rows: department from station wing, `collectionNature = Abandoned`) |
| `vehicle_collection_records` | add `collectionNature`; simplify `collection_status` (drop SHO approval states → `registered`); add `on_hold_reclaim`, `court_hold`, `scrap_disposed`, `handed_over` |
| new `approval_orders` | `id, type, referenceNo, orderDate, authority, outcome, remarks, documentId, linkedType, linkedId, recordedBy, recordedAt` |
| new `public_reclaim_requests` | `requestNo, vehicleId, claimantName, mobile (hashed + encrypted), relationship, documents, status, routedTo, createdAt` |
| new `import_jobs` | `type (vehicles / rto_scrap / rto_roadworthy / lot_results), file, rowsOk, rowsRejected, createdBy, rolledBackAt` |
| new `export_logs` | `reportType, filters (json), format, rowCount, createdBy, createdAt, fileId` |
| `vehicles` | add `publicRef` (citizen-facing), `photos` with an `isPublic` flag |
| Remove / archive | `bids`, `emd_refunds`, auto-bid and watchlist tables (keep the data archived, drop the routes) |

**Existing user migration:** PS → SHO (same station); SHO → SHO; Admin → SuperAdmin (review manually; some may be PoliceAdmin); AuctionCell → AuctionAdmin (review); RTOInspector → RTOInspector; Legal, Finance, DCP, CommitteeMember and Bidder → deactivated, with a report for Super Admin to reassign.

---

## 10. Security baseline (mandatory — D6)

The same host serves the public portal and the staff application, so the baseline below is a release gate for every phase.

**Authentication and sessions**
- Passwords: bcrypt (cost 12), minimum 10 characters with letters and digits, checked on create and change. Seeded and admin-reset accounts get `mustChangePassword`.
- Lockout: 5 failed logins → account locked for 15 minutes; every failure is logged with the IP.
- JWT: 8 h expiry, signed with a secret of at least 32 characters. **The API refuses to start in production** if `JWT_SECRET` is missing, short or still the example value.
- `tokenVersion` on the user: deactivating a user, changing role, station or zones, or resetting the password invalidates all existing tokens immediately.
- No user enumeration: one generic message for unknown user, wrong password and locked account.

**Authorisation**
- Every staff route has `requireAuth` + `requirePermission(...)` on the server. The UI only hides buttons.
- Data scope (station / zones / assigned batches / stage ownership) is applied **in the query**, not filtered afterwards.
- IDs in URLs are never trusted: every `/:id` read and write re-checks scope.

**Public surface**
- Separate router `/api/v1/public/*` that returns **whitelisted DTOs only** (never a full DB row).
- Rate limits: public search 30/min/IP, reclaim submit 5/hour/IP and 3/day/mobile, OTP send 3 per 15 min per mobile, login 10/15 min/IP.
- OTP: 6 digits, 5-minute expiry, hashed at rest, 5 attempts. SMS is sent through a pluggable provider; the `console` provider is allowed **only** when `NODE_ENV !== "production"`.
- Uploads: allow-list of types (JPEG, PNG, PDF) checked by magic bytes, 5 MB per file, random file names, stored outside the web root, served only through an authorised download route. Image EXIF metadata is stripped.

**Transport and headers**
- nginx: HSTS (when TLS is on), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, a strict `Content-Security-Policy` (self only, no inline scripts), `server_tokens off`, request body limit, and gzip.
- Express: `helmet`, `trust proxy` set to the nginx hop, CORS limited to same origin (the browser only ever talks to nginx), JSON body limit 1 MB except upload routes.
- Postgres and the API are **not published** to the host in the production profile; only nginx (80/443) is.

**Data protection**
- Citizen phone numbers are encrypted at rest (AES-256-GCM, key from env) with a separate hash for lookups. Staff UIs show them masked (`98xxxxxx21`) except to the handling SHO.
- Activity log is append-only (no update/delete routes; DB role has no DELETE grant in production).
- Errors return a code and a safe message; stack traces are never sent to the client in production.
- Secrets only from environment variables; `.env` is git-ignored, and `.env.example` / `.env.docker` contain placeholders only.

**Verification per phase**: `npm audit --omit=dev` has no high/critical issues, the permission matrix tests pass, and the public DTO tests confirm no hidden field leaks.

---

## 11. Delivery phases (rev 2)

Each phase ends with: `npx tsc --noEmit` (web and server), `npm run build`, `docker compose up --build` smoke test (login per role, the phase's main flow), a `CHANGELOG.md` entry, and one commit on `feat/v3`.

**Rev 2.1 note (v3.1 delivery):** bulk import of users and police stations moved from v3.1 to v3.2 so it is built once on the shared `ImportFlow` (D3) instead of a one-off importer. In v3.1 Super Admin adds records one at a time (create / edit forms with deep links `?edit=<id>`).

**Rev 2.2 note (v3.2 delivery):**
- The full **Vehicle Detail** page moves to v3.3, where vehicles get their real API. v3.2 ships the shared `LifecycleStepper` component that page will use. The stepper is used first on the import job page.
- **Who can import:** imports are limited to the permission of the records they create. Police stations need `masters:manage` (Super Admin). User accounts need `user:manage` (Super Admin for any role, Auction Admin for Auction Incharge / RTO Inspector).
- **Who sees an import job:** its creator. Super Admin sees all jobs.
- **Rollback** is soft and available for 24 h after the first import. Created stations are deactivated. Created users are deactivated and signed out. Records stay for the audit trail, so the same codes cannot be imported again.
- **Approval order registers:** they are kept per side. Police Admin holds the `police` register and Auction Admin the `auction` register; Super Admin can read both. A scanned copy (PDF/JPEG/PNG, at most 5 MB) is mandatory, and one file can be attached to only one order.
- **Exports** are limited to records that exist today: users, police stations, the activity log, approval orders and import history. Vehicle, notice and auction reports join the Export Builder registry in their own phases.
- **Temporary passwords** for imported users are shown once after import and are never stored.

**Rev 2.3 note (v3.3 delivery):**
- **Numbering:** a vehicle is `STATIONCODE/YYYY/NNNN` (per station and year, from the highest number so far, so rolled-back imports leave gaps rather than collisions). A notice is `<vehicle number>/N1…N3`. A claim is `CLM/STATIONCODE/YYYY/N`.
- **Status set:** the v3 lifecycle replaces the v2 statuses (registered → tgpau_* → notice_1…3 → unclaimed → … see `VEHICLE_STATUSES`). `notices_complete` exists for later phases but is not stored by v3.3: readiness after notice 3 is computed by the notice schedule.
- **Notice rules:** the workflow settings `notice_interval_days` and `notice_interval_basis` (issue or service date) replace the v2 per-vehicle-type notice rules, which are no longer used. Notice 1 can be issued as soon as TGPAU is clear and may carry an earlier (paper) issue date, not before the collection date. Recommending unclaimed needs all three notices, a recorded service outcome for each, no owner response, and the interval after notice 3.
- **TGPAU:** clear → cleared; match → blocked (a new check can be recorded once resolved); inconclusive / further enquiry → pending. A non-clear result needs a description.
- **Claims:** registered by the SHO (or Police Admin) while the police still hold the vehicle; one open claim per vehicle. The SHO verifies documents; **Police Admin decides by recording an approval order** (police register, outcome approved or rejected) and applying it to the claim; the SHO hands the vehicle over (status `returned_to_owner`). A rejected or withdrawn claim restores the vehicle's previous status. Claimant ID numbers are encrypted (AES-256-GCM); only the last 4 characters are ever shown.
- **Photos:** front, rear, chassis and odometer photos are required by the register wizard (not by the API or the bulk import, whose vehicles get photos afterwards). Only photos can be removed, and only before notices start.
- **Activity:** every vehicle action is logged with entity type `vehicle` and the vehicle record id, so the vehicle's History tab, the activity log and its links all point to `/records/:id`.
- **Imports (D3):** new types `vehicles` (SHO, own station) and `notice_service` (SHO, notices of own station). Rollback now undoes per row and keeps records already worked on (a vehicle that moved past `registered` or has photos, a notice whose case has moved on), listing them with the reason.
- **Exports:** `vehicles` and `notices` reports join the registry for every role with an export permission, within the vehicle scope.
- **Vehicle detail route** is `/records/:id` (shared by all roles), because `/vehicles` is the public portal page.

**Rev 2.4 note (v3.4 delivery):**
- **Batch flow:** draft → `submitted_to_cp` (the consolidated PDF + XLSX are generated, stamped and stored at submission; a draft can be previewed any time) → `cp_approved` / `cp_rejected` (by an approval order, police register) → `claim_period_active` (publication date + press note; the batch skips the separate `published` state) → `claim_period_expired`. Vehicles follow: `proclamation_pending` → `proclaimed` → `claim_period_active` → `claim_period_expired`; a rejection returns them to `unclaimed`. Batch numbers are `PB/YYYY/NNN`.
- **Who:** Police Admin manages batches; a zone-scoped Police Admin can change only batches they created (a city-wide Police Admin can change any); Super Admin reads. A batch may mix zones; out-of-zone vehicles show only their number.
- **Order and publication dates:** the CP order may not predate submission; publication may not predate the order or be in the future. The claim period length defaults to `claim_period_days` and can be set per batch (30–730 days).
- **Hand-off at expiry** runs hourly and at API start (system actor `SVAMS (scheduled)` in the log); the Police Admin may also trigger it after the end date. Vehicles under claim or court hold are not moved; when the claim is rejected or the hold lifted they take the stage of their batch (so they hand off then if the period is over).
- **Court holds (police stages):** placed by the SHO of the station or the Police Admin on any vehicle the police still hold (not while a claim is open); lifted only by the Police Admin (`court-hold:lift`) with a reason. Auction-side holds come with v3.5.
- **Public portal publish/unpublish** is a flag on the batch, set from the batch page and the Claim Period monitor (one sidebar item "Claim Period & Portal" instead of two); the portal shows these batches from v3.6. The flag is cleared at expiry.
- **Heatmap "lagging"** = TGPAU checks older than 15 days + notice steps that are due (next notice, service to record, ready to classify).

**Rev 2.5 note (v3.5 delivery):**
- **Vehicle stages on the auction side:** `claim_period_expired` → `rto_forwarded` → `roadworthy` / `scrap` → `proposal_pending` → `auction_approved` (category from the approved proposal) → roadworthy: `in_auction` → `sold` → `handed_over`, or `unsold` → (carry forward) `auction_approved`; scrap: `scrap_disposed`. Scrap does not get a separate "approved for scrap" status; it stays `auction_approved` with category scrap until disposed.
- **Numbering:** `RTO/YYYY/NNN`, `DP/YYYY/NNN`, `AE/YYYY/NNN`. The v2 routes `rto`, `auction-proposals`, `auction-events`, `sale-confirmations` and `emd-refunds` are removed (no EMD, live bidding or finance desk in v3).
- **Who:** Auction Admin builds RTO batches, proposals and events, records the CP order, verifies payments, decides Incharge requests and auction-stage re-claims, lifts auction-side court holds. Auction Incharge enters results (the Admin may too), records payments, hands over, records scrap disposal, raises requests, registers re-claims. RTO Inspector classifies only the vehicles forwarded to them.
- **Re-claims after hand-off** are registered by the Auction Incharge (also the queue for portal reclaim requests in v3.6), verified by the SHO of the station and **decided by the Auction Admin** with an auction-side order (not the Police Admin). A re-claim or court hold takes a vehicle out of a draft proposal or draft event automatically, but is refused while the vehicle is in a submitted proposal or a scheduled event (withdraw the lot first).
- **Buyer identity:** the full ID number is stored encrypted; screens and exports show the last 4 only. The lot-results import carries only the last 4 by design (no full IDs in spreadsheets).
- **Payment rule:** one payment per sold lot, equal to the sale amount, within the event's payment days (shown as overdue, not blocked); handover only after the Auction Admin verifies.
- **Scope trims (not built in v3.5):** offline card mode for the RTO Inspector, a custody-movement screen and a consolidated certificate PDF from the classification import. Inspections are entered online one by one or by CSV.

**Rev 2.6 note (v3.6 delivery):**
- **One-time codes** are sent through an SMS webhook (`SMS_WEBHOOK_URL`; the department's gateway or a small adapter). Without one, development shows the code on screen as test mode and production switches online requests off ("visit the police station"). Each code: 10 minutes, 5 checks; 3 codes per mobile per 15 minutes.
- **CAPTCHA** is self-hosted (a signed arithmetic question, single use) instead of a third-party service, so no citizen data leaves the server.
- **No citizen uploads** (§6.3 step 4 dropped): documents are seen in original at the station, which the process needs anyway, and the public site stays free of untrusted files.
- **Photos:** only the front and rear photos are public (chassis and odometer photos would reveal identifiers). The identification mark is drawn over the image in the browser; there is no server-side watermark or plate blurring (no image library in the API). Resolves open question 5 for now.
- **Reserve price** on the public catalogue follows the Super Admin setting `public_show_reserve` (default no). Resolves open question 4.
- **Requests only for vehicles the public can see:** a listed vehicle gives a police-stage request; a published catalogue lot gives an auction-stage request. Identity: full registration (when the vehicle has one) and chassis last 5 must match.
- **Routing:** police stage → the SHO of the station (and the Police Admin of the zone) registers the claim or closes the request; auction stage → the Auction Incharge. The SHO sees the station's auction-stage requests read-only (it verifies re-claims). Registering the claim from the request links them; Track then follows the claim.
- **Claim-received hold:** an open request keeps the vehicle out of new proposals and event lots. A vehicle already in a scheduled event keeps its lot; registering the re-claim still needs the Auction Admin to withdraw the lot first (v3.5 rule).
- **Search-to-reveal** accepts the full registration or exactly the last 5 of the chassis; partial registrations are refused so the list cannot be scraped by prefix.
- **Telugu / English** covers the portal's own text; messages from the server stay English.

**Rev 2.7 note (v3.7 delivery):**
- **Role name:** the RTO Inspector is shown everywhere as **Auction Inspector**. The role code stays `RTOInspector` and the routes stay `/rto` (no data or permission change); “RTO batch” and the RTO office names are kept because the batch still goes to the RTO.
- **Proofs added to the auction stage** (requested at the v3.7 kick-off):
  - Auction Inspector: the **classification certificate** (scrap / roadworthy) of each classified vehicle, uploaded with the classification or afterwards (`PUT /rto-batches/:id/vehicles/:caseId/certificate`). “Certificate missing” now means no uploaded file, not a missing certificate number.
  - Auction Incharge: a **valuation** of each roadworthy vehicle before the proposal (assessed value, date, valuer, **valuation report**; new **Valuations** screen and `vehicle_valuations` table; permission `valuation:record`), the **sale proof** of each sold lot, and the **bid evaluation sheet** of each held auction.
- **Enforcement (department's choice):** uploads are optional when the step is recorded and flagged with a “… missing” badge. Submitting a proposal, applying an approving CP order and closing an event answer `409 PROOF_MISSING` with the list; the user can go back or continue (`acknowledgeMissingProof`). **Scheduling an event is refused** while any lot lacks its certificate or, for roadworthy vehicles, the valuation report: proofs must exist before a vehicle goes to auction.
- **Valuation is advisory:** the assessed value is shown next to the reserve price in the proposal and lot pickers; it does not set the reserve.
- **Legacy removal:** the v2 screens, mock store, WebSocket and notification modules and the legacy role code are deleted from the web app. The 20 unused v2 tables and their enum types are **moved to an `archive` schema** (not dropped), so nothing is lost; they can be dropped later.
- **Development accounts:** each demo account has its own password and no forced change; every API start resets them (and the Super Admin, from `SUPERADMIN_PASSWORD`) so the documented credentials always work. Production is unchanged.
- **Backups** cover the uploaded files as well as the database (nightly archive next to the `pg_dump`).
- **Exit check:** `docker compose -f docker-compose.yml -f docker-compose.prod.yml up` on a fresh volume passes `scripts/smoke.mjs` (read-only mode; production has no demo accounts), and the development stack passes `scripts/smoke.mjs --workflow`.

**Database note:** v3 replaces the hand-written SQL migrations with Drizzle-generated migrations applied by the API at start-up. Existing v2 development databases must be recreated once (`docker compose down -v`). There is no production data yet, so no data migration is needed.

| Phase | Name | Scope | Exit check |
|---|---|---|---|
| **v3.0** | Platform foundation | Drizzle schema as the single source of truth; generated baseline migration; API applies migrations on start (advisory lock); bootstrap seed (org hierarchy from the reference page, masters, first Super Admin from env); env validation and fail-fast secrets; Docker fixed for real DB (mock off, nginx `/api/` proxy corrected, `.dockerignore` fix kept); production compose profile; security headers, rate limiting and lockout; `activity_logs` core with scoped read API. | Fresh `docker compose up` → Super Admin can log in against Postgres; data survives restart. |
| **v3.1** | Roles, RBAC and organisation | New 6-role enum; permission matrix (§4) on server and client; `requirePermission` + scope helpers; Range/Zone/Division/PS model with zone scoping (D2); `tokenVersion`; Super Admin: Users, Masters (police stations incl. Traffic), Workflow Settings; Auction Admin manages Auction Incharge / RTO Inspector accounts; role-specific nav and empty dashboards; `/` public shell with Login top-right, `/login` (D5); legacy role screens hidden from nav. | Each role logs in, sees only its own menu; zone-scoped Police Admin cannot read another zone's station. |
| **v3.2** | Shared building blocks | `ImportFlow` + import-job API (D3) with template download, preview, per-row Edit, Save & Next Row, job page, rollback — first used for **bulk Users and Police Stations import** (moved here from v3.1, see note); Export Builder (CSV/XLSX/PDF); Approval Order component and register; document/photo upload service; Activity Log screen (D4) with View/Edit links; shared Vehicle Detail with lifecycle stepper; Source filter (TRF/L&O) in header. | A test import round-trips: template → upload → edit row → apply → job page → log entry → edit link opens record. |
| **v3.3** | Police stage — SHO | `sourceDepartment` = Traffic/L&O derived from station wing + `collectionNature`; simplified status set; SHO dashboard; Register Vehicle (real API, photos); vehicle and notice-service imports; TGPAU; notice board with PDF; unclaimed recommendation; claims verify/handover; station exports. | A vehicle goes registered → TGPAU → 3 notices → unclaimed using only the SHO account. |
| **v3.4** | UV Cell — Police Admin | Dashboard with zone-scoped station heatmap; city/zone register; proclamation batch builder + consolidated export + CP order; claim period monitor; claims and Committee/DCP decisions; court holds; publish to portal; scoped activity log of SHOs. | Batch → CP order → claim period → expiry hands vehicles off. |
| **v3.5** | Auction stage | Hand-off; Auction Admin, Auction Incharge and RTO Inspector dashboards; RTO batches; RTO card view + Scrap and Roadworthy CSV imports; proposals + final report + CP order; events; lot results grid + import; payments and handover; carry-forward; scrap disposal; re-claims with SHO routing; approvals inbox. | A handed-off vehicle reaches Sold → handed over, another reaches Scrap disposed, an unsold one carries forward with history. |
| **v3.6** | Citizen portal | Public API with DTO whitelist; Home, Unclaimed list, vehicle page, search-to-reveal, reclaim request with OTP, Track request, auction catalogue, How to claim; Telugu/English; share links. | Reclaim request appears in the right queue (SHO before hand-off, Incharge after) and status is visible in Track. |
| **v3.7** | Clean-up and release | Remove mock store, legacy roles and screens (Bidder, Finance, EMD, live auction, Legal, DCP); archive tables; README, SETUP, FRONTEND_DOC, RULES_AND_CONSTRAINTS updated; deployment guide; backup job; smoke-test script. | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up` passes the full smoke test. |

---

## 12. Open questions for the department

1. ~~One Police Admin for the city or per zone?~~ **Resolved (D2):** both are supported; `zoneIds` empty = city-wide.
2. Do **Traffic police stations** register vehicles directly, or do Traffic vehicles go to a Law & Order PS for custody? (This decides whether source is always derived from the station wing.) **Also needed:** the official Traffic PS list (zone and division for each), which the reference page only links to.
3. Is the notice interval counted from **issue date or service date**? (Case Study §11.C.4; now a Super Admin setting.)
4. ~~Should the **reserve price** be shown to the public on the auction catalogue?~~ **Resolved (Rev 2.6):** Super Admin setting `public_show_reserve`, default no.
5. ~~Which **photos** may be public?~~ **Resolved for now (Rev 2.6):** front and rear only; plates are not blurred. Revisit if the department wants blurring.
6. Is the auction **only offline** (physical or Transport Department), confirming removal of online bidding (S5)?
7. Who signs post-proclamation **re-claim** decisions: DCP, Committee or CP? (Assumed DCP, recorded by Auction Admin.)
8. Does the Transport Department issue **one certificate per vehicle or one consolidated certificate** per inspection batch? (This affects the CSV import columns.)
9. ~~Observer role?~~ **Resolved (D1):** not built.
10. Retention period for citizen reclaim requests and phone numbers.
11. Which **SMS gateway** (and DLT-registered template) should send citizen OTPs in production? Until it is configured, the public reclaim form stays disabled in production.
12. Production **domain and TLS certificate** source (department certificate, or Let's Encrypt).

---

## 13. Deployment (D7)

**Containers**

| Service | Image | Published | Notes |
|---|---|---|---|
| `db` | postgres:16-alpine | dev only (`DB_PORT`) | named volume `postgres_data` |
| `api` | node:22-alpine, non-root | no | runs migrations + bootstrap seed on start; volume `uploads` |
| `web` | nginx:1.27-alpine | `WEB_PORT` (dev) / 80 + 443 (prod) | serves SPA, proxies `/api/` to `api`, security headers |
| `backup` (prod) | postgres:16-alpine | no | nightly `pg_dump`, keeps 14 days in volume `backups` |

**Files**
- `docker-compose.yml` — dev/LAN: everything on one host, reachable at `http://<host-ip>:8080`.
- `docker-compose.prod.yml` — override: no DB/API ports, TLS on nginx (cert paths from env), restart policies, resource limits, backup service, `NODE_ENV=production`.
- `.env.docker` — template; copy to `.env`. Required in production: `POSTGRES_PASSWORD`, `JWT_SECRET` (≥32 chars), `DATA_ENCRYPTION_KEY` (32 bytes, base64), `SUPERADMIN_EMPLOYEE_ID`, `SUPERADMIN_PASSWORD` (first start only), `PUBLIC_BASE_URL`, SMS provider settings.

**First start**
1. `cp .env.docker .env` and fill in the secrets.
2. `docker compose up -d --build` (dev) or `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build` (prod).
3. The API migrates the schema, seeds the org hierarchy and creates the Super Admin from env (only if no Super Admin exists).
4. Super Admin signs in, changes the password, adds Traffic stations and creates users.

**Upgrades:** `git pull` → `docker compose ... up -d --build`. Migrations run automatically and are forward-only; take a backup first (`docker compose exec backup /backup.sh`).
