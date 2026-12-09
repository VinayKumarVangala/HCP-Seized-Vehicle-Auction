# SVAMS Field: decisions

**Date:** 2026-12-08 · **App version:** 0.1.0 · **Base:** `feat/v3` at `fa766d9`

The owner asked for a working app now, tested on a real phone (Samsung SM-A235F), with the legacy code (web app and API) left unchanged unless necessary. That reverses the plan's order: the plan puts server work (M1) before the app. So this first release, **0.1.0 "field pilot"**, uses only endpoints that already exist. Anything that needs a server change is listed in [REVIEW.md](REVIEW.md) §3 and was not built.

No file outside `mobile/` and `docs/mobile/` was changed.

## D1. Stack

| Choice | Version | Why |
|---|---|---|
| Expo SDK | 58.1 (latest stable on 2026-12-08) | Plan §7. Checked with `npm view expo dist-tags` |
| React Native / React | 0.88.1 / 19.3.0 | Pinned by SDK 58 |
| TypeScript | 6.0, `strict`, no `any` | Mobile equivalent of R-002 |
| Navigation | Expo Router 58 (file routes, `Stack.Protected` guards) | Default for SDK 58; guards make sign-in, lock and password change impossible to skip |
| Local queue | `expo-sqlite` with **SQLCipher** (`useSQLCipher`), random key in SecureStore | Plan §6 "encrypted database" |
| Secrets | `expo-secure-store` (Android Keystore) | Token, user, server URL, database key |
| Camera | `expo-camera` `CameraView` | Guided photos, torch |
| Document scanner | `CameraView.scanDocumentAsync` (ML Kit on Android) | Edge detection, multi-page, one PDF (plan §3). Needs Google Play services |
| Image handling | `expo-image-manipulator` | Resize to 2048 px long edge, JPEG 72 %: about 0.4–1 MB, under the 5 MB limit |
| Hashing | `File.digest("SHA-256")` from `expo-file-system` | Plan §4 data flow |
| Lock | `expo-local-authentication` (biometric or phone PIN) | Plan §6 |
| Network state | `@react-native-community/netinfo` | Send the Outbox when the connection returns |

## D2. Shared types, no copies

`mobile/tsconfig.json` and `mobile/metro.config.js` map `@shared/*` to `../src/api/*`. The app imports `types.ts` and `permissions.ts` from the web app directly, so the API types and the permission matrix are never copied by hand (plan §7). `types.ts` has no imports; `permissions.ts` imports only `types.ts`, so both are safe for React Native.

Display labels (`src/lib/labels.ts`) are the one deliberate copy: the web labels live in a DOM component file the app cannot import. They are text only; no rule depends on them.

## D3. What the app does in 0.1.0

| Role | Field work in 0.1.0 | Endpoint (existing) |
|---|---|---|
| SHO | Register a vehicle with guided photos (front, rear, chassis, odometer) and the seizure memo scan; duplicate check | `POST /files`, `GET /vehicles/duplicates`, `POST /vehicles` |
| SHO | Add photos or documents to a vehicle | `POST /vehicles/:id/documents` |
| SHO | Record notice service with acknowledgement or affixture photo | `POST /vehicles/:id/notices/:seq/service` |
| SHO | Record the TGPAU result with the scanned result | `POST /vehicles/:id/tgpau` |
| Auction Inspector | Assigned batches, yard run card by card, inspection card (chassis match, Scrap / Roadworthy, certificate scan) | `GET /rto-batches`, `GET /rto-batches/:id`, `POST …/classify` |
| Any field role | Find a vehicle; status, photos, history; court hold (online only, where the role may) | `GET /vehicles`, `GET /vehicles/:id`, `POST /court-holds` |
| Auction Incharge, Auction Admin, Police Admin | Look-up and court hold only; their field tasks need new endpoints (REVIEW §3) | — |
| Super Admin | Refused at sign-in on the phone (plan §2). The server does not enforce this yet | — |

Which buttons appear on a vehicle comes from the server's `actions` object (`CaseActions`), not from rules in the app (fixed item 3).

## D4. Outbox and safe retries without idempotency keys

The plan wants `Idempotency-Key` on the server first. Without it, the app makes a retry safe on its own:

1. Each file is uploaded once; its `fileId` is saved before the action is sent, so a retry does not upload it again.
2. Before sending an action, the item is marked `posted`. A definite answer from the server (any 4xx/5xx with a body) clears the mark.
3. If an item is still marked `posted` (the request left but the answer was lost), the app first asks the server whether it took effect: duplicate check by chassis for a registration, the vehicle's documents / notices / TGPAU records, or the batch row for a classification. Only if not does it send again.
4. A registration sent twice is also refused by the server as `409 DUPLICATE`, so a lost answer cannot create two cases.

