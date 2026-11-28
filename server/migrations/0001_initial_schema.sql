-- =============================================================
-- SVAMS — Initial Schema Migration
-- Phase 01: Domain Architecture and Database Design
-- Generated: 2026-11-28
-- =============================================================

-- -------------------------
-- Custom Types (Enums)
-- -------------------------

CREATE TYPE role_code AS ENUM (
  'PS', 'SHO', 'Legal', 'AuctionCell', 'Finance', 'Admin',
  'Bidder', 'CommitteeMember', 'DCP', 'RTOInspector'
);

CREATE TYPE user_status AS ENUM ('active', 'inactive', 'suspended');

CREATE TYPE vehicle_type AS ENUM ('2W', '4W', 'Commercial');

CREATE TYPE source_department AS ENUM ('Traffic', 'LawAndOrder', 'Abandoned');

CREATE TYPE collection_status AS ENUM (
  'draft', 'submitted', 'pending_sho_approval', 'sho_approved', 'sho_rejected',
  'pending_tgpau', 'tgpau_cleared', 'notice_in_progress', 'notices_complete',
  'unclaimed', 'proclamation_pending', 'proclamation_published',
  'claim_period_active', 'claim_period_expired', 'claim_accepted',
  'rto_pending', 'rto_inspected', 'auction_proposal_pending', 'cp_approved',
  'in_auction', 'auctioned_sold', 'auctioned_unsold',
  'returned_to_owner', 'scrapped', 'court_stay'
);

CREATE TYPE overall_condition AS ENUM ('good', 'fair', 'poor', 'scrap');

CREATE TYPE notice_delivery_method AS ENUM (
  'registered_post', 'speed_post', 'newspaper', 'hand_delivery'
);

CREATE TYPE notice_service_status AS ENUM (
  'pending', 'sent', 'service_confirmed', 'service_failed', 'returned_undelivered'
);

CREATE TYPE owner_response_status AS ENUM (
  'no_response', 'owner_responded', 'claim_filed', 'dispute_raised'
);

CREATE TYPE tgpau_verification_result AS ENUM (
  'clear', 'record_found', 'inconclusive', 'further_required'
);

CREATE TYPE tgpau_clearance_status AS ENUM ('pending', 'cleared', 'blocked', 'escalated');

CREATE TYPE unclaimed_classification_status AS ENUM ('pending', 'classified', 'revoked');

CREATE TYPE proclamation_batch_status AS ENUM (
  'draft', 'submitted_to_cp', 'cp_approved', 'cp_rejected',
  'published', 'claim_period_active', 'claim_period_expired'
);

CREATE TYPE claim_type AS ENUM ('owner', 'legal_heir', 'financier', 'insurance', 'other');

CREATE TYPE claim_status AS ENUM (
  'filed', 'documents_pending', 'ps_verified', 'ps_rejected',
  'forwarded_to_committee', 'committee_approved', 'committee_rejected',
  'forwarded_to_dcp', 'dcp_approved', 'dcp_rejected',
  'return_authorized', 'vehicle_returned', 'closed'
);

CREATE TYPE court_stay_status AS ENUM ('active', 'vacated', 'expired');

CREATE TYPE rto_classification AS ENUM ('roadworthy', 'scrap');

CREATE TYPE rto_inspection_status AS ENUM ('pending', 'inspected', 'certificate_issued');

CREATE TYPE auction_proposal_status AS ENUM (
  'draft', 'submitted_to_cp', 'cp_approved', 'cp_rejected', 'returned_for_correction'
);

CREATE TYPE lot_status AS ENUM (
  'draft', 'published', 'live', 'paused', 'closed', 'sold', 'unsold', 'cancelled', 'on_hold'
);

CREATE TYPE auction_lot_result AS ENUM ('sold', 'unsold', 'withdrawn', 'on_hold');

CREATE TYPE bid_status AS ENUM ('active', 'winning', 'outbid', 'rejected');

