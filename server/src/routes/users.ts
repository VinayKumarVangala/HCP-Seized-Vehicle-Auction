// Users and access (Super Admin: all roles; Auction Admin: Auction Incharge and Auction Inspector)

import { Router } from "express"

import type { Request } from "express"

import { z } from "zod"

import { and, asc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import { users, policeStations, zones, ROLE_CODES } from "../db/schema/index.js"

import type { RoleCode } from "../db/schema/index.js"

import { idParam, validate } from "../lib/validate.js"

import { requireAuth } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { MANAGEABLE_ROLES, requirePermission } from "../lib/permissions.js"

import { hashPassword, temporaryPassword } from "../lib/password.js"

import { logActivity } from "../lib/activity.js"

import { userProfile } from "./auth.js"

const router = Router()

router.use(requireAuth, requirePermission("user:manage"))

const ZONE_SCOPED: readonly RoleCode[] = ["PoliceAdmin", "AuctionIncharge"]

function manageable(req: Request): readonly RoleCode[] {
  return MANAGEABLE_ROLES[req.user!.role] ?? []
}

function assertCanManage(req: Request, role: RoleCode) {
  if (!manageable(req).includes(role)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You cannot manage accounts with this role",
    )
  }
}

const listColumns = {
  id: users.id,

  employeeId: users.employeeId,

  name: users.name,

  role: users.role,

  email: users.email,

  phone: users.phone,

  status: users.status,

  policeStationId: users.policeStationId,

  policeStationName: policeStations.name,

  zoneIds: users.zoneIds,

  lockedUntil: users.lockedUntil,

  lastLoginAt: users.lastLoginAt,

  mustChangePassword: users.mustChangePassword,

  createdAt: users.createdAt,
}

const listSchema = z.object({
  role: z.enum(ROLE_CODES).optional(),

  status: z.enum(["active", "inactive", "suspended"]).optional(),

  q: z.string().trim().max(64).optional(),

  policeStationId: z.string().uuid().optional(),

  page: z.coerce.number().int().min(1).default(1),

  limit: z.coerce.number().int().min(1).max(200).default(50),
})

router.get("/", validate(listSchema, "query"), async (req, res) => {
  const q = req.query as unknown as z.infer<typeof listSchema>

  const conditions: SQL[] = [inArray(users.role, [...manageable(req)])]

  if (q.role) conditions.push(eq(users.role, q.role))

  if (q.status) conditions.push(eq(users.status, q.status))

  if (q.policeStationId)
    conditions.push(eq(users.policeStationId, q.policeStationId))

  if (q.q) {
    const term = `%${q.q.replace(/[%_]/g, "")}%`

    conditions.push(
      or(
        ilike(users.name, term),
        ilike(users.employeeId, term),
        ilike(users.email, term),
      )!,
    )
  }

  const where = and(...conditions)

  const [rows, [count]] = await Promise.all([
    db

      .select(listColumns)

      .from(users)

      .leftJoin(policeStations, eq(users.policeStationId, policeStations.id))

      .where(where)

      .orderBy(asc(users.role), asc(users.employeeId))

      .limit(q.limit)

      .offset((q.page - 1) * q.limit),

    db.select({ total: sql<number>`count(*)::int` }).from(users).where(where),
  ])

  const total = count?.total ?? 0

  res.json({
    data: rows,
    total,
    page: q.page,
    limit: q.limit,
    totalPages: Math.ceil(total / q.limit),
  })
})

async function loadManaged(req: Request, id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)

  // Accounts outside the manager's remit are reported as missing

  if (!row || !manageable(req).includes(row.role))
    throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

router.get("/:id", async (req, res) => {
  const row = await loadManaged(req, idParam(req))

  res.json(await userProfile(row.id))
})

const phone = z
  .string()
  .trim()
  .regex(/^[0-9+\- ]{6,20}$/, "Enter a valid phone number")

