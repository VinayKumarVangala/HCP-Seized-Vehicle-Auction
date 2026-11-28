import { pgTable, pgEnum, text, timestamp, boolean, uuid } from "drizzle-orm/pg-core"
import { policeStations } from "./vehicles.js"

export const roleEnum = pgEnum("role_code", [
  "PS",
  "SHO",
  "Legal",
  "AuctionCell",
  "Finance",
  "Admin",
  "Bidder",
  "CommitteeMember",
  "DCP",
  "RTOInspector",
])

export const userStatusEnum = pgEnum("user_status", ["active", "inactive", "suspended"])

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: text("employee_id").notNull().unique(),
  name: text("name").notNull(),
  role: roleEnum("role").notNull(),
  policeStationId: uuid("police_station_id").references(() => policeStations.id),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull(),
  passwordHash: text("password_hash").notNull(),
  status: userStatusEnum("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const refreshTokens = pgTable("refresh_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
