// v3.5 auction stage (docs/FEATv3.md §3 rows 8–11, §5.3–5.5). Offline auctions: results are

// entered after the event; no online bidding. The v2 bid / EMD tables were moved to the

// `archive` schema in v3.7 (migration 0006).

import {
  pgTable,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  uuid,
  date,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core"

const ts = (name: string) => timestamp(name, { withTimezone: true })

/* ── RTO forwarding batches and inspections ──────────────────────────────── */

// draft → forwarded (letter stored, inspector assigned) → completed (every vehicle classified)

export const rtoBatches = pgTable("rto_batches", {
  id: uuid("id").primaryKey().defaultRandom(),

  batchNumber: text("batch_number").notNull().unique(),

  status: text("status").notNull().default("draft"),

  rtoOffice: text("rto_office").notNull(),

  inspectorId: uuid("inspector_id"),

  inspectorName: text("inspector_name"),

  forwardedAt: ts("forwarded_at"),

  letterFileId: uuid("letter_file_id"),

  notes: text("notes"),

  createdBy: uuid("created_by").notNull(),

  createdByName: text("created_by_name").notNull(),

  createdAt: ts("created_at").notNull().defaultNow(),

  updatedAt: ts("updated_at").notNull().defaultNow(),

  completedAt: ts("completed_at"),
})

export const rtoBatchVehicles = pgTable(
  "rto_batch_vehicles",

  {
    id: uuid("id").primaryKey().defaultRandom(),

    batchId: uuid("batch_id")

      .notNull()

      .references(() => rtoBatches.id, { onDelete: "cascade" }),

    caseId: uuid("case_id").notNull(),

    addedAt: ts("added_at").notNull().defaultNow(),

    // Classification of this vehicle in this batch

    classification: text("classification"),

    certificateNumber: text("certificate_number"),

    certificateDate: date("certificate_date", { mode: "string" }),

    inspectionDate: date("inspection_date", { mode: "string" }),

    chassisMatches: boolean("chassis_matches"),

    remarks: text("remarks"),

    certificateFileId: uuid("certificate_file_id"),

    inspectedBy: uuid("inspected_by"),

    inspectedByName: text("inspected_by_name"),

    inspectedAt: ts("inspected_at"),

    importJobId: uuid("import_job_id"),
  },

  (t) => [
    uniqueIndex("rto_batch_vehicles_uniq").on(t.batchId, t.caseId),

    index("rto_batch_vehicles_case_idx").on(t.caseId),
  ],
)

/* ── Disposal proposals (final report → CP order) ────────────────────────── */

// draft → submitted (final report stored) → cp_approved | cp_rejected

export const disposalProposals = pgTable("disposal_proposals", {
  id: uuid("id").primaryKey().defaultRandom(),

  proposalNumber: text("proposal_number").notNull().unique(),

  status: text("status").notNull().default("draft"),

  notes: text("notes"),

  reportPdfFileId: uuid("report_pdf_file_id"),

  reportXlsxFileId: uuid("report_xlsx_file_id"),

  submittedAt: ts("submitted_at"),

  submittedByName: text("submitted_by_name"),

  cpOrderId: uuid("cp_order_id"),

  orderNumber: text("order_number"),

  orderDate: date("order_date", { mode: "string" }),

  createdBy: uuid("created_by").notNull(),

  createdByName: text("created_by_name").notNull(),

  createdAt: ts("created_at").notNull().defaultNow(),

  updatedAt: ts("updated_at").notNull().defaultNow(),
})

export const disposalProposalVehicles = pgTable(
  "disposal_proposal_vehicles",

  {
    id: uuid("id").primaryKey().defaultRandom(),

    proposalId: uuid("proposal_id")

      .notNull()

      .references(() => disposalProposals.id, { onDelete: "cascade" }),

    caseId: uuid("case_id").notNull(),

    // roadworthy (sold at an auction event) | scrap (scrap disposal)

    category: text("category").notNull(),

    reservePrice: numeric("reserve_price", {
      precision: 12,

      scale: 2,
    }).notNull(),

    addedAt: ts("added_at").notNull().defaultNow(),
  },

  (t) => [
    uniqueIndex("disposal_proposal_vehicles_uniq").on(t.proposalId, t.caseId),

    index("disposal_proposal_vehicles_case_idx").on(t.caseId),
  ],
)

/* ── Auction events, lots, payments ──────────────────────────────────────── */

// draft → scheduled (lots fixed, catalogue may be published) → closed (every lot has a result)

export const saleEvents = pgTable("sale_events", {
  id: uuid("id").primaryKey().defaultRandom(),

  eventNumber: text("event_number").notNull().unique(),

  title: text("title").notNull(),

  venue: text("venue").notNull(),

  eventDate: date("event_date", { mode: "string" }).notNull(),

  status: text("status").notNull().default("draft"),

  catalogPublished: boolean("catalog_published").notNull().default(false),

  paymentDays: integer("payment_days").notNull().default(7),

  notes: text("notes"),

  // v3.7: bid comparison / evaluation sheet of the auction (stored file), uploaded after results

  bidEvaluationFileId: uuid("bid_evaluation_file_id"),

  createdBy: uuid("created_by").notNull(),

  createdByName: text("created_by_name").notNull(),

  createdAt: ts("created_at").notNull().defaultNow(),

  updatedAt: ts("updated_at").notNull().defaultNow(),

  closedAt: ts("closed_at"),
})

// open → sold | unsold | withdrawn. An unsold lot may be carried forward (approved request).

export const saleLots = pgTable(
  "sale_lots",

  {
    id: uuid("id").primaryKey().defaultRandom(),

    eventId: uuid("event_id")

      .notNull()

      .references(() => saleEvents.id, { onDelete: "cascade" }),

    lotNo: integer("lot_no").notNull(),

    caseId: uuid("case_id").notNull(),

    proposalId: uuid("proposal_id"),

    reservePrice: numeric("reserve_price", {
      precision: 12,

      scale: 2,
    }).notNull(),

    status: text("status").notNull().default("open"),

    buyerName: text("buyer_name"),

    buyerIdType: text("buyer_id_type"),

    buyerIdEncrypted: text("buyer_id_encrypted"),

    buyerIdLast4: text("buyer_id_last4"),

    buyerPhone: text("buyer_phone"),

    amount: numeric("amount", { precision: 12, scale: 2 }),

    resultRemarks: text("result_remarks"),

    resultAt: ts("result_at"),

    resultByName: text("result_by_name"),

    // v3.7: proof of sale (signed sale sheet / bid sheet) for a sold lot

    saleProofFileId: uuid("sale_proof_file_id"),

    importJobId: uuid("import_job_id"),

    // Set on the lot an unsold vehicle came from

    carriedFromLotId: uuid("carried_from_lot_id"),

    carriedForward: boolean("carried_forward").notNull().default(false),

    createdAt: ts("created_at").notNull().defaultNow(),

    updatedAt: ts("updated_at").notNull().defaultNow(),
  },

  (t) => [
    uniqueIndex("sale_lots_event_no").on(t.eventId, t.lotNo),

    index("sale_lots_case_idx").on(t.caseId),
  ],
)

export const salePayments = pgTable("sale_payments", {
  id: uuid("id").primaryKey().defaultRandom(),

  lotId: uuid("lot_id")

    .notNull()

    .unique()

    .references(() => saleLots.id, { onDelete: "cascade" }),

  receiptNumber: text("receipt_number").notNull(),

  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),

  paidOn: date("paid_on", { mode: "string" }).notNull(),

  mode: text("mode").notNull(),

  receiptFileId: uuid("receipt_file_id"),

  recordedByName: text("recorded_by_name").notNull(),

  recordedAt: ts("recorded_at").notNull().defaultNow(),

  verifiedByName: text("verified_by_name"),

  verifiedAt: ts("verified_at"),

  handoverDate: date("handover_date", { mode: "string" }),

  handoverRef: text("handover_ref"),

  handoverNotes: text("handover_notes"),

  handoverByName: text("handover_by_name"),

  handoverAt: ts("handover_at"),
})

