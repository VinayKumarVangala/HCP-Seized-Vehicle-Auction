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

  if (!u)
    return {
      id: null,
      name: "anonymous",
      role: "public",
      stationId: null,
      zoneIds: [],
    }

  return {
    id: u.sub,

    name: u.name,

    role: u.role,

    stationId: u.policeStationId ?? null,

    zoneIds:
      u.role === "SHO" ? (u.stationZoneId ? [u.stationZoneId] : []) : u.zoneIds,
  }
}

function row(actor: Actor, entry: ActivityEntry, ip: string | null) {
  return {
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

    ipAddress: ip,
  }
}

const SYSTEM: Actor = {
  id: null,
  name: "SVAMS (scheduled)",
  role: "System",
  stationId: null,
  zoneIds: [],
}

// Never throws: a failed log write must not fail the business action it describes

export async function logActivity(
  req: Request,
  entry: ActivityEntry,
  actorOverride?: Partial<Actor>,
): Promise<void> {
  await logMany(req, [entry], actorOverride)
}

/** Several entries in one insert (e.g. one per vehicle moved by a batch action). `req` null = scheduled job. */

export async function logMany(
  req: Request | null,
  entries: ActivityEntry[],
  actorOverride?: Partial<Actor>,
): Promise<void> {
  if (!entries.length) return

  const actor = { ...(req ? actorFrom(req) : SYSTEM), ...actorOverride }

  const ip = req?.ip ?? null

  try {
    for (let i = 0; i < entries.length; i += 500)
      await db
        .insert(activityLogs)
        .values(entries.slice(i, i + 500).map((e) => row(actor, e, ip)))
  } catch (err) {
    console.error(
      "[activity] failed to write log entries",
      entries[0]?.action,
      err,
    )
  }
}
