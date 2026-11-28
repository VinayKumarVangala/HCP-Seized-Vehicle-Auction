# IMPLEMENTATION ROADMAP
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Phase 00 Deliverable — Phased Implementation Plan  
**Assessment Date:** 2026-11-28  
**Based on:** `docs/RECOMMENDED_APPROACH.md` phases, adapted to current prototype state

---

## Guiding Principles

1. **Enhance, do not rebuild.** Preserve the existing React frontend, component library and routing. Add backend alongside.
2. **Phase gates.** Each phase has an acceptance checklist. Do not start the next phase until the current one passes its gate.
3. **Backend-first within each phase.** Implement data model and API before connecting the frontend.
4. **Mock store remains for unimplemented modules.** Feature flags or service-level switches allow real and mock implementations to coexist during development.
5. **No hardcoded legal rules.** Configurable values (notice intervals, claim period, approval hierarchy) go into an admin-managed configuration table, not source code constants.

---

## Phase Dependency Graph

```
Phase 00 (Assessment)
      |
      v
Phase 01 (Domain + DB)
      |
      v
Phase 02 (Vehicle Registry)
      |
      v
Phase 03 (Verification + Notices)
      |
      v
Phase 04 (Unclaimed + Proclamation)
      |
      v
Phase 05 (Ownership Claims)
      |
      v
Phase 06 (RTO Inspection)
      |
      v
Phase 07 (Auction Proposal + CP Approval)
      |
      v
Phase 08 (Auction Execution + Carry-Forward)

Phase 09 (Reporting)        --- can begin after Phase 03 for early reports
Phase 10 (Dashboard)        --- can begin after Phase 03 for real-time queues
Phase 11 (Security)         --- implemented incrementally across all phases; hardened in final pass
Phase 12 (QA)               --- continuous; full pass after Phase 08
Phase 13 (Deployment)       --- after QA and UAT
```

---

## Phase 00 — Prototype Assessment *(now complete)*

**Status:** In Progress → Completion criteria below  
**Deliverables:**
- [x] `docs/analysis/PROTOTYPE_ASSESSMENT.md`
- [x] `docs/analysis/REQUIREMENTS_GAP_MATRIX.md`
- [x] `docs/analysis/TECHNICAL_DEBT.md`
- [x] `docs/analysis/IMPLEMENTATION_ROADMAP.md`
- [x] `docs/architecture/EXISTING_ARCHITECTURE.md`
- [ ] `docs/IMPLEMENTATION_PROGRESS.md` (phase tracker)

**Acceptance gate:** All assessment documents reviewed and approved. No major architectural changes made.

---

## Phase 01 — Domain Architecture and Database Design

**Dependency:** Phase 00 approval  
**Estimated scope:** Large (foundation for all subsequent phases)

### Key deliverables
- Select backend technology: Node.js + Express + TypeScript (aligns with existing TS stack)
- Select database: PostgreSQL 16+
- Select ORM/query builder: Drizzle ORM (type-safe, migration-based, works with existing TS setup)
- Design all 14 core entities from `RECOMMENDED_APPROACH.md` §4
- Write migration files for all entities
- Create `docs/architecture/DATABASE_DESIGN.md` with ER diagram
- Create `docs/architecture/WORKFLOW_STATES.md` with per-domain status diagrams
- Create `docs/architecture/DATA_DICTIONARY.md`

### Key entity decisions
- `Vehicle` = permanent identity (never deleted; never duplicated across auction phases)
- `VehicleCollectionRecord` = replaces current `Seizure` for the initial custody event
- `Notice` extended with `noticeSequence`, `serviceDate`, `ownerResponseStatus`
- All status types split into domain-specific enums
- `AuditEvent` records before/after JSON for every significant state change

### Acceptance gate
ER diagram reviewed. All 14 entities defined. Vehicle identity is permanent. Migration files run successfully on a fresh PostgreSQL instance.

---

## Phase 02 — Core Vehicle Registry and Department Management

**Dependency:** Phase 01  
**Estimated scope:** Medium

### Key deliverables
- Backend: `departments` table (Traffic, Law & Order, Abandoned); CRUD API
- Backend: `police_stations` table with station code; CRUD API
- Backend: `vehicles` API — create, read, search (reg number, chassis, engine, TR), duplicate detection
- Backend: `vehicle_collection_records` API (what `Seizure` currently handles)
- Backend: `custody_transfers` API
- Frontend: Extend PSNewSeizure form with source department, TR number, custody location, police station dropdown (data-driven)
- Frontend: Extend vehicle list with chassis/engine/TR number search
- Frontend: Vehicle detail — real data from backend for all existing tabs

