CREATE TABLE IF NOT EXISTS "auction_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"lot_id" uuid NOT NULL,
	"case_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"new_reserve_price" numeric(12, 2),
	"status" text DEFAULT 'pending' NOT NULL,
	"requested_by" uuid NOT NULL,
	"requested_by_name" text NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by_name" text,
	"decided_at" timestamp with time zone,
	"decision_note" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "disposal_proposal_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"case_id" uuid NOT NULL,
	"category" text NOT NULL,
	"reserve_price" numeric(12, 2) NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "disposal_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_number" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"notes" text,
	"report_pdf_file_id" uuid,
	"report_xlsx_file_id" uuid,
	"submitted_at" timestamp with time zone,
	"submitted_by_name" text,
	"cp_order_id" uuid,
	"order_number" text,
	"order_date" date,
	"created_by" uuid NOT NULL,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "disposal_proposals_proposal_number_unique" UNIQUE("proposal_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rto_batch_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"case_id" uuid NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"classification" text,
	"certificate_number" text,
	"certificate_date" date,
	"inspection_date" date,
	"chassis_matches" boolean,
	"remarks" text,
	"certificate_file_id" uuid,
	"inspected_by" uuid,
	"inspected_by_name" text,
	"inspected_at" timestamp with time zone,
	"import_job_id" uuid
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rto_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_number" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"rto_office" text NOT NULL,
	"inspector_id" uuid,
	"inspector_name" text,
	"forwarded_at" timestamp with time zone,
	"letter_file_id" uuid,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "rto_batches_batch_number_unique" UNIQUE("batch_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sale_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_number" text NOT NULL,
	"title" text NOT NULL,
	"venue" text NOT NULL,
	"event_date" date NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"catalog_published" boolean DEFAULT false NOT NULL,
	"payment_days" integer DEFAULT 7 NOT NULL,
	"notes" text,
	"created_by" uuid NOT NULL,
	"created_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "sale_events_event_number_unique" UNIQUE("event_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sale_lots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"lot_no" integer NOT NULL,
	"case_id" uuid NOT NULL,
	"proposal_id" uuid,
	"reserve_price" numeric(12, 2) NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"buyer_name" text,
	"buyer_id_type" text,
	"buyer_id_encrypted" text,
	"buyer_id_last4" text,
	"buyer_phone" text,
	"amount" numeric(12, 2),
	"result_remarks" text,
	"result_at" timestamp with time zone,
	"result_by_name" text,
	"import_job_id" uuid,
	"carried_from_lot_id" uuid,
	"carried_forward" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sale_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lot_id" uuid NOT NULL,
	"receipt_number" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"paid_on" date NOT NULL,
	"mode" text NOT NULL,
	"receipt_file_id" uuid,
	"recorded_by_name" text NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_by_name" text,
	"verified_at" timestamp with time zone,
	"handover_date" date,
	"handover_ref" text,
	"handover_notes" text,
	"handover_by_name" text,
	"handover_at" timestamp with time zone,
	CONSTRAINT "sale_payments_lot_id_unique" UNIQUE("lot_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "scrap_disposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"proposal_id" uuid,
	"disposed_on" date NOT NULL,
	"facility" text NOT NULL,
	"receipt_number" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"certificate_number" text,
	"certificate_file_id" uuid,
	"remarks" text,
	"recorded_by" uuid NOT NULL,
	"recorded_by_name" text NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scrap_disposals_case_id_unique" UNIQUE("case_id")
);
--> statement-breakpoint
ALTER TABLE "ownership_claims" ADD COLUMN "stage" text DEFAULT 'police' NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "disposal_proposal_vehicles" ADD CONSTRAINT "disposal_proposal_vehicles_proposal_id_disposal_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."disposal_proposals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "rto_batch_vehicles" ADD CONSTRAINT "rto_batch_vehicles_batch_id_rto_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."rto_batches"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sale_lots" ADD CONSTRAINT "sale_lots_event_id_sale_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."sale_events"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_lot_id_sale_lots_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."sale_lots"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auction_requests_status_idx" ON "auction_requests" USING btree ("status","requested_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "disposal_proposal_vehicles_uniq" ON "disposal_proposal_vehicles" USING btree ("proposal_id","case_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "disposal_proposal_vehicles_case_idx" ON "disposal_proposal_vehicles" USING btree ("case_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "rto_batch_vehicles_uniq" ON "rto_batch_vehicles" USING btree ("batch_id","case_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rto_batch_vehicles_case_idx" ON "rto_batch_vehicles" USING btree ("case_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "sale_lots_event_no" ON "sale_lots" USING btree ("event_id","lot_no");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sale_lots_case_idx" ON "sale_lots" USING btree ("case_id");