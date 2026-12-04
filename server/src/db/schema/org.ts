import { pgTable, text, timestamp, uuid, boolean } from "drizzle-orm/pg-core"

// Hyderabad City Police hierarchy: Range → Zone (DCP) → Division (ACP) → Police Station
export const ranges = pgTable("ranges", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  headedBy: text("headed_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const zones = pgTable("zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  rangeId: uuid("range_id")
    .notNull()
    .references(() => ranges.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const divisions = pgTable("divisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  zoneId: uuid("zone_id")
    .notNull()
    .references(() => zones.id),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})
