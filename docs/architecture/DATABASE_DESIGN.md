# DATABASE DESIGN
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Phase 01 Deliverable — Database Design  
**Version:** 1.0  
**Date:** 2026-11-28  
**Migration File:** `server/migrations/0001_initial_schema.sql`

---

## 1. Technology Choices

| Concern | Choice | Rationale |
|---|---|---|
| Database | PostgreSQL 16+ | ACID compliance; JSONB for flexible audit data; array types for notice intervals |
| ORM / query builder | Drizzle ORM | TypeScript-first; migration-based; zero runtime overhead; type-safe queries |
| Backend framework | Node.js + Express + TypeScript | Aligns with existing TS codebase; no additional language required |
| Authentication | JWT (jsonwebtoken) + bcrypt | Stateless tokens; easy to validate in middleware |

---

## 2. Entity Relationship Overview

```
departments ─────────────────────────────────────┐
police_stations ──────────────────────────────────┤
users ─────────────────────── police_stations     │
                                                  │
vehicles ◄──────────────────────────────────────► vehicle_collection_records
                                                          │
                              ┌───────────────────────────┤
                              │                           │
              vehicle_condition_records        tgpau_verifications
                                                          │
                                                       notices
                                                          │
                                              unclaimed_classifications
                                                          │
                                              proclamation_batches
                                             /proclamation_batch_vehicles
                                                          │
                                               ownership_claims
                                                          │
                                                rto_inspections
                                                          │
                                               auction_proposals
                                             /auction_proposal_vehicles
                                                          │
                                                  auction_events
                                                          │
                                                  auction_lots
                                                 /    |    \
                                             bids  results carry_forwards
```

---

## 3. Entity Catalog

### 3.1 Reference / Master Tables

| Table | Key Fields | Purpose |
|---|---|---|
| `departments` | `code`, `name` | Traffic / LawAndOrder / Abandoned department reference |
| `police_stations` | `station_code`, `name`, `district` | Managed police station entities |
| `users` | `employee_id`, `role`, `police_station_id` | System users with role assignments |
| `notice_rules` | `vehicle_type`, `crime_type`, `interval_days[]` | Configurable scheduling rules per vehicle/crime type |
| `system_config` | `key`, `value` | Admin-managed configuration values |

### 3.2 Vehicle Lifecycle Tables (ordered by workflow)

| Table | Lifecycle Phase | Key Fields |
|---|---|---|
| `vehicles` | Permanent identity | `registration_number`, `chassis_number`, `engine_number`, `tr_number` |
| `vehicle_collection_records` | Phase 01 — Collection | `collection_number`, `vehicle_id`, `police_station_id`, `source_department`, `status` |
| `vehicle_condition_records` | Phase 01 — Condition | `overall_condition`, `removable_parts_present`, `condition_photo_urls` |
| `custody_transfers` | Cross-phase | `from_location`, `to_location`, `transfer_date` |
| `tgpau_verifications` | Phase 02 — TGPAU | `verification_result`, `clearance_status`, `clearance_approved_by` |
| `notices` | Phase 03 — Notices | `notice_sequence`, `service_status`, `owner_response_status` |
| `unclaimed_classifications` | Phase 04 — Unclaimed | `classification_date`, `recommended_by`, `status` |
| `proclamation_batches` | Phase 05 — Proclamation | `batch_number`, `proclamation_order_number`, `claim_period_end_date` |
| `proclamation_batch_vehicles` | Phase 05 — Join | `batch_id`, `collection_record_id` |
| `ownership_claims` | Phase 07 — Claims | `claim_type`, `status`, `dcp_approval_reference_number` |
| `court_stays` | Phase 07 exception | `case_number`, `status`, `next_hearing_date` |
| `rto_forwarding_batches` | Phase 08 — RTO | `batch_number`, `forwarded_to` |
| `rto_inspections` | Phase 08 — RTO | `classification`, `certificate_number` |
| `auction_proposals` | Phase 09 — Proposal | `proposal_number`, `status`, `cp_order_number` |
| `auction_proposal_vehicles` | Phase 09 — Join | `proposal_id`, `collection_record_id`, `reserve_price` |
| `auction_events` | Phase 10 — Events | `event_number`, `auction_phase`, `venue` |
| `auction_lots` | Phase 10 — Lots | `lot_number`, `auction_event_id`, `collection_record_id` |
| `auction_lot_results` | Phase 10 — Results | `result`, `final_amount`, `winner_bidder_id` |
| `auction_carry_forwards` | Phase 11 — Carry-forward | `from_auction_event_id`, `to_auction_event_id` |

### 3.3 Supporting Tables

