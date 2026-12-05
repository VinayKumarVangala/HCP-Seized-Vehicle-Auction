// Police-stage rules for a vehicle case (docs/FEATv3.md §3, §5.1)

import { inArray } from "drizzle-orm"

import { db } from "../db/index.js"

import { systemConfig } from "../db/schema/index.js"

import type { VehicleStatus } from "../db/schema/index.js"

export const STATUS_LABELS: Record<VehicleStatus, string> = {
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

  proposal_pending: "Auction proposal",

  auction_approved: "Auction approved",

  in_auction: "In auction",

  sold: "Sold",

  unsold: "Unsold",

  handed_over: "Handed over to buyer",

  scrap_disposed: "Scrap disposed",

  on_hold_reclaim: "On hold (re-claim)",

  court_hold: "Court hold",
}

/** Statuses the SHO can still act on (before the hand-off to the auction stage) */

export const POLICE_EDITABLE: readonly VehicleStatus[] = [
  "registered",

  "tgpau_pending",

  "tgpau_cleared",

  "tgpau_blocked",

  "notice_1",

  "notice_2",

  "notice_3",

  "notices_complete",

  "claim_under_review",
]

/** After this point the auction side owns the vehicle; police roles read only */

export const HANDED_OFF: readonly VehicleStatus[] = [
  "claim_period_expired",

  "rto_forwarded",

  "scrap",

  "roadworthy",

  "proposal_pending",

  "auction_approved",

  "in_auction",

  "sold",

  "unsold",

  "handed_over",

  "scrap_disposed",

  "on_hold_reclaim",
]

/** No longer in police custody */

export const CLOSED: readonly VehicleStatus[] = [
  "returned_to_owner",

  "sold",

  "handed_over",

  "scrap_disposed",
]

/** Dashboard groups (FEATv3 §5.1 KPI strip) */

export const STATUS_GROUPS = {
  tgpau: ["registered", "tgpau_pending", "tgpau_blocked"],

  notices: [
    "tgpau_cleared",

    "notice_1",

    "notice_2",

    "notice_3",

    "notices_complete",
  ],

  unclaimed: ["unclaimed", "proclamation_pending"],

  proclaimed: ["proclaimed", "claim_period_active"],

  claims: ["claim_under_review"],

  auction: HANDED_OFF,

  returned: ["returned_to_owner"],

  held: ["court_hold"],
} as const satisfies Record<string, readonly VehicleStatus[]>

export type StatusGroup = keyof typeof STATUS_GROUPS

/** Claims can be raised while the police still hold the vehicle */

export const CLAIMABLE: readonly VehicleStatus[] = [
  "registered",

  "tgpau_pending",

  "tgpau_cleared",

  "tgpau_blocked",

  "notice_1",

  "notice_2",

  "notice_3",

  "notices_complete",

  "unclaimed",

  "proclamation_pending",

  "proclaimed",

  "claim_period_active",
]

/* ── Notice schedule ─────────────────────────────────────────────────────── */

export interface NoticeSettings {
  intervalDays: number

  basis: "issue" | "service"
}

export async function noticeSettings(): Promise<NoticeSettings> {
  const rows = await db

    .select({ key: systemConfig.key, value: systemConfig.value })

    .from(systemConfig)

    .where(
      inArray(systemConfig.key, [
        "notice_interval_days",

        "notice_interval_basis",
      ]),
    )

  const map = new Map(rows.map((r) => [r.key, r.value]))

  const days = Number(map.get("notice_interval_days"))

  return {
    intervalDays: Number.isFinite(days) && days > 0 ? days : 7,

    basis: map.get("notice_interval_basis") === "service" ? "service" : "issue",
  }
}

export interface NoticeLike {
  noticeSequence: number

  issueDate: Date

  serviceStatus: string

  serviceDate: Date | null

  ownerResponseStatus: string
}

export const SERVICE_OUTCOMES = [
  "service_confirmed",

  "service_failed",

  "returned_undelivered",
] as const

const DAY = 86_400_000

export interface NoticeSchedule {
  /** Number of the next notice to issue, or null when none is due */

  nextSequence: 1 | 2 | 3 | null

  /** Earliest date the next step (next notice or unclaimed recommendation) is allowed */

  nextAllowedFrom: Date | null

  canIssue: boolean

  readyToClassify: boolean

  /** Plain-language reasons the next step is not yet possible */

  waitingFor: string[]

  ownerResponded: boolean

  pendingService: number[]
}

function basisDate(n: NoticeLike, s: NoticeSettings): Date | null {
  if (s.basis === "issue") return n.issueDate

  return (SERVICE_OUTCOMES as readonly string[]).includes(n.serviceStatus)
    ? (n.serviceDate ?? n.issueDate)
    : null
}

/**
 * Works out what can happen next for a case in the notice stage.
 * Notices follow one another after the configured interval, counted from the
 * previous notice's issue or service date. After the third notice, the case
 * can be recommended as unclaimed once every notice has a recorded service
 * outcome, nobody has responded, and the interval has passed.
 */

export function noticeSchedule(
  status: VehicleStatus,

  notices: NoticeLike[],

  s: NoticeSettings,

  now = new Date(),
): NoticeSchedule {
  const sorted = [...notices].sort(
    (a, b) => a.noticeSequence - b.noticeSequence,
  )

  const last = sorted[sorted.length - 1]

  const ownerResponded = sorted.some(
    (n) => n.ownerResponseStatus !== "no_response",
  )

  const pendingService = sorted

    .filter(
      (n) => !(SERVICE_OUTCOMES as readonly string[]).includes(n.serviceStatus),
    )

    .map((n) => n.noticeSequence)

  const out: NoticeSchedule = {
    nextSequence: null,

    nextAllowedFrom: null,

    canIssue: false,

    readyToClassify: false,

    waitingFor: [],

    ownerResponded,

    pendingService,
  }

  if (ownerResponded)
    out.waitingFor.push("The owner has responded: register a claim instead")

  if (status === "tgpau_cleared" && sorted.length === 0) {
    out.nextSequence = 1

    // No waiting period before the first notice; it may carry an earlier (paper) issue date

    out.nextAllowedFrom = null

    out.canIssue = !ownerResponded

    return out
  }

  if (
    !last ||
    !["notice_1", "notice_2", "notice_3", "notices_complete"].includes(status)
  )
    return out

  const base = basisDate(last, s)

  const from = base ? new Date(base.getTime() + s.intervalDays * DAY) : null

  out.nextAllowedFrom = from

  if (!base)
    out.waitingFor.push(`Record the service of notice ${last.noticeSequence}`)
  else if (from && from > now)
    out.waitingFor.push(
      `Waiting period ends on ${from.toISOString().slice(0, 10)}`,
    )

  if (last.noticeSequence < 3) {
    out.nextSequence = ((last.noticeSequence + 1) as 2 | 3)

    out.canIssue = out.waitingFor.length === 0

    return out
  }

  if (pendingService.length)
    out.waitingFor.push(
      `Record the service of notice ${pendingService.join(", ")}`,
    )

  out.readyToClassify = out.waitingFor.length === 0

  return out
}