### Acceptance gate
Vehicle registration end-to-end with real database. Duplicate detection works. Station/department dropdowns populated from database.

---

## Phase 03 — TGPAU Verification and Three-Notice Workflow

**Dependency:** Phase 02  
**Estimated scope:** Medium

### Key deliverables
- Backend: `tgpau_verifications` API — create, update result, record clearance
- Backend: `notices` updated — `noticeSequence`, `serviceDate`, `ownerResponseStatus`
- Backend: Notice scheduling service — calculates due dates from configurable `NoticeRule` intervals
- Backend: Eligibility service (preliminary version) — checks verification + notice conditions
- Frontend: TGPAU verification tab in vehicle detail — record search, result, clearance
- Frontend: Notice tracking — per-notice sequence view with service confirmation and owner response recording
- Frontend: Notice scheduling display — show calculated due dates

### Acceptance gate
Verification history saved to DB. Each notice is a separate record with correct sequence. Scheduling service computes correct due dates. Owner response blocks automatic eligibility.

---

## Phase 04 — Unclaimed Register and Proclamation Management

**Dependency:** Phase 03  
**Estimated scope:** Medium–Large

### Key deliverables
- Backend: `unclaimed_classifications` API
- Backend: `proclamation_batches` API + `proclamation_batch_vehicles` join table
- Backend: Proclamation batch creation validates per-vehicle eligibility
- Backend: Claim period calculation — configurable 180-day window from publication date
- Frontend: New screen — Unclaimed Register (vehicles that have passed Phase 02 + 03 requirements)
- Frontend: New screen — Proclamation Management (batch creation, CP submission, order recording, publication tracking)
- Frontend: Claim period display on vehicle detail

### Acceptance gate
Proclamation batch creation validates all vehicle eligibility conditions. No vehicle in two active proclamations. Claim period deadline calculated correctly per batch.

---

## Phase 05 — Ownership Claim Management

**Dependency:** Phase 04  
**Estimated scope:** Large

### Key deliverables
- Backend: `ownership_claims` API — full claim lifecycle
- Backend: Committee forwarding and decision workflow
- Backend: DCP approval step
- Backend: Return authorization and handover recording
- Backend: Multiple claimants and dispute handling
- Frontend: New screens — Claim Register, Claim Detail, Committee Review, DCP Approval Queue, Return Processing
- Frontend: Extend vehicle detail — Ownership Claims tab with full history
- Frontend: Vehicle hold mechanism for exceptional claims

### New roles introduced
- `CommitteeMember` — can record committee decisions
- `DCP` — can approve/reject ownership claims

### Acceptance gate
Full claim lifecycle from registration to handover works. Multiple claimants supported. DCP approval required before return authorization. Post-auction-scheduling claims trigger vehicle hold.

---

## Phase 06 — RTO Inspection and Classification

**Dependency:** Phase 05  
**Estimated scope:** Medium

### Key deliverables
- Backend: `rto_forwarding_batches` API
- Backend: `rto_inspections` API — record date, inspector, findings, classification, certificate
- Backend: Classification validation — scrap vehicles cannot enter auction proposals
- Frontend: New screen — RTO Forwarding (create batch, select eligible vehicles)
- Frontend: New screen — Inspection Register (record results per vehicle)
- Frontend: Extend vehicle detail — RTO Inspection tab

### New role introduced
- `RTOInspector` — can record inspection results and classification

### Acceptance gate
Scrap vehicles are blocked from auction proposals at API level. Roadworthy certificate is required before auction eligibility passes. Forwarding batches traceable to individual vehicles.

---

## Phase 07 — Auction Proposal and CP Approval

**Dependency:** Phase 06  
**Estimated scope:** Medium

### Key deliverables
- Backend: `auction_proposals` API + `auction_proposal_vehicles` join table
- Backend: CP submission and approval workflow
- Backend: `canProceedToAuction(vehicleId)` service — validates all 7 preconditions
- Frontend: New screen — Auction Proposal Management (create proposal, CP submission, approval recording)
- Frontend: Extend AUC Eligible Vehicles — replace direct lot creation with proposal workflow

### Acceptance gate
No vehicle added to an auction lot without passing `canProceedToAuction()`. Proposal statuses (Pending/Approved/Rejected/ReturnedForCorrection) are enforced. Only vehicles from approved proposals enter auction events.

---

## Phase 08 — Auction Execution and Carry-Forward

**Dependency:** Phase 07  
**Estimated scope:** Medium