| Table | Purpose |
|---|---|
| `bids` | Individual bid records |
| `auto_bid_configs` | Proxy bidding configuration per bidder per lot |
| `emd_refunds` | EMD refund processing queue |
| `sale_confirmations` | Post-auction payment and default handling |
| `watchlist_items` | Bidder lot watchlist |
| `valuations` | Vehicle valuation records |
| `documents` | File/document records (references object storage) |
| `audit_events` | Immutable audit trail with before/after JSON |
| `notifications` | In-app notifications |
| `refresh_tokens` | JWT refresh token store |

---

## 4. Vehicle Identity Design

A `Vehicle` record is created **once** per physical vehicle and is **never deleted**. It carries permanent identifiers: registration number, chassis number, engine number, TR number.

A `VehicleCollectionRecord` is created when a vehicle is seized/collected. The collection record tracks the entire lifecycle from that collection event through TGPAU, notices, proclamation, claims, RTO, proposal, and auction.

```
Vehicle (permanent)
  │
  └─► VehicleCollectionRecord (lifecycle from one collection event)
        │
        ├─► VehicleConditionRecord
        ├─► TGPAUVerification
        ├─► Notice × 3
        ├─► UnclaimedClassification
        ├─► (via ProclamationBatchVehicle) ProclamationBatch
        ├─► OwnershipClaim(s)
        ├─► RTOInspection
        ├─► (via AuctionProposalVehicle) AuctionProposal
        └─► (via AuctionLot) AuctionEvent × N
```

If the same physical vehicle is re-seized in a future case, a new `VehicleCollectionRecord` is created against the same `Vehicle` record.

---

## 5. Status Lifecycle

### `vehicle_collection_records.status`

```
draft
  → submitted
  → pending_sho_approval
  → sho_approved ──────────────────────────────► sho_rejected
  → pending_tgpau
  → tgpau_cleared
  → notice_in_progress
  → notices_complete
  → unclaimed
  → proclamation_pending
  → proclamation_published
  → claim_period_active
  → claim_period_expired ─────────────────────► claim_accepted (if owner claim approved)
  → rto_pending
  → rto_inspected
  → auction_proposal_pending
  → cp_approved
  → in_auction
  → auctioned_sold | auctioned_unsold
  
Side transitions (can happen at many points):
  → court_stay (from almost any status; unblocked on vacate)
  → returned_to_owner (from claim_accepted or any pre-auction status with DCP approval)
  → scrapped (from rto_inspected when classification = scrap)
```

---

## 6. Key Constraints

| Constraint | Enforced by |
|---|---|
| `chassis_number` unique per vehicle | `UNIQUE` constraint on `vehicles.chassis_number` |
| `engine_number` unique per vehicle | `UNIQUE` constraint on `vehicles.engine_number` |
| Notice sequence 1/2/3 unique per collection record | `UNIQUE(collection_record_id, notice_sequence)` |
| One RTO inspection per collection record | `UNIQUE` on `rto_inspections.collection_record_id` |
| One unclaimed classification per collection record | `UNIQUE` on `unclaimed_classifications.collection_record_id` |
| One sale confirmation per lot | `UNIQUE` on `sale_confirmations.lot_id` |
| Bidder can have only one auto-bid config per lot | `UNIQUE(lot_id, bidder_id)` on `auto_bid_configs` |
| Bidder cannot watchlist same lot twice | `UNIQUE(bidder_id, lot_id)` on `watchlist_items` |
| Vehicle cannot appear twice in one proclamation batch | `UNIQUE(batch_id, collection_record_id)` |
| Vehicle cannot appear twice in one auction proposal | `UNIQUE(proposal_id, collection_record_id)` |

---

## 7. Indexing Strategy

Performance-critical queries indexed:
- Vehicle search by reg/chassis/engine/TR number
- Collection records by station + status (the most common dashboard query)
- Notices by collection record + sequence
- Ownership claims by status (approval queues)
- Bids by lot (live auction)
- Audit events by entity (entity history)
- Notifications by recipient + unread status

---

## 8. JSONB Usage

| Column | Type | Stored Values |
|---|---|---|
| `vehicles.vahan_data` | JSONB | Raw VAHAN API response |
| `vehicle_condition_records.removable_parts_present` | JSONB array | List of part identifiers |
| `vehicle_condition_records.condition_photo_urls` | JSONB array | Object storage URLs |
| `audit_events.before_value` | JSONB | Entity state before change |
| `audit_events.after_value` | JSONB | Entity state after change |
| `notifications.data` | JSONB | Notification-specific payload |

---

**Next Documents:** `WORKFLOW_STATES.md` → `DATA_DICTIONARY.md`
