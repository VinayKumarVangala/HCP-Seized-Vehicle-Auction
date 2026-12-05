import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  integer,
  uuid,
  boolean,
  uniqueIndex,
} from "drizzle-orm/pg-core"

import { vehicleCollectionRecords } from "./vehicles.js"

export const unclaimedClassificationStatusEnum = pgEnum(
  "unclaimed_classification_status",
  [
    "pending",

    "classified",

    "revoked",
  ],
)

export const unclaimedClassifications = pgTable("unclaimed_classifications", {
  id: uuid("id").primaryKey().defaultRandom(),

  collectionRecordId: uuid("collection_record_id")

    .notNull()

    .unique()

    .references(() => vehicleCollectionRecords.id),

  classificationDate: timestamp("classification_date", {
    withTimezone: true,
  }).notNull(),

  recommendedBy: uuid("recommended_by").notNull(),

  recommendedByName: text("recommended_by_name").notNull(),

  eligibilityCheckNotes: text("eligibility_check_notes"),

  status: unclaimedClassificationStatusEnum("status")
    .notNull()
    .default("pending"),

  revokedBy: uuid("revoked_by"),

  revokedAt: timestamp("revoked_at", { withTimezone: true }),

  revocationReason: text("revocation_reason"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const proclamationBatchStatusEnum = pgEnum("proclamation_batch_status", [
  "draft",

  "submitted_to_cp",

  "cp_approved",

  "cp_rejected",

  "published",

  "claim_period_active",

  "claim_period_expired",
])

export const proclamationBatches = pgTable("proclamation_batches", {
  id: uuid("id").primaryKey().defaultRandom(),

  batchNumber: text("batch_number").notNull().unique(),

  status: proclamationBatchStatusEnum("status").notNull().default("draft"),

  submittedToCpAt: timestamp("submitted_to_cp_at", { withTimezone: true }),

  submittedBy: uuid("submitted_by"),

  cpApprovedAt: timestamp("cp_approved_at", { withTimezone: true }),

  cpApprovedBy: text("cp_approved_by_name"),

  proclamationOrderNumber: text("proclamation_order_number"),

  orderDate: timestamp("order_date", { withTimezone: true }),

  pressNoteReference: text("press_note_reference"),

  publicationDate: timestamp("publication_date", { withTimezone: true }),

  claimPeriodStartDate: timestamp("claim_period_start_date", {
    withTimezone: true,
  }),

  claimPeriodEndDate: timestamp("claim_period_end_date", {
    withTimezone: true,
  }),

  claimPeriodDays: integer("claim_period_days").notNull().default(180),

  notes: text("notes"),

  // v3.4: the consolidated sheet sent to the CP (stored when the batch is submitted)

  exportPdfFileId: uuid("export_pdf_file_id"),

  exportXlsxFileId: uuid("export_xlsx_file_id"),

  exportedByName: text("exported_by_name"),

  // v3.4: the CP order recorded in the approval-order register

  cpOrderId: uuid("cp_order_id"),

  // v3.4: shown on the public portal while the claim period runs

  portalPublished: boolean("portal_published").notNull().default(false),

  portalPublishedAt: timestamp("portal_published_at", { withTimezone: true }),

  expiredAt: timestamp("expired_at", { withTimezone: true }),

  createdBy: uuid("created_by").notNull(),

  createdByName: text("created_by_name"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const proclamationBatchVehicles = pgTable(
  "proclamation_batch_vehicles",

  {
    id: uuid("id").primaryKey().defaultRandom(),

    batchId: uuid("batch_id")

      .notNull()

      .references(() => proclamationBatches.id),

    collectionRecordId: uuid("collection_record_id")

      .notNull()

      .references(() => vehicleCollectionRecords.id),

    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),

    addedBy: uuid("added_by").notNull(),
  },

  (t) => [
    uniqueIndex("proclamation_batch_vehicles_uniq").on(
      t.batchId,
      t.collectionRecordId,
    ),
  ],
)
