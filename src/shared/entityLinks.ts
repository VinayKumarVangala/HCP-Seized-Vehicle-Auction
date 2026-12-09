/**
 * SVAMS — where a record opens for editing (docs/FEATv3.md D3)
 * Activity entries, import rows and approval orders link straight to the
 * screen that edits the record. A link is only offered when the role can open
 * that screen; the server still checks every request.
 */

import type { RoleCode } from "../api/types"

export interface EntityLink {
  to: string

  label: string
}

const enc = encodeURIComponent

export const entityLink = (
  role: RoleCode,

  entityType: string | null,

  entityId: string | null,
): EntityLink | null => {
  if (!entityType) return null

  switch (entityType) {
    case "user":
      if (!entityId) return null

      if (role === "SuperAdmin")
        return {
          to: `/admin/users?edit=${enc(entityId)}`,

          label: "Edit account",
        }

      if (role === "AuctionAdmin")
        return {
          to: `/auction/users?edit=${enc(entityId)}`,

          label: "Edit account",
        }

      return null

    case "police_station":
      return role === "SuperAdmin" && entityId
        ? { to: `/admin/stations?edit=${enc(entityId)}`, label: "Edit station" }
        : null

    case "system_config":
      return role === "SuperAdmin"
        ? { to: "/admin/settings", label: "Open settings" }
        : null

    case "vehicle":
      if (!entityId) return null

      return role === "SHO"
        ? { to: `/records/${enc(entityId)}?edit=1`, label: "Open vehicle" }
        : { to: `/records/${enc(entityId)}`, label: "Open vehicle" }

    case "import_job":
      return entityId && role !== "PoliceAdmin"
        ? { to: `/imports/${enc(entityId)}`, label: "Open import" }
        : null

    case "approval_order":
      return entityId &&
        (role === "SuperAdmin" ||
          role === "PoliceAdmin" ||
          role === "AuctionAdmin")
        ? { to: `/orders?open=${enc(entityId)}`, label: "Open order" }
        : null

    case "export":
      return { to: "/exports", label: "Export builder" }

    case "proclamation_batch":
      return entityId && role === "PoliceAdmin"
        ? { to: `/uv/batches/${enc(entityId)}`, label: "Open batch" }
        : null

    case "rto_batch":
      if (!entityId) return null

      if (role === "AuctionAdmin")
        return {
          to: `/auction/rto-batches/${enc(entityId)}`,
          label: "Open batch",
        }

      return role === "RTOInspector"
        ? { to: `/rto/batches/${enc(entityId)}`, label: "Open batch" }
        : null

    case "disposal_proposal":
      return entityId && role === "AuctionAdmin"
        ? { to: `/auction/proposals/${enc(entityId)}`, label: "Open proposal" }
        : null

    case "auction_event":
      return entityId && (role === "AuctionAdmin" || role === "AuctionIncharge")
        ? { to: `/auction/events/${enc(entityId)}`, label: "Open event" }
        : null

    default:
      return null
  }
}

/** Plain-language names for record types in filters and tables */

export const ENTITY_LABELS: Record<string, string> = {
  user: "User account",

  police_station: "Police station",

  system_config: "Workflow setting",

  vehicle: "Vehicle",

  import_job: "Bulk import",

  approval_order: "Approval order",

  export: "Export",

  proclamation_batch: "Proclamation batch",

  rto_batch: "RTO batch",

  disposal_proposal: "Disposal proposal",

  auction_event: "Auction event",

  session: "Sign-in",
}