const baseSchema = z.object({
  name: z.string().trim().min(2).max(120),

  role: z.enum(ROLE_CODES),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .max(200)
    .optional()
    .or(z.literal("")),

  phone,

  policeStationId: z.string().uuid().nullable().optional(),

  zoneIds: z.array(z.string().uuid()).max(20).optional(),
})

const createSchema = baseSchema.extend({
  employeeId: z

    .string()

    .trim()

    .toUpperCase()

    .regex(/^[A-Z0-9-]{3,32}$/, "Use 3–32 capital letters, digits or hyphens"),
})

const updateSchema = baseSchema
  .partial()
  .extend({ status: z.enum(["active", "inactive", "suspended"]).optional() })

// Normalises station / zone scope for the role and checks the referenced rows exist

async function resolveScope(
  role: RoleCode,
  policeStationId: string | null | undefined,
  zoneIds: string[] | undefined,
) {
  if (role === "SHO") {
    if (!policeStationId) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        policeStationId: ["An SHO account must be linked to a police station"],
      })
    }

    const [ps] = await db

      .select({ id: policeStations.id, isActive: policeStations.isActive })

      .from(policeStations)

      .where(eq(policeStations.id, policeStationId))

      .limit(1)

    if (!ps || !ps.isActive) {
      throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
        policeStationId: ["Unknown or inactive police station"],
      })
    }

    return { policeStationId, zoneIds: [] as string[] }
  }

  if (ZONE_SCOPED.includes(role)) {
    const unique = [...new Set(zoneIds ?? [])]

    if (unique.length) {
      const found = await db
        .select({ id: zones.id })
        .from(zones)
        .where(inArray(zones.id, unique))

      if (found.length !== unique.length) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Request validation failed",
          { zoneIds: ["Unknown zone"] },
        )
      }
    }

    return { policeStationId: null, zoneIds: unique }
  }

  return { policeStationId: null, zoneIds: [] as string[] }
}

async function assertUnique(
  employeeId: string | undefined,
  email: string | undefined,
  exceptId?: string,
) {
  const checks: SQL[] = []

  if (employeeId) checks.push(eq(users.employeeId, employeeId))

  if (email) checks.push(eq(users.email, email))

  if (!checks.length) return

  const clash = await db
    .select({ id: users.id, employeeId: users.employeeId, email: users.email })
    .from(users)
    .where(or(...checks))

  const other = clash.find((c) => c.id !== exceptId)

  if (!other) return

  const details: Record<string, string[]> = {}

  if (employeeId && other.employeeId === employeeId)
    details.employeeId = ["Already in use"]

  if (email && other.email === email) details.email = ["Already in use"]

  throw new AppError(
    409,
    "DUPLICATE",
    "Employee ID or email already exists",
    details,
  )
}

// Snapshot written to the activity log (never includes password hashes)

function auditView(u: typeof users.$inferSelect) {
  return {
    employeeId: u.employeeId,

    name: u.name,

    role: u.role,

    email: u.email,

    phone: u.phone,

    status: u.status,

    policeStationId: u.policeStationId,

    zoneIds: u.zoneIds,
  }
}

router.post("/", validate(createSchema), async (req, res) => {
  const body = req.body as z.infer<typeof createSchema>

  assertCanManage(req, body.role)

  const scope = await resolveScope(
    body.role,
    body.policeStationId,
    body.zoneIds,
  )

  const email = body.email || `${body.employeeId.toLowerCase()}@svams.local`

  await assertUnique(body.employeeId, email)

  const password = temporaryPassword()

  const [created] = await db

    .insert(users)

    .values({
      employeeId: body.employeeId,

      name: body.name,

      role: body.role,

      email,

      phone: body.phone,

      ...scope,

      passwordHash: await hashPassword(password),

      mustChangePassword: true,

      createdBy: req.user!.sub,
    })

    .returning()

  await logActivity(req, {
    action: "user.create",

    summary: `Created ${body.role} account ${body.employeeId}`,

    entityType: "user",

    entityId: created!.id,

    entityRef: body.employeeId,

    after: auditView(created!),
  })

  res
    .status(201)
    .json({ user: await userProfile(created!.id), temporaryPassword: password })
})

