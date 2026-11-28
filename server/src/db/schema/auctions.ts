import {
  pgTable,
  pgEnum,
  text,
  timestamp,
  integer,
  numeric,
  boolean,
  uuid,
} from "drizzle-orm/pg-core"
import { vehicleCollectionRecords } from "./vehicles.js"

export const auctionProposalStatusEnum = pgEnum("auction_proposal_status", [
  "draft",
  "submitted_to_cp",
  "cp_approved",
  "cp_rejected",
  "returned_for_correction",
])

export const auctionProposals = pgTable("auction_proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalNumber: text("proposal_number").notNull().unique(),
  status: auctionProposalStatusEnum("status").notNull().default("draft"),
  proposedAuctionDate: timestamp("proposed_auction_date", { withTimezone: true }),
  proposedVenue: text("proposed_venue"),
  submittedToCpAt: timestamp("submitted_to_cp_at", { withTimezone: true }),
  submittedBy: uuid("submitted_by"),
  cpDecisionAt: timestamp("cp_decision_at", { withTimezone: true }),
  cpDecisionBy: text("cp_decision_by"),
  cpOrderNumber: text("cp_order_number"),
  rejectionReason: text("rejection_reason"),
  notes: text("notes"),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const auctionProposalVehicles = pgTable("auction_proposal_vehicles", {
  id: uuid("id").primaryKey().defaultRandom(),
  proposalId: uuid("proposal_id")
    .notNull()
    .references(() => auctionProposals.id),
  collectionRecordId: uuid("collection_record_id")
    .notNull()
    .references(() => vehicleCollectionRecords.id),
  reservePrice: numeric("reserve_price", { precision: 12, scale: 2 }).notNull(),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  addedBy: uuid("added_by").notNull(),
})

export const lotStatusEnum = pgEnum("lot_status", [
  "draft",
  "published",
  "live",
  "paused",
  "closed",
  "sold",
  "unsold",
  "cancelled",
  "on_hold",
])

export const auctionEvents = pgTable("auction_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventNumber: text("event_number").notNull().unique(),
  proposalId: uuid("proposal_id").references(() => auctionProposals.id),
  auctionPhase: integer("auction_phase").notNull().default(1),
  title: text("title").notNull(),
  description: text("description"),
  venue: text("venue").notNull(),
  auctionNoticeReference: text("auction_notice_reference"),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }).notNull(),
  status: lotStatusEnum("status").notNull().default("draft"),
  createdBy: uuid("created_by").notNull(),
  createdByName: text("created_by_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const auctionLots = pgTable("auction_lots", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotNumber: text("lot_number").notNull().unique(),
  auctionEventId: uuid("auction_event_id")
    .notNull()
    .references(() => auctionEvents.id),
  collectionRecordId: uuid("collection_record_id")
    .notNull()
    .references(() => vehicleCollectionRecords.id),
  reservePrice: numeric("reserve_price", { precision: 12, scale: 2 }).notNull(),
  startingBid: numeric("starting_bid", { precision: 12, scale: 2 }).notNull(),
  bidIncrement: numeric("bid_increment", { precision: 12, scale: 2 }).notNull(),
  currentBid: numeric("current_bid", { precision: 12, scale: 2 }),
  currentBidderId: uuid("current_bidder_id"),
  status: lotStatusEnum("status").notNull().default("draft"),
  winnerBidId: uuid("winner_bid_id"),
  autoExtendMinutes: integer("auto_extend_minutes").notNull().default(5),
  autoExtendWindowMinutes: integer("auto_extend_window_minutes").notNull().default(5),
  extensionCount: integer("extension_count").notNull().default(0),
  maxExtensions: integer("max_extensions").notNull().default(3),
  hardCloseTime: timestamp("hard_close_time", { withTimezone: true }),
  courtHold: boolean("court_hold").notNull().default(false),
  courtHoldReason: text("court_hold_reason"),
  terms: text("terms"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
})

export const auctionLotResultEnum = pgEnum("auction_lot_result", [
  "sold",
  "unsold",
  "withdrawn",
  "on_hold",
])

