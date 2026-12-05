// Export Builder reports for the auction stage (docs/FEATv3.md §5.3–5.5)

import { and, desc, eq, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  policeStations,
  rtoBatches,
  rtoBatchVehicles,
  saleEvents,
  saleLots,
  salePayments,
  scrapDisposals,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import type { RoleCode } from "../db/schema/index.js"

import type { Report } from "./reports.js"

import { can } from "./permissions.js"

import { vehicleScope } from "./vehicles.js"

import { SOURCE_LABELS } from "./auction-stage.js"

const reg = (r: {
  registrationNumber: string | null
  trNumber: string | null
}) => r.registrationNumber ?? r.trNumber ?? "Not available"

const auctionSide = (role: RoleCode) =>
  can(role, "export:auction-global") || role === "AuctionIncharge"

export const inspectionsReport: Report = {
  key: "rto_inspections",

  label: "RTO inspections",

  description:
    "Vehicles forwarded to the RTO with their classification and certificate.",

  columns: [
    { key: "batchNumber", label: "RTO batch", width: 0.9 },

    { key: "collectionNumber", label: "Vehicle ID", width: 1.3 },

    { key: "registrationNumber", label: "Reg. no.", width: 0.9 },

    { key: "chassisNumber", label: "Chassis no.", width: 1.3 },

    { key: "source", label: "Source", width: 0.5 },

    { key: "station", label: "Police station", width: 1 },

    { key: "inspector", label: "Inspector", width: 1 },

    { key: "classification", label: "Classification", width: 0.8 },

    { key: "certificateNumber", label: "Certificate no.", width: 1 },

    { key: "certificateDate", label: "Certificate date", width: 0.8 },

    { key: "inspectionDate", label: "Inspected on", width: 0.8 },
  ],

  filters: [
    {
      key: "classification",

      label: "Classification",

      type: "select",

      options: [
        { value: "pending", label: "Not inspected" },

        { value: "roadworthy", label: "Roadworthy" },

        { value: "scrap", label: "Scrap" },
      ],
    },
  ],

  available: (req) =>
    auctionSide(req.user!.role) || req.user!.role === "RTOInspector",

  async fetch(req, f, limit) {
    const user = req.user!

    const c: SQL[] = []

    const scope = vehicleScope(user)

    if (scope) c.push(scope)

    if (user.role === "RTOInspector")
      c.push(eq(rtoBatches.inspectorId, user.sub))

    if (f.classification === "pending")
      c.push(sql`${rtoBatchVehicles.classification} is null`)
    else if (f.classification === "roadworthy" || f.classification === "scrap")
      c.push(eq(rtoBatchVehicles.classification, f.classification))

    const where = c.length ? and(...c) : undefined

    const [rows, [count]] = await Promise.all([
      db

        .select({
          batchNumber: rtoBatches.batchNumber,

          collectionNumber: vehicleCollectionRecords.collectionNumber,

          registrationNumber: vehicles.registrationNumber,

          trNumber: vehicles.trNumber,

          chassisNumber: vehicles.chassisNumber,

          source: vehicleCollectionRecords.sourceDepartment,

          station: policeStations.name,

          inspector: rtoBatches.inspectorName,

          classification: rtoBatchVehicles.classification,

          certificateNumber: rtoBatchVehicles.certificateNumber,

          certificateDate: rtoBatchVehicles.certificateDate,

          inspectionDate: rtoBatchVehicles.inspectionDate,
        })

        .from(rtoBatchVehicles)

        .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

        .innerJoin(
          vehicleCollectionRecords,
          eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,
          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

        .where(where)

        .orderBy(desc(rtoBatchVehicles.addedAt))

        .limit(limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(rtoBatchVehicles)

        .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

        .innerJoin(
          vehicleCollectionRecords,
          eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
        )

        .where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map((r) => ({
        batchNumber: r.batchNumber,

        collectionNumber: r.collectionNumber,

        registrationNumber: reg(r),

        chassisNumber: r.chassisNumber,

        source: SOURCE_LABELS[r.source] ?? r.source,

        station: r.station,

        inspector: r.inspector,

        classification: r.classification ?? "Not inspected",

        certificateNumber: r.certificateNumber,

        certificateDate: r.certificateDate,

        inspectionDate: r.inspectionDate,
      })),
    }
  },
}

export const salesReport: Report = {
  key: "auction_sales",

  label: "Auction lots and sales",

  description:
    "Lots of every auction event with result, buyer, amount, payment and handover.",

  columns: [
    { key: "eventNumber", label: "Event", width: 0.8 },

    { key: "eventDate", label: "Event date", width: 0.8 },

    { key: "lotNo", label: "Lot", width: 0.4 },

    { key: "collectionNumber", label: "Vehicle ID", width: 1.3 },

    { key: "registrationNumber", label: "Reg. no.", width: 0.9 },

    { key: "source", label: "Source", width: 0.5 },

    { key: "reservePrice", label: "Reserve (₹)", width: 0.8 },

    { key: "result", label: "Result", width: 0.7 },

    { key: "buyer", label: "Buyer", width: 1.1 },

    { key: "amount", label: "Amount (₹)", width: 0.8 },

    { key: "receipt", label: "Receipt", width: 0.9 },

    { key: "verified", label: "Verified", width: 0.6 },

    { key: "handover", label: "Handed over", width: 0.8 },
  ],

  filters: [
    {
      key: "result",

      label: "Result",

      type: "select",

      options: [
        { value: "open", label: "Open" },

        { value: "sold", label: "Sold" },

        { value: "unsold", label: "Unsold" },

        { value: "withdrawn", label: "Withdrawn" },
      ],
    },
  ],

  available: (req) => auctionSide(req.user!.role),

  async fetch(req, f, limit) {
    const c: SQL[] = []

    const scope = vehicleScope(req.user!)

    if (scope) c.push(scope)

    if (f.result && ["open", "sold", "unsold", "withdrawn"].includes(f.result))
      c.push(eq(saleLots.status, f.result))

    const where = c.length ? and(...c) : undefined

    const [rows, [count]] = await Promise.all([
      db

        .select({
          eventNumber: saleEvents.eventNumber,

          eventDate: saleEvents.eventDate,

          lotNo: saleLots.lotNo,

          collectionNumber: vehicleCollectionRecords.collectionNumber,

          registrationNumber: vehicles.registrationNumber,

          trNumber: vehicles.trNumber,

          source: vehicleCollectionRecords.sourceDepartment,

          reservePrice: saleLots.reservePrice,

          result: saleLots.status,

          carriedForward: saleLots.carriedForward,

          buyerName: saleLots.buyerName,

          buyerIdLast4: saleLots.buyerIdLast4,

          amount: saleLots.amount,

          receipt: salePayments.receiptNumber,

          verifiedAt: salePayments.verifiedAt,

          handoverDate: salePayments.handoverDate,
        })

        .from(saleLots)

        .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

        .innerJoin(
          vehicleCollectionRecords,
          eq(saleLots.caseId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .leftJoin(salePayments, eq(salePayments.lotId, saleLots.id))

        .where(where)

        .orderBy(desc(saleEvents.eventDate), saleLots.lotNo)

        .limit(limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(saleLots)

        .innerJoin(
          vehicleCollectionRecords,
          eq(saleLots.caseId, vehicleCollectionRecords.id),
        )

        .where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map((r) => ({
        eventNumber: r.eventNumber,

        eventDate: r.eventDate,

        lotNo: r.lotNo,

        collectionNumber: r.collectionNumber,

        registrationNumber: reg(r),

        source: SOURCE_LABELS[r.source] ?? r.source,

        reservePrice: Number(r.reservePrice),

        result: r.carriedForward ? "unsold (carried forward)" : r.result,

        buyer: r.buyerName
          ? `${r.buyerName}${
              r.buyerIdLast4 ? ` (ID XXXX${r.buyerIdLast4})` : ""
            }`
          : null,

        amount: r.amount === null ? null : Number(r.amount),

        receipt: r.receipt,

        verified: r.verifiedAt ? "Yes" : r.receipt ? "No" : null,

        handover: r.handoverDate,
      })),
    }
  },
}

export const scrapReport: Report = {
  key: "scrap_disposals",

  label: "Scrap disposals",

  description:
    "Vehicles disposed as scrap, with facility, receipt and certificate.",

  columns: [
    { key: "collectionNumber", label: "Vehicle ID", width: 1.3 },

    { key: "registrationNumber", label: "Reg. no.", width: 0.9 },

    { key: "chassisNumber", label: "Chassis no.", width: 1.3 },

    { key: "source", label: "Source", width: 0.5 },

    { key: "disposedOn", label: "Disposed on", width: 0.8 },

    { key: "facility", label: "Facility", width: 1.3 },

    { key: "receiptNumber", label: "Receipt", width: 0.9 },

    { key: "amount", label: "Amount (₹)", width: 0.8 },

    { key: "certificateNumber", label: "Certificate", width: 0.9 },

    { key: "recordedBy", label: "Recorded by", width: 1 },
  ],

  filters: [],

  available: (req) => auctionSide(req.user!.role),

  async fetch(req, _f, limit) {
    const where = vehicleScope(req.user!)

    const [rows, [count]] = await Promise.all([
      db

        .select({
          collectionNumber: vehicleCollectionRecords.collectionNumber,

          registrationNumber: vehicles.registrationNumber,

          trNumber: vehicles.trNumber,

          chassisNumber: vehicles.chassisNumber,

          source: vehicleCollectionRecords.sourceDepartment,

          d: scrapDisposals,
        })

        .from(scrapDisposals)

        .innerJoin(
          vehicleCollectionRecords,
          eq(scrapDisposals.caseId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .where(where)

        .orderBy(desc(scrapDisposals.disposedOn))

        .limit(limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(scrapDisposals)

        .innerJoin(
          vehicleCollectionRecords,
          eq(scrapDisposals.caseId, vehicleCollectionRecords.id),
        )

        .where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map((r) => ({
        collectionNumber: r.collectionNumber,

        registrationNumber: reg(r),

        chassisNumber: r.chassisNumber,

        source: SOURCE_LABELS[r.source] ?? r.source,

        disposedOn: r.d.disposedOn,

        facility: r.d.facility,

        receiptNumber: r.d.receiptNumber,

        amount: Number(r.d.amount),

        certificateNumber: r.d.certificateNumber,

        recordedBy: r.d.recordedByName,
      })),
    }
  },
}
