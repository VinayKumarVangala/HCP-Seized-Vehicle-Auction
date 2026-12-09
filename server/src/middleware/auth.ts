import type { Request, Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import { eq } from "drizzle-orm"
import { AppError } from "./error.js"
import { config } from "../config.js"
import { db } from "../db/index.js"
import { users, policeStations, divisions } from "../db/schema/index.js"
import type { RoleCode } from "../db/schema/index.js"

export interface TokenClaims {
  sub: string
  tv: number
  iat: number
  exp: number
}

// Authenticated principal, always loaded fresh from the database
export interface AuthUser {
  sub: string
  employeeId: string
  name: string
  role: RoleCode
  policeStationId?: string
  // Zone of the SHO's own station
  stationZoneId?: string
  // Configured zone scope (Police Admin / Auction Incharge). Empty = city-wide.
  zoneIds: string[]
  mustChangePassword: boolean
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export function signToken(userId: string, tokenVersion: number): { token: string; expiresAt: string } {
  const token = jwt.sign({ sub: userId, tv: tokenVersion }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
  } as jwt.SignOptions)
  const { exp } = jwt.decode(token) as TokenClaims
  return { token, expiresAt: new Date(exp * 1000).toISOString() }
}

export async function loadAuthUser(userId: string): Promise<(AuthUser & { tokenVersion: number; status: string }) | null> {
  const [row] = await db
    .select({
      id: users.id,
      employeeId: users.employeeId,
      name: users.name,
      role: users.role,
      status: users.status,
      tokenVersion: users.tokenVersion,
      policeStationId: users.policeStationId,
      zoneIds: users.zoneIds,
      mustChangePassword: users.mustChangePassword,
      stationZoneId: divisions.zoneId,
    })
    .from(users)
    .leftJoin(policeStations, eq(users.policeStationId, policeStations.id))
    .leftJoin(divisions, eq(policeStations.divisionId, divisions.id))
    .where(eq(users.id, userId))
    .limit(1)
  if (!row) return null
  return {
    sub: row.id,
    employeeId: row.employeeId,
    name: row.name,
    role: row.role,
    status: row.status,
    tokenVersion: row.tokenVersion,
    zoneIds: row.zoneIds,
    mustChangePassword: row.mustChangePassword,
    ...(row.policeStationId != null && { policeStationId: row.policeStationId }),
    ...(row.stationZoneId != null && { stationZoneId: row.stationZoneId }),
  }
}

const PASSWORD_CHANGE_ALLOWED = new Set(["/api/v1/auth/me", "/api/v1/auth/change-password", "/api/v1/auth/logout"])

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"]
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  }

  let claims: TokenClaims
  try {
    claims = jwt.verify(authHeader.slice(7), config.JWT_SECRET) as TokenClaims
  } catch {
    throw new AppError(401, "TOKEN_INVALID", "Session expired. Please sign in again.")
  }

  const user = await loadAuthUser(claims.sub)
  if (!user || user.status !== "active" || user.tokenVersion !== claims.tv) {
    throw new AppError(401, "TOKEN_REVOKED", "Session expired. Please sign in again.")
  }

  const { status: _s, tokenVersion: _tv, ...principal } = user
  req.user = principal

  // A temporary or seeded password must be replaced before anything else is allowed
  if (principal.mustChangePassword && !PASSWORD_CHANGE_ALLOWED.has(req.originalUrl.split("?")[0]!)) {
    throw new AppError(403, "PASSWORD_CHANGE_REQUIRED", "Change your password to continue")
  }
  next()
}

export function requireRole(...roles: RoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission for this action")
    }
    next()
  }
}
