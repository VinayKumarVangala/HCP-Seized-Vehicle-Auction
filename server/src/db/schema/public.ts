// v3.6 citizen portal (docs/FEATv3.md §6). A reclaim request is an intimation, not a claim: the
// station (before the hand-off) or the Auction Incharge (after) registers the claim from it or
// closes it as invalid. Mobile numbers are stored encrypted with a keyed hash for lookups.
import {
  pgTable,
  text,
  timestamp,
  integer,
  boolean,
  uuid,
  index,
} from "drizzle-orm/pg-core"

const ts = (name: string) => timestamp(name, { withTimezone: true })

export const RECLAIM_RELATIONSHIPS = [
  "owner",
  "financier",
  "legal_heir",
  "authorised",
] as const

export const RECLAIM_STATUSES = [
  "received",
  "claim_registered",
  "invalid",
] as const

export const publicReclaimRequests = pgTable(
  "public_reclaim_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestNumber: text("request_number").notNull().unique(),
    caseId: uuid("case_id").notNull(),
    // police (before the hand-off) | auction (after)
    stage: text("stage").notNull(),
    claimantName: text("claimant_name").notNull(),
    mobileEncrypted: text("mobile_encrypted").notNull(),
    mobileHash: text("mobile_hash").notNull(),
    mobileLast4: text("mobile_last4").notNull(),
    emailEncrypted: text("email_encrypted"),
    relationship: text("relationship").notNull(),
    message: text("message"),
    status: text("status").notNull().default("received"),
    claimId: uuid("claim_id"),
    closedReason: text("closed_reason"),
    handledByName: text("handled_by_name"),
    handledAt: ts("handled_at"),
    ipHash: text("ip_hash").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("public_reclaim_case_idx").on(t.caseId),
    index("public_reclaim_mobile_idx").on(t.mobileHash),
  ],
)

// One-time codes sent by SMS. Only a hash of the code is kept.
export const publicOtps = pgTable(
  "public_otps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    mobileHash: text("mobile_hash").notNull(),
    purpose: text("purpose").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumed: boolean("consumed").notNull().default(false),
    ipHash: text("ip_hash").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("public_otps_mobile_idx").on(t.mobileHash, t.createdAt)],
)