CREATE TYPE refund_status AS ENUM (
  'not_eligible', 'eligible', 'initiated', 'completed', 'failed', 'forfeited'
);

CREATE TYPE sale_payment_status AS ENUM ('pending', 'paid', 'overdue', 'defaulted', 'refunded');

CREATE TYPE audit_severity AS ENUM ('info', 'warning', 'error', 'critical');

CREATE TYPE document_entity_type AS ENUM (
  'vehicle', 'collection_record', 'notice', 'tgpau_verification',
  'unclaimed_classification', 'proclamation_batch', 'ownership_claim',
  'rto_inspection', 'auction_proposal', 'auction_event', 'auction_lot',
  'sale_confirmation', 'court_stay', 'valuation'
);

CREATE TYPE document_category AS ENUM (
  'seizure_memo', 'vehicle_rc', 'vehicle_insurance', 'condition_photo',
  'notice_copy', 'notice_acknowledgement', 'tgpau_search_result', 'tgpau_clearance',
  'proclamation_order', 'press_note', 'ownership_document', 'committee_proceeding',
  'dcp_approval_order', 'rto_inspection_report', 'rto_certificate',
  'auction_catalogue', 'sale_deed', 'payment_receipt', 'court_order',
  'valuation_report', 'other'
);

-- -------------------------
-- Core Tables
-- -------------------------

