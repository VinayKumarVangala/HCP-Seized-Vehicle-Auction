# SVAMS Field: review of the mobile plan (M0)

**Plan:** `mobile/FEAT_MOBILE.md` (draft, 2026-12-08) · **Code:** `feat/v3` at `fa766d9` · **Date:** 2026-12-08

This is the review that FEAT_MOBILE §0 asks for. The owner then asked for a working app first, without changing the web app or API. So the app 0.1.0 was built against today's API (see [DECISIONS.md](DECISIONS.md)), and the server work below is **proposed, not built**.

## 1. Corrections to the plan

| # | Plan says | Code says | Correction |
|---|---|---|---|
| C1 | "Duplicate check … Online; re-checked on sync" (§3) | `POST /vehicles` already refuses a duplicate registration, chassis or engine number with `409 DUPLICATE` (`lib/vehicles.ts` `duplicateError`) | Nothing to add on the server. The app shows the 409 reason in the Outbox |
| C2 | "A retry after a lost response can fail or duplicate" (§1) | True for documents, notices, TGPAU and classifications. Registrations cannot duplicate (C1). File uploads can leave an unattached file | Idempotency keys are still needed, but the risk is smaller than stated. The app checks the server before re-sending (DECISIONS D4) |
| C3 | "Document scanner: edge detection, multi-page" as app work (§3) | Expo SDK 58 includes `CameraView.scanDocumentAsync` (ML Kit document scanner), which returns one PDF | Use it; no custom scanner. It needs Google Play services, so phones without them get photo capture only |
| C4 | Plan is in `docs/FEAT_MOBILE.md` (kick-off prompt) | The file is `mobile/FEAT_MOBILE.md` | Move it to `docs/` when the plan is approved |
| C5 | "SDK 58 was released in October 2026; confirm the latest stable" (§7) | Latest stable on 2026-12-08 is 58.1.1 (React Native 0.88.1, TypeScript 6.0) | Used 58.1.1 |
| C6 | Inspector "fresh chassis photo" (§3, phase 08) | Classification accepts `certificateFileId` only; inspectors cannot attach vehicle photos | Needs the purpose-specific endpoint in §5.2, as the plan says. 0.1.0 records chassis match yes/no and the certificate scan |
| C7 | `RtoBatchVehicle.photoFileId` is not mentioned | The batch already returns the first station photo per vehicle | The inspection card shows it, so the inspector can compare on site |
| C8 | "Super Admin: no app login" (§2) | Nothing on the server distinguishes the app | 0.1.0 refuses it in the app only. Enforcing it needs device enrolment (§3 item 1) |

## 2. Risks

| # | Risk | Effect | Mitigation |
|---|---|---|---|
| R1 | Clear-text HTTP to a LAN server in 0.1.0 | Token and evidence readable on the network | Pilot on USB or a closed network only; HTTPS before any field use, then turn clear-text off (DECISIONS D7) |
| R2 | No device enrolment yet | A stolen password works on any phone with the APK | M1 enrolment; until then, short pilot, accounts reset after it |
| R3 | 8 h token, no refresh | Officer re-signs in mid-shift; Outbox waits meanwhile | M1 mobile sessions with rotating refresh tokens |
| R4 | Capture time, GPS and mock-location flag are kept on the phone only | Supporting information is lost for the record | M1 `media_capture` table (§3 item 5) |
| R5 | Shared SHO post account (decision 1 in §10) | A photo cannot be tied to a person | Department decision; until then one named officer per phone |
| R6 | Login limiter per IP (nginx 10/min, API 10 per 15 min) | Officers behind one carrier IP lock each other out | Rate-limit per employee ID and device in M1 |
| R7 | ML Kit scanner allows importing from the gallery inside its own screen | Evidence rule "no gallery import" is weaker for documents | Acceptable for paper documents; photos of vehicles use the in-app camera only |
| R8 | Distribution through GitHub releases on a **public** repository | Anyone can download the APK and see the API paths it calls | Owner's choice for 0.1.0. The server's checks still apply. Move to managed Google Play or MDM (plan §6) before the pilot, or make the repository private |
| R9 | Root `npm run format` (oxfmt) may also format `mobile/` | Unrelated diffs | Run it from the root only on web files, or add `mobile/` to the formatter's ignore list (needs owner approval: root config) |

## 3. Server work proposed (not built)

All additive. Each touches the legacy API, so each needs approval.

| # | Change | Benefit | Cost | Rules affected |
|---|---|---|---|---|
| 1 | `devices` table, enrolment code from Super Admin, `/auth/mobile/*` with device check | Unenrolled or revoked phones refused; enforces "no Super Admin on phone" | M | C-006 (amend), S-series auth rules |
| 2 | `mobile_sessions`: 15 min access token, rotating refresh token, reuse detection | No mid-shift sign-outs; revocation within minutes | M | Auth section of RULES |
| 3 | `Idempotency-Key` header on all writes (`idempotency_keys` table, 24 h) | Exact-once writes; removes the app's check-before-resend (D4) | S | None |
| 4 | Expected `updatedAt` or `version` on writes, `409 STALE` | A field action based on an old view is refused clearly | M | None |
| 5 | `media_capture` (device time, GPS, accuracy, mock flag, original SHA-256) linked to `stored_files` | Supporting information kept with the evidence | S | Evidence handling rules |
| 6 | Inspector photo endpoint (assigned batch only); Incharge handover and disposal photo endpoints | Inspector chassis photo; Incharge field proofs | M | Do not widen `vehicle:edit` |
| 7 | Narrow `auction_document` reads for inspectors to assigned batches | Least privilege | S | Permission matrix |
| 8 | `/me/tasks` returning due items per role | One My Tasks call instead of several summaries | S | None |
| 9 | `change_events` + SSE, then push | Live updates (plan §4) | L | None |
| 10 | Custody movements (append-only) | Yard check-in and movement | M | Status unchanged; new table |
| 11 | Minimum app version header check | Block outdated builds before they write | S | None |

Suggested order: 3, 1, 2, 5, 11 (M1); 6, 7, 8, 10 (M3); 9 (M4).

## 4. Improvements made in the app

| Improvement | Benefit | Cost |
|---|---|---|
| Buttons on a vehicle come from the server's `actions` object | No rule copied into the app (fixed item 3) | None |
| Shared `types.ts` and `permissions.ts` through a path alias | No hand copies; web and app change together | Metro watches `../src/api` |
| Yard run for inspectors: Save and next vehicle | Fewer taps per vehicle at the yard | None |
| Proof checklist with caution, not a block (R-022) | Matches web rules | None |
| Outbox shows the server's reason and keeps evidence until accepted | Nothing silently lost or overwritten | None |
| Encrypted queue (SQLCipher), no gallery, no backup, screenshots blocked in release | Plan §6 on-phone controls without server work | ~2 MB larger APK |

## 5. Rule amendments needed

- **C-006** "No native mobile applications for v1": amend to allow SVAMS Field as an internal app.
- **RULES_AND_CONSTRAINTS §UI**: state that Tailwind and `src/shared/ui` rules apply to the web; the app has its own `mobile/src/ui` with the same intent (shared Button, loading and error states, no `any`).
- **AGENTS.md**: describes a refresh cookie that `server/src/routes/auth.ts` does not have (plan §1). Correct the document.

These are documents of the legacy project, so they were not edited.
