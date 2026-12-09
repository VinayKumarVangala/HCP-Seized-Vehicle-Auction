// Organisation hierarchy (ranges → zones → divisions) and police station master
import { Router } from "express"
import { z } from "zod"
import { and, asc, eq, ilike, or, sql, type SQL } from "drizzle-orm"
import { db } from "../db/index.js"
import { ranges, zones, divisions, policeStations } from "../db/schema/index.js"
import { idParam, validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"
import { can, requirePermission } from "../lib/permissions.js"
import { assertStationInScope, stationScope } from "../lib/scope.js"
import { logActivity } from "../lib/activity.js"

// ── Hierarchy ───────────────────────────────────────────────────────────────
export const orgRouter = Router()

orgRouter.get("/tree", requireAuth, async (_req, res) => {
  const [rangeRows, zoneRows, divisionRows, counts] = await Promise.all([
    db.select().from(ranges).orderBy(asc(ranges.name)),
    db.select().from(zones).orderBy(asc(zones.name)),
    db.select().from(divisions).orderBy(asc(divisions.name)),
    db
      .select({
        divisionId: policeStations.divisionId,
        lawAndOrder: sql<number>`count(*) filter (where ${policeStations.wing} = 'LawAndOrder' and ${policeStations.isActive})::int`,
        traffic: sql<number>`count(*) filter (where ${policeStations.wing} = 'Traffic' and ${policeStations.isActive})::int`,
      })
      .from(policeStations)
      .groupBy(policeStations.divisionId),
  ])
  const countBy = new Map(counts.map((c) => [c.divisionId, c]))

  res.json(
    rangeRows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      headedBy: r.headedBy,
      zones: zoneRows
        .filter((z) => z.rangeId === r.id)
        .map((z) => ({
          id: z.id,
          code: z.code,
          name: z.name,
          isActive: z.isActive,
          divisions: divisionRows
            .filter((d) => d.zoneId === z.id)
            .map((d) => ({
              id: d.id,
              code: d.code,
              name: d.name,
              isActive: d.isActive,
              stationCounts: {
                lawAndOrder: countBy.get(d.id)?.lawAndOrder ?? 0,
                traffic: countBy.get(d.id)?.traffic ?? 0,
              },
            })),
        })),
    })),
  )
})

// ── Police stations ─────────────────────────────────────────────────────────
export const policeStationsRouter = Router()

const stationColumns = {
  id: policeStations.id,
  stationCode: policeStations.stationCode,
  name: policeStations.name,
  sourceName: policeStations.sourceName,
  wing: policeStations.wing,
  divisionId: policeStations.divisionId,
  divisionName: divisions.name,
  zoneId: zones.id,
  zoneName: zones.name,
  district: policeStations.district,
  address: policeStations.address,
  phone: policeStations.phone,
  isActive: policeStations.isActive,
  updatedAt: policeStations.updatedAt,
}

function stationQuery() {
  return db
    .select(stationColumns)
    .from(policeStations)
    .leftJoin(divisions, eq(policeStations.divisionId, divisions.id))
    .leftJoin(zones, eq(divisions.zoneId, zones.id))
}

const listSchema = z.object({
  zoneId: z.string().uuid().optional(),
  divisionId: z.string().uuid().optional(),
  wing: z.enum(["LawAndOrder", "Traffic"]).optional(),
  q: z.string().trim().max(64).optional(),
  includeInactive: z.enum(["true", "false"]).optional(),
})

policeStationsRouter.get("/", requireAuth, validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>
  const conditions: SQL[] = []
  const scope = stationScope(req.user!, policeStations.id)
  if (scope) conditions.push(scope)
  if (!(q.includeInactive === "true" && can(req.user!.role, "masters:manage"))) {
    conditions.push(eq(policeStations.isActive, true))
  }
  if (q.zoneId) conditions.push(eq(zones.id, q.zoneId))
  if (q.divisionId) conditions.push(eq(policeStations.divisionId, q.divisionId))
  if (q.wing) conditions.push(eq(policeStations.wing, q.wing))
  if (q.q) {
    const term = `%${q.q.replace(/[%_]/g, "")}%`
    conditions.push(or(ilike(policeStations.name, term), ilike(policeStations.stationCode, term))!)
  }
  const rows = await stationQuery()
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(zones.name), asc(divisions.name), asc(policeStations.name))
  res.json(rows)
})

