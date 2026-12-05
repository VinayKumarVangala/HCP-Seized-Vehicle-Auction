ALTER TABLE "proclamation_batches" ADD COLUMN "export_pdf_file_id" uuid;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "export_xlsx_file_id" uuid;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "exported_by_name" text;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "cp_order_id" uuid;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "portal_published" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "portal_published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "expired_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "proclamation_batches" ADD COLUMN "created_by_name" text;--> statement-breakpoint
ALTER TABLE "court_stays" ADD COLUMN "status_before" text;--> statement-breakpoint
ALTER TABLE "court_stays" ADD COLUMN "recorded_by_name" text;--> statement-breakpoint
ALTER TABLE "court_stays" ADD COLUMN "vacated_by_name" text;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "proclamation_batch_vehicles_uniq" ON "proclamation_batch_vehicles" USING btree ("batch_id","collection_record_id");