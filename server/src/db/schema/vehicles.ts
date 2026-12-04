import { pgTable, pgEnum, text, timestamp, integer, numeric, boolean, uuid, jsonb } from "drizzle-orm/pg-core"
import { divisions } from "./org.js"

export const vehicleTypeEnum = pgEnum("vehicle_type", [
  "2W",
  "3W",
  "LMV",
  "LGV",
  "MMV",
  "HMV",
  "Farm",
  "Construction",
  "Special",
])

export const sourceDepartmentEnum = pgEnum("source_department", [
  "Traffic",
  "LawAndOrder",
  "Abandoned",
])

export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
})

export const stationWingEnum = pgEnum("station_wing", ["LawAndOrder", "Traffic"])

export const policeStations = pgTable("police_stations", {
  id: uuid("id").primaryKey().defaultRandom(),
  stationCode: text("station_code").notNull().unique(),
  name: text("name").notNull(),
  // Spelling as published on the HCP "Know Your PS" page, kept for traceability
  sourceName: text("source_name"),
  wing: stationWingEnum("wing").notNull().default("LawAndOrder"),
  divisionId: uuid("division_id").references(() => divisions.id),
  district: text("district").notNull().default("Hyderabad"),
  address: text("address"),
  phone: text("phone"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const vehicles = pgTable("vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),
  registrationNumber: text("registration_number").notNull().unique(),
  chassisNumber: text("chassis_number").notNull().unique(),
  engineNumber: text("engine_number").notNull().unique(),
  trNumber: text("tr_number"),
  vehicleType: vehicleTypeEnum("vehicle_type").notNull(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  year: integer("year").notNull(),
  color: text("color").notNull(),
  fuelType: text("fuel_type").notNull(),
  ownerName: text("owner_name").notNull(),
  ownerAddress: text("owner_address").notNull(),
  ownerPhone: text("owner_phone"),
  rcNumber: text("rc_number"),
  rcExpiry: text("rc_expiry"),
  insuranceNumber: text("insurance_number"),
  insuranceExpiry: text("insurance_expiry"),
  fitnessNumber: text("fitness_number"),
  fitnessExpiry: text("fitness_expiry"),
  hypothecation: text("hypothecation"),
  currentValue: numeric("current_value", { precision: 12, scale: 2 }),
  vehicleSubCategory: text("vehicle_sub_category"),
  vahanVerified: boolean("vahan_verified").notNull().default(false),
  vahanData: jsonb("vahan_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const collectionStatusEnum = pgEnum("collection_status", [
  "draft",
  "submitted",
  "pending_sho_approval",
  "sho_approved",
  "sho_rejected",
  "pending_tgpau",
  "tgpau_cleared",
  "notice_in_progress",
  "notices_complete",
  "unclaimed",
  "proclamation_pending",
  "proclamation_published",
  "claim_period_active",
  "claim_period_expired",
  "claim_accepted",
  "rto_pending",
  "rto_inspected",
  "auction_proposal_pending",
  "cp_approved",
  "in_auction",
  "auctioned_sold",
  "auctioned_unsold",
  "returned_to_owner",
  "scrapped",
  "court_stay",
])

export const vehicleCollectionRecords = pgTable("vehicle_collection_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  collectionNumber: text("collection_number").notNull().unique(),
  vehicleId: uuid("vehicle_id")
    .notNull()
    .references(() => vehicles.id),
  policeStationId: uuid("police_station_id")
    .notNull()
    .references(() => policeStations.id),
  sourceDepartment: sourceDepartmentEnum("source_department").notNull(),
  collectedBy: uuid("collected_by").notNull(),
  collectedByName: text("collected_by_name").notNull(),
  collectionDate: timestamp("collection_date", { withTimezone: true }).notNull(),
  collectionLocation: text("collection_location").notNull(),
  collectionReason: text("collection_reason").notNull(),
  firNumber: text("fir_number"),
  firDate: text("fir_date"),
  caseReference: text("case_reference"),
  storageLocation: text("storage_location").notNull(),
  status: collectionStatusEnum("status").notNull().default("draft"),
  shoApprovedBy: uuid("sho_approved_by"),
  shoApprovedByName: text("sho_approved_by_name"),
  shoApprovedAt: timestamp("sho_approved_at", { withTimezone: true }),
  rejectionReason: text("rejection_reason"),
  eligibleForAuction: boolean("eligible_for_auction").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const overallConditionEnum = pgEnum("overall_condition", ["good", "fair", "poor", "scrap"])

export const vehicleConditionRecords = pgTable("vehicle_condition_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  collectionRecordId: uuid("collection_record_id")
    .notNull()
    .references(() => vehicleCollectionRecords.id),
  overallCondition: overallConditionEnum("overall_condition").notNull(),
  removablePartsPresent: jsonb("removable_parts_present").$type<string[]>().notNull().default([]),
  damageNotes: text("damage_notes").notNull().default(""),
  conditionPhotoUrls: jsonb("condition_photo_urls").$type<string[]>().notNull().default([]),
  recordedBy: uuid("recorded_by").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
})

export const custodyTransfers = pgTable("custody_transfers", {
  id: uuid("id").primaryKey().defaultRandom(),
  vehicleId: uuid("vehicle_id")
    .notNull()
    .references(() => vehicles.id),
  fromLocation: text("from_location").notNull(),
  toLocation: text("to_location").notNull(),
  transferReason: text("transfer_reason").notNull(),
  transferredBy: uuid("transferred_by").notNull(),
  transferredByName: text("transferred_by_name").notNull(),
  transferDate: timestamp("transfer_date", { withTimezone: true }).notNull(),
  receivedBy: text("received_by"),
  receivedAt: timestamp("received_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