async function stationById(id: string) {
  const [row] = await stationQuery().where(eq(policeStations.id, id)).limit(1)
  return row ?? null
}

policeStationsRouter.get("/:id", requireAuth, async (req, res) => {
  const id = idParam(req)
  await assertStationInScope(req.user!, id)
  const row = await stationById(id)
  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")
  res.json(row)
})

const stationCodePattern = /^[A-Z0-9-]{3,32}$/

const createSchema = z.object({
  stationCode: z.string().trim().toUpperCase().regex(stationCodePattern, "Use 3–32 capital letters, digits or hyphens"),
  name: z.string().trim().min(2).max(120),
  wing: z.enum(["LawAndOrder", "Traffic"]),
  divisionId: z.string().uuid(),
  address: z.string().trim().max(300).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\- ]{6,20}$/, "Enter a valid phone number")
    .optional()
    .or(z.literal("")),
})

const updateSchema = createSchema.partial().extend({ isActive: z.boolean().optional() })

async function assertDivision(divisionId: string) {
  const [d] = await db.select({ id: divisions.id }).from(divisions).where(eq(divisions.id, divisionId)).limit(1)
  if (!d) throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", { divisionId: ["Unknown division"] })
}

async function assertCodeFree(stationCode: string, exceptId?: string) {
  const [d] = await db
    .select({ id: policeStations.id })
    .from(policeStations)
    .where(eq(policeStations.stationCode, stationCode))
    .limit(1)
  if (d && d.id !== exceptId) {
    throw new AppError(409, "DUPLICATE", "Station code already exists", { stationCode: ["Already used by another station"] })
  }
}

policeStationsRouter.post("/", requireAuth, requirePermission("masters:manage"), validate(createSchema), async (req, res) => {
  const body = req.body as z.infer<typeof createSchema>
  await assertDivision(body.divisionId)
  await assertCodeFree(body.stationCode)
  const [created] = await db
    .insert(policeStations)
    .values({
      stationCode: body.stationCode,
      name: body.name,
      wing: body.wing,
      divisionId: body.divisionId,
      address: body.address || null,
      phone: body.phone || null,
    })
    .returning({ id: policeStations.id })
  const row = await stationById(created!.id)
  await logActivity(req, {
    action: "station.create",
    summary: `Added police station ${body.name} (${body.wing === "Traffic" ? "Traffic" : "Law & Order"})`,
    entityType: "police_station",
    entityId: created!.id,
    entityRef: body.stationCode,
    after: row,
  })
  res.status(201).json(row)
})

policeStationsRouter.patch("/:id", requireAuth, requirePermission("masters:manage"), validate(updateSchema), async (req, res) => {
  const id = idParam(req)
  const before = await stationById(id)
  if (!before) throw new AppError(404, "NOT_FOUND", "Record not found")
  const body = req.body as z.infer<typeof updateSchema>
  if (body.divisionId) await assertDivision(body.divisionId)
  if (body.stationCode) await assertCodeFree(body.stationCode, id)

  await db
    .update(policeStations)
    .set({
      ...(body.stationCode !== undefined && { stationCode: body.stationCode }),
      ...(body.name !== undefined && { name: body.name }),
      ...(body.wing !== undefined && { wing: body.wing }),
      ...(body.divisionId !== undefined && { divisionId: body.divisionId }),
      ...(body.address !== undefined && { address: body.address || null }),
      ...(body.phone !== undefined && { phone: body.phone || null }),
      ...(body.isActive !== undefined && { isActive: body.isActive }),
      updatedAt: new Date(),
    })
    .where(eq(policeStations.id, id))

  const after = await stationById(id)
  await logActivity(req, {
    action: "station.update",
    summary: `Updated police station ${after!.name}`,
    entityType: "police_station",
    entityId: id,
    entityRef: after!.stationCode,
    before,
    after,
  })
  res.json(after)
})