/* ── Scrap disposal ──────────────────────────────────────────────────────── */

export const scrapDisposals = pgTable("scrap_disposals", {
  id: uuid("id").primaryKey().defaultRandom(),

  caseId: uuid("case_id").notNull().unique(),

  proposalId: uuid("proposal_id"),

  disposedOn: date("disposed_on", { mode: "string" }).notNull(),

  facility: text("facility").notNull(),

  receiptNumber: text("receipt_number").notNull(),

  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),

  certificateNumber: text("certificate_number"),

  certificateFileId: uuid("certificate_file_id"),

  remarks: text("remarks"),

  recordedBy: uuid("recorded_by").notNull(),

  recordedByName: text("recorded_by_name").notNull(),

  recordedAt: ts("recorded_at").notNull().defaultNow(),
})

/* ── Requests from the Auction Incharge (approvals inbox) ─────────────────── */

// carry_forward | withdrawal | reserve_change ; pending → approved | rejected | cancelled

export const auctionRequests = pgTable(
  "auction_requests",

  {
    id: uuid("id").primaryKey().defaultRandom(),

    type: text("type").notNull(),

    lotId: uuid("lot_id").notNull(),

    caseId: uuid("case_id").notNull(),

    reason: text("reason").notNull(),

    newReservePrice: numeric("new_reserve_price", { precision: 12, scale: 2 }),

    status: text("status").notNull().default("pending"),

    requestedBy: uuid("requested_by").notNull(),

    requestedByName: text("requested_by_name").notNull(),

    requestedAt: ts("requested_at").notNull().defaultNow(),

    decidedByName: text("decided_by_name"),

    decidedAt: ts("decided_at"),

    decisionNote: text("decision_note"),
  },

  (t) => [index("auction_requests_status_idx").on(t.status, t.requestedAt)],
)

/* ── v3.7 valuation (evaluation) of a vehicle before the auction ───────────── */

// One current valuation per vehicle, recorded by the Auction Incharge (or Admin). Changes are kept

// in the activity log. The report file is optional at entry; missing proof is flagged.

export const vehicleValuations = pgTable("vehicle_valuations", {
  id: uuid("id").primaryKey().defaultRandom(),

  caseId: uuid("case_id").notNull().unique(),

  assessedValue: numeric("assessed_value", {
    precision: 12,
    scale: 2,
  }).notNull(),

  valuationDate: date("valuation_date", { mode: "string" }).notNull(),

  valuerName: text("valuer_name").notNull(),

  reportFileId: uuid("report_file_id"),

  remarks: text("remarks"),

  recordedBy: uuid("recorded_by").notNull(),

  recordedByName: text("recorded_by_name").notNull(),

  createdAt: ts("created_at").notNull().defaultNow(),

  updatedAt: ts("updated_at").notNull().defaultNow(),
})
