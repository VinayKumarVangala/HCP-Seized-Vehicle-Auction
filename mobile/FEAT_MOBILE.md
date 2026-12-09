# SVAMS Field: mobile application plan

**Base:** `feat/v3` at `fa766d9` · **Status:** draft for review · **Date:** 2026-12-08

SVAMS Field is an internal-only app for on-site work: photos, media, proofs and the field steps of the existing workflow. It uses the same API and database as the web app. The web app remains the place for desk work.

## 0. Instructions to Claude Code

Read `CLAUDE.md`, `AGENTS.md`, `RULES_AND_CONSTRAINTS.md`, `docs/CASE_STUDY.md`, `docs/FEATv3.md` and this file. This plan states intent. The code is the truth about current behaviour.

**Fixed (do not change without the owner's written approval)**
1. The app never connects to PostgreSQL. All reads and writes go through the API.
2. The server decides every permission, scope and stage rule. The app only hides what a user cannot do.
3. No second copy of business rules. Web and mobile call the same server functions in `server/src/lib/`.
4. The system records decisions and orders; it never makes them.
5. Vehicle identity, proceeding history and the activity log are preserved. Evidence is never silently replaced or deleted.
6. No public sign-up, no citizen features, no calls to `/api/v1/public/*`.
7. Web behaviour and `scripts/smoke.mjs --workflow` keep passing.

**Open to your judgement:** screen design, navigation, libraries, local storage layout, sync implementation, performance, accessibility, test strategy, and better ideas than the ones here.

**How to improvise**
- First pass: inspect the code and write `docs/mobile/REVIEW.md` listing errors in this plan, risks, and proposed improvements (benefit, cost, affected rules). Stop for approval.
- After approval, build one phase at a time. Record choices in `docs/mobile/DECISIONS.md`.
- Anything that touches a fixed item, a role, a status or a legal step: propose it, do not build it.
- Check current library versions before choosing them.

## 1. What the code means for this plan

| Today on `feat/v3` | Consequence |
|---|---|
| Constraint C-006: "No native mobile applications for v1" | Amend it formally before building. |
| One access token (8 h default), no refresh endpoint; web keeps it in `localStorage`. `AGENTS.md` describes a refresh cookie that `auth.ts` does not have | Mobile needs its own session design (§6). Fix the document. |
| Uploads: PDF, JPEG, PNG, 5 MB; nginx body limit 6 MB | No video or audio today (§5.3). |
| `stripJpegMetadata` removes EXIF, including GPS | Capture time and location must be sent as separate fields. The stored hash is of the stripped file. |
| A file can be attached only once, by its uploader; no idempotency keys | A retry after a lost response can fail or duplicate. Add idempotency first. |
| Vehicle photos and documents can be added only by the station's SHO, in police-held statuses | Inspector and Incharge capture needs new, narrow endpoints. |
| Offline RTO mode and the custody movement screen were left out of v3.5 | Both belong in this app. |
| Live-update (WebSocket) modules were removed in v3.7 | "Instant reflection" must be built (§4). |
| Login is limited per IP (nginx 10/min on `/auth/`; API 10 per 15 min) | Officers behind a shared mobile-carrier IP could lock each other out. |
| SHO accounts belong to the post, not the person | A phone cannot prove who took a photo (decision 1, §10). |
| Nightly backup archives all uploads, kept 14 days | Video would multiply backup storage. |

## 2. Users and scope

| Role | App | Scope (unchanged) |
|---|---|---|
| SHO | Full field use | Own station |
| Auction Inspector (`RTOInspector`) | Full field use | Assigned batches |
| Auction Incharge | Full field use | Auction stage, assigned zones if set |
| Police Admin | Light: look up, court holds, scan signed orders | City or assigned zones |
| Auction Admin | Light: look up, approve Incharge requests, scan signed orders | Auction stage |
| Super Admin | No app login; manages devices on the web | All |
| Citizen / public | None | None |

Left on the web: bulk imports, Export Builder, batch and proposal building, masters, user management, settings.

## 3. Features by role

**Offline** column: *Capture* = evidence and drafts saved on the phone and sent later. *Queue* = the action is queued and re-validated by the server on arrival. *Online* = needs a live connection.

| Task | Role | Case-study phase | Offline |
|---|---|---|---|
| Register vehicle with guided photos (front, rear, chassis plate, odometer) and seizure memo | SHO | 01 | Capture; number issued on sync |
| Duplicate check (registration, chassis, engine) | SHO | 01 | Online; re-checked on sync |
| Attach TGPAU result scan and record outcome | SHO | 02 | Capture; outcome Online |
| Notice service: method, date, acknowledgement or affixture photo, failed delivery | SHO | 03 | Queue |
| Recommend as unclaimed | SHO | 04 | Online |
| Claim documents: scan, verify, record discrepancy | SHO | 07 | Capture; verification Online |
| Owner handover: acknowledgement and photos | SHO | 07 | Online |
| Inspection card: chassis match, fresh chassis photo, Scrap / Roadworthy, certificate | Inspector | 08 | Queue |
| Valuation report, bid evaluation, sale proof | Incharge | 09–10 | Capture |
| Lot results at the venue, payment receipt | Incharge | 10–11 | Queue results; payment Online |
| Buyer handover and scrap disposal certificate | Incharge | 10 | Online |
| Re-claim intake, court hold with order scan | per permission matrix | any | Online (urgent: blocks disposal) |
| Yard check-in and custody movement (new, §5.2) | SHO, Incharge | custody | Queue |

Anything that releases a vehicle or moves it irreversibly is Online, so a court hold or claim placed a minute earlier is seen.

**Shortcuts that make field work easier**
- **My Tasks** home: due and overdue items for this user only, each opening the exact capture screen.
- **Scan to open:** a QR tag per vehicle (Vehicle ID only, no personal data), printed from the web. Manual search by registration or last 5 of chassis.
- **Shot checklist:** shows missing proofs, with an outline guide and blur / darkness warning. Retake before submit.
- **Document scanner:** edge detection, multi-page, saved as one PDF under the size limit.
- **Yard run:** work through a station, batch or auction list card by card without returning to the list.
- **Outbox:** every item shows Waiting, Sending, Accepted or Needs attention, with the server's reason.
- Large buttons, one-handed layout, torch control, sunlight-readable theme, Telugu / English.
- Optional later: plate and chassis OCR that only prefills; the officer confirms.

Proof rules stay as R-022 and PR-001/002: proofs are optional when recorded and flagged, finalising shows a caution, and auction scheduling is refused without the required ones.

## 4. Architecture and flows

```text
 SVAMS Field                    Web app
   │  encrypted local store       │
   │  + outbox                    │
   └──────── HTTPS ───────────────┘
                 │
          nginx → Express API  (auth, permission, scope, stage rules)
                 │
        PostgreSQL ── change_events ── NOTIFY ──► SSE stream + push
        Upload storage
```

**Application flow:** enrol device (once) → sign in → change temporary password → unlock with biometric or PIN → My Tasks → vehicle card → action → capture → review → submit → Outbox → server result.

**Control flow for every write**
1. App sends the action with an `Idempotency-Key`, the vehicle's expected status/version, and capture details.
2. Server checks session and device, then permission, scope, stage, holds and file ownership.
3. In one transaction: apply the change, write the activity log, write a change event.
4. Accepted: return the new record. Stale or not allowed: return a specific error (`409 WRONG_STAGE`, `409 STALE`, `403`).
5. The app never overwrites to resolve a conflict. It keeps the evidence, shows what changed, and lets the officer redo or discard the action.

**Data flow for media:** capture → hash on device (SHA-256) → encrypt locally → upload when connected → server checks content type, strips metadata, hashes, stores → attach to the proceeding → local copy deleted after confirmation.

**Live reflection**
- Database triggers add a row to `change_events` (entity, id, version, station, stage) so web, mobile and import changes are all caught.
- App open: server-sent events say "this changed"; the app refetches through the normal scoped endpoint. Events carry no personal data.
- App closed: a push says only "You have a new task". On opening, `GET /sync/changes?cursor=` returns changes.
- The sync response also lists records that **left** the user's scope (hand-off, transfer, court hold), so the phone removes them.
- Cursors must not skip rows committed out of sequence order; use an overlap window with de-duplication.
- The web app should consume the same stream so field uploads appear without reload.
- Offline phones are current only as of last sync; every screen shows that time.

## 5. Server and data changes

All changes are additive migrations.

### 5.1 Platform
| Item | Purpose |
|---|---|
| `devices` | Enrolled phone, user, public key, status, last seen, app version |
| `mobile_sessions` | Rotating refresh tokens, hashed, per device |
| `idempotency_keys` | Safe retries |
| `change_events` + `version` on mutable records | Sync and stale detection |
| `media_capture` | Per file: device-time, server-time, GPS and accuracy, mock-location flag, device, user, original SHA-256 |
| `/auth/mobile/*`, `/devices/*`, `/sync/*`, `/events`, `/me/tasks` | New endpoints; web login unchanged |
| Minimum app version check | Block outdated builds before they write |

### 5.2 Field features
- **Custody movements:** append-only log (from, to, time, officer, photos). Initial `storageLocation` is not overwritten without history. It does not change vehicle status.
- **Stage photos:** purpose-specific attach endpoints for Inspector (assigned batch) and Incharge (handover, disposal). Do not widen `vehicle:edit`.
- **File reads:** today any auction role can read any `auction_document`. Narrow the Inspector to assigned batches.
- Field photos default to `isPublic = false`. Publishing stays a web decision.

### 5.3 Video and audio (phase 4)
Short condition walk-around clips (suggest ≤ 60 s, ≤ 50 MB) need: MP4 type checking, chunked resumable upload, a separate nginx limit, malware scanning, storage quota and a new backup approach. The app is **not** a substitute for any statutory seizure recording system; the legal cell should confirm which recordings belong where.

## 6. Security

- **Internal only:** private distribution (MDM or managed Google Play), never a public store listing. Distribution is not the control: the server refuses unenrolled devices.
- **Enrolment:** Super Admin issues a one-time code; the phone creates a hardware-backed key; one active device per user by default.
- **Sessions:** short access token (about 15 min), rotating refresh token in secure storage, reuse detection, existing `tokenVersion` revocation.
- **On the phone:** encrypted database and files, nothing in the gallery or cloud backup, no screenshots, auto-lock, no gallery import for evidence photos.
- **Lost phone:** revoke on the web; the app wipes when it next connects. Sign-out is blocked while the Outbox has unsent items.
- **Revoked or reassigned user:** scoped data is removed; unsent evidence is held encrypted for a supervised decision, not discarded.
- **Network:** TLS only, certificate pinning with a backup pin, per-user and per-device rate limits.
- **Integrity:** rooted-device and mock-location checks flag the record. GPS and device time are supporting information, not proof; server time is authoritative for receipt.
- **Personal data:** download only what the task needs; owner and claimant details are fetched on demand and not cached longer than necessary.
- **Evidence:** hashes and capture details support an electronic-evidence certificate; admissibility needs legal review.

## 7. Technology

- React Native with Expo and TypeScript strict, in `mobile/`. SDK 58 was released in October 2026; confirm the latest stable at start.
- Android first. iOS later if the department issues iPhones.
- Shared package for API types and the permission list, so `src/api/types.ts` is not copied by hand.
- Expo SQLite (encrypted), SecureStore, camera, a background upload task. Background execution is not guaranteed, so also sync on open.
- Mobile equivalents of R-007, R-008, R-020 and no `any`. Tailwind and web component rules do not apply; amend `RULES_AND_CONSTRAINTS.md` to say so.
- Push through Google's service needs department approval; the app must work without it.

## 8. Logo

Camera viewfinder (field capture) around a vehicle, with a verified tick (recorded proof), in the existing police green `#145a43` and gold `#d4a017`. It does not use or imitate police insignia; official HCP and State logos can sit on the sign-in screen with permission.

Files: `svams-field-icon`, `-adaptive-foreground` (background `#145a43`), `-monochrome` (themed icons), each SVG and 1024 px PNG.

## 9. Delivery phases

| Phase | Content | Done when |
|---|---|---|
| M0 | Review, decisions, rule amendments | Owner approves `REVIEW.md` |
| M1 | Device enrolment, mobile sessions, idempotency, versioning, app shell, logo | Unenrolled and revoked phones are refused |
| M2 | Capture, Outbox, SHO registration, notices, claims | A registration made in airplane mode syncs once, with all photos, and appears on the web |
| M3 | Inspection cards, Incharge tasks, custody, QR | A web court hold causes a queued field action to be refused with a clear reason |
| M4 | Live events, push, light admin screens, video | A change appears on an open client within 5 s on a good connection |
| M5 | Security test, pilot at 2 stations and 1 yard, training | Pilot sign-off |

**Required tests:** every role against another station, zone and batch (must get nothing); duplicate sends; connection lost mid-upload; token expiry with a full Outbox; scope change while offline; wrong device clock; full storage; web smoke test.

## 10. Decisions needed from the department

| # | Question | Suggested default |
|---|---|---|
| 1 | Who holds the station phone? A shared SHO post account cannot show which person acted | Named capture-only station staff accounts (the deferred suggestion S2); SHO finalises. This changes C-007, so until approved, SHO only, one named officer per device |
| 2 | Department-owned phones or personal? | Department-owned, managed |
| 3 | Is video needed in the first release? | No; phase M4 |
| 4 | How long may a phone work offline before it locks? | 72 hours |
| 5 | Is GPS mandatory? Indoor yards may have none | Record when available, flag when missing |
| 6 | How do phones reach the server? | Public HTTPS with device enrolment; private APN or VPN if IT requires |
| 7 | Retention for media, capture details and device records | Follow case record retention; confirm with legal |
