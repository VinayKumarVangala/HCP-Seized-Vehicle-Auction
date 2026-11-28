import { pgTable, pgEnum, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { vehicleCollectionRecords } from "./vehicles.js"

export const claimTypeEnum = pgEnum("claim_type", [
  "owner",
  "legal_heir",
  "financier",
  "insurance",
  "other",
])

export const claimStatusEnum = pgEnum("claim_status", [
  "filed",
  "documents_pending",
  "ps_verified",
  "ps_rejected",
  "forwarded_to_committee",
  "committee_approved",
  "committee_rejected",
  "forwarded_to_dcp",
  "dcp_approved",
  "dcp_rejected",
  "return_authorized",
  "vehicle_returned",
  "closed",
])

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
  claimantIdNumber: text("claimant_id_number").notNull(),
  claimDescription: text("claim_description").notNull(),
  status: claimStatusEnum("status").notNull().default("filed"),
  filedAt: timestamp("filed_at", { withTimezone: true }).notNull(),
  filedBy: uuid("filed_by").notNull(),
  psVerificationStatus: text("ps_verification_status"),
  psVerificationNotes: text("ps_verification_notes"),
  psVerifiedBy: uuid("ps_verified_by"),
  psVerifiedAt: timestamp("ps_verified_at", { withTimezone: true }),
  committeeForwardedAt: timestamp("committee_forwarded_at", { withTimezone: true }),
  committeeDecision: text("committee_decision"),
  committeeDecisionDate: timestamp("committee_decision_date", { withTimezone: true }),
  committeeDecisionBy: text("committee_decision_by"),
  committeeNotes: text("committee_notes"),
  dcpForwardedAt: timestamp("dcp_forwarded_at", { withTimezone: true }),
  dcpApprovalStatus: text("dcp_approval_status"),
  dcpApprovalReferenceNumber: text("dcp_approval_reference_number"),
  dcpApprovedBy: text("dcp_approved_by"),
  dcpApprovedAt: timestamp("dcp_approved_at", { withTimezone: true }),
  dcpNotes: text("dcp_notes"),
  returnAuthorizationNumber: text("return_authorization_number"),
  returnAuthorizedAt: timestamp("return_authorized_at", { withTimezone: true }),
  vehicleHandoverDate: timestamp("vehicle_handover_date", { withTimezone: true }),
  handoverAcknowledgmentRef: text("handover_acknowledgment_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const courtStayStatusEnum = pgEnum("court_stay_status", ["active", "vacated", "expired"])

export const courtStays = pgTable("court_stays", {
  id: uuid("id").primaryKey().defaultRandom(),
  collectionRecordId: uuid("collection_record_id").references(() => vehicleCollectionRecords.id),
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
})
