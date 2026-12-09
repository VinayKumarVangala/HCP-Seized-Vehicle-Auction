import { pgTable, pgEnum, text, timestamp, uuid } from "drizzle-orm/pg-core"

import { vehicleCollectionRecords } from "./vehicles.js"

export const claimTypeEnum = pgEnum("claim_type", [
  "owner",

  "legal_heir",

  "financier",

  "insurance",

  "other",
])

// v3 claim states. The decision itself is an approval order recorded by Police Admin (FEATv3 §3, step 7).

export const CLAIM_STATES = [
  "registered",

  "documents_pending",

  "verified",

  "discrepancy",

  "approved",

  "rejected",

  "handed_over",

  "withdrawn",
] as const

export type ClaimState = typeof CLAIM_STATES[number]

export const claimStatusEnum = pgEnum("claim_state", CLAIM_STATES)

export const ownershipClaims = pgTable("ownership_claims", {
  id: uuid("id").primaryKey().defaultRandom(),

  claimNumber: text("claim_number").notNull().unique(),

  collectionRecordId: uuid("collection_record_id")

    .notNull()

    .references(() => vehicleCollectionRecords.id),

  claimType: claimTypeEnum("claim_type").notNull(),

  claimantName: text("claimant_name").notNull(),

  claimantAddress: text("claimant_address").notNull(),

  claimantPhone: text("claimant_phone").notNull(),

  claimantIdType: text("claimant_id_type").notNull(),

  // AES-256-GCM ciphertext; only the last 4 characters are ever shown

  claimantIdNumber: text("claimant_id_number").notNull(),

  claimantIdLast4: text("claimant_id_last4").notNull(),

  claimDescription: text("claim_description").notNull(),

  status: claimStatusEnum("status").notNull().default("registered"),

  // station | portal | auction (where the claim was raised)

  channel: text("channel").notNull().default("station"),

  // v3.5: police (before the hand-off, decided by the Police Admin) | auction (re-claim after

  // the hand-off: vehicle on hold, decided by the Auction Admin)

  stage: text("stage").notNull().default("police"),

  // Vehicle status to restore if the claim is rejected or withdrawn

  vehicleStatusBefore: text("vehicle_status_before").notNull(),

  filedAt: timestamp("filed_at", { withTimezone: true }).notNull(),

  filedBy: uuid("filed_by").notNull(),

  filedByName: text("filed_by_name").notNull(),

  verificationNotes: text("verification_notes"),

  verifiedBy: uuid("verified_by"),

  verifiedByName: text("verified_by_name"),

  verifiedAt: timestamp("verified_at", { withTimezone: true }),

  decisionOrderId: uuid("decision_order_id"),

  decidedAt: timestamp("decided_at", { withTimezone: true }),

  handoverAt: timestamp("handover_at", { withTimezone: true }),

  handoverRef: text("handover_ref"),

  handoverNotes: text("handover_notes"),

  handedOverBy: uuid("handed_over_by"),

  handedOverByName: text("handed_over_by_name"),

  createdAt: timestamp("created_at", { withTimezone: true })

    .notNull()

    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })

    .notNull()

    .defaultNow(),
})

export const courtStayStatusEnum = pgEnum("court_stay_status", [
  "active",

  "vacated",

  "expired",
])

export const courtStays = pgTable("court_stays", {
  id: uuid("id").primaryKey().defaultRandom(),

  collectionRecordId: uuid("collection_record_id").references(
    () => vehicleCollectionRecords.id,
  ),

  auctionLotId: uuid("auction_lot_id"),

  courtName: text("court_name").notNull(),

  caseNumber: text("case_number").notNull(),

  stayOrderDate: timestamp("stay_order_date", { withTimezone: true }).notNull(),

  nextHearingDate: timestamp("next_hearing_date", { withTimezone: true }),

  stayReason: text("stay_reason").notNull(),

  status: courtStayStatusEnum("status").notNull().default("active"),

  recordedBy: uuid("recorded_by").notNull(),

  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),

  vacatedAt: timestamp("vacated_at", { withTimezone: true }),

  vacatedBy: uuid("vacated_by"),

  vacateReason: text("vacate_reason"),

  // v3.4: vehicle status when the hold was placed; restored when it is lifted

  statusBefore: text("status_before"),

  recordedByName: text("recorded_by_name"),

  vacatedByName: text("vacated_by_name"),
})
