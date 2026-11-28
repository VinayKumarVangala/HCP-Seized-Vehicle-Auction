# TECHNICAL DEBT
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Phase 00 Deliverable — Technical Debt Register  
**Assessment Date:** 2026-11-28

---

## 1. Architecture-Level Debt (Must Resolve Before Production)

### TD-001 — No Backend / No Database
**Severity:** Critical  
**Description:** The entire application runs as a frontend-only React SPA. All data is in-memory in `mockStore.ts` and is lost on page reload. No data ever leaves the browser.  
**Impact:** Every departmental feature beyond basic UI rendering depends on a persistent data store and a server-side API.  
**Resolution:** Introduce a Node.js backend (Express or Fastify) with PostgreSQL and a migration tool (Drizzle ORM or Prisma). Wire `src/api/service.ts` to real HTTP endpoints rather than the mock store.

### TD-002 — No Server-Side Authentication
**Severity:** Critical  
**Description:** Login is simulated by matching an employeeId string against a mock users array. There is no password hashing, no token issuance and no session management. Any user who knows another user's employee ID format can impersonate them by directly manipulating the mock store.  
**Impact:** No approval or authorization workflow has any real security boundary.  
**Resolution:** Implement JWT-based authentication with bcrypt password hashing. Issue tokens on login; validate on every API request.

### TD-003 — No Server-Side Authorization
**Severity:** Critical  
**Description:** RBAC is enforced only by the React `RouteGuard` component and `hasPermission()` helper. There is no middleware that validates role or station scope on data-level operations.  
**Impact:** Any API-connected attacker can read or modify any record. Approval workflows (SHO, DCP, CP) can be bypassed by direct API calls.  
**Resolution:** Implement authorization middleware. Each API route declares required permission; middleware validates the token's role and station scope against the declared permission.

### TD-004 — Mock Data Hardcoded with Realistic Structure
**Severity:** High  
**Description:** `mockStore.ts` contains approximately 20+ pre-seeded seizures, vehicles, lots and bids with specific IDs. Some screens and tests implicitly depend on these IDs existing.  
**Impact:** Replacing the mock with a real database requires careful migration mapping. Any screen relying on hardcoded IDs (e.g. navigating to a known vehicle ID) will break.  
**Resolution:** Remove hardcoded ID dependencies in screen logic. Replace with dynamic loading patterns that work against any data set.

### TD-005 — No File Storage
**Severity:** High  
**Description:** Document "uploads" generate fake URLs (`/mock/documents/...`) without storing any file. Download links reference non-existent files.  
**Impact:** Every document workflow (seizure memo, notice acknowledgement, RTO certificate, etc.) is non-functional.  
**Resolution:** Integrate a file storage backend (local filesystem for dev; S3-compatible object store for production). Implement controlled download endpoints with authorization.

---

## 2. Domain Model Debt

### TD-010 — Seizure and Vehicle Conflation
**Severity:** High  
**Description:** In practice, `Seizure` acts as the primary vehicle lifecycle record. The `Vehicle` entity exists but many screens operate directly on `Seizure` and treat it as the vehicle identity. The Case Study requires a permanent `Vehicle` entity that persists independently through all phases.  
**Resolution:** Migrate screens to use `Vehicle` as the permanent identity and `Seizure` as the initial collection event. Rename `Seizure` to `VehicleCollectionRecord` or `SeizureRecord` to clarify its role.

### TD-011 — `SeizureStatus` Overloaded
**Severity:** High  
**Description:** `SeizureStatus` has 11 values covering registration, approval, legal, auction eligibility and disposal. These conflate separate workflow domains.  
**Current values:** `draft | submitted | pending_approval | approved | rejected | legal_review | legally_cleared | court_stay | eligible | auctioned | sold`  
**Resolution:** Split into domain-specific status types: `RegistrationStatus`, `VerificationStatus`, `EligibilityStatus`, `AuctionStatus`. The vehicle's overall lifecycle status becomes a derived/computed value.

### TD-012 — Notice Not Properly Sequenced
**Severity:** High  
**Description:** The `Notice` entity has `noticeType: "registered_post" | "speed_post" | "newspaper"` which is the delivery method, not the notice sequence (1st/2nd/3rd). There is no `noticeSequence` field.  
**Resolution:** Add `noticeSequence: 1 | 2 | 3` to the Notice entity. Rename `noticeType` to `deliveryMethod` for clarity.

### TD-013 — Document Entity Missing Critical Fields
**Severity:** High  
**Description:** `Document` has `entityType: "seizure" | "lot" | "valuation" | "clearance"` which does not cover notices, proclamations, claims, RTO certificates or auction proceedings.  
**Resolution:** Expand `entityType` and add `documentCategory` (seizure_memo, notice_copy, acknowledgement, proclamation_order, press_note, ownership_document, committee_proceeding, dcp_approval, rto_certificate, auction_catalogue, etc.).

