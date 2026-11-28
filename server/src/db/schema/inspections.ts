import { pgTable, pgEnum, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { vehicleCollectionRecords } from "./vehicles.js"

export const rtoClassificationEnum = pgEnum("rto_classification", ["roadworthy", "scrap"])

export const rtoInspectionStatusEnum = pgEnum("rto_inspection_status", [
  "pending",
  "inspected",
  "certificate_issued",
])

export const rtoForwardingBatches = pgTable("rto_forwarding_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchNumber: text("batch_number").notNull().unique(),
  forwardedTo: text("forwarded_to").notNull(),
  forwardedAt: timestamp("forwarded_at", { withTimezone: true }).notNull(),
  forwardedBy: uuid("forwarded_by").notNull(),
  forwardedByName: text("forwarded_by_name").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const rtoForwardingBatchVehicles = pgTable("rto_forwarding_batch_vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchId: uuid("batch_id")
    .notNull()
    .references(() => rtoForwardingBatches.id),
  collectionRecordId: uuid("collection_record_id")
    .notNull()
    .references(() => vehicleCollectionRecords.id),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
})

export const rtoInspections = pgTable("rto_inspections", {
  id: uuid("id").primaryKey().defaultRandom(),
  forwardingBatchId: uuid("forwarding_batch_id").references(() => rtoForwardingBatches.id),
  collectionRecordId: uuid("collection_record_id")
    .notNull()
    .unique()
    .references(() => vehicleCollectionRecords.id),
  inspectionDate: timestamp("inspection_date", { withTimezone: true }).notNull(),
  inspectorName: text("inspector_name").notNull(),
  inspectorDesignation: text("inspector_designation"),
  inspectionFindings: text("inspection_findings").notNull(),
  classification: rtoClassificationEnum("classification").notNull(),
  certificateNumber: text("certificate_number"),
  certificateDate: timestamp("certificate_date", { withTimezone: true }),
  status: rtoInspectionStatusEnum("status").notNull().default("inspected"),
  recordedBy: uuid("recorded_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})
