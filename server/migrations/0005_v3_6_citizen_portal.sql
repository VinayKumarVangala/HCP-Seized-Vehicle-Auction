CREATE SEQUENCE "public"."public_ref_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public_otps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mobile_hash" text NOT NULL,
	"purpose" text NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed" boolean DEFAULT false NOT NULL,
	"ip_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "public_reclaim_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_number" text NOT NULL,
	"case_id" uuid NOT NULL,
	"stage" text NOT NULL,
	"claimant_name" text NOT NULL,
	"mobile_encrypted" text NOT NULL,
	"mobile_hash" text NOT NULL,
	"mobile_last4" text NOT NULL,
	"email_encrypted" text,
	"relationship" text NOT NULL,
	"message" text,
	"status" text DEFAULT 'received' NOT NULL,
	"claim_id" uuid,
	"closed_reason" text,
	"handled_by_name" text,
	"handled_at" timestamp with time zone,
	"ip_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "public_reclaim_requests_request_number_unique" UNIQUE("request_number")
);
--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ADD COLUMN "public_ref" text DEFAULT ('HCP-UV-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || lpad(nextval('public_ref_seq')::text, 6, '0')) NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "public_otps_mobile_idx" ON "public_otps" USING btree ("mobile_hash","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "public_reclaim_case_idx" ON "public_reclaim_requests" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "public_reclaim_mobile_idx" ON "public_reclaim_requests" USING btree ("mobile_hash");--> statement-breakpoint
ALTER TABLE "vehicle_collection_records" ADD CONSTRAINT "vehicle_collection_records_public_ref_unique" UNIQUE("public_ref");