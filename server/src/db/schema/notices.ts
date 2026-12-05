import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  integer,
  boolean,
  uuid,
} from "drizzle-orm/pg-core"

import { vehicleCollectionRecords } from "./vehicles.js"

import { vehicleTypeEnum } from "./vehicles.js"

export const noticeDeliveryMethodEnum = pgEnum("notice_delivery_method", [
  "registered_post",

  "speed_post",

  "newspaper",

  "hand_delivery",
])

export const noticeServiceStatusEnum = pgEnum("notice_service_status", [
  "pending",

  "sent",

  "service_confirmed",

  "service_failed",

  "returned_undelivered",
])

export const ownerResponseStatusEnum = pgEnum("owner_response_status", [
  "no_response",

  "owner_responded",

  "claim_filed",

  "dispute_raised",
])

export const tgpauVerificationResultEnum = pgEnum("tgpau_verification_result", [
  "clear",

  "record_found",

  "inconclusive",

  "further_required",
])

export const tgpauClearanceStatusEnum = pgEnum("tgpau_clearance_status", [
  "pending",

  "cleared",

  "blocked",

  "escalated",
])

export const tgpauVerifications = pgTable("tgpau_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),

  collectionRecordId: uuid("collection_record_id")

    .notNull()

    .references(() => vehicleCollectionRecords.id),

  searchedRegistrationNumber: text("searched_registration_number"),

  searchedChassisNumber: text("searched_chassis_number"),

  searchedEngineNumber: text("searched_engine_number"),

  searchedOwnerName: text("searched_owner_name"),

  verificationResult: tgpauVerificationResultEnum("verification_result"),

  resultNotes: text("result_notes"),

  // TGPAU reply / reference number and the scanned result

  referenceNumber: text("reference_number"),

  documentFileId: uuid("document_file_id"),

  verifiedBy: uuid("verified_by").notNull(),

  verifiedByName: text("verified_by_name").notNull(),

  verificationDate: timestamp("verification_date", {
    withTimezone: true,
  }).notNull(),

  clearanceStatus: tgpauClearanceStatusEnum("clearance_status")
    .notNull()
    .default("pending"),

  clearanceApprovedBy: uuid("clearance_approved_by"),

  clearanceApprovedByName: text("clearance_approved_by_name"),

  clearanceDate: timestamp("clearance_date", { withTimezone: true }),

  clearanceNotes: text("clearance_notes"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const notices = pgTable("notices", {
  id: uuid("id").primaryKey().defaultRandom(),

  collectionRecordId: uuid("collection_record_id")

    .notNull()

    .references(() => vehicleCollectionRecords.id),

  noticeSequence: integer("notice_sequence").notNull(), // 1, 2, or 3

  noticeNumber: text("notice_number").notNull().unique(),

  deliveryMethod: noticeDeliveryMethodEnum("delivery_method").notNull(),

  issueDate: timestamp("issue_date", { withTimezone: true }).notNull(),

  // Earliest date the next notice (or the unclaimed recommendation) may follow

  dueDate: timestamp("due_date", { withTimezone: true }).notNull(),

  // Snapshot of who the notice was addressed to, as printed on the letter

  addresseeName: text("addressee_name"),

  addresseeAddress: text("addressee_address"),

  serviceStatus: noticeServiceStatusEnum("service_status")
    .notNull()
    .default("pending"),

  serviceDate: timestamp("service_date", { withTimezone: true }),

  serviceConfirmedBy: uuid("service_confirmed_by"),

  acknowledgmentNumber: text("acknowledgment_number"),

  acknowledgmentFileId: uuid("acknowledgment_file_id"),

  returnedReason: text("returned_reason"),

  deliveryAttempts: integer("delivery_attempts").notNull().default(0),

  ownerResponseStatus: ownerResponseStatusEnum("owner_response_status")

    .notNull()

    .default("no_response"),

  ownerResponseDate: timestamp("owner_response_date", { withTimezone: true }),

  ownerResponseNotes: text("owner_response_notes"),

  isFinalNotice: boolean("is_final_notice").notNull().default(false),

  createdBy: uuid("created_by").notNull(),

  createdByName: text("created_by_name"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})

// v2 per-vehicle-type rules; v3 uses the notice_interval_* workflow settings instead

export const noticeRules = pgTable("notice_rules", {
  id: uuid("id").primaryKey().defaultRandom(),

  vehicleType: vehicleTypeEnum("vehicle_type").notNull(),

  crimeType: text("crime_type").notNull(),

  noticesRequired: integer("notices_required").notNull().default(3),

  intervalDays: integer("interval_days").array().notNull(), // e.g. [7, 7] = 7 days between 1st-2nd and 2nd-3rd

  deliveryMethods: noticeDeliveryMethodEnum("delivery_methods")
    .array()
    .notNull(),

  escalationDays: integer("escalation_days").notNull().default(30),

  isActive: boolean("is_active").notNull().default(true),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})
