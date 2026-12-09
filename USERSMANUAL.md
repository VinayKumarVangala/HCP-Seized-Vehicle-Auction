# SVAMS — User Manual

**Seized Vehicle Auction Management System · Hyderabad City Police**

Version 3.7 · December 2026

This manual is for knowledge transfer. It explains every role, what each role is responsible for, and how every screen works, with screenshots. Read Part A first (everyone), then the part for your role. Trainers should read the whole document, including the end-to-end walkthrough in Part J.

> Screenshots were taken from a test system with test data. Names, numbers and dates in them are examples only. Your screens show your own station, zone and records.

---

## Contents

- [Part A — Getting started (all users)](#part-a--getting-started-all-users)
  - [A1. What SVAMS does](#a1-what-svams-does)
  - [A2. Roles at a glance](#a2-roles-at-a-glance)
  - [A3. The life of a vehicle](#a3-the-life-of-a-vehicle)
  - [A4. Vehicle stages (status names)](#a4-vehicle-stages-status-names)
  - [A5. Opening SVAMS and signing in](#a5-opening-svams-and-signing-in)
  - [A6. The screen layout](#a6-the-screen-layout)
  - [A7. Controls used everywhere](#a7-controls-used-everywhere)
  - [A8. Your account and password](#a8-your-account-and-password)
  - [A9. Security rules for every user](#a9-security-rules-for-every-user)
- [Part B — Citizen portal (public, no login)](#part-b--citizen-portal-public-no-login)
- [Part C — Station House Officer (SHO)](#part-c--station-house-officer-sho)
- [Part D — Police Admin (UV Cell)](#part-d--police-admin-uv-cell)
- [Part E — Auction Inspector (RTO)](#part-e--auction-inspector-rto)
- [Part F — Auction Incharge](#part-f--auction-incharge)
- [Part G — Auction Admin](#part-g--auction-admin)
- [Part H — Super Admin](#part-h--super-admin)
- [Part I — Shared screens and tools](#part-i--shared-screens-and-tools)
  - [I1. Vehicle page](#i1-vehicle-page)
  - [I2. Vehicle registers (lists)](#i2-vehicle-registers-lists)
  - [I3. Bulk imports](#i3-bulk-imports)
  - [I4. Activity log](#i4-activity-log)
  - [I5. Export Builder](#i5-export-builder)
  - [I6. Approval orders](#i6-approval-orders)
  - [I7. Ownership claims](#i7-ownership-claims)
  - [I8. Citizen requests](#i8-citizen-requests)
  - [I9. Court holds](#i9-court-holds)
  - [I10. Missing proofs and the caution dialog](#i10-missing-proofs-and-the-caution-dialog)
- [Part J — End-to-end walkthrough of one vehicle](#part-j--end-to-end-walkthrough-of-one-vehicle)
- [Part K — Rules, deadlines and settings reference](#part-k--rules-deadlines-and-settings-reference)
- [Part L — Troubleshooting and FAQ](#part-l--troubleshooting-and-faq)
- [Part M — Glossary](#part-m--glossary)
- [Part N — Knowledge-transfer checklists](#part-n--knowledge-transfer-checklists)
- [Part O — SVAMS Field (Android app)](#part-o--svams-field-android-app)
- [Appendix 1 — Who can do what](#appendix-1--who-can-do-what)
- [Appendix 2 — Screen index](#appendix-2--screen-index)

---

# Part A — Getting started (all users)

## A1. What SVAMS does

Police stations hold many vehicles that were seized, abandoned, deposited or involved in accidents. The law requires a fixed procedure before an unclaimed vehicle can be auctioned or scrapped:

1. The vehicle is **registered** at the police station.
2. It is **checked with TGPAU** (the stolen and wanted vehicle database).
3. The owner is sent **three notices**.
4. If nobody comes forward, the station **recommends it as unclaimed**.
5. The **UV Cell** groups unclaimed vehicles into a **proclamation batch** and gets the **Commissioner of Police (CP) order**.
6. The proclamation is published and a **claim period** (by default 180 days) runs. Owners can claim the vehicle during this time.
7. When the claim period ends, the vehicle is **handed off** to the auction cell.
8. An **RTO / Motor Vehicle Inspector** classifies each vehicle as **roadworthy** or **scrap**.
9. The **Auction Admin** sends a **disposal proposal** with reserve prices to the CP for approval.
10. Roadworthy vehicles are sold in an **auction event**; scrap vehicles are **disposed** at a scrap facility.
11. Payment is recorded and verified, and the vehicle is **handed over to the buyer**.

SVAMS records every step, keeps the documents (photos, notices, orders, certificates, receipts), enforces the time limits and rules, and shows each person only the work that belongs to them. It also runs a **public citizen portal**, where owners can search for their vehicle, send a reclaim request and track it.

**SVAMS never decides who owns a vehicle.** Decisions are taken by the competent authority (CP, DCP, committee or court) outside the system. SVAMS records the order and its scanned copy.

## A2. Roles at a glance

| Role (as shown on screen) | Who uses it | Sees | Main work |
|---|---|---|---|
| **Station House Officer (SHO)** | One account per police station (the account belongs to the post) | Own station's vehicles only | Register vehicles, TGPAU checks, three notices, recommend unclaimed, verify claim documents, hand vehicles back to owners, place court holds |
| **Police Admin (UV Cell)** | Unclaimed Vehicles Cell, Commissionerate | Whole city, or only their zones | Proclamation batches, CP order, publication and claim period, claim decisions, hand-off to the auction cell, lift court holds |
| **Auction Inspector** (RTO Inspector) | Transport Department MVI | Only the RTO batches assigned to them | Inspect and classify each vehicle as roadworthy or scrap; upload the certificate |
| **Auction Incharge** | Auction cell staff | All vehicles after hand-off (or only their zones) | Valuations, lot results, payments, handover to buyers, scrap disposal, re-claims, requests to the Auction Admin |
| **Auction Admin** | Head of the auction cell | All vehicles after hand-off | RTO batches, disposal proposals and the CP order, auction events, verifying payments, deciding requests, staff accounts for the auction cell |
| **Super Admin** | IT cell / nodal officer | Everything | User accounts, police stations, workflow settings, full audit trail; read-only view of all records |
| **Citizen** (no account) | General public | Only published vehicles, with masked details | Search, reclaim request with mobile OTP, track request, auction catalogue |

## A3. The life of a vehicle

```text
 POLICE STAGE (SHO)                       UV CELL (Police Admin)
 ─────────────────                        ──────────────────────
 Registered ─► TGPAU check ─► 3 notices ─► Unclaimed ─► Proclamation batch ─► CP order
                   │                                                            │
                   └─ match found: stays with police                            ▼
                                                                 Published ─► Claim period (180 days)
                                                                                 │        │
                                                       claim approved ◄──────────┘        │ ends
                                                       Returned to owner                  ▼
                                                                                    Hand-off
 AUCTION STAGE (Auction Admin / Incharge / Inspector)                                   │
 ─────────────────────────────────────────────────────                                  ▼
 RTO batch ─► Inspection: Roadworthy / Scrap ─► Valuation ─► Disposal proposal ─► CP order
                                                                                    │
                  ┌─────────────────────────────────────────────────────────────────┤
                  ▼                                                                 ▼
          Auction event (lots) ─► Result ─► Payment ─► Verified ─► Handed over    Scrap disposed
                  │
                  └─ Unsold ─► carry forward to a later event

 At any stage:  Court hold (frozen by a court order)
 After proclamation:  Re-claim (vehicle put on hold until the claim is decided)
```

## A4. Vehicle stages (status names)

These are the exact names you see in the **Stage** badges.

| Stage name | Meaning | Who acts next |
|---|---|---|
| Registered | Entered by the SHO | SHO: send for TGPAU check |
| TGPAU pending | Waiting for the TGPAU result | SHO: record result |
| TGPAU cleared | No record found in TGPAU | SHO: issue notice 1 |
| TGPAU match found | Vehicle is stolen/wanted | Stays with the police; not sent to auction |
| Notice 1 issued / Notice 2 issued / Notice 3 issued | Notices sent to the owner | SHO: record service, issue next notice |
| Notices complete | All three notices served or failed | SHO: recommend as unclaimed |
| Unclaimed | Recommended by the SHO | Police Admin: add to a proclamation batch |
| Proclamation pending | In a batch sent to the CP | Police Admin: record the CP order |
| Proclaimed | CP order recorded | Police Admin: publish |
| Claim period | Published; owners can claim | Wait; Police Admin decides claims |
| Claim under review | Someone has claimed the vehicle | SHO verifies documents, Police Admin decides |
| Returned to owner | Claim approved and vehicle handed back | Finished |
| Claim period over | Handed off to the auction cell | Auction Admin: RTO batch |
| With RTO | In an RTO batch sent for inspection | Auction Inspector: classify |
| Roadworthy / Scrap | Classified by the inspector | Auction Incharge: valuation; Auction Admin: proposal |
| Auction proposal | In a disposal proposal sent to the CP | Auction Admin: record the CP order |
| Auction approved | CP approved the disposal | Auction Admin: add as a lot (roadworthy); Incharge: dispose (scrap) |
| In auction | A lot of a scheduled event | Auction Incharge: record result |
| Sold | Sold at the auction | Incharge: payment; Admin: verify; Incharge: handover |
| Unsold | No bid at the reserve price | Incharge: request carry forward |
| Handed over to buyer | Sale complete | Finished |
| Scrap disposed | Disposed at a scrap facility | Finished |
| On hold (re-claim) | Someone claimed it after proclamation | SHO verifies, Auction Admin records the order |
| Court hold | Frozen by a court order | Police Admin or Auction Admin lifts it |

## A5. Opening SVAMS and signing in

### The public home page

Open the SVAMS address in a browser (for example `https://<your-svams-address>/`). The first page is the **citizen portal**. Staff use the **Login** button at the top right.

![Public home page](docs/manual/images/public-home.png)

### Signing in

![Login page](docs/manual/images/login.png)

1. Click **Login** (top right of the public page), or open `/login` directly.
2. Type your **Employee ID** (for example `SHO-CHARMINAR`) and your **password**.
3. Click **Sign in**. You land on your role's dashboard.

What to know:

- **First sign-in.** A new account has a one-time temporary password from the Super Admin (or Auction Admin). On first sign-in SVAMS asks you to set your own password before you can do anything else.
- **Password rule.** At least 10 characters, with at least one letter and one digit. Do not reuse the temporary password.
- **Lockout.** After **5 wrong passwords** the account is locked for **15 minutes**. Too many sign-in attempts from one computer are also slowed down for a while. Wait, then try again, or ask the Super Admin to reset the password.
- **Session length.** A sign-in lasts **8 hours**. After that, or if your account is changed by the Super Admin (role, station, deactivated), you are signed out and see a notice on the login page.
- **Signing out.** Click your initials (top right) → **Sign out**. Always sign out on a shared computer.

## A6. The screen layout

![SHO dashboard showing the layout](docs/manual/images/sho-dashboard.png)

| Area | What it is |
|---|---|
| **Header (top)** | Police logos, "SVAMS", your role and scope (for example "SHO · Charminar PS" or "Police Admin · Charminar Zone, Golconda Zone"). |
| **All / L&O / TRF switch** (top right, city-wide roles) | Filters dashboards and registers by wing: **All**, **Law & Order** or **Traffic**. SHOs do not see it (their station has one wing). |
| **Your initials** (top right) | Opens the account menu: **My account**, **Change password**, **Public portal**, **Sign out**. |
| **Sidebar (left)** | Your menu, grouped by section (Vehicles, Work, Proclamation, Auction, Holds, Records, Administration). You only see your own screens. **Collapse** at the bottom narrows it to icons. |
| **Main area** | The page. Most pages start with a title, a one-line explanation and the main action button at the top right. |

On a **phone or small tablet** the sidebar is hidden; tap the **☰** menu button at the top left to open it.

## A7. Controls used everywhere

**Dashboards.** Every role's dashboard has the same structure: number tiles at the top (stage counts), then **Work waiting for you** tiles. A tile with a coloured **Open** badge has work; click it to go straight to the filtered list. Grey tiles with 0 have nothing waiting.

**Tables and filters.** Lists have filters (stage, status, search) above the table and page numbers below. Filters are kept in the address bar, so you can bookmark or share a filtered list. Click a vehicle number to open the vehicle page.

**Progress strips (steppers).** Multi-step forms and records show a horizontal strip of numbered nodes at the top:

- a filled green node with ✓ = step done,
- a ringed green node = the current step,
- a grey numbered node = not started,
- a red node with ! = stopped (for example rejected or rolled back).

On a phone the step labels are hidden and one line below the strip says "Step 2 of 6 · Vehicle".

![Progress strip on a phone](docs/manual/images/sho-register-mobile.png)

**Badges.** Coloured labels show a stage or status: green = done/positive, orange = needs attention, red = blocked/problem, blue = informational, grey = neutral.

**Download buttons.** Buttons with a ⤓ arrow download a PDF, XLSX or CSV file (notices, sheets, reports, proofs). Every download is recorded in the activity log.

**Upload buttons.** Buttons with a ⤒ arrow attach a scanned document or photo. Accepted files are PDF, JPEG and PNG. Files are checked on the server.

**Dialogs.** Actions such as "Record result" open a dialog. Required fields are marked with a red `*`. If something is wrong, the field shows the reason in red under it, and nothing is saved until you fix it. Press **Cancel** to close without saving.

**Messages.** Green boxes confirm a successful action. Red boxes explain an error. Yellow boxes warn you (for example, a proof is missing).

**Reasons for corrections.** When you change something already recorded (for example a classification or vehicle details after a stage moved on), SVAMS asks for a **reason**. The reason is stored with the before/after values in the activity log.

## A8. Your account and password

![My account](docs/manual/images/account.png)

**My account** (initials menu → My account) shows your name, Employee ID, role, e-mail, phone and your last sign-in. Your header shows your station or zones. Your profile is managed by the Super Admin; ask them to correct anything wrong. If the last sign-in time is not yours, change your password and tell the Super Admin.

![Change password](docs/manual/images/account-password.png)

**Change password**: type the current password, the new password twice and click **Change password**. The new password must follow the rule in A5. Change it at once if you think someone else knows it.

## A9. Security rules for every user

- Never share your password, and never write it on paper near the computer. A station account belongs to the post: when the SHO changes, the Super Admin resets the password for the new officer.
- Sign out on shared computers. Lock the screen when you leave the desk.
- Everything you do is recorded with your name, time and computer address. Records cannot be deleted; corrections are logged with before/after values.
- The citizen portal never shows owners' names, phone numbers, full registration or chassis numbers, and never asks for money. If a citizen says someone asked for payment to release a vehicle, report it.
- Upload only genuine scanned documents. Do not upload personal documents that are not needed.

---

# Part B — Citizen portal (public, no login)

The portal is the public face of SVAMS. It is available in **English and Telugu**: click **తెలుగు / English** at the top right to switch. Everything on it is read-only except the reclaim request.

Staff should know the portal well, because citizens will call or visit with questions about it.

### B1. Home (`/`)

![Public home](docs/manual/images/public-home.png)

- **Search box**: the citizen types the **full registration number** or the **last 5 characters of the chassis number**. An exact match opens that vehicle.
- Three cards: **Find my vehicle**, **Upcoming auctions**, **Track my request**.
- **How claiming works**: four steps (find, send request, visit the police station, collect after the order).
- The footer says that the portal never asks for payment to return a vehicle.

### B2. Unclaimed vehicles (`/vehicles`)

![Unclaimed vehicles list](docs/manual/images/public-vehicles.png)

Shows vehicles whose proclamation was published and whose claim period is open (and vehicles in a published auction catalogue). Citizens can filter by **police station, vehicle type, colour, make and source** (Law & Order / Traffic).

Registration numbers are **masked** (for example `TS13 ** **61`). Only an exact registration number or chassis last-5 search reveals one vehicle. Owners' names and phone numbers are never shown.

### B3. Vehicle page (`/vehicles/<reference>`)

![Public vehicle page](docs/manual/images/public-vehicle-detail.png)

- **Photos** with an identification watermark ("for identification only").
- **Claim period open until …** with the proclamation order number, or the auction lot if it is in a catalogue.
- **Vehicle details** (reference such as `HCP-UV-2026-000011`, masked registration, type, make, model, colour, year, source).
- **Where the vehicle is**: the police station.
- **This is my vehicle → Reclaim request** button.
- **Share**, **WhatsApp**, **Copy link** buttons so citizens can share the page.

### B4. Reclaim request (`/reclaim/<reference>`)

![Reclaim request form](docs/manual/images/public-reclaim.png)

The strip at the top shows three steps: **Your details → Verify mobile → Done**.

1. **Your details**: full name, relationship (owner, financier, legal heir and so on), mobile number, optional e-mail. Under **Identify the vehicle** the citizen must type the **full registration number** and the **last 5 characters of the chassis**. They must match the police record, which stops people claiming vehicles that are not theirs. Optional note. Tick the declaration ("a false claim is an offence"). Answer the simple arithmetic question (anti-robot check). Click **Send code**.
2. **Verify mobile**: a one-time code is sent by SMS to the mobile number. Type it and confirm. Codes expire after a short time and allow only a few attempts.
3. **Done**: the citizen gets a **Request ID**, the police station to visit, the **visit-by date** (by default 15 days) and the list of **documents to bring** (set by the Super Admin).

A reclaim request is **not** a claim decision. It only tells the police that someone is interested. The SHO (or the auction cell, if the vehicle is already with them) sees it under **Citizen Requests** and registers a proper claim when the person visits with documents (see [I8](#i8-citizen-requests)).

### B5. Track request (`/track`)

![Track request](docs/manual/images/public-track.png)

The citizen types the **Request ID** and the **mobile number**, receives a one-time code and sees a **timeline** of the request (received, claim registered, documents verified, decision, handed over, or closed with a reason).

### B6. Auctions (`/auctions`)

![Public auctions](docs/manual/images/public-auctions.png)

Lists scheduled auction events whose **catalogue was published** by the Auction Admin: date, venue, terms, and the lots (vehicle type, make, model, colour, year, photos). Reserve prices are shown only if the Super Admin turned that setting on.

### B7. How to claim (`/how-to-claim`)

![How to claim](docs/manual/images/public-how-to-claim.png)

Explains the documents a claimant must bring (from the workflow settings), where to go, the time limits, and safety advice (never pay anyone to release a vehicle).

---

# Part C — Station House Officer (SHO)

**Scope:** your own police station only. After a vehicle is handed off to the auction cell you can still **see** it (read-only), so you can tell a walk-in citizen where it is.

**Menu:** Dashboard · Vehicles · Register Vehicle · TGPAU Checks · Notice Board · Unclaimed · Claims · Citizen Requests · Court Holds · Station Imports · Activity Log · Export Builder.

### C1. Dashboard (`/sho`)

![SHO dashboard](docs/manual/images/sho-dashboard.png)

- **Top tiles**: vehicles **In custody**, at **TGPAU stage**, **Notice stage**, **Unclaimed**, with **Claims**, at **Auction stage**, **Returned**. Click a tile to open the register filtered to that stage.
- **Work waiting for you**: TGPAU checks to record, TGPAU matches to resolve, notices due to issue, notice service to record, vehicles ready to recommend as unclaimed, claims to verify, claims awaiting the Police Admin, approved claims to hand over.
- **Recently registered**: the latest vehicles with their stage. **All vehicles →** opens the register.
- Buttons at the top right: **Import vehicles** (bulk CSV, see [I3](#i3-bulk-imports)) and **Register vehicle**.

**Daily routine:** open the dashboard, work through every tile with an **Open** badge, top-left to bottom-right.

### C2. Register a vehicle (`/sho/register`)

![Register vehicle — step 1](docs/manual/images/sho-register.png)

A six-step form. The strip at the top shows where you are: **Identity → Vehicle → Owner → Collection → Photos → Review**. Use **Continue** and **Back** to move. Your unfinished form is saved in the browser: if you close the page, it is restored next time ("Your unfinished registration was restored"). Click **Start over** to discard it.

| Step | Fields | Notes |
|---|---|---|
| 1. Identity | Registration number (leave blank if no plate), **Chassis number** \*, Engine number, TR number (temporary registration) | The chassis number can be the full number or at least the last 5 characters. SVAMS checks for **duplicates** across the city. If the vehicle is already registered you see "Already registered: …" with a link to the existing record. Do not register it twice. |
| 2. Vehicle | Vehicle type (two-wheeler, three-wheeler, car, goods, medium, heavy, tractor, construction, special), sub-category, make, model, year of manufacture, colour, fuel | |
| 3. Owner | Owner name, owner address, owner phone | Leave blank if unknown. These are needed for the notices. They are never shown on the public portal. |
| 4. Collection | **Nature** (Seized / Abandoned / Deposited / Accident), collection date, collected from (place), reason, FIR / DD number and FIR date, case reference, stored at (yard or place) | |
| 5. Photos | Front, rear, chassis-number and odometer photos, other photos, seizure memo | Photos are used on the public portal (with a watermark) and by the RTO inspector. Take clear photos of the chassis number. |
| 6. Review | Summary of everything | Check, then **Register**. |

After registering, the vehicle gets a **vehicle number** like `PS-CHARMINAR/2026/0007` and the stage **Registered**. Next step: TGPAU check.

**Bulk registration:** for many vehicles, use **Station Imports → Vehicles** (download the template, fill it, upload, fix rows, import). See [I3](#i3-bulk-imports).

### C3. Vehicles register (`/sho/vehicles`)

![SHO vehicles](docs/manual/images/sho-vehicles.png)

All vehicles of your station, with filters by stage, nature and search (registration, chassis, vehicle number). Click a vehicle to open its page ([I1](#i1-vehicle-page)).

### C4. TGPAU checks (`/sho/tgpau`)

![TGPAU checks](docs/manual/images/sho-tgpau.png)

Every vehicle must be checked with TGPAU before notices are sent. The list shows registered vehicles and vehicles waiting for a result.

Click **Record result** and choose:

| Result | What happens |
|---|---|
| **Clear: no record found** | Stage becomes **TGPAU cleared**; the vehicle moves to the Notice board. |
| **Match found (stolen / wanted)** | Stage becomes **TGPAU match found**. The vehicle does not go to proclamation or auction; follow the criminal case procedure. It shows on the dashboard as a "TGPAU match to resolve". |
| **Inconclusive: check again** | Stays pending; check again later. |
| **Further enquiry required** | Stays pending until the enquiry is done. |

Enter the **date of the check**, the **TGPAU reference number** and **what TGPAU reported**, and attach the **scanned result**. A vehicle must have a clear result before notice 1 can be issued.

### C5. Notice board (`/sho/notices`)

![Notice board](docs/manual/images/sho-notices.png)

Every cleared vehicle needs **three notices** to the owner, at least **7 days apart** (counted from the issue date of the previous notice; the Super Admin can change both the number of days and whether it counts from issue or service).

Tabs: **All**, **Notice due** (ready to issue the next notice), **Service to record** (sent, result not yet recorded), **Waiting** (the gap has not passed yet).

For each vehicle the **Notices** column shows N1, N2, N3 with date and status (Awaiting service, Served, Returned, Service failed) and the **Next step**.

- **Issue notice**: enter the issue date, who it is addressed to and the address, the delivery method (Registered post, Speed post, Newspaper publication, Hand delivery), who sent it and the acknowledgement / tracking number. SVAMS generates the notice letter as a **PDF** (download and print it, sign and send).
- **Record service**: record the outcome: **Served (acknowledgement received)**, **Returned undelivered** or **Service failed** (with the reason it was not delivered), the date and the scanned acknowledgement or returned envelope. If the owner **came forward** or **raised a dispute**, record that instead; the vehicle then goes to the claim process instead of the unclaimed route.
- **Bulk service results**: Station Imports → **Notice service results** imports many service results from a CSV.

When all three notices are done, the stage becomes **Notices complete**.

### C6. Unclaimed (`/sho/unclaimed`)

![Unclaimed](docs/manual/images/sho-unclaimed.png)

Two lists: **Ready to recommend** (three notices complete and nobody came forward) and **Recommended** (already sent, stage **Unclaimed**). Click **Recommend unclaimed** on a vehicle and confirm. The Police Admin (UV Cell) then takes it into a proclamation batch.

### C7. Claims (`/sho/claims`)

![SHO claims](docs/manual/images/sho-claims.png)

Ownership claims for your station's vehicles. Claims are **registered on the vehicle page** (Claims tab → Register claim), usually when the claimant visits the station, or from a citizen's online request.

Your part:

1. **Verify documents.** Click **Verify** and choose **Documents verified: send for decision**, **Documents pending from the claimant**, or **Discrepancy found**, with remarks and scanned documents (RC, ID proof, insurance, finance NOC and so on).
2. The **Police Admin** (or, after proclamation, the **Auction Admin**) records the decision order. The claim shows **Verified, awaiting decision**.
3. If **approved**, the claim shows **Approved, hand over**. Click **Hand over**, record the date, the person who received it and their ID, and attach the signed **handover receipt**. The vehicle becomes **Returned to owner**.
4. **Withdraw** closes a claim the claimant no longer pursues.

Status filter: **Open** or **All**. See also [I7](#i7-ownership-claims).

### C8. Citizen requests (`/sho/citizen-requests`)

![SHO citizen requests](docs/manual/images/sho-citizen-requests.png)

Reclaim requests sent online for your station's vehicles. When the citizen visits with documents, open the request and click **Register claim**: the claim form is pre-filled from the request. If the request is false or the person never comes, **Close as invalid** with a reason. See [I8](#i8-citizen-requests).

### C9. Court holds (`/sho/court-holds`)

![SHO court holds](docs/manual/images/sho-court-holds.png)

Vehicles frozen by a court order. While a vehicle is in the police stages, the SHO can **place a hold** from the vehicle page (Court hold button), attaching the court order. Only the **Police Admin** can lift it. See [I9](#i9-court-holds).

### C10. Station imports, Activity log, Export Builder

- **Station Imports** (`/imports`): import **Vehicles** and **Notice service results** from CSV ([I3](#i3-bulk-imports)).
- **Activity Log** (`/activity`): everything you and your station did ([I4](#i4-activity-log)).

![SHO activity log](docs/manual/images/sho-activity.png)

- **Export Builder** (`/exports`): download your station's records as Excel, CSV or PDF ([I5](#i5-export-builder)).

![SHO export builder](docs/manual/images/sho-exports.png)

---

# Part D — Police Admin (UV Cell)

**Scope:** the whole city, or only the **zones** set on your account (for example "Charminar Zone, Golconda Zone"). Zone limits apply to every register, dashboard, export, claim and log.

**Menu:** Dashboard · City Register · Proclamation Batches · Claim Period & Portal · Claims & Decisions · Citizen Requests · Court Holds · Approval Orders · Activity Log · Export Builder.

### D1. Dashboard (`/uv`)

![Police Admin dashboard](docs/manual/images/pa-dashboard.png)

- **Top tiles**: In custody, TGPAU stage, Notice stage, Unclaimed, Proclaimed, Claims, Court hold, Auction stage, each split into **TRF** (Traffic) and **L&O** (Law & Order).
- **Work waiting for the UV Cell**: unclaimed vehicles not yet in a batch, batches awaiting the CP order, CP-approved batches to publish, claim decisions pending, vehicles whose claim period ends in 30 days, claim periods over (to hand off), vehicles under court hold, draft batches.
- **Stations by stage**: a table of every police station × stage. Click a number to open those vehicles. **Lagging** counts TGPAU checks older than 15 days and notice steps that are overdue; use it to follow up with slow stations. Sort by "Most lagging" and tick "Show stations with no vehicles" if needed.
- **New proclamation batch** button at the top right.

### D2. City register (`/uv/vehicles`)

![City register](docs/manual/images/pa-vehicles.png)

All vehicles in your scope with filters (stage, station, wing, nature, search). The Police Admin can make **corrections** to vehicle details (with a reason) from the vehicle page.

### D3. Proclamation batches (`/uv/batches`)

![Proclamation batches](docs/manual/images/pa-batches.png)

A batch groups unclaimed vehicles for one Commissioner's proclamation order. Filter by stage: Draft, Sent to CP, CP order, Published / claim period, Handed off.

**Create a batch:** click **New proclamation batch** → a draft is created and opened.

![New batch](docs/manual/images/pa-batch-new.png)

### D4. Batch page (`/uv/batches/<id>`)

![Batch page](docs/manual/images/pa-batch-detail.png)

The strip at the top shows the batch stages: **Build → Sent to CP → CP order → Claim period → Handed off**.

1. **Build (draft).** Two panes: **available unclaimed vehicles** on the left (filter by station, source, TGPAU clear; **Select all ready**) and **vehicles in this batch** on the right. Tick vehicles and click **Add to batch →**, or tick batch vehicles and click **← Remove**. A zone-limited Police Admin can only add vehicles of their zones. An empty draft can be removed with **Delete draft**.
2. **Preview / download the proclamation sheet** (PDF and XLSX) and check it.
3. **Submit to the CP.** The batch is locked and the sheet is frozen as "Submitted sheet". If something must change before the order, **Reopen for changes** returns it to draft.
4. **Record CP order.** Enter the order number, date, authority and decision (approved / rejected), and attach the **scanned order**. The order is also stored in the Approval Orders register. Vehicles become **Proclaimed**.
5. **Record publication.** Enter the **publication date**, the **press note / gazette reference** and the **claim period (days)** (default 180). Vehicles become **Claim period**, and the claim deadline is calculated.
6. **Public portal listing.** Use the portal button to list or unlist the batch on the citizen portal (also on Claim Period & Portal). Listed vehicles appear under "Unclaimed vehicles".
7. **Hand off to auction side.** When the claim period is over, hand off the batch (also **Hand off now** on Claim Period & Portal): vehicles without an approved claim become **Claim period over** and move to the auction cell.

The **Vehicles in this batch** table shows every vehicle's current stage and any open claim.

### D5. Claim period & portal (`/uv/claim-period`)

![Claim period monitor](docs/manual/images/pa-claim-period.png)

Shows the **running claim periods** as timelines (how many days are left), **batches to publish**, **recent hand-offs** and which batches are **listed on the portal**. Use it weekly to plan hand-offs.

### D6. Claims & decisions (`/uv/claims`)

![Police Admin claims](docs/manual/images/pa-claims.png)

All claims in your scope. After the SHO has verified the documents, the decision is taken offline (DCP or committee). Click **Record decision** and record the **approval order**: order number, date, authority, **Approved** or **Rejected**, and the scanned order.

- Approved: the SHO hands the vehicle over and it becomes **Returned to owner**.
- Rejected: the claim is closed; the vehicle continues on its route.

A Police Admin can also **register** a claim if needed.

### D7. Citizen requests, Court holds, Approval orders

- **Citizen Requests** (`/uv/citizen-requests`): online requests in your scope ([I8](#i8-citizen-requests)).

![Police Admin citizen requests](docs/manual/images/pa-citizen-requests.png)

- **Court Holds** (`/uv/court-holds`): the Police Admin **lifts** holds placed during the police stages, attaching the court order that releases the vehicle ([I9](#i9-court-holds)).

![Police Admin court holds](docs/manual/images/pa-court-holds.png)

- **Approval Orders** (`/orders`): every CP proclamation order and claim decision you recorded ([I6](#i6-approval-orders)).

![Police Admin approval orders](docs/manual/images/pa-orders.png)

- **Activity Log**: police-stage activity in your scope.

![Police Admin activity log](docs/manual/images/pa-activity.png)

---

# Part E — Auction Inspector (RTO)

**Scope:** only the RTO batches the Auction Admin assigned to you.

**Menu:** Dashboard · RTO Batches · My Inspections · Inspection Imports · Activity Log · Export Builder.

### E1. Dashboard (`/rto`)

![Auction Inspector dashboard](docs/manual/images/rto-dashboard.png)

Counts of vehicles to inspect, inspected, roadworthy, scrap, and **vehicles without certificate proof**, plus the batches waiting for you.

### E2. RTO batches (`/rto/batches`)

![RTO batches](docs/manual/images/rto-batches.png)

Batches forwarded to you, with their stage (Forwarded, In progress, Inspected). Open one to inspect.

### E3. Inspecting a batch (`/rto/batches/<id>`)

![RTO batch inspection](docs/manual/images/rto-batch-detail.png)

The top shows the RTO office, inspector, forwarded/completed dates, progress (for example "2 of 2") and result ("1 roadworthy · 1 scrap"), and the **Forwarding letter** download.

Two ways to record results:

**A. Vehicle by vehicle** (default tab)

- The list on the left shows each vehicle with its result badge (and "Proof missing" in orange if the certificate is not uploaded).
- The card on the right shows vehicle details (number, make/model, colour/year, chassis, engine, where it is kept).
- Choose **Roadworthy (R)** or **Scrap (S)**. Enter the **inspection date** \*, **certificate number** and **certificate date**, tick **Chassis number matches the vehicle**, add remarks.
- **Certificate proof**: upload the scanned classification certificate. It saves at once. It is optional when recording, but a vehicle without it is flagged and **cannot be scheduled for auction**.
- **Save**, then **Next →**. Keyboard shortcuts: **R** roadworthy, **S** scrap, **← / →** previous / next vehicle.
- Changing a recorded classification asks for a **reason** ("Save correction").

**B. Import from CSV**

- Download the **pre-filled template** (it already lists the batch's vehicles), fill in the results, and upload it as an **RTO Roadworthy list** or **RTO Scrap list**. Review and fix rows, then import ([I3](#i3-bulk-imports)).

When every vehicle is classified, the batch becomes **Inspected** and the Auction Admin is notified.

### E4. My inspections (`/rto/inspections`)

![My inspections](docs/manual/images/rto-inspections.png)

Every classification you recorded, with the certificate status. Upload missing proofs here, or open the batch to correct a classification.

---

# Part F — Auction Incharge

**Scope:** all vehicles after hand-off (or only your zones, if set).

**Menu:** Dashboard · Auction Register · Valuations · Auction Events · Lots & Payments · Scrap Disposal · My Requests · Citizen Requests · Re-claims · Court Holds · Result Imports · Activity Log · Export Builder.

### F1. Auction desk (`/auction/desk`)

![Auction desk](docs/manual/images/ai-desk.png)

- **Work tiles**: lots awaiting results, sold with payment not recorded, payments overdue, verified to hand over, payments with the Auction Admin (waiting for verification), your requests pending, open re-claims.
- **Auction events** with their status (Draft, Scheduled, Held, Closed).
- **Vehicles by stage**: a funnel from "Claim period over" to "Handed over to buyer", split by TRF / L&O. Click a stage to open the register.

### F2. Auction register (`/auction/vehicles`)

![Auction register](docs/manual/images/ai-vehicles.png)

All vehicles after hand-off. The Incharge can update **custody fields** (where the vehicle is kept) from the vehicle page.

### F3. Valuations (`/auction/valuations`)

![Valuations](docs/manual/images/ai-valuations.png)

Every roadworthy vehicle needs an **assessed value** and a **valuation report** before it goes into an auction.

- Tiles: roadworthy vehicles, **Not valued**, **Report not uploaded**.
- Filter: All, Not valued, Valued but report not uploaded, Valued with report. Search by number, registration or chassis.
- **Record valuation** / **Edit valuation**: assessed value (₹), valuation date, valued by (valuer or committee), remarks, and **Attach valuation report** (PDF/scan).
- The report is optional when you save, but the vehicle is flagged "Valuation report missing" and **cannot be scheduled for auction** until it is uploaded.

The Auction Admin sees the same screen read-only and uses the values to set reserve prices.

### F4. Auction events (`/auction/events`) and an event page

![Auction events](docs/manual/images/ai-events.png)

The Auction Admin creates and schedules events. The Incharge works on the **lots** of a scheduled or held event.

![Event page](docs/manual/images/ai-event-detail.png)

On the event page, the **Lots** table has a row for each vehicle: lot number, vehicle, reserve price, result, **Proofs**, payment. The Incharge:

1. **Enter result** (after the auction is held): **Sold**, **Unsold (no bid at reserve)** or **Withdrawn**. For Sold: buyer name, buyer phone, buyer ID type and number (only the last digits are shown later), **sale amount (₹)** (must be at least the reserve), and optional **sale proof** (bid sheet / sale memo).
2. **Upload sale proof** later from the Proofs column if it was not attached with the result.
3. **Upload the bid evaluation sheet** once for the whole event (event header).
4. **Results CSV**: many results can be imported as **Auction lot results** (Result Imports).

### F5. Lots & payments (`/auction/lots`)

![Lots and payments](docs/manual/images/ai-lots.png)

Work queues across all events: **Awaiting results**, **Payment due**, **To verify** (with the Auction Admin), **To hand over**, **Unsold**.

- **Record payment**: receipt / DD number, amount received (₹), paid on, mode (Demand draft, NEFT, RTGS, UPI, Treasury challan, Cash), notes and the scanned receipt. The buyer must pay within the payment deadline (by default 15 days, shown per event). The payment then waits for the Auction Admin's **verification**.
- **Hand over** (after verification): handover date, acknowledgement / gate pass number, remarks and the signed handover document. The vehicle becomes **Handed over to buyer**.
- **Unsold lots**: **Request carry forward** (see F7) so the vehicle can be a lot in a later event. A lot can also get **Request withdrawal** or **Reserve change**.

### F6. Scrap disposal (`/auction/scrap`)

![Scrap disposal](docs/manual/images/ai-scrap.png)

Vehicles the CP approved as scrap. Tabs **To dispose** and **Disposed**. **Record disposal**: disposed on, scrap facility, disposal certificate number and the **disposal certificate** scan, amount (if any), remarks. The vehicle becomes **Scrap disposed**. Mistakes can be fixed with **Correct** (with a reason).

### F7. My requests (`/auction/requests`)

![My requests](docs/manual/images/ai-requests.png)

Some changes need the Auction Admin's approval. The Incharge raises a request with a reason:

| Request | When | If approved |
|---|---|---|
| **Carry forward** | An unsold lot | The vehicle returns to the approved pool for a later event; the old lot stays in its history |
| **Withdrawal** | A lot must be taken out of an event | The lot is withdrawn; the vehicle returns to the approved pool |
| **Reserve change** | The reserve price should change | The lot's reserve price changes |

Status filter: pending, approved, rejected, cancelled. You can **cancel** a pending request.

### F8. Re-claims, Citizen requests, Court holds

- **Re-claims** (`/auction/claims`): if someone claims a vehicle after proclamation, the Incharge **records the re-claim**. The vehicle goes **On hold (re-claim)**: it is removed from any draft lot or proposal, and flagged for withdrawal if already in a published lot. The concerned SHO verifies documents; the Auction Admin records the decision order.

![Re-claims](docs/manual/images/ai-claims.png)

- **Citizen Requests** (`/auction/citizen-requests`): online requests for vehicles already with the auction cell ([I8](#i8-citizen-requests)).

![Auction citizen requests](docs/manual/images/ai-citizen-requests.png)

- **Court Holds** (`/auction/court-holds`): the Incharge can **place** a hold during the auction stages; the Auction Admin lifts it ([I9](#i9-court-holds)).

![Auction court holds](docs/manual/images/ai-court-holds.png)

---

# Part G — Auction Admin

**Scope:** all vehicles after hand-off.

**Menu:** Dashboard · Approvals Inbox · Auction Register · RTO Batches · Disposal Proposals · Valuations · Auction Events · Lots & Payments · Scrap Disposal · Incharge Requests · Citizen Requests · Re-claims · Court Holds · Staff Accounts · Bulk Imports · Approval Orders · Activity Log · Export Builder.

### G1. Dashboard (`/auction`)

![Auction Admin dashboard](docs/manual/images/aa-dashboard.png)

Buttons **RTO batch**, **Proposal** and **Event** start new work. Work tiles: Incharge requests to decide, re-claims to decide, proposals awaiting the CP order, payments to verify, RTO batches with the inspector, draft auction events, scheduled events, payments overdue. Below: the **vehicles-by-stage funnel** (click a stage to open the register; "Auction approved" is split into "to auction" and "to scrap"), the **auction events** list, and **Auction Inspectors** progress (inspected of assigned).

### G2. Approvals inbox (`/auction/inbox`)

![Approvals inbox](docs/manual/images/aa-inbox.png)

Everything waiting for your decision in one place: **Incharge requests** (carry forward, withdrawal, reserve change), **proposals awaiting the CP order**, and **auction-stage re-claims** awaiting the decision order. Click **Decide** on a request: the dialog explains what approving does; choose **Approve** or **Reject** with a decision note.

### G2a. Auction register (`/auction/vehicles`)

![Auction register (Auction Admin)](docs/manual/images/aa-vehicles.png)

All vehicles after hand-off, with stage, station, wing and search filters. The dashboard funnel opens this list filtered to one stage.

### G3. RTO batches (`/auction/rto-batches`)

![RTO batches (Auction Admin)](docs/manual/images/aa-rto-batches.png)

Send handed-off vehicles to the RTO for inspection.

1. **New RTO batch** → a draft opens.

![New RTO batch](docs/manual/images/aa-rto-batch-new.png)

2. **Build**: pick vehicles with stage **Claim period over** (two panes, **Add to batch →** / **← Remove**, like proclamation batches). **Edit details** sets the RTO office and notes.
3. Download the **Forwarding letter** (PDF) and click **Forward to Auction Inspector**, choosing the inspector account. Vehicles become **With RTO**; the inspector sees the batch.
4. Follow progress on the batch page; when it is **Inspected**, the vehicles are **Roadworthy** or **Scrap**.

![RTO batch page (Auction Admin)](docs/manual/images/aa-rto-batch-detail.png)

### G4. Disposal proposals (`/auction/proposals`)

![Disposal proposals](docs/manual/images/aa-proposals.png)

A proposal asks the CP to approve the disposal of classified vehicles at reserve prices.

1. **New proposal**: pick classified vehicles and set a **reserve price** for each. Roadworthy vehicles need a reserve above zero. The picker shows the assessed value and **missing-proof badges**.

![New proposal](docs/manual/images/aa-proposal-new.png)

2. On the proposal page, edit reserve prices inline (**Save** per row), download the **report** (PDF / XLSX) and click **Submit to the CP**. If certificates or valuation reports are missing, SVAMS shows the **caution dialog** ([I10](#i10-missing-proofs-and-the-caution-dialog)).
3. **Reopen for changes** returns a submitted proposal to draft.
4. **Record CP order** (number, date, decision, scan). If approved, the vehicles become **Auction approved**: roadworthy vehicles can be added to an event; scrap vehicles go to Scrap Disposal.

![Proposal page](docs/manual/images/aa-proposal-detail.png)

The proposal page shows vehicles, reserve total, **Proofs missing** (certificates and valuation reports) and a yellow warning if any are missing: "An auction cannot be scheduled without them."

### G5. Valuations (`/auction/valuations`)

![Valuations (Auction Admin)](docs/manual/images/aa-valuations.png)

The same list as the Incharge's ([F3](#f3-valuations-auctionvaluations)), read-only for the Auction Admin. Use it to see which vehicles still need a value or report.

### G6. Auction events (`/auction/events`)

![Auction events (Auction Admin)](docs/manual/images/aa-events.png)

1. **New event** (or the **Event** button on the dashboard): **title**, **auction date**, **venue**, **days to pay after the auction** (default from the settings) and notes. **Edit details** changes them later; an unused draft can be deleted.

![New event](docs/manual/images/aa-event-new.png)

2. **Add lots**: pick CP-approved roadworthy vehicles and click **Add as lots**. Each becomes a lot with its reserve price. The lot picker shows missing-proof badges. **Remove** takes a lot out while the event is a draft.
3. **Catalogue**: use the catalogue button to publish (or unpublish) the event and its lots on the public **Auctions** page.
4. **Schedule event**: refused while any lot lacks its classification certificate or valuation report; the button is disabled with a warning listing what is missing.
5. After the auction, the Incharge records results, sale proofs and the bid evaluation sheet.
6. **Verify payments** (event page **Verify payment**, or Lots & Payments → To verify → **Verify**): check the receipt against the bank or treasury record first.
7. **Close event** when every lot is finished. If sale proofs or the bid evaluation sheet are missing, the caution dialog appears.
8. Download the **results CSV** for records.

![Event page (Auction Admin)](docs/manual/images/aa-event-detail.png)

### G7. Lots & payments, Scrap disposal, Incharge requests

![Lots and payments (Auction Admin)](docs/manual/images/aa-lots.png)

- **Lots & Payments**: same queues as the Incharge; the Auction Admin **verifies payments** and can record results.
- **Scrap Disposal**: read-only for the Auction Admin.

![Scrap disposal (Auction Admin)](docs/manual/images/aa-scrap.png)

- **Incharge Requests**: decide carry forward, withdrawal and reserve-change requests (also in the Inbox).

![Incharge requests](docs/manual/images/aa-requests.png)

### G8. Staff accounts (`/auction/users`)

![Staff accounts](docs/manual/images/aa-users.png)

The Auction Admin creates and manages **Auction Incharge** and **Auction Inspector** accounts only (create, edit, reset password, deactivate). A new account gets a one-time temporary password shown once; give it to the person securely. Bulk: Bulk Imports → **User accounts**.

![Auction Admin imports](docs/manual/images/aa-imports.png)

### G9. Re-claims, Court holds, Approval orders, Activity log

- **Re-claims**: record the **decision order** for auction-stage re-claims after the SHO verified the documents. Approved: the SHO hands the vehicle over. Rejected: the hold is lifted and the vehicle returns to its previous stage.
- **Court Holds**: the Auction Admin **lifts** holds placed in the auction stages.
- **Approval Orders**: CP disposal orders and re-claim decisions ([I6](#i6-approval-orders)).
- **Activity Log**: all auction-stage activity.

![Auction Admin activity log](docs/manual/images/aa-activity.png)

---

# Part H — Super Admin

**Scope:** everything, read-only for operational records. The Super Admin configures the system and can make **audited corrections**.

**Menu:** Dashboard · Users and Access · Bulk Imports · Vehicles · Citizen Requests · Police Stations · Workflow Settings · Approval Orders · Activity Log · Export Builder.

### H1. Dashboard (`/admin`)

![Super Admin dashboard](docs/manual/images/sa-dashboard.png)

Active users, locked or inactive accounts, **failed sign-ins in 24 hours** (watch this for attacks), police stations (L&O · TRF), active users by role, and the live **All activity** feed. A notice appears if no Traffic police stations exist yet.

### H2. Users and access (`/admin/users`)

![Users and access](docs/manual/images/sa-users.png)

Search by name, Employee ID or e-mail; filter by role and status.

- **Create account**: Employee ID, full name, role, **station** (SHO, required) or **zones** (Police Admin / Auction Incharge, optional: empty = whole city), e-mail, phone. A **temporary password** is shown once; the user must change it at first sign-in ("Temp password" badge until then).
- **Edit**: change name, role, station/zones, contact; **Reset password** (new temporary password); **Unlock**; **Deactivate / Activate**. Changing a role or scope signs the user out everywhere.
- Station accounts belong to the post: when the officer changes, reset the password instead of creating a new account.

### H3. Police stations (`/admin/stations`)

![Police stations](docs/manual/images/sa-stations.png)

The master list: Range → Zone (DCP) → Division (ACP) → Police Station, with wing **Law & Order** or **Traffic**. About 70 Law & Order stations are loaded from the "Know Your Police Station" reference. **Traffic stations are not pre-loaded**: add them here or with Bulk Imports → **Police stations**. Edit names, addresses and phone numbers; deactivate stations that close.

### H4. Workflow settings (`/admin/settings`)

![Workflow settings](docs/manual/images/sa-settings.png)

Each setting has a **Save** button and shows when it was last changed. Changes apply to **new** deadlines and are logged. See [Part K](#part-k--rules-deadlines-and-settings-reference) for the full list.

### H5. Bulk imports (`/imports`)

![Bulk imports](docs/manual/images/sa-imports.png)

The Super Admin imports **Police stations** and **User accounts**, and sees the **import history of every user** (who imported what and when, and the status). Open any import to review it.

![Import page](docs/manual/images/sa-import-detail.png)

### H6. Vehicles, Citizen requests, Approval orders

- **Vehicles** (`/admin/vehicles`): the whole city's register, read-only, with audited correction.

![Super Admin vehicles](docs/manual/images/sa-vehicles.png)

- **Citizen Requests** (`/admin/citizen-requests`): all online requests (monitoring).

![Super Admin citizen requests](docs/manual/images/sa-citizen-requests.png)

- **Approval Orders** (`/orders`): read-only register of all orders.

![Super Admin approval orders](docs/manual/images/sa-orders.png)

### H7. Activity log and exports

The Super Admin sees **all users' activity**; Police Admin sees police stages in scope; Auction Admin sees auction stages; everyone else sees their own.

![Super Admin activity log](docs/manual/images/sa-activity.png)

![Export Builder](docs/manual/images/sa-exports.png)

### H8. Super Admin duties checklist

- Create accounts for new officers; deactivate accounts of people who leave **on the day they leave**.
- Check **failed sign-ins** and **locked accounts** daily.
- Add Traffic police stations and keep station details current.
- Keep the **documents list** and **helpline number** for the portal correct.
- Review the activity log for unusual corrections.
- Coordinate backups and updates with the system administrator (see `docs/DEPLOYMENT.md`).

---

# Part I — Shared screens and tools

## I1. Vehicle page

![Vehicle page](docs/manual/images/sho-record.png)

Every role opens vehicles on the same page (`/records/<id>`); the buttons shown depend on your role and the vehicle's stage.

- **Header**: registration (or "No plate · chassis …71895"), vehicle number, make/model/colour, station and wing, and the stage badge.
- **Lifecycle strip**: Registered → TGPAU check → Three notices → Unclaimed → Proclamation → Auction stage → final outcome, with dates under completed steps.
- **Banners**: open citizen requests, court hold, re-claim hold.
- **Tabs**:
  - **Overview**: vehicle, owner and collection details. **Edit** (SHO before hand-off; Police Admin / Super Admin with a reason for the correction).
  - **Photos & documents**: all photos and documents by category (front/rear/chassis/odometer photos, seizure memo, TGPAU result, notice acknowledgements, claim documents, handover receipt, others). **Add** uploads a new one.
  - **TGPAU**: checks and results.
  - **Notices**: N1–N3 with delivery and service details and PDFs.
  - **Claims**: claims on this vehicle; **Register claim**.
  - **Auction** (after hand-off): RTO inspection, valuation, proposal, lot, result, payment, handover or scrap disposal.
  - **History**: every action on this vehicle with who, when and before/after values.
- Actions such as **Court hold**, **Record TGPAU result**, **Issue notice** appear when they are allowed.

Links like `?tab=claims` open a tab directly; `?edit=1` opens the edit form.

## I2. Vehicle registers (lists)

The same register is used by SHO (own station), Police Admin (city register), Super Admin (all) and the auction roles (auction register), each scoped by the server. Filters: stage group, stage, station, wing (L&O / TRF), nature, search. Click any column header that sorts. The wing switch in the header also applies.

## I3. Bulk imports

Every bulk import in SVAMS works the same way:

1. Open **Imports** (Station Imports / Inspection Imports / Result Imports / Bulk Imports, depending on your role). Each import type is a card with **Accepted columns** (click to expand: every column, whether it is required and the allowed values).
2. **Download template**: a CSV with the exact headers (and, for RTO and results, pre-filled with your vehicles).
3. Fill it in Excel or any spreadsheet and **save as CSV**.
4. **Upload filled CSV**. Nothing is saved yet. Every row is checked.
5. **Review and fix** on the import page. Rows are **Ready**, **Check** (warning, for example a possible duplicate) or **Fix needed** (error). Click a row to fix it in place: **Save & next** moves to the next problem row. **Download check report** gives the problems as a file.
6. **Import N rows**: only ready rows are imported. Rows that need fixing stay "Not imported" and can be fixed and imported later.
7. **Roll back**: if you imported the wrong file, **Roll back import** within **24 hours** undoes the records it created.
8. Every imported row links to the record it created (**Open vehicle**), and **View the activity log for this import** shows everything it did.

| Import type | Who | What it creates or updates |
|---|---|---|
| Vehicles | SHO | New vehicle registrations for the station |
| Notice service results | SHO | Service results of issued notices |
| RTO Roadworthy list / RTO Scrap list | Auction Inspector | Classifications for a batch (pre-filled template) |
| Auction lot results | Auction Incharge | Results of lots (sold / unsold) |
| User accounts | Super Admin, Auction Admin | Staff accounts with one-time passwords |
| Police stations | Super Admin | Police stations under existing divisions |

**Import history** lists your own imports (the Super Admin and the Auction Admin also see the imports of the users they manage): file, type, status (Imported, Partly imported, Rolled back), counts, who and when.

## I4. Activity log

![Activity log](docs/manual/images/sa-activity.png)

Every action is recorded: sign-ins and sign-outs, registrations, edits (with before/after), uploads, downloads, imports, orders, decisions. Columns: **When**, **By** (name and role), **What happened**, **Record** (with a link such as **Edit account** or the vehicle, to open and correct it). Filters: **Action**, **Record type**, **From** and **To** dates. Click an entry to see before/after details. Page with **← Newer** / **Older →**. From an import page, "View the activity log for this import" shows only that import's actions (**Show all** clears it).

| Role | Sees |
|---|---|
| Super Admin | Everyone's activity |
| Police Admin | Police-stage activity in their scope |
| Auction Admin | Auction-stage activity |
| SHO, Auction Inspector, Auction Incharge | Their own activity |

## I5. Export Builder

![Export Builder](docs/manual/images/sa-exports.png)

1. Choose a **report** (vehicle register, claims, notices, batches, proposals, events, lots, payments and so on, depending on your role).
2. Tick the **columns** you need.
3. Set **filters** (dates, stage, station, wing).
4. **Preview** the first rows.
5. **Download** as **Excel (XLSX)**, **CSV** or **PDF**.

You can only export records you can see; SHOs only their station. Every download is logged.

## I6. Approval orders

![Approval orders](docs/manual/images/sa-orders.png)

A register of every decision taken outside SVAMS: CP proclamation orders, claim decisions (DCP / committee), CP disposal orders, re-claim decisions. Each has number, date, authority, decision, linked batch / claim / proposal and the **scanned copy**. Police Admin and Auction Admin record orders (from the batch, claim or proposal); the Super Admin can read all. A link like `/orders?open=<id>` opens one order.

## I7. Ownership claims

```text
Register claim (SHO / Police Admin; Auction Incharge for re-claims)
      │
      ▼
SHO verifies documents ──► Documents pending / Discrepancy (back to the claimant)
      │ verified
      ▼
Decision order recorded (Police Admin before hand-off; Auction Admin after)
      ├── Approved ─► SHO hands over with receipt ─► Returned to owner
      └── Rejected ─► claim closed; vehicle continues (hold lifted)
```

Claim types: Registered owner, Legal heir, Financier, Insurance company, Other. Claimant ID types: Aadhaar, Driving licence, Voter ID, PAN, Passport, Other (only the last digits are kept on screen).

## I8. Citizen requests

![Citizen requests](docs/manual/images/sho-citizen-requests.png)

Online reclaim requests from the portal, shown to the SHO of the vehicle's station (police stage), the Police Admin, the auction cell (after hand-off) and the Super Admin.

- Open a request to see the citizen's name, relationship, mobile (verified by OTP), note and visit-by date.
- **Register claim**: when the person visits with documents. The claim is pre-filled and linked to the request, and the citizen can follow it on **Track request**.
- **Close as invalid**: with a reason (no visit by the deadline, false details, duplicate). The reason is shown to the citizen on Track.
- A banner on the vehicle page shows open requests.

## I9. Court holds

A court hold freezes a vehicle at any stage: it cannot move forward (no notice, batch, proposal or lot) until the hold is lifted.

| Action | Police stages | Auction stages |
|---|---|---|
| Place hold (with court order scan) | SHO, Police Admin | Auction Incharge, Auction Admin |
| Lift hold (with release order) | Police Admin | Auction Admin |

To place a hold, open the vehicle page → **Court hold** and enter the **court**, **case number**, **date of the court's order**, **what the court ordered**, optional **next hearing**, and attach the order. To lift, click **Lift** on the Court Holds screen and give the **reason** (for example the order vacating the stay). The **Court Holds** screen lists holds with a status filter.

## I10. Missing proofs and the caution dialog

Four proofs are tracked for the auction stage:

| Proof | Uploaded by | Where |
|---|---|---|
| Classification certificate | Auction Inspector | Inspection card, My inspections |
| Valuation report (roadworthy only) | Auction Incharge | Valuations |
| Sale proof (sold lots) | Auction Incharge | Lot result dialog, event lot table |
| Bid evaluation sheet (per event) | Auction Incharge | Event header |

Badges like **"Classification certificate missing"** appear on proposals, pickers and lots.

When you **submit a proposal**, **record a CP order** or **close an event** while proofs are missing, a **caution dialog** lists exactly what is missing with two choices:

- **Go back and upload** (recommended), or
- **Continue without them**: the action goes ahead, and your choice is recorded in the activity log.

**Scheduling an auction event is refused** (no override) while any lot lacks its certificate or, for roadworthy vehicles, its valuation report.

---

# Part J — End-to-end walkthrough of one vehicle

Use this walkthrough for training. Each step names the role, the screen and what the trainee should see.

| # | Role | Screen | Action | Result |
|---|---|---|---|---|
| 1 | SHO | Register Vehicle | Fill the 6 steps, register | Vehicle number `PS-<STATION>/2026/NNNN`, stage **Registered** |
| 2 | SHO | TGPAU Checks | Record result: Clear, attach scan | **TGPAU cleared** |
| 3 | SHO | Notice Board | Issue notice 1, print PDF, send | **Notice 1 issued** |
| 4 | SHO | Notice Board | Record service (served/returned) | N1 shows its result |
| 5 | SHO | Notice Board | After 7 days: notice 2, then notice 3, record service each time | **Notices complete** |
| 6 | SHO | Unclaimed | Recommend as unclaimed | **Unclaimed** |
| 7 | Police Admin | Proclamation Batches | New batch, add vehicle, download sheet, submit to CP | **Proclamation pending** |
| 8 | Police Admin | Batch page | Record CP order with scan | **Proclaimed** |
| 9 | Police Admin | Batch page | Publish (date, press note, 180 days), list on portal | **Claim period**; vehicle visible on the portal |
| 10 | Citizen | Portal | (optional) Search, reclaim request with OTP | Request ID; SHO sees it under Citizen Requests |
| 11 | Police Admin | Batch page | After the claim period: Hand off | **Claim period over** |
| 12 | Auction Admin | RTO Batches | New batch, add vehicle, choose inspector, forward | **With RTO** |
| 13 | Auction Inspector | RTO batch | Roadworthy, certificate number/date, upload certificate | **Roadworthy** |
| 14 | Auction Incharge | Valuations | Record value and upload report | Proofs complete |
| 15 | Auction Admin | Disposal Proposals | New proposal, reserve price, submit | **Auction proposal** |
| 16 | Auction Admin | Proposal page | Record CP order (approved) | **Auction approved** |
| 17 | Auction Admin | Auction Events | New event, add lot, publish catalogue, schedule | **In auction**; lot on the public Auctions page |
| 18 | Auction Incharge | Event page | Record result: Sold, buyer, amount, sale proof; upload bid evaluation | **Sold** |
| 19 | Auction Incharge | Lots & Payments | Record payment with receipt | Waiting for verification |
| 20 | Auction Admin | Lots & Payments | Verify payment | Ready to hand over |
| 21 | Auction Incharge | Lots & Payments | Record handover with gate pass | **Handed over to buyer** |
| 22 | Auction Admin | Event page | Close the event | Event **Closed** |

For a **scrap** vehicle, steps 14 and 17–21 are replaced by: Auction Incharge → Scrap Disposal → Record disposal → **Scrap disposed**.

For a **claim**, after step 9: SHO registers the claim on the vehicle page → verifies documents → Police Admin records the decision order → SHO hands over → **Returned to owner**.

---

# Part K — Rules, deadlines and settings reference

Set by the Super Admin under **Workflow Settings**. Defaults are shown.

| Setting | Default | Used for |
|---|---|---|
| Documents a claimant brings | RC, ID proof, … (separate with `;`) | Shown on the portal (How to claim, reclaim confirmation) |
| Claim period after proclamation | 180 days | Default claim period when publishing a batch |
| Count the notice interval from | Date the notice was issued | Whether the gap between notices counts from issue or service |
| Days between notices | 7 days | Minimum gap between notice 1, 2 and 3 |
| Buyer payment deadline after auction | 15 days | Default "payment within" of a new event; overdue payments are flagged |
| Helpline number on the public portal | (empty = hidden) | Shown on the portal |
| Show reserve prices in the public auction catalogue | No | Public Auctions page |
| Days for a citizen to visit the station after a reclaim request | 15 days | Visit-by date on the reclaim confirmation |

Fixed rules enforced by the server:

- A vehicle cannot skip a stage (for example, no notice before a TGPAU clear result; no batch without unclaimed recommendation).
- Three notices are required, with the configured gap.
- A TGPAU match blocks the vehicle from proclamation and auction.
- Only CP-approved roadworthy vehicles can be lots; the sale amount must be at least the reserve.
- An event cannot be scheduled while a lot lacks its certificate or valuation report.
- Payment must be verified by the Auction Admin before handover.
- Court-held and re-claimed vehicles cannot move until released.
- Every change to recorded data needs a reason and is logged; nothing is deleted.
- Each user sees only their scope; the server checks every request, whatever the screen shows.
- Sign-in: 5 wrong passwords lock the account for 15 minutes; sessions last 8 hours.

---

# Part L — Troubleshooting and FAQ

**I cannot sign in.**
Check the Employee ID (it is not your e-mail). After 5 wrong passwords wait 15 minutes. If you forgot the password, ask the Super Admin (or the Auction Admin, for auction staff) to reset it. If the login page says your session ended, sign in again.

**"Too many requests" / sign-in is slow to respond.**
Too many sign-in attempts came from this computer or office network. Wait a few minutes.

**I do not see a menu item or a button my colleague has.**
Menus and buttons depend on your role and on the vehicle's stage. For example, a SHO cannot edit a vehicle after hand-off, and only the Police Admin can lift a police-stage court hold.

**The registration says "Already registered".**
Another record has the same chassis or registration number. Open the linked record. If it is a different vehicle, recheck the numbers; if it is the same vehicle, do not register it again.

**I cannot issue the next notice.**
The gap since the previous notice (7 days by default) has not passed, or the vehicle does not have a clear TGPAU result. The Notice board "Waiting" tab shows when it becomes due.

**The Schedule button of an event is disabled.**
At least one lot is missing its classification certificate or valuation report. The warning lists the lots. Ask the Auction Inspector / Auction Incharge to upload them.

**I uploaded the wrong CSV.**
Open the import and click **Roll back import** (within 24 hours).

**A citizen says the portal does not show their vehicle.**
Only vehicles whose proclamation is published and listed (claim period open) or in a published auction catalogue are shown. Search by the exact registration number or the last 5 characters of the chassis number. Earlier stages are not public; the citizen should contact the police station.

**A citizen did not receive the OTP.**
Check the mobile number. Codes expire quickly; they can request a new one after a short wait. The number of attempts is limited to prevent abuse.

**A file does not upload.**
Use PDF, JPEG or PNG within the size limit. Scan at a moderate resolution.

**The screen shows an error in red.**
Read the message: it usually says what to fix. If it says the server could not be reached, check the network and try again. Report repeated errors to the Super Admin with the time and what you were doing (the activity log helps them find it).

---

# Part M — Glossary

| Term | Meaning |
|---|---|
| SVAMS | Seized Vehicle Auction Management System |
| SHO | Station House Officer: head of a police station |
| UV Cell | Unclaimed Vehicles Cell of the Commissionerate (Police Admin) |
| CP | Commissioner of Police |
| DCP / ACP | Deputy / Assistant Commissioner of Police (zone / division heads) |
| L&O / TRF | Law & Order / Traffic wings |
| TGPAU | Telangana police database of stolen and wanted vehicles |
| MVI / RTO | Motor Vehicle Inspector / Regional Transport Office |
| Notice | Letter to the registered owner asking them to claim the vehicle |
| Proclamation | Public notice by the CP listing unclaimed vehicles |
| Claim period | Time after publication during which owners can claim (default 180 days) |
| Hand-off | Transfer of vehicles from the UV Cell to the auction cell after the claim period |
| RTO batch | Group of vehicles sent to an inspector for classification |
| Roadworthy / Scrap | Inspector's classification: can be sold as a vehicle / only as scrap |
| Valuation | Assessed value of a roadworthy vehicle, with a valuation report |
| Disposal proposal | Request to the CP to approve auction or scrapping at reserve prices |
| Reserve price | Minimum sale price of a lot |
| Auction event | One auction (date, venue) with its lots |
| Lot | One vehicle in an auction event |
| Carry forward | Moving an unsold vehicle to a later event |
| Re-claim | A claim made after proclamation (vehicle put on hold) |
| Court hold | Freeze by a court order |
| Approval order | Record of a decision taken outside SVAMS, with the scanned order |
| Proof | Scanned certificate, report or document required at a stage |
| OTP | One-time password (code) sent by SMS |

---

# Part N — Knowledge-transfer checklists

Use these to confirm a new user can work alone. The trainer ticks each item after the trainee does it on a test system.

**Every user**

- [ ] Sign in, change the temporary password, sign out
- [ ] Open the dashboard and explain each tile
- [ ] Use filters and search in a register; open a vehicle page and every tab
- [ ] Find their own actions in the Activity Log
- [ ] Export a list with the Export Builder

**SHO**

- [ ] Register a vehicle (all 6 steps, with photos); recognise a duplicate warning
- [ ] Bulk-import vehicles: template, upload, fix a row, import, roll back
- [ ] Record TGPAU results (clear and match)
- [ ] Issue three notices, print the PDF, record service (each outcome)
- [ ] Recommend vehicles as unclaimed
- [ ] Register a claim, verify documents, hand over with receipt
- [ ] Register a claim from a citizen request; close a request as invalid
- [ ] Place a court hold

**Police Admin**

- [ ] Read the station heatmap and follow up a lagging station
- [ ] Build a batch, download the sheet, submit, reopen
- [ ] Record a CP order; publish; list on the portal
- [ ] Decide a claim with an approval order
- [ ] Hand off a batch after the claim period
- [ ] Lift a court hold

**Auction Inspector**

- [ ] Open an assigned batch and classify vehicles with the keyboard (R / S / arrows)
- [ ] Upload a certificate proof; correct a classification with a reason
- [ ] Import results from the pre-filled CSV

**Auction Incharge**

- [ ] Record a valuation with the report
- [ ] Record lot results (sold / unsold) with sale proof; upload the bid evaluation sheet
- [ ] Record a payment and a handover
- [ ] Record a scrap disposal
- [ ] Raise carry-forward, withdrawal and reserve-change requests
- [ ] Record a re-claim

**Auction Admin**

- [ ] Create and forward an RTO batch
- [ ] Create a proposal with reserve prices; handle the missing-proof caution; record the CP order
- [ ] Create an event, add lots, publish the catalogue, schedule
- [ ] Verify payments; decide requests in the Inbox; close the event
- [ ] Create an Auction Incharge or Inspector account

**Super Admin**

- [ ] Create, edit, reset, unlock and deactivate accounts (each role, station and zone scope)
- [ ] Add a Traffic police station (form and CSV)
- [ ] Change a workflow setting and find the change in the activity log
- [ ] Review failed sign-ins and the full activity log

---

# Part O — SVAMS Field (Android app)

**SVAMS Field** is the phone app for work done at the vehicle, the yard or the owner's address. It uses the same accounts, rules and records as the web app: whatever you save on the phone appears on the web, and the server checks every action again. Desk work (batches, orders, events, payments, approvals, accounts) stays on the web app.

> Screenshots below are from a test phone (Samsung Galaxy A23) with test data. In the field build, screenshots and screen recording are blocked on screens with owner details or evidence (vehicle page, registration, photos and scans, notice service, TGPAU, inspection card, camera). Task lists, search, Outbox and Me can be captured.

| Role | What the phone does |
|---|---|
| SHO | Register a vehicle with guided photos and a scanned seizure memo; add photos or documents; record notice service with the acknowledgement; record the TGPAU result; look up vehicles; record a court hold |
| Auction Inspector | See assigned batches; inspect vehicle by vehicle (yard run); classify Scrap / Roadworthy; scan the certificate, including for vehicles already classified |
| Police Admin (UV Cell) | See the UV Cell work waiting on the web; look up vehicles; record a court hold |
| Auction Incharge, Auction Admin | See the auction work and events waiting on the web; look up auction-stage vehicles; record a court hold |
| Super Admin | Not allowed on the phone. Use the web app. |

### O1. Installing the app

1. Your administrator gives you the APK file (from the project's GitHub release `mobile-v…`).
2. Open it on the phone. Android asks to allow installs from that source the first time: allow it, then **Install**.
3. To update, install the newer APK over the old one. Your sign-in and any unsent work are kept.

The phone must have a screen lock (PIN, pattern, fingerprint or face). SVAMS Field uses it to lock itself.

### O2. Server address and signing in

<img src="docs/manual/images/mobile-login.png" width="230" alt="Sign-in screen"> <img src="docs/manual/images/mobile-server.png" width="230" alt="Server settings with a tunnel address"> <img src="docs/manual/images/mobile-server-ok.png" width="230" alt="Server address connected">

- Sign in with your **Employee ID** and **password**, the same as on the web. A temporary password must be changed first, on the phone.
- **Server settings** (first time, or when the address changes): paste the address your administrator gives you. For a demo over a Cloudflare quick tunnel, that is the `https://….trycloudflare.com` address printed by `quick-tunnel.bat`. You can paste it as it is: the app adds `https://` and `/api` and shows the address it will use. Tap **Test connection**. "Connected. Address saved." means you can sign in.
- A quick-tunnel address changes every time the tunnel restarts. When the app says it cannot reach the server, get the new address and enter it again.
- The app never offers to save your password in Samsung Pass or Google autofill.

### O3. App lock

<img src="docs/manual/images/mobile-lock.png" width="230" alt="App lock screen">

The app locks when it starts and after 2 minutes in the background. Unlock with your fingerprint, face or phone PIN. **Sign out** on the lock screen is there for handing the phone to another officer (blocked while your Outbox has unsent work).

### O4. The four tabs

- **My Tasks**: your work list for your role (below).
- **Find**: search by registration, chassis (last 5 characters) or vehicle number. Only vehicles in your scope appear.
- **Outbox**: everything you saved on the phone, and whether the server has accepted it (O7).
- **Me**: your account, the server address, the app version and **Sign out**.

<img src="docs/manual/images/mobile-me.png" width="230" alt="Me tab">

### O5. SHO

<img src="docs/manual/images/mobile-sho-tasks.png" width="230" alt="SHO My Tasks"> <img src="docs/manual/images/mobile-register.png" width="230" alt="Register a vehicle — photos"> <img src="docs/manual/images/mobile-notice.png" width="230" alt="Record notice service">

**My Tasks** shows the station counters (as on the web dashboard) and the list of notices whose service is still to be recorded. Pull down to refresh. The list also refreshes by itself when the Outbox delivers something.

**Register a vehicle**

1. Take the guided photos: **Front**, **Rear**, **Chassis number**, **Odometer**. The camera shows a frame; fill it, check the photo is sharp, then **Use photo**. Photos are taken in the app only: the app cannot use the gallery.
2. **Scan** the seizure memo / panchanama. The scanner finds the page edges; add a page for each sheet. All pages are saved as one PDF.
3. Fill the identity, vehicle and collection details. The app checks the chassis and registration number for duplicates when you are online.
4. Missing a proof? The app warns you, as the web does. **Save anyway** only when you will add it later.
5. Tap **Save to Outbox and send**. The vehicle number (`PS-…/2026/…`) appears in the Outbox when the server accepts it.

**Record notice service**: tap a vehicle under *Notice service to record*. Choose **Served**, **Could not serve** or **Returned undelivered**, the date and the postal / acknowledgement number. Then take a photo of the signed acknowledgement or the notice fixed at the address, or scan a paper slip.

From a vehicle's page you can also **Add photos or documents**, **Record TGPAU result** (with the scanned reply) and **Record court hold**.

### O6. Vehicle page

<img src="docs/manual/images/mobile-find.png" width="230" alt="Find a vehicle"> <img src="docs/manual/images/mobile-vehicle.png" width="230" alt="Vehicle page">

Shows the stage, the vehicle number, the buttons your role may use now (the server decides them), photos, collection details, notices, owner details (tap to show) and history. **Record court hold** needs a connection: it is saved straight away, and the page shows the new stage when you come back to it. The signed stay order is still uploaded on the web app.

### O7. Outbox: working without network

<img src="docs/manual/images/mobile-outbox.png" width="230" alt="Outbox with accepted items"> <img src="docs/manual/images/mobile-outbox-attention.png" width="230" alt="Outbox item that needs attention">

Everything you save goes to the Outbox first, encrypted on the phone, and is sent when there is a connection. You can keep working in a basement yard or on the road.

| Status | Meaning | What to do |
|---|---|---|
| Waiting | No connection yet, or the server is busy | Nothing. It sends by itself; **Send now** tries at once. |
| Sending | Uploading the photos and the record | Wait. |
| Accepted | The server saved it. The result is shown (for example the new vehicle number). | Nothing. The photos are now deleted from the phone. **Clear accepted** tidies the list. |
| Needs attention | The server refused it and gives the reason in red | Read the reason. **Try again** after fixing the cause (for example a later date), or **Discard** if it no longer applies. |

- You cannot sign out while you have unsent items, so no evidence is lost.
- On a shared phone each officer sees only their own Outbox.
- If the answer from the server is lost (network drops mid-send), the app checks the server before sending again, so the same record is not created twice.

### O8. Auction Inspector

<img src="docs/manual/images/mobile-rto-tasks.png" width="230" alt="Inspector My Tasks"> <img src="docs/manual/images/mobile-rto-batch.png" width="230" alt="Inspection batch"> <img src="docs/manual/images/mobile-rto-card.png" width="230" alt="Inspection card in certificate mode">

- **My Tasks** shows *Pending*, *Inspected today* and *Certificate missing*, and your assigned batches.
- Open a batch and tap **Start yard run** to go through the vehicles not yet inspected, one card after another.
- On each card check the chassis number on the vehicle against the record (**Matches** / **Does not match**), choose **Roadworthy** or **Scrap**, set the inspection date, and scan the certificate if you have it. **Save and next vehicle**.
- A vehicle already classified opens in **certificate mode**: it shows the earlier result (for example "Inspected on 2026-12-05: Scrap. Certificate missing") and only asks for the certificate scan, number and date. While the vehicle is still at inspection you can **Change the inspection card** (a different classification needs a reason). After it has moved on to the auction stage, only the certificate can be added.
- The app stops dates the server would refuse: an inspection before the batch was forwarded, or a certificate dated before the inspection.

### O9. Police Admin, Auction Incharge and Auction Admin

<img src="docs/manual/images/mobile-pa-tasks.png" width="230" alt="Police Admin My Tasks"> <img src="docs/manual/images/mobile-ai-tasks.png" width="230" alt="Auction Incharge My Tasks">

My Tasks lists the work waiting for you **on the web app** (only lines with something waiting), and for the auction roles the open auction events. Use it to plan the day; do the work on the web. **Find a vehicle** and **Record court hold** work as for the SHO.

### O10. Phone FAQ

| Problem | Answer |
|---|---|
| "Cannot reach this address" | The tunnel or server is down, or the address changed. Ask for the current address; enter it under **Server settings** on the sign-in screen. |
| An item stays *Waiting* | No connection. It sends by itself when the phone is online and the app is open. |
| *Needs attention* | The server refused it; the red text says why. Fix and **Try again**, or **Discard**. |
| Cannot sign out | You have unsent items. Send them (or discard ones refused) first. |
| "Super Admin accounts work on the web app" | Correct: the Super Admin cannot use the phone. |
| Photo looks sideways | Hold the phone upright when you take it; a phone lying flat cannot tell which way is up. |

---

# Appendix 1 — Who can do what

✔ = can act · R = read only · — = not visible

| Action | SHO | Police Admin | Auction Inspector | Auction Incharge | Auction Admin | Super Admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Register / import vehicles | ✔ own PS | — | — | — | — | — |
| Edit vehicle details | ✔ before hand-off | ✔ correction | — | ✔ custody fields | — | ✔ audited |
| TGPAU, notices, unclaimed | ✔ | R | — | — | — | R |
| Proclamation batches, CP order, publish, hand-off | R | ✔ | — | — | — | R |
| Register claim | ✔ | ✔ | — | ✔ re-claim | — | — |
| Verify claim documents, hand over | ✔ | — | — | — | — | — |
| Claim decision order | — | ✔ (before hand-off) | — | — | ✔ (re-claims) | R |
| Place court hold | ✔ | ✔ | — | ✔ | ✔ | — |
| Lift court hold | — | ✔ | — | — | ✔ | — |
| RTO batches | — | — | R (assigned) | R | ✔ | R |
| Classify roadworthy / scrap | — | — | ✔ | — | — | — |
| Valuations | — | — | — | ✔ | R | — |
| Disposal proposals, CP order | — | — | — | R | ✔ | R |
| Auction events (create, lots, schedule, close) | — | — | — | R | ✔ | R |
| Lot results, sale proof, bid evaluation | — | — | — | ✔ | ✔ (results) | R |
| Record payment / handover | — | — | — | ✔ | — | R |
| Verify payment, decide requests | — | — | — | — | ✔ | R |
| Scrap disposal | — | — | — | ✔ | R | R |
| Staff accounts | — | — | — | — | ✔ (Incharge, Inspector) | ✔ all |
| Police stations, workflow settings | — | — | — | — | — | ✔ |
| Activity log | own | police stages | own | own | auction stages | all |
| Export Builder | own PS | scope | own | scope | auction | all |

---

# Appendix 2 — Screen index

| Screen | Address | Roles | Section |
|---|---|---|---|
| Public home | `/` | Public | [B1](#b1-home-) |
| Unclaimed vehicles | `/vehicles` | Public | [B2](#b2-unclaimed-vehicles-vehicles) |
| Public vehicle page | `/vehicles/<ref>` | Public | [B3](#b3-vehicle-page-vehiclesreference) |
| Reclaim request | `/reclaim/<ref>` | Public | [B4](#b4-reclaim-request-reclaimreference) |
| Track request | `/track` | Public | [B5](#b5-track-request-track) |
| Auctions | `/auctions` | Public | [B6](#b6-auctions-auctions) |
| How to claim | `/how-to-claim` | Public | [B7](#b7-how-to-claim-how-to-claim) |
| Login | `/login` | Staff | [A5](#a5-opening-svams-and-signing-in) |
| SHO dashboard | `/sho` | SHO | [C1](#c1-dashboard-sho) |
| Register vehicle | `/sho/register` | SHO | [C2](#c2-register-a-vehicle-shoregister) |
| Vehicles | `/sho/vehicles` | SHO | [C3](#c3-vehicles-register-shovehicles) |
| TGPAU checks | `/sho/tgpau` | SHO | [C4](#c4-tgpau-checks-shotgpau) |
| Notice board | `/sho/notices` | SHO | [C5](#c5-notice-board-shonotices) |
| Unclaimed | `/sho/unclaimed` | SHO | [C6](#c6-unclaimed-shounclaimed) |
| Claims | `/sho/claims`, `/uv/claims`, `/auction/claims` | SHO, Police Admin, auction roles | [C7](#c7-claims-shoclaims), [D6](#d6-claims--decisions-uvclaims), [I7](#i7-ownership-claims) |
| Citizen requests | `/sho/…`, `/uv/…`, `/auction/…`, `/admin/citizen-requests` | All except Inspector | [I8](#i8-citizen-requests) |
| Court holds | `/sho/…`, `/uv/…`, `/auction/court-holds` | SHO, Police Admin, auction roles | [I9](#i9-court-holds) |
| UV Cell dashboard | `/uv` | Police Admin | [D1](#d1-dashboard-uv) |
| City register | `/uv/vehicles` | Police Admin | [D2](#d2-city-register-uvvehicles) |
| Proclamation batches | `/uv/batches`, `/uv/batches/new`, `/uv/batches/<id>` | Police Admin | [D3](#d3-proclamation-batches-uvbatches), [D4](#d4-batch-page-uvbatchesid) |
| Claim period & portal | `/uv/claim-period` | Police Admin | [D5](#d5-claim-period--portal-uvclaim-period) |
| Inspector dashboard | `/rto` | Auction Inspector | [E1](#e1-dashboard-rto) |
| RTO batches | `/rto/batches`, `/auction/rto-batches` | Inspector, Auction Admin | [E2](#e2-rto-batches-rtobatches), [G3](#g3-rto-batches-auctionrto-batches) |
| My inspections | `/rto/inspections` | Auction Inspector | [E4](#e4-my-inspections-rtoinspections) |
| Auction desk | `/auction/desk` | Auction Incharge | [F1](#f1-auction-desk-auctiondesk) |
| Auction dashboard | `/auction` | Auction Admin | [G1](#g1-dashboard-auction) |
| Approvals inbox | `/auction/inbox` | Auction Admin | [G2](#g2-approvals-inbox-auctioninbox) |
| Auction register | `/auction/vehicles` | Auction roles | [F2](#f2-auction-register-auctionvehicles) |
| Valuations | `/auction/valuations` | Auction roles | [F3](#f3-valuations-auctionvaluations) |
| Disposal proposals | `/auction/proposals[/new\|/<id>]` | Auction Admin | [G4](#g4-disposal-proposals-auctionproposals) |
| Auction events | `/auction/events[/new\|/<id>]` | Auction roles | [F4](#f4-auction-events-auctionevents-and-an-event-page), [G6](#g6-auction-events-auctionevents) |
| Lots & payments | `/auction/lots` | Auction roles | [F5](#f5-lots--payments-auctionlots) |
| Scrap disposal | `/auction/scrap` | Auction roles | [F6](#f6-scrap-disposal-auctionscrap) |
| Requests | `/auction/requests` | Auction roles | [F7](#f7-my-requests-auctionrequests) |
| Staff accounts | `/auction/users` | Auction Admin | [G8](#g8-staff-accounts-auctionusers) |
| Super Admin dashboard | `/admin` | Super Admin | [H1](#h1-dashboard-admin) |
| Users and access | `/admin/users` | Super Admin | [H2](#h2-users-and-access-adminusers) |
| Police stations | `/admin/stations` | Super Admin | [H3](#h3-police-stations-adminstations) |
| Workflow settings | `/admin/settings` | Super Admin | [H4](#h4-workflow-settings-adminsettings) |
| Vehicle page | `/records/<id>` | All staff | [I1](#i1-vehicle-page) |
| Bulk imports | `/imports`, `/imports/<id>` | SA, SHO, Inspector, Incharge, Auction Admin | [I3](#i3-bulk-imports) |
| Activity log | `/activity` | All staff | [I4](#i4-activity-log) |
| Export Builder | `/exports` | All staff | [I5](#i5-export-builder) |
| Approval orders | `/orders` | Police Admin, Auction Admin, Super Admin | [I6](#i6-approval-orders) |
| My account / Change password | `/account`, `/account/password` | All staff | [A8](#a8-your-account-and-password) |

---

*Screenshots are in `docs/manual/images/`. To refresh them after a UI change, capture the same screens at 1280 × 860 with test data and keep the file names.*