router.patch("/:id", validate(updateSchema), async (req, res) => {
  const id = idParam(req)

  const before = await loadManaged(req, id)

  const body = req.body as z.infer<typeof updateSchema>

  const role = body.role ?? before.role

  assertCanManage(req, role)

  if (
    id === req.user!.sub &&
    ((body.role && body.role !== before.role) ||
      (body.status && body.status !== "active"))
  ) {
    throw new AppError(
      400,
      "SELF_LOCKOUT",
      "You cannot change your own role or deactivate your own account",
    )
  }

  const scope = await resolveScope(
    role,

    body.policeStationId !== undefined
      ? body.policeStationId
      : before.policeStationId,

    body.zoneIds ?? before.zoneIds,
  )

  const email = body.email === "" ? undefined : body.email

  await assertUnique(undefined, email, id)

  // Role, scope or status changes revoke existing sessions (FEATv3 §10)

  const sameZones =
    scope.zoneIds.length === before.zoneIds.length &&
    scope.zoneIds.every((z) => before.zoneIds.includes(z))

  const revoke =
    role !== before.role ||
    scope.policeStationId !== before.policeStationId ||
    !sameZones ||
    (body.status !== undefined && body.status !== before.status)

  const [after] = await db

    .update(users)

    .set({
      ...(body.name !== undefined && { name: body.name }),

      ...(email !== undefined && { email }),

      ...(body.phone !== undefined && { phone: body.phone }),

      ...(body.status !== undefined && { status: body.status }),

      role,

      ...scope,

      ...(revoke && { tokenVersion: sql`${users.tokenVersion} + 1` }),

      updatedAt: new Date(),
    })

    .where(eq(users.id, id))

    .returning()

  await logActivity(req, {
    action:
      body.status && body.status !== before.status
        ? `user.status.${body.status}`
        : "user.update",

    summary:
      body.status && body.status !== before.status
        ? `Set ${before.employeeId} to ${body.status}`
        : `Updated account ${before.employeeId}${
            revoke ? " (sessions revoked)" : ""
          }`,

    entityType: "user",

    entityId: id,

    entityRef: before.employeeId,

    before: auditView(before),

    after: auditView(after!),
  })

  res.json(await userProfile(id))
})

router.post("/:id/reset-password", async (req, res) => {
  const id = idParam(req)

  const target = await loadManaged(req, id)

  if (id === req.user!.sub) {
    throw new AppError(
      400,
      "USE_CHANGE_PASSWORD",
      "Use Change password for your own account",
    )
  }

  const password = temporaryPassword()

  await db

    .update(users)

    .set({
      passwordHash: await hashPassword(password),

      mustChangePassword: true,

      failedLoginCount: 0,

      lockedUntil: null,

      tokenVersion: sql`${users.tokenVersion} + 1`,

      updatedAt: new Date(),
    })

    .where(eq(users.id, id))

  await logActivity(req, {
    action: "user.password.reset",

    summary: `Reset password for ${target.employeeId}`,

    entityType: "user",

    entityId: id,

    entityRef: target.employeeId,
  })

  res.json({ temporaryPassword: password })
})

router.post("/:id/unlock", async (req, res) => {
  const id = idParam(req)

  const target = await loadManaged(req, id)

  await db
    .update(users)
    .set({ failedLoginCount: 0, lockedUntil: null })
    .where(eq(users.id, id))

  await logActivity(req, {
    action: "user.unlock",

    summary: `Unlocked ${target.employeeId}`,

    entityType: "user",

    entityId: id,

    entityRef: target.employeeId,
  })

  res.json(await userProfile(id))
})

export default router