### Key deliverables
- Backend: `auction_events` entity (separating event from individual lots)
- Backend: `auction_phase` tracking on auction events
- Backend: `auction_lot_results` — Sold/Unsold/Withdrawn/OnHold per vehicle
- Backend: `auction_carry_forwards` — preserve previous auction history
- Backend: Handover record after payment completion
- Frontend: Auction events list + per-event vehicle list
- Frontend: Carry-forward screen — select unsold vehicles for next phase
- Frontend: Extend vehicle detail — Auction History tab showing all phases

### Acceptance gate
Same Vehicle ID appears in multiple auction events without duplication. Previous auction history visible in vehicle detail. Sold vehicles cannot be carried forward. Payment and handover required before vehicle closure.

---

## Phase 09 — Centralized Reporting and Export

**Dependency:** Phases 03+ (can begin partial reporting earlier)  
**Estimated scope:** Large

### Key deliverables
- Backend: Reporting service with 18 predefined report categories
- Backend: Dynamic filter + column selection
- Backend: PDF generation (Puppeteer or pdfmake)
- Backend: XLSX generation (ExcelJS)
- Backend: CSV generation (existing pattern)
- Backend: Export audit log
- Frontend: New screen — Report Catalogue
- Frontend: New screen — Dynamic Export Builder

### Acceptance gate
All 18 report categories produce correct data. PDF, XLSX and CSV exports match in-app preview. Unauthorized columns not exposed. Export history traceable.

---

## Phase 10 — Operational Dashboard

**Dependency:** Phases 03+ (each module's pending queues become available incrementally)  
**Estimated scope:** Medium

### Key deliverables
- Real-data KPI cards (replace mock calculations)
- Pending action queues per role
- Deadline monitoring widgets (notice due, claim period expiring, inspection pending)
- Each KPI navigates to filtered vehicle register
- Role-specific dashboard for all 10 roles

### Acceptance gate
All dashboard numbers match database counts. Pending queues are actionable. No hardcoded statistics.

---

## Phase 11 — RBAC and Security Hardening

**Dependency:** Runs incrementally across all phases; full pass after Phase 08  
**Estimated scope:** Large

### Key deliverables
- JWT authentication with bcrypt
- Backend authorization middleware for every route
- Station-scoped query filters (PS officer sees only their station's vehicles)
- Maker-checker workflow for approvals
- HTTPS configuration
- Input validation (Zod schemas on all API routes)
- Secure file download endpoints
- Sensitive data encryption
- Audit logging of all state transitions with before/after values

### Acceptance gate
All routes require authentication. Unauthorized access returns 403 at API level. Station-scope isolation verified by test. Audit log captures all significant actions.

---

## Phase 12 — Testing and Quality Assurance

**Dependency:** All implemented modules  
**Estimated scope:** Large (ongoing)

### Key deliverables
- Vitest unit tests for all services and utilities
- API integration tests (Supertest) for all routes
- Workflow E2E tests (Playwright): Scenarios A–E from `RECOMMENDED_APPROACH.md` §15
- Negative tests: skip notice, bypass approval, duplicate vehicle, scrap in roadworthy lot
- Regression test suite
- UAT checklist for departmental representatives

### Acceptance gate
All 5 lifecycle scenarios pass E2E tests. Negative tests confirm invalid transitions are blocked. No regression in existing functionality.

---

## Phase 13 — Production Readiness and Deployment

**Dependency:** Phase 12 and UAT  
**Estimated scope:** Medium

### Key deliverables
- Environment separation (dev/staging/production)
- Versiond database migrations with rollback
- Application monitoring (error rates, auth failures, background job health)
- Automated database backups
- Deployment guide
- Operational runbook

### Acceptance gate
Deployment is repeatable from clean environment. Database recovery tested. Monitoring confirms no silent failures.

---

## Open Questions Requiring Departmental Confirmation

The following must be confirmed before the corresponding business rules are hardcoded:

1. Does the three-notice interval (7 days) run from notice **issuance** date or confirmed **service** date?
2. Does the six-month claim period begin from proclamation **order** date, **publication** date or another event?
3. Are all vehicle categories (Traffic, L&O, Abandoned) subject to the same three-notice procedure?
4. What is the exact committee composition and quorum requirement for ownership claim decisions?
5. What is the DCP's scope of authority vs. the committee's?
6. What are the reserve price determination rules and minimum bid increment for auction?
7. What is the payment deadline after a successful bid?
8. Under what conditions can an unsold vehicle be carried to a subsequent auction (is there a maximum number of phases)?
9. What constitutes authorized scrap disposal — which facilities and certifications are accepted?
10. What data-retention policy applies to closed vehicle records?

These are recorded as open questions in `docs/analysis/REQUIREMENTS_GAP_MATRIX.md` and will be tracked separately.

---

**End of Implementation Roadmap**
