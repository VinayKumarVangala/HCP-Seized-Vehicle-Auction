// Offline auction events: lots, results, payments and handover (docs/FEATv3.md §5.4, §5.5)

import type { Request } from "express"

import { and, eq, inArray, sql } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  saleEvents,
  saleLots,
  salePayments,
  vehicleCollectionRecords,
} from "../db/schema/index.js"

import type { ImportMessage, VehicleStatus } from "../db/schema/index.js"

import type { AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { encryptField, last4 } from "./crypto.js"

import { can } from "./permissions.js"

import { changed, invalid, istToday } from "./auction-stage.js"

import type { ImportType } from "./imports.js"

export const BUYER_ID_TYPES = [
  "aadhaar",
  "pan",
  "driving_licence",
  "voter_id",
  "passport",
  "gst",
  "other",
] as const

/** Category the CP approved for the vehicle (roadworthy → auction, scrap → scrap disposal) */

export const approvedCategory = sql<"scrap" | "roadworthy" | null>`(select dpv.category from disposal_proposal_vehicles dpv join disposal_proposals dp on dp.id = dpv.proposal_id where dpv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and dp.status = 'cp_approved' order by dp.updated_at desc limit 1)`

export async function loadLot(eventId: string, lotId: string) {
  const [row] = await db

    .select({
      lot: saleLots,

      event: saleEvents,

      status: vehicleCollectionRecords.status,

      ref: vehicleCollectionRecords.collectionNumber,

      payment: salePayments,
    })

    .from(saleLots)

    .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

    .innerJoin(
      vehicleCollectionRecords,
      eq(saleLots.caseId, vehicleCollectionRecords.id),
    )

    .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

    .where(and(eq(saleLots.id, lotId), eq(saleLots.eventId, eventId)))

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

export type LotRow = Awaited<ReturnType<typeof loadLot>>

export interface ResultInput {
  result: "sold" | "unsold"

  buyerName?: string | undefined

  buyerIdType?: string | undefined

  /** Full ID number (grid only; encrypted, last 4 shown) */

  buyerIdNumber?: string | undefined

  /** Last 4 only (CSV import, so no full ID is kept in the import file) */

  buyerIdLast4?: string | undefined

  buyerPhone?: string | undefined

  amount?: number | undefined

  remarks?: string | undefined
}

/** Problems that stop a result from being saved; empty when it can be saved */

export function resultProblems(
  row: LotRow,
  input: ResultInput,
): ImportMessage[] {
  const out: ImportMessage[] = []

  const e = (field: string | null, message: string) =>
    out.push({ field, level: "error", message })

  if (row.event.status !== "scheduled")
    e(null, "Results are entered for a scheduled event that is not closed")
  else if (row.event.eventDate > istToday())
    e(null, `The event is on ${row.event.eventDate}; enter results after it`)

  if (row.lot.status === "withdrawn") e(null, "The lot was withdrawn")

  if (row.payment)
    e(
      null,
      "A payment is recorded for this lot; the result can no longer change",
    )

  if (row.lot.carriedForward)
    e(null, "The lot was carried forward to a later event")

  if (input.result === "sold") {
    if (!input.buyerName?.trim()) e("buyer_name", "Enter the buyer's name")

    if (
      !input.buyerPhone?.trim() ||
      !/^[0-9+\- ]{6,20}$/.test(input.buyerPhone)
    )
      e("buyer_phone", "Enter the buyer's phone number")

    if (
      !input.buyerIdType ||
      !(BUYER_ID_TYPES as readonly string[]).includes(input.buyerIdType)
    )
      e("buyer_id_type", `Choose one of: ${BUYER_ID_TYPES.join(", ")}`)

    const hasId =
      input.buyerIdNumber?.trim() ||
      input.buyerIdLast4?.trim() ||
      row.lot.buyerIdLast4

    if (!hasId) e("buyer_id_number", "Enter the buyer's ID number")

    const reserve = Number(row.lot.reservePrice)

    if (
      input.amount === undefined ||
      !Number.isFinite(input.amount) ||
      input.amount <= 0
    )
      e("amount", "Enter the sale amount")
    else if (input.amount < reserve)
      e(
        "amount",
        `The amount must be at least the reserve price ₹${reserve.toLocaleString("en-IN")}`,
      )
  }

  return out
}

export async function recordResult(
  user: AuthUser,
  row: LotRow,
  input: ResultInput,
) {
  if (!can(user.role, "lot:record-result"))
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission for this action",
    )

  const problems = resultProblems(row, input)

  if (problems.length) {
    const p = problems[0]!

    throw invalid(p.field ?? "result", p.message)
  }

  const sold = input.result === "sold"

  const now = new Date()

  const idNumber = input.buyerIdNumber?.replace(/\s+/g, "").toUpperCase()

  const before = {
    status: row.lot.status,

    buyerName: row.lot.buyerName,

    amount: row.lot.amount === null ? null : Number(row.lot.amount),
  }

  const target: VehicleStatus = sold ? "sold" : "unsold"

  await db.transaction(async (tx) => {
    const [moved] = await tx

      .update(vehicleCollectionRecords)

      .set({ status: target, updatedAt: now })

      .where(
        and(
          eq(vehicleCollectionRecords.id, row.lot.caseId),

          inArray(vehicleCollectionRecords.status, [
            "in_auction",
            "sold",
            "unsold",
          ]),
        ),
      )

      .returning({ id: vehicleCollectionRecords.id })

    if (!moved) throw changed()

    const [lot] = await tx

      .update(saleLots)

      .set({
        status: input.result,

        buyerName: sold ? input.buyerName!.trim() : null,

        buyerIdType: sold ? input.buyerIdType! : null,

        ...(sold && idNumber
          ? {
              buyerIdEncrypted: encryptField(idNumber),
              buyerIdLast4: last4(idNumber),
            }
          : sold && input.buyerIdLast4
            ? {
                buyerIdEncrypted: null,
                buyerIdLast4: input.buyerIdLast4.slice(-4).toUpperCase(),
              }
            : sold
              ? {}
              : { buyerIdEncrypted: null, buyerIdLast4: null }),

        buyerPhone: sold ? input.buyerPhone!.trim() : null,

        amount: sold ? String(input.amount) : null,

        resultRemarks: input.remarks?.trim() || null,

        resultAt: now,

        resultByName: user.name,

        updatedAt: now,
      })

      .where(
        and(
          eq(saleLots.id, row.lot.id),

          eq(saleLots.status, row.lot.status),

          eq(saleLots.carriedForward, false),

          sql`not exists (select 1 from sale_payments p where p.lot_id = ${sql.raw(`"sale_lots"."id"`)})`,
        ),
      )

      .returning({ id: saleLots.id })

    if (!lot) throw changed()
  })

  return {
    before,

    after: {
      status: input.result,
      buyerName: sold ? input.buyerName : null,
      amount: sold ? input.amount : null,
    },

    corrected: row.lot.status !== "open",
  }
}

/** Puts a lot back to open (import rollback) while nothing has followed */

export async function clearResult(lotId: string) {
  const [row] = await db

    .select({ lot: saleLots, event: saleEvents, payment: salePayments.id })

    .from(saleLots)

    .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

    .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

    .where(eq(saleLots.id, lotId))

    .limit(1)

  if (!row) return "no longer exists"

  if (
    row.payment ||
    row.lot.carriedForward ||
    row.event.status !== "scheduled" ||
    !["sold", "unsold"].includes(row.lot.status)
  )
    throw new AppError(
      409,
      "IN_USE",
      "The lot has moved on (payment, carry-forward or event closed); kept",
    )

  await db.transaction(async (tx) => {
    await tx

      .update(saleLots)

      .set({
        status: "open",

        buyerName: null,

        buyerIdType: null,

        buyerIdEncrypted: null,

        buyerIdLast4: null,

        buyerPhone: null,

        amount: null,

        resultRemarks: null,

        resultAt: null,

        resultByName: null,

        updatedAt: new Date(),
      })

      .where(eq(saleLots.id, lotId))

    await tx

      .update(vehicleCollectionRecords)

      .set({ status: "in_auction", updatedAt: new Date() })

      .where(
        and(
          eq(vehicleCollectionRecords.id, row.lot.caseId),

          inArray(vehicleCollectionRecords.status, ["sold", "unsold"]),
        ),
      )
  })

  return "result cleared"
}

/* ── Lot results import ──────────────────────────────────────────────────── */

const RESULT_ALIASES: Record<string, "sold" | "unsold"> = {
  SOLD: "sold",

  S: "sold",

  UNSOLD: "unsold",

  U: "unsold",

  NOT_SOLD: "unsold",

  NO_BID: "unsold",
}

export const lotResultsImport: ImportType = {
  type: "lot_results",

  label: "Auction lot results",

  description:
    "Enter Sold / Unsold for the lots of a held auction event at once. Use the template downloaded from the event: it lists the event's open lots.",

  permission: "lot:record-result",

  entityType: "vehicle",

  activityAction: "lot.result.import",

  uniqueColumns: ["vehicle_id"],

  columns: [
    {
      key: "vehicle_id",
      label: "Vehicle ID",
      required: true,
      example: "PS-EXAMPLE/2026/0001",
      help: "Vehicle number of the lot.",
      maxLength: 40,
    },

    {
      key: "event_number",
      label: "Event no.",
      required: true,
      example: "AE/2026/001",
      help: "Auction event number, e.g. AE/2026/003.",
      maxLength: 20,
    },

    {
      key: "lot_no",
      label: "Lot no.",
      required: false,
      example: "1",
      help: "Lot number in the event; checked against the vehicle.",
      maxLength: 6,
    },

    {
      key: "result",
      label: "Result",
      required: true,
      example: "sold",
      help: "sold or unsold.",
      maxLength: 10,
      options: ["sold", "unsold"],
    },

    {
      key: "buyer_name",
      label: "Buyer name",
      required: false,
      example: "",
      help: "Required when sold.",
      maxLength: 120,
    },

    {
      key: "buyer_id_type",
      label: "Buyer ID type",
      required: false,
      example: "",
      help: `Required when sold: ${BUYER_ID_TYPES.join(" / ")}.`,
      maxLength: 20,
    },

    {
      key: "buyer_id_last4",
      label: "Buyer ID (last 4)",
      required: false,
      example: "",
      help: "Last 4 characters only. Enter the full number on the results grid if it must be kept (stored encrypted).",
      maxLength: 4,
    },

    {
      key: "buyer_phone",
      label: "Buyer phone",
      required: false,
      example: "",
      help: "Required when sold.",
      maxLength: 20,
    },

    {
      key: "amount",
      label: "Sale amount (₹)",
      required: false,
      example: "",
      help: "Required when sold; at least the reserve price.",
      maxLength: 12,
    },

    {
      key: "remarks",
      label: "Remarks",
      required: false,
      example: "",
      help: "Optional.",
      maxLength: 300,
    },
  ],

  async prefill(req) {
    const eventId =
      typeof req.query.eventId === "string" ? req.query.eventId : null

    if (!eventId || !/^[0-9a-f-]{36}$/i.test(eventId)) return null

    const rows = await db

      .select({
        ref: vehicleCollectionRecords.collectionNumber,
        event: saleEvents.eventNumber,
        lotNo: saleLots.lotNo,
      })

      .from(saleLots)

      .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

      .innerJoin(
        vehicleCollectionRecords,
        eq(saleLots.caseId, vehicleCollectionRecords.id),
      )

      .where(and(eq(saleLots.eventId, eventId), eq(saleLots.status, "open")))

      .orderBy(saleLots.lotNo)

    return rows.map((r) => ({
      vehicle_id: r.ref,
      event_number: r.event,
      lot_no: String(r.lotNo),
    }))
  },

  async prepare(req: Request) {
    const user = req.user!

    const rows = await db

      .select({
        lotId: saleLots.id,

        eventId: saleEvents.id,

        lotNo: saleLots.lotNo,

        event: saleEvents.eventNumber,

        ref: vehicleCollectionRecords.collectionNumber,
      })

      .from(saleLots)

      .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

      .innerJoin(
        vehicleCollectionRecords,
        eq(saleLots.caseId, vehicleCollectionRecords.id),
      )

      .where(eq(saleEvents.status, "scheduled"))

    const key = (event: string, ref: string) =>
      `${event.toUpperCase()}|${ref.toUpperCase()}`

    const byKey = new Map(rows.map((r) => [key(r.event, r.ref), r]))

    const states = new Map<string, LotRow>()

    for (const r of rows) states.set(r.lotId, await loadLot(r.eventId, r.lotId))

    const done = new Set<string>()

    const toInput = (row: Record<string, string>): ResultInput => ({
      result: row.result === "sold" ? "sold" : "unsold",

      buyerName: row.buyer_name || undefined,

      buyerIdType: row.buyer_id_type || undefined,

      buyerIdLast4: row.buyer_id_last4 || undefined,

      buyerPhone: row.buyer_phone || undefined,

      amount: row.amount
        ? Number(row.amount.replace(/[,₹\s]/g, ""))
        : undefined,

      remarks: row.remarks || undefined,
    })

    return {
      normalize(row) {
        const out: Record<string, string> = {}

        for (const [k, v] of Object.entries(row)) out[k] = (v ?? "").trim()

        out.vehicle_id = (out.vehicle_id ?? "").toUpperCase()

        out.event_number = (out.event_number ?? "").toUpperCase()

        const r = (out.result ?? "").toUpperCase().replace(/[\s-]+/g, "_")

        out.result = RESULT_ALIASES[r] ?? out.result ?? ""

        out.buyer_id_type = (out.buyer_id_type ?? "")
          .toLowerCase()
          .replace(/[\s-]+/g, "_")

        out.buyer_id_last4 = (out.buyer_id_last4 ?? "").toUpperCase()

        return out
      },

      check(row) {
        const out: ImportMessage[] = []

        const hit = byKey.get(key(row.event_number ?? "", row.vehicle_id ?? ""))

        if (!hit) {
          out.push({
            field: "vehicle_id",
            level: "error",
            message:
              "No lot with this vehicle in a scheduled event with this number",
          })

          return out
        }

        if (row.lot_no && row.lot_no !== String(hit.lotNo))
          out.push({
            field: "lot_no",
            level: "error",
            message: `This vehicle is lot ${hit.lotNo}`,
          })

        if (done.has(hit.lotId))
          out.push({
            field: "vehicle_id",
            level: "error",
            message: "Already imported in this file",
          })

        if (row.amount && !/^[\d,.₹\s]+$/.test(row.amount))
          out.push({
            field: "amount",
            level: "error",
            message: "Enter the amount as a number",
          })

        const state = states.get(hit.lotId)!

        out.push(
          ...resultProblems(state, toInput(row)).map((m) =>
            m.field === "buyer_id_number"
              ? { ...m, field: "buyer_id_last4" }
              : m,
          ),
        )

        if (
          state.lot.status !== "open" &&
          !out.some((m) => m.level === "error")
        )
          out.push({
            field: "result",
            level: "warning",
            message: `Replaces the recorded result (${state.lot.status})`,
          })

        return out
      },

      async apply(row) {
        const hit = byKey.get(key(row.event_number ?? "", row.vehicle_id ?? ""))

        if (!hit) throw new AppError(404, "NOT_FOUND", "Lot not found")

        const state = await loadLot(hit.eventId, hit.lotId)

        const result = await recordResult(user, state, toInput(row))

        states.set(hit.lotId, await loadLot(hit.eventId, hit.lotId))

        done.add(hit.lotId)

        return {
          entityId: state.lot.caseId,

          entityRef: `${hit.event} lot ${hit.lotNo}`,

          summary:
            row.result === "sold"
              ? `Lot ${hit.lotNo} (${hit.ref}) of ${hit.event} sold to ${row.buyer_name} for ₹${Number(toInput(row).amount).toLocaleString("en-IN")}`
              : `Lot ${hit.lotNo} (${hit.ref}) of ${hit.event} unsold`,

          after: result.after,
        }
      },
    }
  },

  async rollback(entityId, entityRef) {
    const m = /^(.+) lot (\d+)$/.exec(entityRef)

    if (!m) return `${entityRef}: not found`

    const [lot] = await db

      .select({ id: saleLots.id })

      .from(saleLots)

      .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

      .where(
        and(
          eq(saleEvents.eventNumber, m[1]!),
          eq(saleLots.lotNo, Number(m[2])),
          eq(saleLots.caseId, entityId),
        ),
      )

      .limit(1)

    if (!lot) return `${entityRef}: no longer exists`

    return `${entityRef}: ${await clearResult(lot.id)}`
  },
}