Status per item: **Waiting** (offline, server error, expired session), **Sending**, **Accepted** (with the server's result, e.g. the collection number), **Needs attention** (the server refused it; its reason is shown, with Try again and Discard). The app never overwrites to resolve a conflict.

Local copies of photos are deleted only after the server accepts the action. Sign-out is blocked while the Outbox has unsent items. Items belong to the user who made them and are sent only in that user's session.

Gap: an uploaded file whose action is later discarded stays as an unattached file on the server. The server already refuses to attach a file twice or by another user.

## D5. Session and lock

- The existing 8 h token from `POST /auth/login` is used. It is kept in SecureStore, never in plain storage.
- Every cold start and every return after 2 minutes in the background asks for the fingerprint, face or phone PIN. A phone with no screen lock is allowed for the pilot and warned on the Me tab.
- A 401 ends the session; the Outbox is kept and resumes after the same user signs in again.
- The temporary-password change is enforced before any other screen.
- Rotating refresh tokens, device enrolment and remote wipe need the server work in REVIEW §3 (M1).

## D6. Evidence handling on the phone

- Photos are taken in the app only. The app has no gallery permission; `READ_MEDIA_*`, storage and `RECORD_AUDIO` are removed from the manifest.
- Files live in the app's private folder, excluded from cloud backup (`allowBackup=false`).
- Each capture records device time, SHA-256, GPS and accuracy when available, and whether Android reports a mock location. These stay in the Outbox record on the phone: the server has no `media_capture` table yet, and the server strips EXIF (`stripJpegMetadata`), so they are not sent. REVIEW §3 item 5.
- Release builds block screenshots and screen recording (`FLAG_SECURE`) only while a screen with owner details or evidence is in focus: vehicle page, register, attach, notice service, TGPAU, inspection card and camera (`useSensitiveScreen`, `src/lib/secure.ts`). Task lists, search, Outbox and Me can be captured, so officers can share a list or report a problem. (0.1.0 blocked the whole app.) A **QA build** (`--qa`) allows every screen, for the manual and testing only.

## D7. Network

- Default server `http://localhost:8080/api`, which on a USB-connected phone reaches the Docker stack through `adb reverse tcp:8080 tcp:8080`. The address can be changed on the sign-in screen.
- Clear-text HTTP is allowed in 0.1.0 so the pilot can reach a LAN server. **Before field use, the server must be on HTTPS and this must be turned off** (`expo-build-properties` → `usesCleartextTraffic: false`). Certificate pinning waits for the production host name.

## D8. Signing and distribution

- Release APKs are signed with a department key kept outside the repository (`~/.svams-field/release.jks`, properties file next to it). The config plugin `plugins/withReleaseSigning.js` reads the path from `SVAMS_SIGNING_PROPS` at build time. **Back the keystore up**: an APK signed with a different key cannot update an installed one.
- APKs are published as GitHub releases (tag `mobile-v<version>`), as the owner asked. See REVIEW §2 R8 on distribution.

## D9. Not in 0.1.0

Telugu, QR scan-to-open, custody movements, video, push and live updates, Incharge and Admin field tasks, plate OCR. Each needs either server work or the department decisions in FEAT_MOBILE §10.

## D10. Build toolchain on Windows

- NDK 28.2 and build-tools 36 are pinned through `plugins/withAndroidToolchain.js` so the build uses what Android Studio already installed, instead of downloading NDK 27.1.
- Native code is built with a copied CMake 3.22.1 whose ninja is 1.13 (`SVAMS_CMAKE_DIR`). The SDK's ninja 1.10 cannot handle the long object paths this repository produces. Moving the repository, `subst` drives and shorter object paths were tried and did not work with Expo and Gradle.
- Only `arm64-v8a` and `armeabi-v7a` are built (field phones), which keeps the APK smaller.

## D11. Camera

- The capture screen asks the camera for its largest picture size. The default on the Galaxy A23 is 1440×1080, too small for chassis numbers. `processPhoto` then scales the long edge to 2048 px (JPEG quality 0.72), so files stay well under the 5 MB upload limit.

## D12. Fixes from device testing (SM-A235F)

- **Document scanner**: ML Kit allowed importing from the gallery. expo-camera has no option for it, so it is patched (`patches/`, built from source). Evidence comes from the camera only, as FEAT_MOBILE §6 requires.
- **Certificate mode**: re-classifying a vehicle that has moved past inspection is refused by the server. A classified vehicle now opens in certificate mode and uses `PUT /rto-batches/:id/vehicles/:caseId/certificate` (new Outbox item kind `certificate`). The full card stays available while the vehicle is at `rto_forwarded`, `scrap` or `roadworthy`.
- **Outbox per officer**: on a shared phone each officer sees and clears only their own items.
- **Desk roles**: Police Admin and the auction roles get a read-only count of their web work (`/vehicles/uv-summary`, `/auction-requests/dashboard`); no new endpoints.
- **Server address**: accepts a bare host such as a Cloudflare quick-tunnel address and checks `/v1/health` before saving.
- **Autofill**: password fields are excluded from Samsung Pass / Google autofill.
- **Not tested on the phone**: the yard run with vehicles still pending (none in the demo data) and the Super Admin refusal (its password is only in `.env`); the code paths were reviewed.
