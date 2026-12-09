import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  boolean,
  uuid,
  integer,
  jsonb,
} from "drizzle-orm/pg-core"

import { policeStations } from "./vehicles.js"

export const ROLE_CODES = [
  "SuperAdmin",

  "SHO",

  "PoliceAdmin",

  "RTOInspector",

  "AuctionIncharge",

  "AuctionAdmin",
] as const

export type RoleCode = typeof ROLE_CODES[number]

export const roleEnum = pgEnum("role_code", ROLE_CODES)

export const userStatusEnum = pgEnum("user_status", [
  "active",
  "inactive",
  "suspended",
])

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),

  employeeId: text("employee_id").notNull().unique(),

  name: text("name").notNull(),

  role: roleEnum("role").notNull(),

  policeStationId: uuid("police_station_id").references(
    () => policeStations.id,
  ),

  // Empty array = city-wide (Police Admin / Auction Incharge only)

  zoneIds: jsonb("zone_ids").$type<string[]>().notNull().default([]),

  email: text("email").notNull().unique(),

  phone: text("phone").notNull(),

  passwordHash: text("password_hash").notNull(),

  status: userStatusEnum("status").notNull().default("active"),

  // Bumped on deactivate / role, scope or password change to revoke existing JWTs

  tokenVersion: integer("token_version").notNull().default(0),

  failedLoginCount: integer("failed_login_count").notNull().default(0),

  lockedUntil: timestamp("locked_until", { withTimezone: true }),

  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),

  mustChangePassword: boolean("must_change_password").notNull().default(true),

  createdBy: uuid("created_by"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
})
