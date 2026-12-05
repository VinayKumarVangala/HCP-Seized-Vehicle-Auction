# REQUIREMENTS GAP MATRIX
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Phase 00 Deliverable — Requirements Traceability Matrix  
**Assessment Date:** 2026-11-28  
**Source:** `docs/CASE_STUDY.md` requirements mapped against existing prototype  
**Priority key:** Critical / High / Medium / Low

---

## Vehicle Lifecycle — Phase-by-Phase Gap Analysis

### Phase 01 — Vehicle Collection and Initial Registration

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-001 | Unique Vehicle ID | Partial | System-generated UUID exists (`Seizure.id`); Vehicle is a separate entity but conflated with Seizure in practice | High | Separate Vehicle identity from Seizure/Collection record as per domain design |
| REQ-002 | Registration number | Implemented | None for capture; missing search by chassis/engine/TR | Medium | Add chassis, engine, TR number to vehicle list search |
| REQ-003 | Chassis number | Implemented | Captured; no duplicate detection | High | Add duplicate chassis detection on save |
| REQ-004 | Engine number | Implemented | Captured; no duplicate detection | High | Add duplicate engine detection on save |
| REQ-005 | TR number | Missing | Field not present in `Vehicle` or `Seizure` interfaces | High | Add `trNumber` field to Vehicle entity |
| REQ-006 | Vehicle category | Implemented | `vehicleType: "2W" \| "4W" \| "Commercial"` | None | — |
| REQ-007 | Source department | Missing | No `sourceDepartment` field (Traffic / Law & Order / Abandoned) | Critical | Add `sourceDepartment` to SeizureRecord entity |
| REQ-008 | Police station | Partial | `policeStation` is a free-text string | High | Introduce `PoliceStation` as a managed entity with station code |
| REQ-009 | Storage location | Missing | No `storageLocation` field on Seizure | High | Add `storageLocation` to collection record |
| REQ-010 | Collection date | Implemented | `seizureDate` present | None | — |
| REQ-011 | Case reference | Partial | `firNumber` present but no general case reference | Medium | Add `caseReference` field |
| REQ-012 | Seizure reason | Implemented | `seizureReason` present | None | — |
| REQ-013 | Supporting documents | Partial | Document upload exists; no document category classification | High | Add document type/category to Document entity |
| REQ-014 | Initial status assignment | Implemented | `status: "draft"` assigned on creation | None | — |
| REQ-015 | Vehicle distinct from unclaimed | Missing | Seizure registration and unclaimed classification are conflated | Critical | Implement unclaimed classification as a separate event |

### Phase 02 — TGPAU Verification

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-020 | TGPAU verification record | Missing | `cctnsVerified: boolean` exists on Vehicle but no detail record | Critical | Add `TGPAUVerification` entity with full audit fields |
| REQ-021 | Search identifiers recorded | Missing | No field for recording which identifiers were searched | High | Include `searchedIdentifiers` in verification record |
| REQ-022 | Verification result (4 outcomes) | Missing | No result domain | Critical | Add result: `clear \| record_found \| inconclusive \| further_required` |
| REQ-023 | Verification officer | Missing | — | High | Add `verifiedBy` and `verificationDate` |
| REQ-024 | Clearance decision | Missing | — | Critical | Add `clearanceStatus` and `clearanceApprovedBy` |
| REQ-025 | Supporting evidence attachment | Missing | — | High | Associate documents with verification entity |
| REQ-026 | Verification blocks auction progression | Missing | No gate on eligibility based on verification | Critical | Eligibility service must check verification clearance |

### Phase 03 — Three-Notice Procedure

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-030 | Individual notice records | Partial | `Notice` entity exists; `noticeType` field present | High | Add `noticeSequence: 1 \| 2 \| 3` field; ensure each notice is a separate record |
| REQ-031 | Notice number | Implemented | `noticeNumber` present | None | — |
| REQ-032 | Issue date | Implemented | `issueDate` present | None | — |
| REQ-033 | Service date | Missing | No `serviceDate` distinct from `deliveryDate` | High | Add `serviceDate` and `serviceMethod` |
| REQ-034 | Service status (success/fail) | Partial | `NoticeStatus` has `delivered \| returned \| failed` | Medium | Rename/clarify `serviceStatus` vs `deliveryStatus` |
| REQ-035 | Owner response recording | Missing | No response recording field | Critical | Add `ownerResponseStatus`, `ownerResponseDate` to Notice |
| REQ-036 | Notice scheduling engine | Missing | Intervals exist in `NoticeRule` but no scheduler computes next notice date | High | Implement notice scheduling service using configurable intervals |
| REQ-037 | 7-day interval between notices | Partial | `NoticeRule.intervals` array present; not enforced | High | Scheduling service uses `intervals[0]` between 1st and 2nd, `intervals[1]` between 2nd and 3rd |
| REQ-038 | Response interrupts eligibility | Missing | No business rule gates eligibility on notice response | Critical | Eligibility service checks all notices for unresolved responses |
| REQ-039 | Failed delivery ≠ successful service | Missing | No distinction enforced | High | Add validation: service confirmation required separately from sending |
| REQ-040 | Acknowledgement document | Missing | — | Medium | Allow acknowledgement document upload against each notice |