CREATE TABLE departments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE police_stations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_code TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  district     TEXT NOT NULL,
  address      TEXT,
  phone        TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id       TEXT NOT NULL UNIQUE,
  name              TEXT NOT NULL,
  role              role_code NOT NULL,
  police_station_id UUID REFERENCES police_stations(id),
  email             TEXT NOT NULL UNIQUE,
  phone             TEXT NOT NULL,
  password_hash     TEXT NOT NULL,
  status            user_status NOT NULL DEFAULT 'active',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vehicles (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_number  TEXT NOT NULL UNIQUE,
  chassis_number       TEXT NOT NULL UNIQUE,
  engine_number        TEXT NOT NULL UNIQUE,
  tr_number            TEXT,
  vehicle_type         vehicle_type NOT NULL,
  make                 TEXT NOT NULL,
  model                TEXT NOT NULL,
  year                 INTEGER NOT NULL,
  color                TEXT NOT NULL,
  fuel_type            TEXT NOT NULL,
  owner_name           TEXT NOT NULL,
  owner_address        TEXT NOT NULL,
  owner_phone          TEXT,
  rc_number            TEXT,
  rc_expiry            TEXT,
  insurance_number     TEXT,
  insurance_expiry     TEXT,
  fitness_number       TEXT,
  fitness_expiry       TEXT,
  hypothecation        TEXT,
  current_value        NUMERIC(12,2),
  vahan_verified       BOOLEAN NOT NULL DEFAULT FALSE,
  vahan_data           JSONB,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vehicle_collection_records (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_number    TEXT NOT NULL UNIQUE,
  vehicle_id           UUID NOT NULL REFERENCES vehicles(id),
  police_station_id    UUID NOT NULL REFERENCES police_stations(id),
  source_department    source_department NOT NULL,
  collected_by         UUID NOT NULL,
  collected_by_name    TEXT NOT NULL,
  collection_date      TIMESTAMPTZ NOT NULL,
  collection_location  TEXT NOT NULL,
  collection_reason    TEXT NOT NULL,
  fir_number           TEXT,
  fir_date             TEXT,
  case_reference       TEXT,
  storage_location     TEXT NOT NULL,
  status               collection_status NOT NULL DEFAULT 'draft',
  sho_approved_by      UUID,
  sho_approved_by_name TEXT,
  sho_approved_at      TIMESTAMPTZ,
  rejection_reason     TEXT,
  eligible_for_auction BOOLEAN NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE vehicle_condition_records (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id   UUID NOT NULL REFERENCES vehicle_collection_records(id),
  overall_condition      overall_condition NOT NULL,
  removable_parts_present JSONB NOT NULL DEFAULT '[]',
  damage_notes           TEXT NOT NULL DEFAULT '',
  condition_photo_urls   JSONB NOT NULL DEFAULT '[]',
  recorded_by            UUID NOT NULL,
  recorded_at            TIMESTAMPTZ NOT NULL
);

CREATE TABLE custody_transfers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id        UUID NOT NULL REFERENCES vehicles(id),
  from_location     TEXT NOT NULL,
  to_location       TEXT NOT NULL,
  transfer_reason   TEXT NOT NULL,
  transferred_by    UUID NOT NULL,
  transferred_by_name TEXT NOT NULL,
  transfer_date     TIMESTAMPTZ NOT NULL,
  received_by       TEXT,
  received_at       TIMESTAMPTZ,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tgpau_verifications (
  id                            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id          UUID NOT NULL REFERENCES vehicle_collection_records(id),
  searched_registration_number  TEXT,
  searched_chassis_number       TEXT,
  searched_engine_number        TEXT,
  searched_owner_name           TEXT,
  verification_result           tgpau_verification_result,
  result_notes                  TEXT,
  verified_by                   UUID NOT NULL,
  verified_by_name              TEXT NOT NULL,
  verification_date             TIMESTAMPTZ NOT NULL,
  clearance_status              tgpau_clearance_status NOT NULL DEFAULT 'pending',
  clearance_approved_by         UUID,
  clearance_approved_by_name    TEXT,
  clearance_date                TIMESTAMPTZ,
  clearance_notes               TEXT,
  created_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notice_rules (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_type      vehicle_type NOT NULL,
  crime_type        TEXT NOT NULL,
  notices_required  INTEGER NOT NULL DEFAULT 3,
  interval_days     INTEGER[] NOT NULL,
  delivery_methods  notice_delivery_method[] NOT NULL,
  escalation_days   INTEGER NOT NULL DEFAULT 30,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notices (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id     UUID NOT NULL REFERENCES vehicle_collection_records(id),
  notice_sequence          INTEGER NOT NULL CHECK (notice_sequence IN (1, 2, 3)),
  notice_number            TEXT NOT NULL UNIQUE,
  delivery_method          notice_delivery_method NOT NULL,
  issue_date               TIMESTAMPTZ NOT NULL,
  due_date                 TIMESTAMPTZ NOT NULL,
  service_status           notice_service_status NOT NULL DEFAULT 'pending',
  service_date             TIMESTAMPTZ,
  service_confirmed_by     UUID,
  acknowledgment_number    TEXT,
  returned_reason          TEXT,
  delivery_attempts        INTEGER NOT NULL DEFAULT 0,
  owner_response_status    owner_response_status NOT NULL DEFAULT 'no_response',
  owner_response_date      TIMESTAMPTZ,
  owner_response_notes     TEXT,
  is_final_notice          BOOLEAN NOT NULL DEFAULT FALSE,
  created_by               UUID NOT NULL,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(collection_record_id, notice_sequence)
);

CREATE TABLE unclaimed_classifications (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id    UUID NOT NULL UNIQUE REFERENCES vehicle_collection_records(id),
  classification_date     TIMESTAMPTZ NOT NULL,
  recommended_by          UUID NOT NULL,
  recommended_by_name     TEXT NOT NULL,
  eligibility_check_notes TEXT,
  status                  unclaimed_classification_status NOT NULL DEFAULT 'pending',
  revoked_by              UUID,
  revoked_at              TIMESTAMPTZ,
  revocation_reason       TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE proclamation_batches (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_number           TEXT NOT NULL UNIQUE,
  status                 proclamation_batch_status NOT NULL DEFAULT 'draft',
  submitted_to_cp_at     TIMESTAMPTZ,
  submitted_by           UUID,
  cp_approved_at         TIMESTAMPTZ,
  cp_approved_by         TEXT,
  proclamation_order_number TEXT,
  order_date             TIMESTAMPTZ,
  press_note_reference   TEXT,
  publication_date       TIMESTAMPTZ,
  claim_period_start_date TIMESTAMPTZ,
  claim_period_end_date  TIMESTAMPTZ,
  claim_period_days      INTEGER NOT NULL DEFAULT 180,
  notes                  TEXT,
  created_by             UUID NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE proclamation_batch_vehicles (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id             UUID NOT NULL REFERENCES proclamation_batches(id),
  collection_record_id UUID NOT NULL REFERENCES vehicle_collection_records(id),
  added_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  added_by             UUID NOT NULL,
  UNIQUE(batch_id, collection_record_id)
);

CREATE TABLE ownership_claims (
  id                            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  claim_number                  TEXT NOT NULL UNIQUE,
  collection_record_id          UUID NOT NULL REFERENCES vehicle_collection_records(id),
  claim_type                    claim_type NOT NULL,
  claimant_name                 TEXT NOT NULL,
  claimant_address              TEXT NOT NULL,
  claimant_phone                TEXT NOT NULL,
  claimant_id_type              TEXT NOT NULL,
  claimant_id_number            TEXT NOT NULL,
  claim_description             TEXT NOT NULL,
  status                        claim_status NOT NULL DEFAULT 'filed',
  filed_at                      TIMESTAMPTZ NOT NULL,
  filed_by                      UUID NOT NULL,
  ps_verification_status        TEXT,
  ps_verification_notes         TEXT,
  ps_verified_by                UUID,
  ps_verified_at                TIMESTAMPTZ,
  committee_forwarded_at        TIMESTAMPTZ,
  committee_decision            TEXT,
  committee_decision_date       TIMESTAMPTZ,
  committee_decision_by         TEXT,
  committee_notes               TEXT,
  dcp_forwarded_at              TIMESTAMPTZ,
  dcp_approval_status           TEXT,
  dcp_approval_reference_number TEXT,
  dcp_approved_by               TEXT,
  dcp_approved_at               TIMESTAMPTZ,
  dcp_notes                     TEXT,
  return_authorization_number   TEXT,
  return_authorized_at          TIMESTAMPTZ,
  vehicle_handover_date         TIMESTAMPTZ,
  handover_acknowledgment_ref   TEXT,
  created_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE court_stays (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id UUID REFERENCES vehicle_collection_records(id),
  auction_lot_id       UUID,
  court_name           TEXT NOT NULL,
  case_number          TEXT NOT NULL,
  stay_order_date      TIMESTAMPTZ NOT NULL,
  next_hearing_date    TIMESTAMPTZ,
  stay_reason          TEXT NOT NULL,
  status               court_stay_status NOT NULL DEFAULT 'active',
  recorded_by          UUID NOT NULL,
  recorded_at          TIMESTAMPTZ NOT NULL,
  vacated_at           TIMESTAMPTZ,
  vacated_by           UUID,
  vacate_reason        TEXT
);

CREATE TABLE rto_forwarding_batches (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_number      TEXT NOT NULL UNIQUE,
  forwarded_to      TEXT NOT NULL,
  forwarded_at      TIMESTAMPTZ NOT NULL,
  forwarded_by      UUID NOT NULL,
  forwarded_by_name TEXT NOT NULL,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE rto_forwarding_batch_vehicles (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id             UUID NOT NULL REFERENCES rto_forwarding_batches(id),
  collection_record_id UUID NOT NULL REFERENCES vehicle_collection_records(id),
  added_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(batch_id, collection_record_id)
);

CREATE TABLE rto_inspections (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  forwarding_batch_id    UUID REFERENCES rto_forwarding_batches(id),
  collection_record_id   UUID NOT NULL UNIQUE REFERENCES vehicle_collection_records(id),
  inspection_date        TIMESTAMPTZ NOT NULL,
  inspector_name         TEXT NOT NULL,
  inspector_designation  TEXT,
  inspection_findings    TEXT NOT NULL,
  classification         rto_classification NOT NULL,
  certificate_number     TEXT,
  certificate_date       TIMESTAMPTZ,
  status                 rto_inspection_status NOT NULL DEFAULT 'inspected',
  recorded_by            UUID NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auction_proposals (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_number        TEXT NOT NULL UNIQUE,
  status                 auction_proposal_status NOT NULL DEFAULT 'draft',
  proposed_auction_date  TIMESTAMPTZ,
  proposed_venue         TEXT,
  submitted_to_cp_at     TIMESTAMPTZ,
  submitted_by           UUID,
  cp_decision_at         TIMESTAMPTZ,
  cp_decision_by         TEXT,
  cp_order_number        TEXT,
  rejection_reason       TEXT,
  notes                  TEXT,
  created_by             UUID NOT NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auction_proposal_vehicles (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id          UUID NOT NULL REFERENCES auction_proposals(id),
  collection_record_id UUID NOT NULL REFERENCES vehicle_collection_records(id),
  reserve_price        NUMERIC(12,2) NOT NULL,
  added_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  added_by             UUID NOT NULL,
  UNIQUE(proposal_id, collection_record_id)
);

CREATE TABLE auction_events (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_number             TEXT NOT NULL UNIQUE,
  proposal_id              UUID REFERENCES auction_proposals(id),
  auction_phase            INTEGER NOT NULL DEFAULT 1,
  title                    TEXT NOT NULL,
  description              TEXT,
  venue                    TEXT NOT NULL,
  auction_notice_reference TEXT,
  start_date               TIMESTAMPTZ NOT NULL,
  end_date                 TIMESTAMPTZ NOT NULL,
  status                   lot_status NOT NULL DEFAULT 'draft',
  created_by               UUID NOT NULL,
  created_by_name          TEXT NOT NULL,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auction_lots (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_number                 TEXT NOT NULL UNIQUE,
  auction_event_id           UUID NOT NULL REFERENCES auction_events(id),
  collection_record_id       UUID NOT NULL REFERENCES vehicle_collection_records(id),
  reserve_price              NUMERIC(12,2) NOT NULL,
  starting_bid               NUMERIC(12,2) NOT NULL,
  bid_increment              NUMERIC(12,2) NOT NULL,
  current_bid                NUMERIC(12,2),
  current_bidder_id          UUID,
  status                     lot_status NOT NULL DEFAULT 'draft',
  winner_bid_id              UUID,
  auto_extend_minutes        INTEGER NOT NULL DEFAULT 5,
  auto_extend_window_minutes INTEGER NOT NULL DEFAULT 5,
  extension_count            INTEGER NOT NULL DEFAULT 0,
  max_extensions             INTEGER NOT NULL DEFAULT 3,
  hard_close_time            TIMESTAMPTZ,
  court_hold                 BOOLEAN NOT NULL DEFAULT FALSE,
  court_hold_reason          TEXT,
  terms                      TEXT,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at                  TIMESTAMPTZ
);

CREATE TABLE auction_lot_results (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id             UUID NOT NULL UNIQUE REFERENCES auction_lots(id),
  result             auction_lot_result NOT NULL,
  final_amount       NUMERIC(12,2),
  winner_bidder_id   UUID,
  winner_bidder_name TEXT,
  unsold_reason      TEXT,
  recorded_by        UUID NOT NULL,
  recorded_at        TIMESTAMPTZ NOT NULL
);

CREATE TABLE auction_carry_forwards (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id  UUID NOT NULL REFERENCES vehicle_collection_records(id),
  from_auction_event_id UUID NOT NULL REFERENCES auction_events(id),
  to_auction_event_id   UUID REFERENCES auction_events(id),
  carry_forward_reason  TEXT,
  carry_forwarded_by    UUID NOT NULL,
  carry_forwarded_at    TIMESTAMPTZ NOT NULL,
  new_reserve_price     NUMERIC(12,2)
);

CREATE TABLE bids (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id       UUID NOT NULL REFERENCES auction_lots(id),
  bidder_id    UUID NOT NULL,
  bidder_name  TEXT NOT NULL,
  amount       NUMERIC(12,2) NOT NULL,
  status       bid_status NOT NULL DEFAULT 'active',
  is_auto_bid  BOOLEAN NOT NULL DEFAULT FALSE,
  max_bid      NUMERIC(12,2),
  placed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auto_bid_configs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id           UUID NOT NULL REFERENCES auction_lots(id),
  bidder_id        UUID NOT NULL,
  max_amount       NUMERIC(12,2) NOT NULL,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  last_executed_at TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(lot_id, bidder_id)
);

CREATE TABLE emd_refunds (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id         UUID NOT NULL REFERENCES auction_lots(id),
  bidder_id      UUID NOT NULL,
  bidder_name    TEXT NOT NULL,
  emd_amount     NUMERIC(12,2) NOT NULL,
  status         refund_status NOT NULL DEFAULT 'not_eligible',
  eligible_at    TIMESTAMPTZ,
  initiated_at   TIMESTAMPTZ,
  completed_at   TIMESTAMPTZ,
  initiated_by   UUID,
  utr_number     TEXT,
  failure_reason TEXT,
  forfeit_reason TEXT
);

CREATE TABLE sale_confirmations (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id              UUID NOT NULL UNIQUE REFERENCES auction_lots(id),
  winner_bidder_id    UUID NOT NULL,
  winner_bidder_name  TEXT NOT NULL,
  winning_amount      NUMERIC(12,2) NOT NULL,
  payment_deadline    TIMESTAMPTZ NOT NULL,
  payment_status      sale_payment_status NOT NULL DEFAULT 'pending',
  paid_at             TIMESTAMPTZ,
  paid_amount         NUMERIC(12,2),
  utr_number          TEXT,
  defaulted_at        TIMESTAMPTZ,
  default_action      TEXT,
  h2_bidder_id        UUID,
  h2_bidder_name      TEXT,
  h2_amount           NUMERIC(12,2),
  confirmed_at        TIMESTAMPTZ NOT NULL,
  confirmed_by        UUID NOT NULL
);

CREATE TABLE watchlist_items (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bidder_id  UUID NOT NULL,
  lot_id     UUID NOT NULL REFERENCES auction_lots(id),
  added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(bidder_id, lot_id)
);

CREATE TABLE documents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type       document_entity_type NOT NULL,
  entity_id         UUID NOT NULL,
  document_category document_category NOT NULL,
  file_name         TEXT NOT NULL,
  file_key          TEXT NOT NULL,
  file_size         INTEGER NOT NULL,
  mime_type         TEXT NOT NULL,
  version           INTEGER NOT NULL DEFAULT 1,
  uploaded_by       UUID NOT NULL,
  uploaded_by_name  TEXT NOT NULL,
  uploaded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE valuations (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_record_id UUID NOT NULL,
  assessed_value       INTEGER NOT NULL,
  market_value         INTEGER NOT NULL,
  valuer_name          TEXT NOT NULL,
  valuation_date       TIMESTAMPTZ NOT NULL,
  remarks              TEXT NOT NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL,
  user_name   TEXT NOT NULL,
  user_role   TEXT NOT NULL,
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   UUID,
  before_value JSONB,
  after_value  JSONB,
  ip_address  TEXT,
  severity    audit_severity NOT NULL DEFAULT 'info',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_role  TEXT,
  recipient_id    UUID,
  type            TEXT NOT NULL,
  title           TEXT NOT NULL,
  message         TEXT NOT NULL,
  data            JSONB,
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE system_config (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key         TEXT NOT NULL UNIQUE,
  value       TEXT NOT NULL,
  description TEXT,
  updated_by  UUID,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -------------------------
-- Indexes
-- -------------------------

CREATE INDEX idx_vehicles_registration ON vehicles(registration_number);
CREATE INDEX idx_vehicles_chassis ON vehicles(chassis_number);
CREATE INDEX idx_vehicles_engine ON vehicles(engine_number);
CREATE INDEX idx_vehicles_tr ON vehicles(tr_number) WHERE tr_number IS NOT NULL;

CREATE INDEX idx_vcr_vehicle_id ON vehicle_collection_records(vehicle_id);
CREATE INDEX idx_vcr_station_id ON vehicle_collection_records(police_station_id);
CREATE INDEX idx_vcr_status ON vehicle_collection_records(status);
CREATE INDEX idx_vcr_collection_number ON vehicle_collection_records(collection_number);

CREATE INDEX idx_notices_collection_record ON notices(collection_record_id);
CREATE INDEX idx_notices_sequence ON notices(collection_record_id, notice_sequence);

CREATE INDEX idx_tgpau_collection_record ON tgpau_verifications(collection_record_id);

CREATE INDEX idx_proclamation_batch_vehicles_batch ON proclamation_batch_vehicles(batch_id);
CREATE INDEX idx_proclamation_batch_vehicles_record ON proclamation_batch_vehicles(collection_record_id);

CREATE INDEX idx_ownership_claims_collection ON ownership_claims(collection_record_id);
CREATE INDEX idx_ownership_claims_status ON ownership_claims(status);

CREATE INDEX idx_rto_inspections_collection ON rto_inspections(collection_record_id);

CREATE INDEX idx_auction_lots_event ON auction_lots(auction_event_id);
CREATE INDEX idx_auction_lots_collection ON auction_lots(collection_record_id);
CREATE INDEX idx_auction_lots_status ON auction_lots(status);

CREATE INDEX idx_bids_lot ON bids(lot_id);
CREATE INDEX idx_bids_bidder ON bids(bidder_id);

CREATE INDEX idx_audit_events_entity ON audit_events(entity_type, entity_id);
CREATE INDEX idx_audit_events_user ON audit_events(user_id);
CREATE INDEX idx_audit_events_created ON audit_events(created_at DESC);

CREATE INDEX idx_documents_entity ON documents(entity_type, entity_id);

CREATE INDEX idx_notifications_recipient ON notifications(recipient_id) WHERE recipient_id IS NOT NULL;
CREATE INDEX idx_notifications_role ON notifications(recipient_role) WHERE recipient_role IS NOT NULL;
CREATE INDEX idx_notifications_unread ON notifications(recipient_id, created_at DESC) WHERE read_at IS NULL;

-- -------------------------
-- Seed: System Config Defaults
-- -------------------------

INSERT INTO system_config (key, value, description) VALUES
  ('auto_extend_minutes',         '5',   'Minutes added to lot when bid placed in final window'),
  ('auto_extend_window_minutes',  '5',   'Minutes before close that triggers auto-extension'),
  ('max_extensions',              '3',   'Maximum number of auto-extensions per lot'),
  ('emd_refund_window_days',      '7',   'Days after auction close to process EMD refunds'),
  ('sale_payment_deadline_days',  '3',   'Days from lot close for winner to complete payment'),
  ('claim_period_days',           '180', 'Default six-month claim period (configurable per batch)'),
  ('default_bid_increment',       '1000','Default bid increment in INR'),
  ('bid_rate_limit_ms',           '500', 'Minimum milliseconds between bids from same bidder'),
  ('notice_1_to_2_interval_days', '7',   'Days between 1st and 2nd notice'),
  ('notice_2_to_3_interval_days', '7',   'Days between 2nd and 3rd notice');