### TD-014 — No Custody Tracking
**Severity:** Medium  
**Description:** When a vehicle moves from police station to RTO to auction venue, there is no record of the physical custody chain. The Case Study requires this explicitly.  
**Resolution:** Add `CustodyTransfer` entity.

---

## 3. Business Rule Gaps

### TD-020 — No Eligibility Gate Before Auction
**Severity:** Critical  
**Description:** The `/auc-eligible` screen shows vehicles in `eligible` status and allows adding them directly to an auction lot without any server-side validation. The Case Study requires that TGPAU verification, all three notices, unclaimed classification, proclamation batch, claim period expiry, RTO roadworthy classification and CP auction approval must all be satisfied before auction inclusion.  
**Resolution:** Implement a backend `canProceedToAuction(vehicleId)` service with explicit checks for all pre-conditions.

### TD-021 — No Proclamation before Auction
**Severity:** Critical  
**Description:** There is no proclamation batch, no CP submission, no six-month claim period in the current flow. Vehicles can be auctioned immediately after SHO approval.  
**Resolution:** Enforce proclamation → claim period → RTO → CP approval as mandatory gates before auction inclusion.

### TD-022 — No Auction Carry-Forward
**Severity:** High  
**Description:** When an auction closes, unsold vehicles have no mechanism to be carried to a next auction phase while preserving their history.  
**Resolution:** Implement `AuctionCarryForward` entity and a carry-forward workflow on the AuctionCell role dashboard.

### TD-023 — Claim Period Not Enforced
**Severity:** High  
**Description:** `claimPeriodEndDate` exists on `Seizure` but is never checked against the current date to block or allow auction progression.  
**Resolution:** Eligibility service checks claim period status. Backend job monitors for expiry.

---

## 4. Code Quality Debt

### TD-030 — `any` Escapes in Mock Store
**Severity:** Low  
**Description:** Some operations in `mockStore.ts` use type assertions and implicit `any` casts that would be flagged under strict TypeScript with the full type system.  
**Resolution:** Clean up types as new entities are added. Acceptable to defer until backend replaces mock store.

### TD-031 — Frontend Business Rules
**Severity:** High  
**Description:** Several business rules (e.g., SHO approval changes status, eligibility flag, lot creation validation) are implemented in React component event handlers. These should live in a backend service.  
**Resolution:** Migrate business rules to API layer as each module is developed.

### TD-032 — No Test Coverage
**Severity:** High  
**Description:** Zero test files in the repository. No unit tests, no integration tests, no E2E tests.  
**Resolution:** Introduce Vitest for unit/integration tests and Playwright for E2E as part of Phase 12.

---

## 5. Security Debt

### TD-040 — Hardcoded Credentials in Mock Store
**Severity:** High  
**Description:** Mock user passwords are plain strings in source code (`mockStore.ts`). Even though mock-only, this establishes a bad pattern.  
**Resolution:** Remove hardcoded credentials when moving to real auth.

### TD-041 — No HTTPS in Development Config
**Severity:** Low  
**Description:** Dev server runs on plain HTTP. For departmental data, even dev environments should simulate HTTPS behavior.  
**Resolution:** Configure Vite HTTPS for local dev; enforce HTTPS in staging and production.

### TD-042 — CSP Not Configured
**Severity:** Medium  
**Description:** No Content Security Policy headers are set.  
**Resolution:** Configure CSP via backend middleware or server headers on deployment.

---

## Debt Priority Summary

| ID | Category | Severity | Phase to Resolve |
|---|---|---|---|
| TD-001 | Architecture | Critical | Phase 01 (backend foundation) |
| TD-002 | Architecture | Critical | Phase 11 (security) |
| TD-003 | Architecture | Critical | Phase 11 (security) |
| TD-004 | Architecture | High | Phase 02 (registry) |
| TD-005 | Architecture | High | Phase 02 (registry) |
| TD-010 | Domain Model | High | Phase 01 (domain design) |
| TD-011 | Domain Model | High | Phase 01 (domain design) |
| TD-012 | Domain Model | High | Phase 03 (notices) |
| TD-013 | Domain Model | High | Phase 02 (registry) |
| TD-014 | Domain Model | Medium | Phase 02 (registry) |
| TD-020 | Business Rules | Critical | Phase 07 (auction proposal) |
| TD-021 | Business Rules | Critical | Phase 04–07 (proclamation → auction) |
| TD-022 | Business Rules | High | Phase 08 (auction execution) |
| TD-023 | Business Rules | High | Phase 04–06 (claim period) |
| TD-030 | Code Quality | Low | Phase 01 |
| TD-031 | Code Quality | High | Spans all phases |
| TD-032 | Code Quality | High | Phase 12 (QA) |
| TD-040 | Security | High | Phase 11 |
| TD-041 | Security | Low | Phase 13 (deployment) |
| TD-042 | Security | Medium | Phase 13 (deployment) |

---

**End of Technical Debt Register**
