import type { Request } from "express"
import { db } from "../db/index.js"
import { activityLogs } from "../db/schema/index.js"

export interface ActivityEntry {
  action: string
  summary: string
  entityType?: string
  entityId?: string
  entityRef?: string
  before?: unknown
  after?: unknown
  importJobId?: string
  approvalOrderId?: string
}

interface Actor {
  id: string | null
  name: string
  role: string
  stationId: string | null
  zoneIds: string[]
}

function actorFrom(req: Request): Actor {
  const u = req.user
  if (!u) return { id: null, name: "anonymous", role: "public", stationId: null, zoneIds: [] }
  return {
    id: u.sub,
    name: u.name,
    role: u.role,
    stationId: u.policeStationId ?? null,
    zoneIds: u.role === "SHO" ? (u.stationZoneId ? [u.stationZoneId] : []) : u.zoneIds,
  }
}

// Never throws: a failed log write must not fail the business action it describes
export async function logActivity(req: Request, entry: ActivityEntry, actorOverride?: Partial<Actor>): Promise<void> {
  const actor = { ...actorFrom(req), ...actorOverride }
  try {
    await db.insert(activityLogs).values({
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      actorStationId: actor.stationId,
      actorZoneIds: actor.zoneIds,
      action: entry.action,
      summary: entry.summary,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      entityRef: entry.entityRef ?? null,
      beforeValue: entry.before ?? null,
      afterValue: entry.after ?? null,
      importJobId: entry.importJobId ?? null,
      approvalOrderId: entry.approvalOrderId ?? null,
      ipAddress: req.ip ?? null,
    })
  } catch (err) {
    console.error("[activity] failed to write log entry", entry.action, err)
  }
}
