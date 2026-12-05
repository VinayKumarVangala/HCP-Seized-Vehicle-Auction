-- v3.7: v2 tables (bids, EMD, legacy auction/RTO/notification tables) are not used by v3. They are
-- moved, with their enum types, to the "archive" schema instead of being dropped, so any data stays
-- readable. Drizzle no longer manages them.
CREATE SCHEMA IF NOT EXISTS "archive";--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_valuations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"assessed_value" numeric(12, 2) NOT NULL,
	"valuation_date" date NOT NULL,
	"valuer_name" text NOT NULL,
	"report_file_id" uuid,
	"remarks" text,
	"recorded_by" uuid NOT NULL,
	"recorded_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_valuations_case_id_unique" UNIQUE("case_id")
);
--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."refresh_tokens" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."custody_transfers" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."vehicle_condition_records" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."notice_rules" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."rto_forwarding_batch_vehicles" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."rto_forwarding_batches" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."rto_inspections" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auction_carry_forwards" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auction_events" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auction_lot_results" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auction_lots" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auction_proposal_vehicles" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auction_proposals" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."auto_bid_configs" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."bids" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."emd_refunds" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."sale_confirmations" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."watchlist_items" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."documents" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."valuations" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE IF EXISTS "public"."notifications" SET SCHEMA "archive";--> statement-breakpoint
ALTER TABLE "sale_events" ADD COLUMN "bid_evaluation_file_id" uuid;--> statement-breakpoint
ALTER TABLE "sale_lots" ADD COLUMN "sale_proof_file_id" uuid;--> statement-breakpoint
ALTER TYPE "public"."overall_condition" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."rto_classification" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."rto_inspection_status" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."auction_lot_result" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."auction_proposal_status" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."bid_status" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."lot_status" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."refund_status" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."sale_payment_status" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."document_category" SET SCHEMA "archive";--> statement-breakpoint
ALTER TYPE "public"."document_entity_type" SET SCHEMA "archive";