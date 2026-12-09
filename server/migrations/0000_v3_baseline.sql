CREATE TYPE "public"."role_code" AS ENUM('SuperAdmin', 'SHO', 'PoliceAdmin', 'RTOInspector', 'AuctionIncharge', 'AuctionAdmin');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'inactive', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."collection_status" AS ENUM('draft', 'submitted', 'pending_sho_approval', 'sho_approved', 'sho_rejected', 'pending_tgpau', 'tgpau_cleared', 'notice_in_progress', 'notices_complete', 'unclaimed', 'proclamation_pending', 'proclamation_published', 'claim_period_active', 'claim_period_expired', 'claim_accepted', 'rto_pending', 'rto_inspected', 'auction_proposal_pending', 'cp_approved', 'in_auction', 'auctioned_sold', 'auctioned_unsold', 'returned_to_owner', 'scrapped', 'court_stay');--> statement-breakpoint
CREATE TYPE "public"."overall_condition" AS ENUM('good', 'fair', 'poor', 'scrap');--> statement-breakpoint
CREATE TYPE "public"."source_department" AS ENUM('Traffic', 'LawAndOrder', 'Abandoned');--> statement-breakpoint
CREATE TYPE "public"."station_wing" AS ENUM('LawAndOrder', 'Traffic');--> statement-breakpoint
CREATE TYPE "public"."vehicle_type" AS ENUM('2W', '3W', 'LMV', 'LGV', 'MMV', 'HMV', 'Farm', 'Construction', 'Special');--> statement-breakpoint
CREATE TYPE "public"."notice_delivery_method" AS ENUM('registered_post', 'speed_post', 'newspaper', 'hand_delivery');--> statement-breakpoint
CREATE TYPE "public"."notice_service_status" AS ENUM('pending', 'sent', 'service_confirmed', 'service_failed', 'returned_undelivered');--> statement-breakpoint
CREATE TYPE "public"."owner_response_status" AS ENUM('no_response', 'owner_responded', 'claim_filed', 'dispute_raised');--> statement-breakpoint
CREATE TYPE "public"."tgpau_clearance_status" AS ENUM('pending', 'cleared', 'blocked', 'escalated');--> statement-breakpoint
CREATE TYPE "public"."tgpau_verification_result" AS ENUM('clear', 'record_found', 'inconclusive', 'further_required');--> statement-breakpoint
CREATE TYPE "public"."proclamation_batch_status" AS ENUM('draft', 'submitted_to_cp', 'cp_approved', 'cp_rejected', 'published', 'claim_period_active', 'claim_period_expired');--> statement-breakpoint
CREATE TYPE "public"."unclaimed_classification_status" AS ENUM('pending', 'classified', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."claim_status" AS ENUM('filed', 'documents_pending', 'ps_verified', 'ps_rejected', 'forwarded_to_committee', 'committee_approved', 'committee_rejected', 'forwarded_to_dcp', 'dcp_approved', 'dcp_rejected', 'return_authorized', 'vehicle_returned', 'closed');--> statement-breakpoint
CREATE TYPE "public"."claim_type" AS ENUM('owner', 'legal_heir', 'financier', 'insurance', 'other');--> statement-breakpoint
CREATE TYPE "public"."court_stay_status" AS ENUM('active', 'vacated', 'expired');--> statement-breakpoint
CREATE TYPE "public"."rto_classification" AS ENUM('roadworthy', 'scrap');--> statement-breakpoint
CREATE TYPE "public"."rto_inspection_status" AS ENUM('pending', 'inspected', 'certificate_issued');--> statement-breakpoint
CREATE TYPE "public"."auction_lot_result" AS ENUM('sold', 'unsold', 'withdrawn', 'on_hold');--> statement-breakpoint
CREATE TYPE "public"."auction_proposal_status" AS ENUM('draft', 'submitted_to_cp', 'cp_approved', 'cp_rejected', 'returned_for_correction');--> statement-breakpoint
CREATE TYPE "public"."bid_status" AS ENUM('active', 'winning', 'outbid', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."lot_status" AS ENUM('draft', 'published', 'live', 'paused', 'closed', 'sold', 'unsold', 'cancelled', 'on_hold');--> statement-breakpoint
CREATE TYPE "public"."refund_status" AS ENUM('not_eligible', 'eligible', 'initiated', 'completed', 'failed', 'forfeited');--> statement-breakpoint
CREATE TYPE "public"."sale_payment_status" AS ENUM('pending', 'paid', 'overdue', 'defaulted', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."document_category" AS ENUM('seizure_memo', 'vehicle_rc', 'vehicle_insurance', 'condition_photo', 'notice_copy', 'notice_acknowledgement', 'tgpau_search_result', 'tgpau_clearance', 'proclamation_order', 'press_note', 'ownership_document', 'committee_proceeding', 'dcp_approval_order', 'rto_inspection_report', 'rto_certificate', 'auction_catalogue', 'sale_deed', 'payment_receipt', 'court_order', 'valuation_report', 'other');--> statement-breakpoint
CREATE TYPE "public"."document_entity_type" AS ENUM('vehicle', 'collection_record', 'notice', 'tgpau_verification', 'unclaimed_classification', 'proclamation_batch', 'ownership_claim', 'rto_inspection', 'auction_proposal', 'auction_event', 'auction_lot', 'sale_confirmation', 'court_stay', 'valuation');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "divisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"zone_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "divisions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ranges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"headed_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ranges_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"range_id" uuid NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "zones_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" text NOT NULL,
	"name" text NOT NULL,
	"role" "role_code" NOT NULL,
	"police_station_id" uuid,
	"zone_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"password_hash" text NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"token_version" integer DEFAULT 0 NOT NULL,
	"failed_login_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"last_login_at" timestamp with time zone,
	"must_change_password" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_employee_id_unique" UNIQUE("employee_id"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "custody_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"from_location" text NOT NULL,
	"to_location" text NOT NULL,
	"transfer_reason" text NOT NULL,
	"transferred_by" uuid NOT NULL,
	"transferred_by_name" text NOT NULL,
	"transfer_date" timestamp with time zone NOT NULL,
	"received_by" text,
	"received_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "departments_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "police_stations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_code" text NOT NULL,
	"name" text NOT NULL,
	"source_name" text,
	"wing" "station_wing" DEFAULT 'LawAndOrder' NOT NULL,
	"division_id" uuid,
	"district" text DEFAULT 'Hyderabad' NOT NULL,
	"address" text,
	"phone" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "police_stations_station_code_unique" UNIQUE("station_code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_collection_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_number" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"police_station_id" uuid NOT NULL,
	"source_department" "source_department" NOT NULL,
	"collected_by" uuid NOT NULL,
	"collected_by_name" text NOT NULL,
	"collection_date" timestamp with time zone NOT NULL,
	"collection_location" text NOT NULL,
	"collection_reason" text NOT NULL,
	"fir_number" text,
	"fir_date" text,
	"case_reference" text,
	"storage_location" text NOT NULL,
	"status" "collection_status" DEFAULT 'draft' NOT NULL,
	"sho_approved_by" uuid,
	"sho_approved_by_name" text,
	"sho_approved_at" timestamp with time zone,
	"rejection_reason" text,
	"eligible_for_auction" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_collection_records_collection_number_unique" UNIQUE("collection_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_condition_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"overall_condition" "overall_condition" NOT NULL,
	"removable_parts_present" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"damage_notes" text DEFAULT '' NOT NULL,
	"condition_photo_urls" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_number" text NOT NULL,
	"chassis_number" text NOT NULL,
	"engine_number" text NOT NULL,
	"tr_number" text,
	"vehicle_type" "vehicle_type" NOT NULL,
	"make" text NOT NULL,
	"model" text NOT NULL,
	"year" integer NOT NULL,
	"color" text NOT NULL,
	"fuel_type" text NOT NULL,
	"owner_name" text NOT NULL,
	"owner_address" text NOT NULL,
	"owner_phone" text,
	"rc_number" text,
	"rc_expiry" text,
	"insurance_number" text,
	"insurance_expiry" text,
	"fitness_number" text,
	"fitness_expiry" text,
	"hypothecation" text,
	"current_value" numeric(12, 2),
	"vehicle_sub_category" text,
	"vahan_verified" boolean DEFAULT false NOT NULL,
	"vahan_data" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicles_registration_number_unique" UNIQUE("registration_number"),
	CONSTRAINT "vehicles_chassis_number_unique" UNIQUE("chassis_number"),
	CONSTRAINT "vehicles_engine_number_unique" UNIQUE("engine_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notice_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_type" "vehicle_type" NOT NULL,
	"crime_type" text NOT NULL,
	"notices_required" integer DEFAULT 3 NOT NULL,
	"interval_days" integer[] NOT NULL,
	"delivery_methods" notice_delivery_method[] NOT NULL,
	"escalation_days" integer DEFAULT 30 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"notice_sequence" integer NOT NULL,
	"notice_number" text NOT NULL,
	"delivery_method" "notice_delivery_method" NOT NULL,
	"issue_date" timestamp with time zone NOT NULL,
	"due_date" timestamp with time zone NOT NULL,
	"service_status" "notice_service_status" DEFAULT 'pending' NOT NULL,
	"service_date" timestamp with time zone,
	"service_confirmed_by" uuid,
	"acknowledgment_number" text,
	"returned_reason" text,
	"delivery_attempts" integer DEFAULT 0 NOT NULL,
	"owner_response_status" "owner_response_status" DEFAULT 'no_response' NOT NULL,
	"owner_response_date" timestamp with time zone,
	"owner_response_notes" text,
	"is_final_notice" boolean DEFAULT false NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notices_notice_number_unique" UNIQUE("notice_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tgpau_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"searched_registration_number" text,
	"searched_chassis_number" text,
	"searched_engine_number" text,
	"searched_owner_name" text,
	"verification_result" "tgpau_verification_result",
	"result_notes" text,
	"verified_by" uuid NOT NULL,
	"verified_by_name" text NOT NULL,
	"verification_date" timestamp with time zone NOT NULL,
	"clearance_status" "tgpau_clearance_status" DEFAULT 'pending' NOT NULL,
	"clearance_approved_by" uuid,
	"clearance_approved_by_name" text,
	"clearance_date" timestamp with time zone,
	"clearance_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "proclamation_batch_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"added_by" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "proclamation_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_number" text NOT NULL,
	"status" "proclamation_batch_status" DEFAULT 'draft' NOT NULL,
	"submitted_to_cp_at" timestamp with time zone,
	"submitted_by" uuid,
	"cp_approved_at" timestamp with time zone,
	"cp_approved_by_name" text,
	"proclamation_order_number" text,
	"order_date" timestamp with time zone,
	"press_note_reference" text,
	"publication_date" timestamp with time zone,
	"claim_period_start_date" timestamp with time zone,
	"claim_period_end_date" timestamp with time zone,
	"claim_period_days" integer DEFAULT 180 NOT NULL,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "proclamation_batches_batch_number_unique" UNIQUE("batch_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "unclaimed_classifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"classification_date" timestamp with time zone NOT NULL,
	"recommended_by" uuid NOT NULL,
	"recommended_by_name" text NOT NULL,
	"eligibility_check_notes" text,
	"status" "unclaimed_classification_status" DEFAULT 'pending' NOT NULL,
	"revoked_by" uuid,
	"revoked_at" timestamp with time zone,
	"revocation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "unclaimed_classifications_collection_record_id_unique" UNIQUE("collection_record_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "court_stays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid,
	"auction_lot_id" uuid,
	"court_name" text NOT NULL,
	"case_number" text NOT NULL,
	"stay_order_date" timestamp with time zone NOT NULL,
	"next_hearing_date" timestamp with time zone,
	"stay_reason" text NOT NULL,
	"status" "court_stay_status" DEFAULT 'active' NOT NULL,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"vacated_at" timestamp with time zone,
	"vacated_by" uuid,
	"vacate_reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ownership_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"claim_number" text NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"claim_type" "claim_type" NOT NULL,
	"claimant_name" text NOT NULL,
	"claimant_address" text NOT NULL,
	"claimant_phone" text NOT NULL,
	"claimant_id_type" text NOT NULL,
	"claimant_id_number" text NOT NULL,
	"claim_description" text NOT NULL,
	"status" "claim_status" DEFAULT 'filed' NOT NULL,
	"filed_at" timestamp with time zone NOT NULL,
	"filed_by" uuid NOT NULL,
	"ps_verification_status" text,
	"ps_verification_notes" text,
	"ps_verified_by" uuid,
	"ps_verified_at" timestamp with time zone,
	"committee_forwarded_at" timestamp with time zone,
	"committee_decision" text,
	"committee_decision_date" timestamp with time zone,
	"committee_decision_by" text,
	"committee_notes" text,
	"dcp_forwarded_at" timestamp with time zone,
	"dcp_approval_status" text,
	"dcp_approval_reference_number" text,
	"dcp_approved_by" text,
	"dcp_approved_at" timestamp with time zone,
	"dcp_notes" text,
	"return_authorization_number" text,
	"return_authorized_at" timestamp with time zone,
	"vehicle_handover_date" timestamp with time zone,
	"handover_acknowledgment_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ownership_claims_claim_number_unique" UNIQUE("claim_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rto_forwarding_batch_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rto_forwarding_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_number" text NOT NULL,
	"forwarded_to" text NOT NULL,
	"forwarded_at" timestamp with time zone NOT NULL,
	"forwarded_by" uuid NOT NULL,
	"forwarded_by_name" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rto_forwarding_batches_batch_number_unique" UNIQUE("batch_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rto_inspections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"forwarding_batch_id" uuid,
	"collection_record_id" uuid NOT NULL,
	"inspection_date" timestamp with time zone NOT NULL,
	"inspector_name" text NOT NULL,
	"inspector_designation" text,
	"inspection_findings" text NOT NULL,
	"classification" "rto_classification" NOT NULL,
	"certificate_number" text,
	"certificate_date" timestamp with time zone,
	"status" "rto_inspection_status" DEFAULT 'inspected' NOT NULL,
	"recorded_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rto_inspections_collection_record_id_unique" UNIQUE("collection_record_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auction_carry_forwards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"from_auction_event_id" uuid NOT NULL,
	"to_auction_event_id" uuid,
	"carry_forward_reason" text,
	"carry_forwarded_by" uuid NOT NULL,
	"carry_forwarded_at" timestamp with time zone NOT NULL,
	"new_reserve_price" numeric(12, 2)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auction_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_number" text NOT NULL,
	"proposal_id" uuid,
	"auction_phase" integer DEFAULT 1 NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"venue" text NOT NULL,
	"auction_notice_reference" text,
	"start_date" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"status" "lot_status" DEFAULT 'draft' NOT NULL,
	"created_by" uuid NOT NULL,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auction_events_event_number_unique" UNIQUE("event_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auction_lot_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"result" "auction_lot_result" NOT NULL,
	"final_amount" numeric(12, 2),
	"winner_bidder_id" uuid,
	"winner_bidder_name" text,
	"unsold_reason" text,
	"recorded_by" uuid NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "auction_lot_results_lot_id_unique" UNIQUE("lot_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auction_lots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_number" text NOT NULL,
	"auction_event_id" uuid NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"reserve_price" numeric(12, 2) NOT NULL,
	"starting_bid" numeric(12, 2) NOT NULL,
	"bid_increment" numeric(12, 2) NOT NULL,
	"current_bid" numeric(12, 2),
	"current_bidder_id" uuid,
	"status" "lot_status" DEFAULT 'draft' NOT NULL,
	"winner_bid_id" uuid,
	"auto_extend_minutes" integer DEFAULT 5 NOT NULL,
	"auto_extend_window_minutes" integer DEFAULT 5 NOT NULL,
	"extension_count" integer DEFAULT 0 NOT NULL,
	"max_extensions" integer DEFAULT 3 NOT NULL,
	"hard_close_time" timestamp with time zone,
	"court_hold" boolean DEFAULT false NOT NULL,
	"court_hold_reason" text,
	"terms" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "auction_lots_lot_number_unique" UNIQUE("lot_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auction_proposal_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"reserve_price" numeric(12, 2) NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"added_by" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auction_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_number" text NOT NULL,
	"status" "auction_proposal_status" DEFAULT 'draft' NOT NULL,
	"proposed_auction_date" timestamp with time zone,
	"proposed_venue" text,
	"submitted_to_cp_at" timestamp with time zone,
	"submitted_by" uuid,
	"cp_decision_at" timestamp with time zone,
	"cp_decision_by" text,
	"cp_order_number" text,
	"rejection_reason" text,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auction_proposals_proposal_number_unique" UNIQUE("proposal_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "auto_bid_configs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"bidder_id" uuid NOT NULL,
	"max_amount" numeric(12, 2) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_executed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "bids" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"bidder_id" uuid NOT NULL,
	"bidder_name" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"status" "bid_status" DEFAULT 'active' NOT NULL,
	"is_auto_bid" boolean DEFAULT false NOT NULL,
	"max_bid" numeric(12, 2),
	"placed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "emd_refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"bidder_id" uuid NOT NULL,
	"bidder_name" text NOT NULL,
	"emd_amount" numeric(12, 2) NOT NULL,
	"status" "refund_status" DEFAULT 'not_eligible' NOT NULL,
	"eligible_at" timestamp with time zone,
	"initiated_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"initiated_by" uuid,
	"utr_number" text,
	"failure_reason" text,
	"forfeit_reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sale_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"winner_bidder_id" uuid NOT NULL,
	"winner_bidder_name" text NOT NULL,
	"winning_amount" numeric(12, 2) NOT NULL,
	"payment_deadline" timestamp with time zone NOT NULL,
	"payment_status" "sale_payment_status" DEFAULT 'pending' NOT NULL,
	"paid_at" timestamp with time zone,
	"paid_amount" numeric(12, 2),
	"utr_number" text,
	"defaulted_at" timestamp with time zone,
	"default_action" text,
	"h2_bidder_id" uuid,
	"h2_bidder_name" text,
	"h2_amount" numeric(12, 2),
	"confirmed_at" timestamp with time zone NOT NULL,
	"confirmed_by" uuid NOT NULL,
	CONSTRAINT "sale_confirmations_lot_id_unique" UNIQUE("lot_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "watchlist_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bidder_id" uuid NOT NULL,
	"lot_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" "document_entity_type" NOT NULL,
	"entity_id" uuid NOT NULL,
	"document_category" "document_category" NOT NULL,
	"file_name" text NOT NULL,
	"file_key" text NOT NULL,
	"file_size" integer NOT NULL,
	"mime_type" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"uploaded_by" uuid NOT NULL,
	"uploaded_by_name" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "valuations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"assessed_value" integer NOT NULL,
	"market_value" integer NOT NULL,
	"valuer_name" text NOT NULL,
	"valuation_date" timestamp with time zone NOT NULL,
	"remarks" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"actor_name" text NOT NULL,
	"actor_role" text NOT NULL,
	"actor_station_id" uuid,
	"actor_zone_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"action" text NOT NULL,
	"summary" text NOT NULL,
	"entity_type" text,
	"entity_id" text,
	"entity_ref" text,
	"before_value" jsonb,
	"after_value" jsonb,
	"import_job_id" uuid,
	"approval_order_id" uuid,
	"ip_address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient_role" text,
	"recipient_id" uuid,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"data" jsonb,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_config" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	"description" text,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "system_config_key_unique" UNIQUE("key")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "divisions" ADD CONSTRAINT "divisions_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "public"."zones"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "zones" ADD CONSTRAINT "zones_range_id_ranges_id_fk" FOREIGN KEY ("range_id") REFERENCES "public"."ranges"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "users" ADD CONSTRAINT "users_police_station_id_police_stations_id_fk" FOREIGN KEY ("police_station_id") REFERENCES "public"."police_stations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "custody_transfers" ADD CONSTRAINT "custody_transfers_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "police_stations" ADD CONSTRAINT "police_stations_division_id_divisions_id_fk" FOREIGN KEY ("division_id") REFERENCES "public"."divisions"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_collection_records" ADD CONSTRAINT "vehicle_collection_records_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_collection_records" ADD CONSTRAINT "vehicle_collection_records_police_station_id_police_stations_id_fk" FOREIGN KEY ("police_station_id") REFERENCES "public"."police_stations"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_condition_records" ADD CONSTRAINT "vehicle_condition_records_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notices" ADD CONSTRAINT "notices_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tgpau_verifications" ADD CONSTRAINT "tgpau_verifications_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "proclamation_batch_vehicles" ADD CONSTRAINT "proclamation_batch_vehicles_batch_id_proclamation_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."proclamation_batches"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "proclamation_batch_vehicles" ADD CONSTRAINT "proclamation_batch_vehicles_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "unclaimed_classifications" ADD CONSTRAINT "unclaimed_classifications_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "court_stays" ADD CONSTRAINT "court_stays_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ownership_claims" ADD CONSTRAINT "ownership_claims_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rto_forwarding_batch_vehicles" ADD CONSTRAINT "rto_forwarding_batch_vehicles_batch_id_rto_forwarding_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."rto_forwarding_batches"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rto_forwarding_batch_vehicles" ADD CONSTRAINT "rto_forwarding_batch_vehicles_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rto_inspections" ADD CONSTRAINT "rto_inspections_forwarding_batch_id_rto_forwarding_batches_id_fk" FOREIGN KEY ("forwarding_batch_id") REFERENCES "public"."rto_forwarding_batches"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rto_inspections" ADD CONSTRAINT "rto_inspections_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_carry_forwards" ADD CONSTRAINT "auction_carry_forwards_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_carry_forwards" ADD CONSTRAINT "auction_carry_forwards_from_auction_event_id_auction_events_id_fk" FOREIGN KEY ("from_auction_event_id") REFERENCES "public"."auction_events"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_carry_forwards" ADD CONSTRAINT "auction_carry_forwards_to_auction_event_id_auction_events_id_fk" FOREIGN KEY ("to_auction_event_id") REFERENCES "public"."auction_events"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_events" ADD CONSTRAINT "auction_events_proposal_id_auction_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."auction_proposals"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_lot_results" ADD CONSTRAINT "auction_lot_results_lot_id_auction_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."auction_lots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_lots" ADD CONSTRAINT "auction_lots_auction_event_id_auction_events_id_fk" FOREIGN KEY ("auction_event_id") REFERENCES "public"."auction_events"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_lots" ADD CONSTRAINT "auction_lots_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_proposal_vehicles" ADD CONSTRAINT "auction_proposal_vehicles_proposal_id_auction_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."auction_proposals"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auction_proposal_vehicles" ADD CONSTRAINT "auction_proposal_vehicles_collection_record_id_vehicle_collection_records_id_fk" FOREIGN KEY ("collection_record_id") REFERENCES "public"."vehicle_collection_records"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "auto_bid_configs" ADD CONSTRAINT "auto_bid_configs_lot_id_auction_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."auction_lots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "bids" ADD CONSTRAINT "bids_lot_id_auction_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."auction_lots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "emd_refunds" ADD CONSTRAINT "emd_refunds_lot_id_auction_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."auction_lots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sale_confirmations" ADD CONSTRAINT "sale_confirmations_lot_id_auction_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."auction_lots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "watchlist_items" ADD CONSTRAINT "watchlist_items_lot_id_auction_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."auction_lots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_logs_actor_idx" ON "activity_logs" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_logs_entity_idx" ON "activity_logs" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_logs_created_idx" ON "activity_logs" USING btree ("created_at");