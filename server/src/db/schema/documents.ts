import { pgTable, pgEnum, text, timestamp, integer, uuid } from "drizzle-orm/pg-core"

export const documentEntityTypeEnum = pgEnum("document_entity_type", [
  "vehicle",
  "collection_record",
  "notice",
  "tgpau_verification",
  "unclaimed_classification",
  "proclamation_batch",
  "ownership_claim",
  "rto_inspection",
  "auction_proposal",
  "auction_event",
  "auction_lot",
  "sale_confirmation",
  "court_stay",
  "valuation",
])

export const documentCategoryEnum = pgEnum("document_category", [
  "seizure_memo",
  "vehicle_rc",
  "vehicle_insurance",
  "condition_photo",
  "notice_copy",
  "notice_acknowledgement",
  "tgpau_search_result",
  "tgpau_clearance",
  "proclamation_order",
  "press_note",
  "ownership_document",
  "committee_proceeding",
  "dcp_approval_order",
  "rto_inspection_report",
  "rto_certificate",
  "auction_catalogue",
  "sale_deed",
  "payment_receipt",
  "court_order",
  "valuation_report",
  "other",
])

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  entityType: documentEntityTypeEnum("entity_type").notNull(),
  entityId: uuid("entity_id").notNull(),
  documentCategory: documentCategoryEnum("document_category").notNull(),
  fileName: text("file_name").notNull(),
  fileKey: text("file_key").notNull(), // object storage key
  fileSize: integer("file_size").notNull(),
  mimeType: text("mime_type").notNull(),
  version: integer("version").notNull().default(1),
  uploadedBy: uuid("uploaded_by").notNull(),
  uploadedByName: text("uploaded_by_name").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
})

export const valuations = pgTable("valuations", {
  id: uuid("id").primaryKey().defaultRandom(),
  collectionRecordId: uuid("collection_record_id").notNull(),
  assessedValue: integer("assessed_value").notNull(),
  marketValue: integer("market_value").notNull(),
  valuerName: text("valuer_name").notNull(),
  valuationDate: timestamp("valuation_date", { withTimezone: true }).notNull(),
  remarks: text("remarks").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
