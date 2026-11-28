import { Router } from "express"
import { z } from "zod"
import { db } from "../db/index.js"
import { vehicles } from "../db/schema/index.js"
import { eq, or, ilike, and, ne } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { requireAuth } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const router = Router()

const VEHICLE_TYPES = ["2W", "3W", "LMV", "LGV", "MMV", "HMV", "Farm", "Construction", "Special"] as const

const vehicleSearchSchema = z.object({
  search: z.string().optional(),
  registrationNumber: z.string().optional(),
  chassisNumber: z.string().optional(),
  engineNumber: z.string().optional(),
  trNumber: z.string().optional(),
  vehicleType: z.enum(VEHICLE_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(25),
})

router.get("/", requireAuth, validate(vehicleSearchSchema, "query"), async (req, res) => {
  const { search, registrationNumber, chassisNumber, engineNumber, trNumber, page, limit } =
    req.query as unknown as z.infer<typeof vehicleSearchSchema>

  let query = db.select().from(vehicles).$dynamic()

  const conditions = []
  if (registrationNumber) conditions.push(ilike(vehicles.registrationNumber, `%${registrationNumber}%`))
  if (chassisNumber) conditions.push(ilike(vehicles.chassisNumber, `%${chassisNumber}%`))
  if (engineNumber) conditions.push(ilike(vehicles.engineNumber, `%${engineNumber}%`))
  if (trNumber) conditions.push(ilike(vehicles.trNumber, `%${trNumber}%`))
  if (search) {
    conditions.push(
      or(
        ilike(vehicles.registrationNumber, `%${search}%`),
        ilike(vehicles.chassisNumber, `%${search}%`),
        ilike(vehicles.engineNumber, `%${search}%`),
        ilike(vehicles.ownerName, `%${search}%`),
        ilike(vehicles.make, `%${search}%`),
        ilike(vehicles.model, `%${search}%`),
      ),
    )
  }

  if (conditions.length > 0) {
    query = query.where(conditions.length === 1 ? conditions[0]! : and(...conditions))
  }

  const offset = (page - 1) * limit
  const rows = await query.limit(limit).offset(offset)

  res.json({
    data: rows,
    total: rows.length,
    page,
    limit,
    totalPages: Math.ceil(rows.length / limit),
  })
})

router.get("/:id", requireAuth, async (req, res) => {
  const [row] = await db
    .select()
    .from(vehicles)
    .where(eq(vehicles.id, req.params.id as string))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Vehicle not found")
  res.json(row)
})

const vehicleCreateSchema = z.object({
  registrationNumber: z.string().min(1),
  chassisNumber: z.string().min(1),
  engineNumber: z.string().min(1),
  trNumber: z.string().optional(),
  vehicleType: z.enum(VEHICLE_TYPES),
  vehicleSubCategory: z.string().optional(),
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().min(1900).max(2030),
  color: z.string().min(1),
  fuelType: z.string().min(1),
  ownerName: z.string().min(1),
  ownerAddress: z.string().min(1),
  ownerPhone: z.string().optional(),
  rcNumber: z.string().optional(),
  rcExpiry: z.string().optional(),
  insuranceNumber: z.string().optional(),
  insuranceExpiry: z.string().optional(),
  fitnessNumber: z.string().optional(),
  fitnessExpiry: z.string().optional(),
  hypothecation: z.string().optional(),
  currentValue: z.number().optional(),
})

router.post(
  "/check-duplicate",
  requireAuth,
  validate(
    z.object({
      registrationNumber: z.string().optional(),
      chassisNumber: z.string().optional(),
      engineNumber: z.string().optional(),
      excludeId: z.string().uuid().optional(),
    }),
  ),
  async (req, res) => {
    const { registrationNumber, chassisNumber, engineNumber, excludeId } = req.body as {
      registrationNumber?: string
      chassisNumber?: string
      engineNumber?: string
      excludeId?: string
    }

    const conditions = []
    if (registrationNumber) conditions.push(ilike(vehicles.registrationNumber, registrationNumber))
    if (chassisNumber) conditions.push(ilike(vehicles.chassisNumber, chassisNumber))
    if (engineNumber) conditions.push(ilike(vehicles.engineNumber, engineNumber))

    if (conditions.length === 0) {
      res.json({ duplicates: [] })
      return
    }

    let query = db.select().from(vehicles).where(or(...conditions)).$dynamic()
    if (excludeId) query = query.where(ne(vehicles.id, excludeId))
    const rows = await query

    const duplicates = rows.map((v) => ({
      id: v.id,
      registrationNumber: v.registrationNumber,
      chassisNumber: v.chassisNumber,
      engineNumber: v.engineNumber,
      make: v.make,
      model: v.model,
    }))

    res.json({ duplicates })
  },
)

router.post("/", requireAuth, validate(vehicleCreateSchema), async (req, res) => {
  const data = req.body as z.infer<typeof vehicleCreateSchema>

  // Duplicate detection
  const existing = await db
    .select({ id: vehicles.id, registrationNumber: vehicles.registrationNumber })
    .from(vehicles)
    .where(
      or(
        eq(vehicles.registrationNumber, data.registrationNumber),
        eq(vehicles.chassisNumber, data.chassisNumber),
        eq(vehicles.engineNumber, data.engineNumber),
      ),
    )
    .limit(1)

  if (existing.length > 0) {
    throw new AppError(409, "DUPLICATE_VEHICLE", "A vehicle with this registration, chassis, or engine number already exists", {
      existingId: [existing[0]!.id],
    })
  }

  const [created] = await db
    .insert(vehicles)
    .values({
      registrationNumber: data.registrationNumber,
      chassisNumber: data.chassisNumber,
      engineNumber: data.engineNumber,
      trNumber: data.trNumber ?? null,
      vehicleType: data.vehicleType,
      vehicleSubCategory: data.vehicleSubCategory ?? null,
      make: data.make,
      model: data.model,
      year: data.year,
      color: data.color,
      fuelType: data.fuelType,
      ownerName: data.ownerName,
      ownerAddress: data.ownerAddress,
      ownerPhone: data.ownerPhone ?? null,
      rcNumber: data.rcNumber ?? null,
      rcExpiry: data.rcExpiry ?? null,
      insuranceNumber: data.insuranceNumber ?? null,
      insuranceExpiry: data.insuranceExpiry ?? null,
      fitnessNumber: data.fitnessNumber ?? null,
      fitnessExpiry: data.fitnessExpiry ?? null,
      hypothecation: data.hypothecation ?? null,
      currentValue: data.currentValue?.toString() ?? null,
    })
    .returning()

  res.status(201).json(created)
})

export default router
