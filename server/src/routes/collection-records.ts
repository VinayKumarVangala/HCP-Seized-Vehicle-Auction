import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import { vehicleCollectionRecords, vehicles, policeStations } from "../db/schema/index.js"
import { eq, and, ilike, or } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

const listSchema = z.object({
  search: z.string().optional(),
  status: z.string().optional(),
  policeStationId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(25),
})

router.get("/", requireAuth, validate(listSchema, "query"), async (req, res) => {
  const { search, status, policeStationId, page, limit } = req.query as unknown as z.infer<typeof listSchema>

  let query = db
    .select({
      record: vehicleCollectionRecords,
      vehicle: vehicles,
      station: policeStations,
    })
    .from(vehicleCollectionRecords)
    .leftJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
    .leftJoin(policeStations, eq(vehicleCollectionRecords.policeStationId, policeStations.id))
    .$dynamic()

  const conditions = []

  // Station-scoped query: PS officers see only their station's records
  if (req.user?.policeStationId && req.user.role === "SHO") {
    conditions.push(eq(vehicleCollectionRecords.policeStationId, req.user.policeStationId))
  }
  if (status) {
    conditions.push(eq(vehicleCollectionRecords.status, status as typeof vehicleCollectionRecords.status._.data))
  }
  if (policeStationId) {
    conditions.push(eq(vehicleCollectionRecords.policeStationId, policeStationId))
  }
  if (search) {
    conditions.push(
      or(
        ilike(vehicles.registrationNumber, `%${search}%`),
        ilike(vehicles.chassisNumber, `%${search}%`),
        ilike(vehicles.engineNumber, `%${search}%`),
        ilike(vehicles.trNumber, `%${search}%`),
        ilike(vehicleCollectionRecords.collectionNumber, `%${search}%`),
      ),
    )
  }

  if (conditions.length > 0) {
    query = query.where(conditions.length === 1 ? conditions[0]! : and(...conditions))
  }

  const offset = (page - 1) * limit
  const rows = await query.limit(limit).offset(offset)
  const data = rows.map((r) => ({ ...r.record, vehicle: r.vehicle, station: r.station }))

  res.json({
    data,
    total: data.length,
    page,
    limit,
    totalPages: Math.ceil(data.length / limit),
  })
})

router.get("/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select({
      record: vehicleCollectionRecords,
      vehicle: vehicles,
      station: policeStations,
    })
    .from(vehicleCollectionRecords)
    .leftJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))
    .leftJoin(policeStations, eq(vehicleCollectionRecords.policeStationId, policeStations.id))
    .where(eq(vehicleCollectionRecords.id, req.params.id as string))
    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Collection record not found")
  res.json({ ...row.record, vehicle: row.vehicle, station: row.station })
})

const createSchema = z.object({
  vehicleId: z.string().uuid(),
  policeStationId: z.string().uuid().optional(),
  sourceDepartment: z.enum(["Traffic", "LawAndOrder", "Abandoned"]),
  collectedByName: z.string().min(1),
  collectionDate: z.string().min(1),
  collectionLocation: z.string().min(1),
  collectionReason: z.string().min(1),
  storageLocation: z.string().min(1),
  firNumber: z.string().optional(),
  firDate: z.string().optional(),
  caseReference: z.string().optional(),
})

router.post("/", requireAuth, validate(createSchema), async (req, res) => {
  const data = req.body as z.infer<typeof createSchema>

  if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")

  // Generate collection number: HYD-YYYY-NNNNNN
  const year = new Date().getFullYear()
  const count = await db.select().from(vehicleCollectionRecords)
  const seq = String(count.length + 1).padStart(6, "0")
  const collectionNumber = `HYD-${year}-${seq}`

  const [created] = await db
    .insert(vehicleCollectionRecords)
    .values({
      collectionNumber,
      vehicleId: data.vehicleId,
      policeStationId: data.policeStationId ?? req.user.policeStationId ?? (() => { throw new AppError(400, "MISSING_STATION", "policeStationId is required") })(),
      sourceDepartment: data.sourceDepartment,
      collectedBy: req.user.sub,
      collectedByName: data.collectedByName,
      collectionDate: new Date(data.collectionDate),
      collectionLocation: data.collectionLocation,
      collectionReason: data.collectionReason,
      storageLocation: data.storageLocation,
      firNumber: data.firNumber ?? null,
      firDate: data.firDate ?? null,
      caseReference: data.caseReference ?? null,
      status: "draft",
    })
    .returning()

  res.status(201).json(created)
})

const updateStatusSchema = z.object({
  status: z.string().min(1),
  rejectionReason: z.string().optional(),
  shoApprovedByName: z.string().optional(),
})

router.patch("/:id/status", requireAuth, validate(updateStatusSchema), async (req, res) => {
  const { status, rejectionReason, shoApprovedByName } = req.body as z.infer<typeof updateStatusSchema>

  const [existing] = await db
    .select()
    .from(vehicleCollectionRecords)
    .where(eq(vehicleCollectionRecords.id, req.params.id as string))
    .limit(1)

  if (!existing) throw new AppError(404, "NOT_FOUND", "Collection record not found")

  const updates: Partial<typeof vehicleCollectionRecords.$inferInsert> = {
    status: status as typeof vehicleCollectionRecords.status._.data,
    updatedAt: new Date(),
  }

  if (rejectionReason) updates.rejectionReason = rejectionReason
  if (status === "sho_approved" && req.user) {
    updates.shoApprovedBy = req.user.sub
    updates.shoApprovedByName = shoApprovedByName ?? req.user.employeeId
    updates.shoApprovedAt = new Date()
  }

  const [updated] = await db
    .update(vehicleCollectionRecords)
    .set(updates)
    .where(eq(vehicleCollectionRecords.id, req.params.id as string))
    .returning()

  res.json(updated)
})

export default router
