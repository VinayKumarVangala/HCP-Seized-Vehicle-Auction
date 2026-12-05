CREATE TYPE "public"."collection_nature" AS ENUM('Seized', 'Abandoned', 'Deposited', 'Accident');--> statement-breakpoint
CREATE TYPE "public"."vehicle_status" AS ENUM('registered', 'tgpau_pending', 'tgpau_cleared', 'tgpau_blocked', 'notice_1', 'notice_2', 'notice_3', 'notices_complete', 'unclaimed', 'proclamation_pending', 'proclaimed', 'claim_period_active', 'claim_under_review', 'returned_to_owner', 'claim_period_expired', 'rto_forwarded', 'scrap', 'roadworthy', 'proposal_pending', 'auction_approved', 'in_auction', 'sold', 'unsold', 'handed_over', 'scrap_disposed', 'on_hold_reclaim', 'court_hold');--> statement-breakpoint
CREATE TYPE "public"."vehicle_source" AS ENUM('Traffic', 'LawAndOrder');--> statement-breakpoint
CREATE TYPE "public"."claim_state" AS ENUM('registered', 'documents_pending', 'verified', 'discrepancy', 'approved', 'rejected', 'handed_over', 'withdrawn');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_record_id" uuid NOT NULL,
	"file_id" uuid NOT NULL,
	"category" text NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"added_by" uuid NOT NULL,
	"added_by_name" text NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_documents_file_id_unique" UNIQUE("file_id")
);
--> statement-breakpoint
-- v3 tables hold no v2 rows (re-baselined in v3.0); casts fail loudly if old values remain
ALTER TABLE "vehicle_collection_records" ALTER COLUMN "source_department" SET DATA TYPE vehicle_source USING "source_department"::text::vehicle_source;--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ALTER COLUMN "collection_reason" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ALTER COLUMN "status" SET DATA TYPE vehicle_status USING "status"::text::vehicle_status;--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ALTER COLUMN "status" SET DEFAULT 'registered';--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "registration_number" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "engine_number" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "model" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "year" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "fuel_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "owner_name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicles" ALTER COLUMN "owner_address" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ownership_claims" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "ownership_claims" ALTER COLUMN "status" SET DATA TYPE claim_state USING "status"::text::claim_state;--> statement-breakpoint
ALTER TABLE "ownership_claims" ALTER COLUMN "status" SET DEFAULT 'registered';--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ADD COLUMN "collection_nature" "collection_nature" DEFAULT 'Seized' NOT NULL;--> statement-breakpoint
ALTER TABLE "notices" ADD COLUMN "addressee_name" text;--> statement-breakpoint
ALTER TABLE "notices" ADD COLUMN "addressee_address" text;--> statement-breakpoint
ALTER TABLE "notices" ADD COLUMN "acknowledgment_file_id" uuid;--> statement-breakpoint
ALTER TABLE "notices" ADD COLUMN "created_by_name" text;--> statement-breakpoint
ALTER TABLE "tgpau_verifications" ADD COLUMN "reference_number" text;--> statement-breakpoint
ALTER TABLE "tgpau_verifications" ADD COLUMN "document_file_id" uuid;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "claimant_id_last4" text NOT NULL;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "channel" text DEFAULT 'station' NOT NULL;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "vehicle_status_before" text NOT NULL;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "filed_by_name" text NOT NULL;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "verification_notes" text;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "verified_by" uuid;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "verified_by_name" text;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "decision_order_id" uuid;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "handover_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "handover_ref" text;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "handover_notes" text;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "handed_over_by" uuid;--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "handed_over_by_name" text;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_documents" ADD CONSTRAINT "vehicle_documents_file_id_stored_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."stored_files"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicle_documents_case_idx" ON "vehicle_documents" USING btree ("collection_record_id");--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" DROP COLUMN IF EXISTS "sho_approved_by";--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" DROP COLUMN IF EXISTS "sho_approved_by_name";--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" DROP COLUMN IF EXISTS "sho_approved_at";--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" DROP COLUMN IF EXISTS "rejection_reason";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "ps_verification_status";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "ps_verification_notes";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "ps_verified_by";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "ps_verified_at";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "committee_forwarded_at";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "committee_decision";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "committee_decision_date";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "committee_decision_by";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "committee_notes";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "dcp_forwarded_at";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "dcp_approval_status";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "dcp_approval_reference_number";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "dcp_approved_by";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "dcp_approved_at";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "dcp_notes";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "return_authorization_number";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "return_authorized_at";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "vehicle_handover_date";--> statement-breakpoint
ALTER TABLE "ownership_claims" DROP COLUMN IF EXISTS "handover_acknowledgment_ref";--> statement-breakpoint
DROP TYPE "public"."collection_status";--> statement-breakpoint
DROP TYPE "public"."source_department";--> statement-breakpoint
DROP TYPE "public"."claim_status";