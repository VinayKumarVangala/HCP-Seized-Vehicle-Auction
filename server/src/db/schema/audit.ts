import { pgTable, text, timestamp, jsonb, uuid, index } from "drizzle-orm/pg-core"

// Append-only. No update/delete routes exist for this table.
export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id"),
    actorName: text("actor_name").notNull(),
    actorRole: text("actor_role").notNull(),
    // Scope snapshot at the time of the action, used to filter what admins may see
    actorStationId: uuid("actor_station_id"),
    actorZoneIds: jsonb("actor_zone_ids").$type<string[]>().notNull().default([]),
    action: text("action").notNull(),
    summary: text("summary").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    entityRef: text("entity_ref"),
    beforeValue: jsonb("before_value"),
    afterValue: jsonb("after_value"),
    importJobId: uuid("import_job_id"),
    approvalOrderId: uuid("approval_order_id"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activity_logs_actor_idx").on(t.actorId, t.createdAt),
    index("activity_logs_entity_idx").on(t.entityType, t.entityId),
    index("activity_logs_created_idx").on(t.createdAt),
  ],
)

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  recipientRole: text("recipient_role"),
  recipientId: uuid("recipient_id"),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  data: jsonb("data"),
  read: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const systemConfig = pgTable("system_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})
