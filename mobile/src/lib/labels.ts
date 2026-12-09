/** Display text only. Status meaning and transitions live on the server. */
import type { CaseStatus, CollectionNature, VehicleTypeCode } from "@shared/types"

export const STATUS_LABEL: Record<CaseStatus, string> = {
  registered: "Registered",
  tgpau_pending: "TGPAU pending",
  tgpau_cleared: "TGPAU cleared",
  tgpau_blocked: "TGPAU match found",
  notice_1: "Notice 1 issued",
  notice_2: "Notice 2 issued",
  notice_3: "Notice 3 issued",
  notices_complete: "Notices complete",
  unclaimed: "Unclaimed",
  proclamation_pending: "Proclamation pending",
  proclaimed: "Proclaimed",
  claim_period_active: "Claim period",
  claim_under_review: "Claim under review",
  returned_to_owner: "Returned to owner",
  claim_period_expired: "Claim period over",
  rto_forwarded: "With RTO",
  scrap: "Scrap",
  roadworthy: "Roadworthy",
  proposal_pending: "Proposal pending",
  auction_approved: "Auction approved",
  in_auction: "In auction",
  sold: "Sold",
  unsold: "Unsold",
  handed_over: "Handed over",
  scrap_disposed: "Scrap disposed",
  on_hold_reclaim: "On hold (re-claim)",
  court_hold: "Court hold",
}

export const statusTone = (s: CaseStatus): "info" | "success" | "warning" | "danger" => {
  if (s === "court_hold" || s === "on_hold_reclaim" || s === "tgpau_blocked") return "danger"
  if (s === "returned_to_owner" || s === "sold" || s === "handed_over" || s === "scrap_disposed")
    return "success"
  if (s === "tgpau_pending" || s === "registered" || s === "claim_under_review") return "warning"
  return "info"
}

export const VEHICLE_TYPES: readonly { value: VehicleTypeCode, label: string }[] = [
  { value: "2W", label: "Two-wheeler" },
  { value: "3W", label: "Three-wheeler" },
  { value: "LMV", label: "Car / LMV" },
  { value: "LGV", label: "Goods (light)" },
  { value: "MMV", label: "Medium" },
  { value: "HMV", label: "Heavy" },
  { value: "Farm", label: "Farm" },
  { value: "Construction", label: "Construction" },
  { value: "Special", label: "Special" },
]

export const NATURES: readonly { value: CollectionNature, label: string }[] = [
  { value: "Seized", label: "Seized" },
  { value: "Abandoned", label: "Abandoned" },
  { value: "Deposited", label: "Deposited" },
  { value: "Accident", label: "Accident" },
]

export const plate = (v: { registrationNumber: string | null, trNumber?: string | null, chassisNumber: string }) =>
  v.registrationNumber ?? v.trNumber ?? `Chassis …${v.chassisNumber.slice(-5)}`

export const today = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const when = (iso: string | null | undefined) => {
  if (!iso) return "—"
  const d = new Date(iso)
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

/** Calendar day in the phone's time zone (timestamps arrive as UTC ISO strings). */
export const day = (iso: string | null | undefined) => {
  if (!iso) return "—"
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
}

/** "Honda Activa", or just "Honda" when the model is not recorded. */
export const makeModel = (v: { make: string, model?: string | null }) => [v.make, v.model].filter(Boolean).join(" ")

/** "Two-wheeler" etc. for a vehicle type code; the code itself if unknown. */
export const typeLabel = (code: string | null | undefined) =>
  VEHICLE_TYPES.find((t) => t.value === code)?.label ?? code ?? ""
