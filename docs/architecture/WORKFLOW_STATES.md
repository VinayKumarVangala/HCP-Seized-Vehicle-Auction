# WORKFLOW STATE DIAGRAMS
## Unclaimed Vehicle Auction Management System — Hyderabad City Police

**Document Type:** Phase 01 Deliverable — Workflow State Diagrams  
**Version:** 1.0  
**Date:** 2026-11-28

---

## 1. Vehicle Collection Record Lifecycle

The `status` field on `vehicle_collection_records` is the primary status that follows the Case Study phases.

```
┌────────┐
│ draft  │  PS creates the collection record
└───┬────┘
    │ PS submits for SHO review
    ▼
┌───────────┐
│ submitted │
└─────┬─────┘
      │ SHO opens for review
      ▼
┌────────────────────┐
│ pending_sho_       │
│    approval        │
└──────┬──────┬──────┘
       │      │ Reject
       │      ▼
       │   ┌──────────────┐
       │   │ sho_rejected │  PS can edit and resubmit → draft
       │   └──────────────┘
       │ Approve
       ▼
┌──────────────┐
│ sho_approved │
└──────┬───────┘
       │ PS initiates TGPAU search
       ▼
┌────────────────┐
│ pending_tgpau  │
└───────┬────────┘
        │ TGPAU clearance granted
        ▼
┌─────────────────┐
│ tgpau_cleared   │
└───────┬─────────┘
        │ 1st notice issued
        ▼
┌──────────────────────┐
│ notice_in_progress   │  notices 1→2→3 tracked separately
└──────────┬───────────┘
           │ All notices served/concluded, no owner response blocking
           ▼
┌──────────────────┐
│ notices_complete │
└──────┬───────────┘
       │ PS/SHO classifies as unclaimed
       ▼
┌──────────────┐
│  unclaimed   │
└──────┬───────┘
       │ Added to a proclamation batch
       ▼
┌────────────────────────┐
│ proclamation_pending   │
└──────────┬─────────────┘
           │ Batch published (press note, order)
           ▼
┌──────────────────────────┐
│ proclamation_published   │
└────────────┬─────────────┘
             │ Claim period starts (automatically on publication date)
             ▼
┌────────────────────────────┐
│ claim_period_active        │  180 days from publication
└──────────────┬─────────────┘
               │  
        ┌──────┴──────────────────┐
        │                         │
        │ Owner claim filed       │ No claim / claim period expires
        ▼                         ▼
┌───────────────┐      ┌──────────────────────┐
│ claim_accepted│      │ claim_period_expired  │
└───────┬───────┘      └──────────┬────────────┘
        │ DCP orders               │ RTO forwarded
        │ vehicle returned         ▼
        ▼              ┌─────────────────┐
┌───────────────┐      │  rto_pending    │
│returned_to_   │      └───────┬─────────┘
│    owner      │              │ Inspection done
└───────────────┘              ▼
                   ┌───────────────────┐
                   │  rto_inspected    │
                   └────────┬──────────┘
                            │                 
                   ┌────────┴──────────────────┐
                   │                           │
                   │ Roadworthy                │ Scrap
                   ▼                           ▼
       ┌──────────────────────────┐    ┌──────────┐
       │ auction_proposal_pending │    │ scrapped │
       └──────────┬───────────────┘    └──────────┘
                  │ CP approves proposal
                  ▼
       ┌──────────────┐
       │ cp_approved  │
       └──────┬───────┘
              │ Added to auction event lot
              ▼
       ┌──────────────┐
       │  in_auction  │
       └──────┬───────┘
              │
       ┌──────┴──────────────────────┐
       │                             │
       │ Sold                        │ Unsold
       ▼                             ▼
┌──────────────┐           ┌────────────────────┐
│auctioned_sold│           │ auctioned_unsold   │──► (carry-forward to next auction event)
└──────────────┘           └────────────────────┘

[Any status] ──► court_stay ──► (original status, unblocked when stay vacated)
```

---

## 2. Notice Workflow

Each `notices` record tracks one notice in the three-notice sequence.

