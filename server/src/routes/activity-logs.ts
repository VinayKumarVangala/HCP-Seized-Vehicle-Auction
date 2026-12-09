import { Router } from "express"
import type { Request } from "express"
import { z } from "zod"
import { and, desc, eq, gte, inArray, like, lte, or, sql, type SQL } from "drizzle-orm"
import { db } from "../db/index.js"
import { activityLogs } from "../db/schema/index.js"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"

const router = Router()

const POLICE_SUBORDINATES = ["SHO"]
const AUCTION_SUBORDINATES = ["AuctionIncharge", "RTOInspector"]

// D4: own actions for everyone; admins also see their subordinate roles; Super Admin sees all
export function activityScope(req: Request): SQL | undefined {
  const u = req.user!
  const own = eq(activityLogs.actorId, u.sub)
  switch (u.role) {
    case "SuperAdmin":
      return undefined
    case "PoliceAdmin": {
      const subordinates = inArray(activityLogs.actorRole, POLICE_SUBORDINATES)
      if (u.zoneIds.length === 0) return or(own, subordinates)
      return or(
        own,
        and(subordinates, sql`${activityLogs.actorZoneIds} ?| ${sql.param(u.zoneIds)}::text[]`),
      )
    }
    case "AuctionAdmin":
      return or(own, inArray(activityLogs.actorRole, AUCTION_SUBORDINATES))
    default:
      return own
  }
}

const listSchema = z.object({
  actorId: z.string().uuid().optional(),
  action: z.string().max(64).optional(),
  entityType: z.string().max(64).optional(),
  entityId: z.string().max(64).optional(),
  importJobId: z.string().uuid().optional(),
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})

router.get("/", requireAuth, validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const conditions: SQL[] = []
  const scope = activityScope(req)
  if (scope) conditions.push(scope)
  if (q.actorId) conditions.push(eq(activityLogs.actorId, q.actorId))
  if (q.action) conditions.push(like(activityLogs.action, `${q.action.replace(/[%_]/g, "")}%`))
  if (q.entityType) conditions.push(eq(activityLogs.entityType, q.entityType))
  if (q.entityId) conditions.push(eq(activityLogs.entityId, q.entityId))
  if (q.importJobId) conditions.push(eq(activityLogs.importJobId, q.importJobId))
  if (q.from) conditions.push(gte(activityLogs.createdAt, new Date(q.from)))
  if (q.to) conditions.push(lte(activityLogs.createdAt, new Date(q.to)))

  const where = conditions.length ? and(...conditions) : undefined

  const [rows, [count]] = await Promise.all([
    db
      .select()
      .from(activityLogs)
      .where(where)
      .orderBy(desc(activityLogs.createdAt))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ total: sql<number>`count(*)::int` }).from(activityLogs).where(where),
  ])

  res.json({
    data: rows,
    total: count?.total ?? 0,
    page: q.page,
    limit: q.limit,
    totalPages: Math.ceil((count?.total ?? 0) / q.limit),
  })
})

export default router
