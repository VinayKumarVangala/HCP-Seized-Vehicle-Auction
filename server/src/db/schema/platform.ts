// v3.2 platform tables: bulk imports, stored files, approval orders, export log (docs/FEATv3.md §7)
import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  jsonb,
  date,
  index,
  uniqueIndex,
  boolean,
} from "drizzle-orm/pg-core"

export interface ImportMessage {
  field: string | null
  level: "error" | "warning"
  message: string
}

// One uploaded CSV. Rows stay editable until applied; applied rows can be rolled back for 24 h.
export const importJobs = pgTable(
  "import_jobs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").notNull(),
    fileName: text("file_name").notNull(),
    // previewed → partially_applied → applied; rolled_back after a rollback
    status: text("status").notNull().default("previewed"),
    totalRows: integer("total_rows").notNull().default(0),
    appliedRows: integer("applied_rows").notNull().default(0),
    createdBy: uuid("created_by").notNull(),
    createdByName: text("created_by_name").notNull(),
    createdByRole: text("created_by_role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    firstAppliedAt: timestamp("first_applied_at", { withTimezone: true }),
    rolledBackAt: timestamp("rolled_back_at", { withTimezone: true }),
  },
  (t) => [index("import_jobs_creator_idx").on(t.createdBy, t.createdAt)],
)

export const importJobRows = pgTable(
  "import_job_rows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobId: uuid("job_id")
      .notNull()
      .references(() => importJobs.id, { onDelete: "cascade" }),
    rowNo: integer("row_no").notNull(),
    data: jsonb("data").$type<Record<string, string>>().notNull(),
    // ready | warning | error | applied | rolled_back
    status: text("status").notNull(),
    messages: jsonb("messages").$type<ImportMessage[]>().notNull().default([]),
    entityId: uuid("entity_id"),
    entityRef: text("entity_ref"),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("import_job_rows_job_row_idx").on(t.jobId, t.rowNo)],
)

// Uploaded files (PDF / JPEG / PNG). Bytes live under UPLOAD_DIR; never served without auth.
export const storedFiles = pgTable("stored_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  fileName: text("file_name").notNull(),
  storageKey: text("storage_key").notNull().unique(),
  mimeType: text("mime_type").notNull(),
  size: integer("size").notNull(),
  sha256: text("sha256").notNull(),
  purpose: text("purpose").notNull(),
  uploadedBy: uuid("uploaded_by").notNull(),
  uploadedByName: text("uploaded_by_name").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

// Offline orders (DCP / Commissioner / committee) recorded against a decision. A scanned copy is mandatory.
export const approvalOrders = pgTable(
  "approval_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderType: text("order_type").notNull(),
    referenceNo: text("reference_no").notNull(),
    orderDate: date("order_date", { mode: "string" }).notNull(),
    authority: text("authority").notNull(),
    outcome: text("outcome").notNull(),
    remarks: text("remarks"),
    fileId: uuid("file_id")
      .notNull()
      .references(() => storedFiles.id),
    linkedType: text("linked_type"),
    linkedId: text("linked_id"),
    // police | auction — which administrative side recorded it (drives visibility)
    side: text("side").notNull(),
    recordedBy: uuid("recorded_by").notNull(),
    recordedByName: text("recorded_by_name").notNull(),
    recordedByRole: text("recorded_by_role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("approval_orders_linked_idx").on(t.linkedType, t.linkedId),
    index("approval_orders_side_idx").on(t.side, t.orderDate),
  ],
)

export const exportLogs = pgTable("export_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  report: text("report").notNull(),
  format: text("format").notNull(),
  columns: jsonb("columns").$type<string[]>().notNull(),
  filters: jsonb("filters")
    .$type<Record<string, string>>()
    .notNull()
    .default({}),
  rowCount: integer("row_count").notNull(),
  userId: uuid("user_id").notNull(),
  userName: text("user_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

// Photos and documents attached to a vehicle case (FEATv3 §5.1: front, rear, chassis plate, odometer)
export const VEHICLE_DOCUMENT_CATEGORIES = [
  "photo_front",
  "photo_rear",
  "photo_chassis",
  "photo_odometer",
  "photo_other",
  "seizure_memo",
  "tgpau_result",
  "notice_acknowledgement",
  "claim_document",
  "handover_receipt",
  "other",
] as const
export type VehicleDocumentCategory = typeof VEHICLE_DOCUMENT_CATEGORIES[number]

export const vehicleDocuments = pgTable(
  "vehicle_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    collectionRecordId: uuid("collection_record_id").notNull(),
    fileId: uuid("file_id")
      .notNull()
      .unique()
      .references(() => storedFiles.id),
    category: text("category").notNull(),
    // Photos may be shown on the public portal once the vehicle is proclaimed (v3.6)
    isPublic: boolean("is_public").notNull().default(false),
    addedBy: uuid("added_by").notNull(),
    addedByName: text("added_by_name").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("vehicle_documents_case_idx").on(t.collectionRecordId)],
)
