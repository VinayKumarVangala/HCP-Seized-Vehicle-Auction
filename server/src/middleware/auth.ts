import type { Request, Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import { AppError } from "./error.js"

export interface JwtPayload {
  sub: string // userId
  employeeId: string
  role: string
  policeStationId?: string
  iat: number
  exp: number
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"]
  if (!authHeader?.startsWith("Bearer ")) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required")
  }

  const token = authHeader.slice(7)
  const secret = process.env["JWT_SECRET"]
  if (!secret) throw new Error("JWT_SECRET is not configured")

  try {
    const payload = jwt.verify(token, secret) as JwtPayload
    req.user = payload
    next()
  } catch {
    throw new AppError(401, "TOKEN_INVALID", "Invalid or expired token")
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, "FORBIDDEN", "Insufficient permissions for this action")
    }
    next()
  }
}