```
Notice 1:
  pending → sent → service_confirmed ─────────────► (advance to notice_sequence=2)
                 └─► service_failed / returned_undelivered ─► (retry or note)
  
  At any point: owner_response_status can change:
    no_response → owner_responded | claim_filed | dispute_raised
    
  owner_responded / claim_filed → triggers ownership claim workflow
  dispute_raised → escalates to SHO

Notice 2: Same states as Notice 1

Notice 3 (is_final_notice = true):
  Same states; completion → collection_record status moves to notices_complete
  (unless owner_response_status ≠ no_response, which blocks progression)
```

---

## 3. TGPAU Verification Workflow

```
(collection_record status: sho_approved)
      │
      ▼
TGPAUVerification created
  clearance_status = pending
      │
      ▼
  Identifiers searched in TGPAU database
  verification_result set:
    clear | record_found | inconclusive | further_required
      │
      ├─► clear → clearance_status = cleared → collection moves to tgpau_cleared
      │
      ├─► record_found → clearance_status = blocked (requires escalation)
      │
      ├─► inconclusive → clearance_status = escalated → manual review
      │
      └─► further_required → back to verification officer
```

---

## 4. Proclamation Batch Lifecycle

```
draft
  │ Vehicles added, eligibility validated per vehicle
  │ Submitted to CP office
  ▼
submitted_to_cp
  │
  ├─► cp_rejected → batch returned (vehicles freed for new batch)
  │
  │ CP approves proclamation order
  ▼
cp_approved
  │ Order issued; press note published
  ▼
published
  │ 180-day claim period begins (or configured days)
  ▼
claim_period_active
  │ 180 days pass
  ▼
claim_period_expired
```

---

## 5. Ownership Claim Lifecycle

```
filed
  │ Documents checked by PS
  ▼
documents_pending ◄──(if incomplete)
  │ Documents complete
  ▼
ps_verified | ps_rejected
  │ (if ps_verified)
  ▼
forwarded_to_committee
  │
  ├─► committee_rejected → claim closed
  │
  │ Committee recommends approval
  ▼
committee_approved
  │ Forwarded to DCP
  ▼
forwarded_to_dcp
  │
  ├─► dcp_rejected → claim closed (or escalate)
  │
  │ DCP issues order
  ▼
dcp_approved
  │ Return authorization generated
  ▼
return_authorized
  │ Vehicle physically handed over
  ▼
vehicle_returned → closed
```

---

## 6. Auction Proposal Lifecycle

```
draft
  │ AuctionCell adds eligible vehicles (all must pass canProceedToAuction())
  │ Submitted to CP
  ▼
submitted_to_cp
  │
  ├─► cp_rejected → proposal closed; vehicles freed
  │
  ├─► returned_for_correction → back to draft
  │
  │ CP issues auction order
  ▼
cp_approved
  │ Auction event created from proposal
  → (auction event created with status draft)
```

---

## 7. Auction Lot Lifecycle

```
draft → published → live ──┬──► sold ──► (sale_confirmation created)
                           │
                           ├──► paused → live
                           │
                           ├──► on_hold (court stay)
                           │
                           ├──► unsold ──► (carry_forward or close)
                           │
                           └──► cancelled
```

---

## 8. `canProceedToAuction()` Pre-condition Checklist

Before a vehicle can be added to an auction proposal, **all 7 conditions** must be true:

| # | Condition | Table to check |
|---|---|---|
| 1 | SHO has approved the collection record | `vehicle_collection_records.status = 'sho_approved'` (or later) |
| 2 | TGPAU verification is cleared | `tgpau_verifications.clearance_status = 'cleared'` |
| 3 | All 3 notices exist and sequence is complete | 3 rows in `notices` for this collection_record_id |
| 4 | No notice has an unresolved owner response | All notices: `owner_response_status = 'no_response'` OR response fully resolved |
| 5 | Unclaimed classification exists | `unclaimed_classifications` row present and `status = 'classified'` |
| 6 | Proclamation claim period has expired | `proclamation_batches.claim_period_end_date < NOW()` |
| 7 | RTO inspection classifies vehicle as roadworthy | `rto_inspections.classification = 'roadworthy'` |

Any failed check blocks the vehicle from entering a proposal, with a specific error code returned.

---

**Next Document:** `DATA_DICTIONARY.md`
