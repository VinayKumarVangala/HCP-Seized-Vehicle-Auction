// Permission matrix (docs/FEATv3.md §4). The web app mirrors this list in
// src/api/permissions.ts to hide UI; this file is the one that is enforced.
import type { Request, Response, NextFunction } from "express"
import type { RoleCode } from "../db/schema/index.js"
import { AppError } from "../middleware/error.js"

export const PERMISSIONS = [
  "vehicle:create",
  "vehicle:edit",
  "vehicle:view",
  "vehicle:import-csv",
  "tgpau:record",
  "notice:issue",
  "notice:record-service",
  "unclaimed:recommend",
  "proclamation:manage",
  "approval-order:record",
  "claim:register",
  "claim:verify-documents",
  "claim:handover",
  "court-hold:place",
  "court-hold:lift",
  "rto-batch:manage",
  "rto:classify",
  "rto:import-csv",
  "proposal:manage",
  "auction-event:manage",
  "lot:record-result",
  "valuation:record",
  "payment:record",
  "payment:verify",
  "handover:record",
  "carry-forward:approve",
  "export:station",
  "export:police-global",
  "export:auction-global",
  "user:manage",
  "masters:manage",
  "config:manage",
  "audit:view",
  "public:publish",
] as const

export type Permission = typeof PERMISSIONS[number]

export const ROLE_PERMISSIONS: Record<RoleCode, readonly Permission[]> = {
  SHO: [
    "vehicle:create",
    "vehicle:edit",
    "vehicle:view",
    "vehicle:import-csv",
    "tgpau:record",
    "notice:issue",
    "notice:record-service",
    "unclaimed:recommend",
    "claim:register",
    "claim:verify-documents",
    "claim:handover",
    "court-hold:place",
    "export:station",
    "audit:view",
  ],
  PoliceAdmin: [
    "vehicle:edit",
    "vehicle:view",
    "proclamation:manage",
    "approval-order:record",
    "claim:register",
    "court-hold:place",
    "court-hold:lift",
    "export:police-global",
    "audit:view",
    "public:publish",
  ],
  RTOInspector: [
    "vehicle:view",
    "rto:classify",
    "rto:import-csv",
    "audit:view",
  ],
  AuctionIncharge: [
    "vehicle:edit",
    "vehicle:view",
    "claim:register",
    "court-hold:place",
    "lot:record-result",
    "valuation:record",
    "payment:record",
    "handover:record",
    "audit:view",
  ],
  AuctionAdmin: [
    "vehicle:view",
    "approval-order:record",
    "court-hold:place",
    "court-hold:lift",
    "rto-batch:manage",
    "proposal:manage",
    "auction-event:manage",
    "lot:record-result",
    "payment:verify",
    "carry-forward:approve",
    "export:auction-global",
    "user:manage",
    "audit:view",
    "public:publish",
  ],
  SuperAdmin: [
    "vehicle:edit",
    "vehicle:view",
    "export:police-global",
    "export:auction-global",
    "user:manage",
    "masters:manage",
    "config:manage",
    "audit:view",
  ],
}

// Roles an account manager may create or edit. Auction Admin manages only its own staff.
export const MANAGEABLE_ROLES: Partial<Record<RoleCode, readonly RoleCode[]>> =
  {
    SuperAdmin: [
      "SuperAdmin",
      "SHO",
      "PoliceAdmin",
      "RTOInspector",
      "AuctionIncharge",
      "AuctionAdmin",
    ],
    AuctionAdmin: ["AuctionIncharge", "RTOInspector"],
  }

export function can(role: RoleCode, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

// Passes when the user holds any one of the listed permissions
export function requirePermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.user
    if (!user)
      throw new AppError(401, "UNAUTHORIZED", "Authentication required")
    if (!permissions.some((p) => can(user.role, p))) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You do not have permission for this action",
      )
    }
    next()
  }
}
