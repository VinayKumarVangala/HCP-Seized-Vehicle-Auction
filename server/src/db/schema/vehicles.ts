import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  uuid,
  jsonb,
  pgSequence,
} from "drizzle-orm/pg-core"

import { sql } from "drizzle-orm"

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

// v3: the department that collected the vehicle, taken from the station's wing (FEATv3 Q2)

export const SOURCE_DEPARTMENTS = ["Traffic", "LawAndOrder"] as const

export const sourceDepartmentEnum = pgEnum("vehicle_source", SOURCE_DEPARTMENTS)

// How the vehicle came into police custody (was the third "source" value in v2)

export const COLLECTION_NATURES = [
  "Seized",

  "Abandoned",

  "Deposited",

  "Accident",
] as const

export const collectionNatureEnum = pgEnum(
  "collection_nature",

  COLLECTION_NATURES,
)

export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),

  code: text("code").notNull().unique(),

  name: text("name").notNull(),

  isActive: boolean("is_active").notNull().default(true),
})

export const stationWingEnum = pgEnum("station_wing", [
  "LawAndOrder",

  "Traffic",
])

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

  createdAt: timestamp("created_at", { withTimezone: true })

    .notNull()

    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })

    .notNull()

    .defaultNow(),
})

export const vehicles = pgTable("vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),

  // Missing for vehicles without plates (TR number or chassis only)

  registrationNumber: text("registration_number").unique(),

  chassisNumber: text("chassis_number").notNull().unique(),

  engineNumber: text("engine_number").unique(),

  trNumber: text("tr_number"),

  vehicleType: vehicleTypeEnum("vehicle_type").notNull(),

  make: text("make").notNull(),

  model: text("model"),

  year: integer("year"),

  color: text("color").notNull(),

  fuelType: text("fuel_type"),

  // Owner details are often unknown for abandoned vehicles

  ownerName: text("owner_name"),

  ownerAddress: text("owner_address"),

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

  createdAt: timestamp("created_at", { withTimezone: true })

    .notNull()

    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })

    .notNull()

    .defaultNow(),
})

// v3 simplified lifecycle (FEATv3 §3). Police stage first, then the auction stage after hand-off.

export const VEHICLE_STATUSES = [
  "registered",

  "tgpau_pending",

  "tgpau_cleared",

  "tgpau_blocked",

  "notice_1",

  "notice_2",

  "notice_3",

  "notices_complete",

  "unclaimed",

  "proclamation_pending",

  "proclaimed",

  "claim_period_active",

  "claim_under_review",

  "returned_to_owner",

  "claim_period_expired",

  "rto_forwarded",

  "scrap",

  "roadworthy",

  "proposal_pending",

  "auction_approved",

  "in_auction",

  "sold",

  "unsold",

  "handed_over",

  "scrap_disposed",

  "on_hold_reclaim",

  "court_hold",
] as const

export type VehicleStatus = typeof VEHICLE_STATUSES[number]

export const collectionStatusEnum = pgEnum("vehicle_status", VEHICLE_STATUSES)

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

  collectionNature: collectionNatureEnum("collection_nature")

    .notNull()

    .default("Seized"),

  collectedBy: uuid("collected_by").notNull(),

  collectedByName: text("collected_by_name").notNull(),

  collectionDate: timestamp("collection_date", {
    withTimezone: true,
  }).notNull(),

  collectionLocation: text("collection_location").notNull(),

  collectionReason: text("collection_reason"),

  firNumber: text("fir_number"),

  firDate: text("fir_date"),

  caseReference: text("case_reference"),

  storageLocation: text("storage_location").notNull(),

  status: collectionStatusEnum("status").notNull().default("registered"),

  eligibleForAuction: boolean("eligible_for_auction").notNull().default(false),

  // v3.6: reference shown on the public portal instead of the internal id (HCP-UV-2026-001234)

  publicRef: text("public_ref")

    .notNull()

    .unique()

    .default(
      sql`'HCP-UV-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || lpad(nextval('public_ref_seq')::text, 6, '0')`,
    ),

  createdAt: timestamp("created_at", { withTimezone: true })

    .notNull()

    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })

    .notNull()

    .defaultNow(),
})

export const publicRefSeq = pgSequence("public_ref_seq", { startWith: 1 })

export const overallConditionEnum = pgEnum("overall_condition", [
  "good",

  "fair",

  "poor",

  "scrap",
])

export const vehicleConditionRecords = pgTable("vehicle_condition_records", {
  id: uuid("id").primaryKey().defaultRandom(),

  collectionRecordId: uuid("collection_record_id")

    .notNull()

    .references(() => vehicleCollectionRecords.id),

  overallCondition: overallConditionEnum("overall_condition").notNull(),

  removablePartsPresent: jsonb("removable_parts_present")

    .$type<string[]>()

    .notNull()

    .default([]),

  damageNotes: text("damage_notes").notNull().default(""),

  conditionPhotoUrls: jsonb("condition_photo_urls")

    .$type<string[]>()

    .notNull()

    .default([]),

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

  createdAt: timestamp("created_at", { withTimezone: true })

    .notNull()

    .defaultNow(),
})