export const auctionLotResults = pgTable("auction_lot_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotId: uuid("lot_id")
    .notNull()
    .unique()
    .references(() => auctionLots.id),
  result: auctionLotResultEnum("result").notNull(),
  finalAmount: numeric("final_amount", { precision: 12, scale: 2 }),
  winnerBidderId: uuid("winner_bidder_id"),
  winnerBidderName: text("winner_bidder_name"),
  unsoldReason: text("unsold_reason"),
  recordedBy: uuid("recorded_by").notNull(),
  recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull(),
})

export const auctionCarryForwards = pgTable("auction_carry_forwards", {
  id: uuid("id").primaryKey().defaultRandom(),
  collectionRecordId: uuid("collection_record_id")
    .notNull()
    .references(() => vehicleCollectionRecords.id),
  fromAuctionEventId: uuid("from_auction_event_id")
    .notNull()
    .references(() => auctionEvents.id),
  toAuctionEventId: uuid("to_auction_event_id").references(() => auctionEvents.id),
  carryForwardReason: text("carry_forward_reason"),
  carryForwardedBy: uuid("carry_forwarded_by").notNull(),
  carryForwardedAt: timestamp("carry_forwarded_at", { withTimezone: true }).notNull(),
  newReservePrice: numeric("new_reserve_price", { precision: 12, scale: 2 }),
})

export const bidStatusEnum = pgEnum("bid_status", ["active", "winning", "outbid", "rejected"])

export const bids = pgTable("bids", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotId: uuid("lot_id")
    .notNull()
    .references(() => auctionLots.id),
  bidderId: uuid("bidder_id").notNull(),
  bidderName: text("bidder_name").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  status: bidStatusEnum("status").notNull().default("active"),
  isAutoBid: boolean("is_auto_bid").notNull().default(false),
  maxBid: numeric("max_bid", { precision: 12, scale: 2 }),
  placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
})

export const autoBidConfigs = pgTable("auto_bid_configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotId: uuid("lot_id")
    .notNull()
    .references(() => auctionLots.id),
  bidderId: uuid("bidder_id").notNull(),
  maxAmount: numeric("max_amount", { precision: 12, scale: 2 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  lastExecutedAt: timestamp("last_executed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const refundStatusEnum = pgEnum("refund_status", [
  "not_eligible",
  "eligible",
  "initiated",
  "completed",
  "failed",
  "forfeited",
])

export const emdRefunds = pgTable("emd_refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotId: uuid("lot_id")
    .notNull()
    .references(() => auctionLots.id),
  bidderId: uuid("bidder_id").notNull(),
  bidderName: text("bidder_name").notNull(),
  emdAmount: numeric("emd_amount", { precision: 12, scale: 2 }).notNull(),
  status: refundStatusEnum("status").notNull().default("not_eligible"),
  eligibleAt: timestamp("eligible_at", { withTimezone: true }),
  initiatedAt: timestamp("initiated_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  initiatedBy: uuid("initiated_by"),
  utrNumber: text("utr_number"),
  failureReason: text("failure_reason"),
  forfeitReason: text("forfeit_reason"),
})

export const salePaymentStatusEnum = pgEnum("sale_payment_status", [
  "pending",
  "paid",
  "overdue",
  "defaulted",
  "refunded",
])

export const saleConfirmations = pgTable("sale_confirmations", {
  id: uuid("id").primaryKey().defaultRandom(),
  lotId: uuid("lot_id")
    .notNull()
    .unique()
    .references(() => auctionLots.id),
  winnerBidderId: uuid("winner_bidder_id").notNull(),
  winnerBidderName: text("winner_bidder_name").notNull(),
  winningAmount: numeric("winning_amount", { precision: 12, scale: 2 }).notNull(),
  paymentDeadline: timestamp("payment_deadline", { withTimezone: true }).notNull(),
  paymentStatus: salePaymentStatusEnum("payment_status").notNull().default("pending"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }),
  utrNumber: text("utr_number"),
  defaultedAt: timestamp("defaulted_at", { withTimezone: true }),
  defaultAction: text("default_action"),
  h2BidderId: uuid("h2_bidder_id"),
  h2BidderName: text("h2_bidder_name"),
  h2Amount: numeric("h2_amount", { precision: 12, scale: 2 }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }).notNull(),
  confirmedBy: uuid("confirmed_by").notNull(),
})

export const watchlistItems = pgTable("watchlist_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  bidderId: uuid("bidder_id").notNull(),
  lotId: uuid("lot_id")
    .notNull()
    .references(() => auctionLots.id),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
})
