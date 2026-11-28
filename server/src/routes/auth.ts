import { Router } from "express"
import { z } from "zod"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { db } from "../db/index.js"
import { users, refreshTokens } from "../db/schema/index.js"
import { eq } from "drizzle-orm"
import { validate } from "../lib/validate.js"
import { AppError } from "../middleware/error.js"
import { requireAuth } from "../middleware/auth.js"
import type { JwtPayload } from "../middleware/auth.js"

const router = Router()

const loginSchema = z.object({
  employeeId: z.string().min(1),
  password: z.string().min(1),
})

router.post("/login", validate(loginSchema), async (req, res) => {
  const { employeeId, password } = req.body as z.infer<typeof loginSchema>

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.employeeId, employeeId))
    .limit(1)

  if (!user || user.status !== "active") {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid employee ID or password")
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid employee ID or password")
  }

  const secret = process.env["JWT_SECRET"]!
  const expiresIn = process.env["JWT_EXPIRES_IN"] ?? "8h"

  const payload: Omit<JwtPayload, "iat" | "exp"> = {
    sub: user.id,
    employeeId: user.employeeId,
    role: user.role,
    ...(user.policeStationId != null && { policeStationId: user.policeStationId }),
  }

  const token = jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions)

  const { passwordHash: _pw, ...safeUser } = user

  res.json({
    token,
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    user: safeUser,
  })
})

router.post("/logout", requireAuth, async (req, res) => {
  // Invalidate the refresh token if present
  const { refreshToken } = req.body as { refreshToken?: string }
  if (refreshToken && req.user) {
    const hash = Buffer.from(refreshToken).toString("base64")
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenHash, hash))
  }
  res.json({ ok: true })
})

export default router