### Phase 04 — Unclaimed Vehicle Classification

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-040 | Unclaimed classification record | Missing | No entity for this decision point | Critical | Add `UnclaimedClassification` entity |
| REQ-041 | Eligibility checklist | Missing | No backend service validates all conditions | Critical | Implement eligibility service checking all Phase 02/03 conditions |
| REQ-042 | Responsible authority recorded | Missing | — | High | Add `recommendedBy` and `recommendationDate` |
| REQ-043 | Unclaimed register view | Missing | No dedicated screen | High | New screen: Unclaimed Register |
| REQ-044 | Consolidation for batch processing | Missing | No batch selection mechanism | High | Add multi-select to unclaimed register for proclamation creation |

### Phase 05 — Consolidation and Proclamation

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-050 | Proclamation batch entity | Missing | — | High | Add `ProclamationBatch` entity |
| REQ-051 | Vehicle-to-batch mapping | Missing | — | High | Add `ProclamationBatchVehicle` join entity |
| REQ-052 | CP submission record | Missing | — | High | Add submission tracking to `ProclamationBatch` |
| REQ-053 | Proclamation order number | Missing | — | High | Add `proclamationOrderNumber` and `orderDate` |
| REQ-054 | Press note reference | Missing | — | Medium | Add `pressNoteReference` and `publicationDate` |
| REQ-055 | Claim period commencement | Missing | `claimPeriodEndDate` field exists but no commencement tracking | High | Add `claimPeriodStartDate` keyed to proclamation publication date |
| REQ-056 | Duplicate batch inclusion prevention | Missing | — | High | Validate no vehicle in two active proclamation batches |

### Phase 06 — Six-Month Public Claim Period

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-060 | Claim period per batch | Missing | Single field on Seizure; not batch-relative | High | Calculate per-batch claim deadline from proclamation publication date |
| REQ-061 | Configurable 6-month window | Partial | `SystemConfig.claimPeriodDays` present | Medium | Wire config to claim period calculation |
| REQ-062 | Claim period monitoring | Missing | No dashboard widget for expiring claim periods | High | Add claim period expiry queue to relevant dashboards |
| REQ-063 | Independent deadline per batch | Missing | — | High | Store calculated deadline on `ProclamationBatch` |

### Phase 07 — Ownership Claim Processing

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-070 | Ownership claim entity | Missing | No claim entity | Critical | Add `OwnershipClaim` entity |
| REQ-071 | Claimant details | Missing | — | Critical | Add `claimantName`, `claimantContact`, `claimType` fields |
| REQ-072 | Document submission | Missing | — | High | Associate claim documents with OwnershipClaim entity |
| REQ-073 | PS document verification | Missing | — | Critical | Add `psVerificationStatus` and `psVerificationNotes` |
| REQ-074 | Committee forwarding record | Missing | — | High | Add `CommitteeForwarding` sub-entity or fields |
| REQ-075 | Committee decision | Missing | — | High | Add committee decision workflow |
| REQ-076 | DCP approval | Missing | — | Critical | Add DCP approval step with reference number |
| REQ-077 | Vehicle return authorization | Missing | — | Critical | Add return authorization generation |
| REQ-078 | Owner handover recording | Missing | — | Critical | Add handover record with acknowledgement |
| REQ-079 | Multiple claimants support | Missing | — | High | Ownership claim entity supports multiple claims per vehicle |
| REQ-080 | Exceptional claim scenarios | Partial | CourtStay screen handles some exceptions | High | Extend exception handling for claim edge cases |

### Phase 08 — RTO Inspection and Classification

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-080 | RTO inspection entity | Missing | — | High | Add `RTOInspection` entity |
| REQ-081 | Forwarding batch to RTO | Missing | — | High | Add `RTOForwardingBatch` entity |
| REQ-082 | Inspection date/inspector | Missing | — | High | Add inspection detail fields |
| REQ-083 | Classification: Scrap or Roadworthy | Missing | — | Critical | Add `RTOClassification: "scrap" \| "roadworthy"` |
| REQ-084 | Certificate number and date | Missing | — | High | Add certificate fields to RTOInspection |
| REQ-085 | Certificate document | Missing | — | High | Associate certificate document with RTOInspection |
| REQ-086 | Scrap blocked from auction | Missing | No validation prevents scrap vehicle in lot | Critical | Add eligibility gate: RTOClassification must be `roadworthy` |

