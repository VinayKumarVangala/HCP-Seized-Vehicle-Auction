/**
 * SVAMS — Permission matrix (docs/FEATv3.md §4).
 * Mirror of server/src/lib/permissions.ts. The server enforces; this copy only
 * decides what the UI shows. Keep the two lists identical.
 */

import type { RoleCode } from "./types"

export type Permission = "vehicle:create" | "vehicle:edit" | "vehicle:view" | "vehicle:import-csv" | "tgpau:record" | "notice:issue" | "notice:record-service" | "unclaimed:recommend" | "proclamation:manage" | "approval-order:record" | "claim:register" | "claim:verify-documents" | "claim:handover" | "court-hold:place" | "court-hold:lift" | "rto-batch:manage" | "rto:classify" | "rto:import-csv" | "proposal:manage" | "auction-event:manage" | "lot:record-result" | "valuation:record" | "payment:record" | "payment:verify" | "handover:record" | "carry-forward:approve" | "export:station" | "export:police-global" | "export:auction-global" | "user:manage" | "masters:manage" | "config:manage" | "audit:view" | "public:publish"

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

/** Roles each account manager may create or edit */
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

export const can = (role: RoleCode, permission: Permission): boolean =>
  ROLE_PERMISSIONS[role].includes(permission)

/** Roles whose data scope is a list of zones (empty = city-wide) */
export const ZONE_SCOPED_ROLES: readonly RoleCode[] = [
  "PoliceAdmin",
  "AuctionIncharge",
]
