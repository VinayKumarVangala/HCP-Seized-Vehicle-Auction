import { Router } from "express"
import type { Request } from "express"
import { z } from "zod"
import rateLimit from "express-rate-limit"
import { eq, sql } from "drizzle-orm"
import { db } from "../db/index.js"
import { users, policeStations, divisions, zones } from "../db/schema/index.js"
import { validate } from "../lib/validate.js"
import { AppError } from "../middleware/error.js"
import { loadAuthUser, requireAuth, signToken } from "../middleware/auth.js"
import { DUMMY_HASH, hashPassword, passwordProblem, verifyPassword } from "../lib/password.js"
import { logActivity } from "../lib/activity.js"

const router = Router()

const MAX_FAILED_LOGINS = 5
const LOCK_MINUTES = 15
const INVALID_LOGIN = "Invalid employee ID or password"

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: () => {
    throw new AppError(429, "TOO_MANY_ATTEMPTS", "Too many sign-in attempts. Try again in a few minutes.")
  },
})

export async function userProfile(userId: string) {
  const [row] = await db
    .select({
      id: users.id,
      employeeId: users.employeeId,
      name: users.name,
      role: users.role,
      email: users.email,
      phone: users.phone,
      status: users.status,
      policeStationId: users.policeStationId,
      policeStationName: policeStations.name,
      stationWing: policeStations.wing,
      zoneIds: users.zoneIds,
      stationZoneId: zones.id,
      stationZoneName: zones.name,
      mustChangePassword: users.mustChangePassword,
      lockedUntil: users.lockedUntil,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .leftJoin(policeStations, eq(users.policeStationId, policeStations.id))
    .leftJoin(divisions, eq(policeStations.divisionId, divisions.id))
    .leftJoin(zones, eq(divisions.zoneId, zones.id))
    .where(eq(users.id, userId))
    .limit(1)
  return row ?? null
}

const loginSchema = z.object({
  employeeId: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
})

router.post("/login", loginLimiter, validate(loginSchema), async (req, res) => {
  const { employeeId, password } = req.body as z.infer<typeof loginSchema>

  const [user] = await db.select().from(users).where(eq(users.employeeId, employeeId)).limit(1)

  if (!user) {
    await verifyPassword(password, DUMMY_HASH)
    await logActivity(req, { action: "auth.login.failed", summary: `Failed sign-in for unknown ID ${employeeId}` })
    throw new AppError(401, "INVALID_CREDENTIALS", INVALID_LOGIN)
  }

  const principal = await loadAuthUser(user.id)
  const actor = {
    id: user.id,
    name: user.name,
    role: user.role,
    stationId: user.policeStationId,
    zoneIds: user.role === "SHO" ? (principal?.stationZoneId ? [principal.stationZoneId] : []) : user.zoneIds,
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await logActivity(req, { action: "auth.login.locked", summary: "Sign-in attempt while account locked" }, actor)
    throw new AppError(401, "INVALID_CREDENTIALS", INVALID_LOGIN)
  }

  const valid = await verifyPassword(password, user.passwordHash)

  if (!valid || user.status !== "active") {
    const failed = user.failedLoginCount + 1
    const lock = failed >= MAX_FAILED_LOGINS
    await db
      .update(users)
      .set({
        failedLoginCount: lock ? 0 : failed,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : user.lockedUntil,
      })
      .where(eq(users.id, user.id))
    await logActivity(
      req,
      {
        action: lock ? "auth.account.locked" : "auth.login.failed",
        summary: lock
          ? `Account locked for ${LOCK_MINUTES} minutes after ${MAX_FAILED_LOGINS} failed sign-ins`
          : user.status !== "active"
            ? `Sign-in attempt on ${user.status} account`
            : "Wrong password",
      },
      actor,
    )
    throw new AppError(401, "INVALID_CREDENTIALS", INVALID_LOGIN)
  }

  await db
    .update(users)
    .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() })
    .where(eq(users.id, user.id))

  const { token, expiresAt } = signToken(user.id, user.tokenVersion)
  const profile = await userProfile(user.id)

  await logActivity(req, { action: "auth.login", summary: "Signed in", entityType: "user", entityId: user.id }, actor)

  res.json({ token, expiresAt, user: profile })
})

router.get("/me", requireAuth, async (req, res) => {
  res.json(await userProfile(req.user!.sub))
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(1).max(128),
})

router.post("/change-password", requireAuth, validate(changePasswordSchema), async (req: Request, res) => {
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>
  const [user] = await db.select().from(users).where(eq(users.id, req.user!.sub)).limit(1)
  if (!user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")

  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(400, "WRONG_PASSWORD", "Current password is incorrect")
  }
  const problem = passwordProblem(newPassword)
  if (problem) throw new AppError(400, "WEAK_PASSWORD", problem)
  if (currentPassword === newPassword) {
    throw new AppError(400, "SAME_PASSWORD", "New password must be different from the current one")
  }

  const [updated] = await db
    .update(users)
    .set({
      passwordHash: await hashPassword(newPassword),
      mustChangePassword: false,
      tokenVersion: sql`${users.tokenVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning({ tokenVersion: users.tokenVersion })

  await logActivity(req, { action: "auth.password.change", summary: "Changed own password", entityType: "user", entityId: user.id })

  const { token, expiresAt } = signToken(user.id, updated!.tokenVersion)
  res.json({ token, expiresAt, user: await userProfile(user.id) })
})

router.post("/logout", requireAuth, async (req, res) => {
  await logActivity(req, { action: "auth.logout", summary: "Signed out" })
  res.json({ ok: true })
})

export default router