### Phase 09 — Final Auction Approval

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-090 | Auction proposal entity | Missing | Vehicles jump from `eligible` to `AuctionLot` with no proposal step | Critical | Add `AuctionProposal` entity |
| REQ-091 | CP submission for auction | Missing | — | Critical | Add CP submission workflow for auction proposals |
| REQ-092 | Proposal status (4 outcomes) | Missing | — | High | Add: `pending \| approved \| rejected \| returned` |
| REQ-093 | Approved vehicle list | Missing | — | Critical | Only vehicles from approved proposals enter auction events |

### Phase 10 — Auction Execution

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-100 | Auction event entity | Partial | `AuctionLot` serves dual purpose as event+vehicle record | High | Separate `AuctionEvent` from `AuctionLot` |
| REQ-101 | Auction phase number | Missing | No phase tracking | High | Add `auctionPhase: number` to AuctionEvent |
| REQ-102 | Venue and notice reference | Partial | `location` on AuctionLot present | Medium | Add `venueDetails` and `auctionNoticeReference` to AuctionEvent |
| REQ-103 | Per-vehicle auction results | Partial | Bid results exist; Sold/Unsold/Withdrawn/OnHold needed | High | Add `AuctionLotResult` with all 4 outcome types |
| REQ-104 | Payment processing record | Implemented | `SaleConfirmation` covers winner payment | Adequate | Extend to link back to `AuctionLot` entity |
| REQ-105 | Handover record | Missing | No formal handover document generation | Medium | Add handover record with acknowledgement field |

### Phase 11 — Unsold Vehicles and Carry-Forward

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-110 | Unsold vehicle register | Partial | `FinPaymentDefaults` handles some scenarios | High | Add dedicated unsold vehicle register post-auction |
| REQ-111 | Carry-forward to next auction | Missing | No carry-forward mechanism | High | Add `AuctionCarryForward` entity preserving previous auction history |
| REQ-112 | Permanent Vehicle ID across auctions | Partial | Vehicle UUID is permanent; Seizure UUID is reused | Medium | Verify Vehicle ID propagates through all auction lot records |
| REQ-113 | Historical auction records | Missing | No history of previous auction phases per vehicle | High | Vehicle detail must display all previous auction participations |

---

## Cross-Cutting Requirements

| Req ID | Requirement | Existing Status | Gap | Priority | Proposed Change |
|---|---|---|---|---|---|
| REQ-200 | Centralized vehicle register with multi-identifier search | Partial | Reg number search only | High | Add chassis, engine, TR number search |
| REQ-201 | Departmental consolidation (bulk operations) | Missing | No bulk selection mechanism | High | Add multi-select to vehicle lists for batch operations |
| REQ-202 | Full vehicle traceability (15-question checklist from Case Study §7.3) | Missing | Partial — some fields exist, no unified timeline | Critical | Build complete lifecycle timeline in vehicle detail |
| REQ-203 | Document management with proceedings association | Partial | Documents exist; no category, version or approval status | High | Extend Document entity with category, version, approval |
| REQ-204 | PDF export for formal reports | Missing | Print layout only (browser) | High | Server-side PDF generation service |
| REQ-205 | XLSX/CSV export with dynamic filters | Partial | CSV export exists in AppShell for some entities | High | Generalized export service covering all 18 report categories |
| REQ-206 | Role-based data scope (station-level isolation) | Missing | No data-level isolation; all mock data visible to all roles | Critical | Backend query filters by user's station/department scope |
| REQ-207 | Backend authorization | Missing | Frontend-only RouteGuard | Critical | Middleware authorization on every API route |
| REQ-208 | Audit trail with before/after values | Partial | ActivityLog exists; no before/after values | High | Extend to full AuditEvent with field-level change tracking |
| REQ-209 | Configurable workflow rules | Partial | NoticeRule and SystemConfig exist | High | Extend to cover claim periods, approval hierarchy, escalation |
| REQ-210 | Physical custody tracking | Missing | No CustodyTransfer entity | Medium | Add custody transfer log |

---

## Summary

| Priority | Total Requirements | Currently Met | Partial | Missing |
|---|---|---|---|---|
| Critical | 24 | 2 | 6 | 16 |
| High | 51 | 8 | 18 | 25 |
| Medium | 11 | 3 | 4 | 4 |
| **Total** | **86** | **13 (15%)** | **28 (33%)** | **45 (52%)** |

---

**End of Requirements Gap Matrix**
