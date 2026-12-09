// Export Builder reports for the UV Cell: proclamation batches and court holds (docs/FEATv3.md §5.2)

import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  courtStays,
  policeStations,
  proclamationBatches,
  proclamationBatchVehicles,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import type { Report } from "./reports.js"

import { can } from "./permissions.js"

import { vehicleScope } from "./vehicles.js"

const day = (d: Date | null) =>
  d ? new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10) : null

const BATCH_LABELS: Record<string, string> = {
  draft: "Draft",

  submitted_to_cp: "Submitted to CP",

  cp_approved: "CP approved",

  cp_rejected: "CP rejected",

  published: "Published",

  claim_period_active: "Claim period running",

  claim_period_expired: "Claim period over",
}

export const batchesReport: Report = {
  key: "proclamation_batches",

  label: "Proclamation batches",

  description:
    "Batches with their CP order, publication and claim period dates.",

  columns: [
    { key: "batchNumber", label: "Batch no.", width: 1 },

    { key: "status", label: "Stage", width: 1.1 },

    { key: "vehicles", label: "Vehicles", width: 0.6 },

    { key: "submitted", label: "Submitted", width: 0.8 },

    { key: "orderNumber", label: "CP order no.", width: 1.2 },

    { key: "orderDate", label: "Order date", width: 0.8 },

    { key: "pressNote", label: "Press note", width: 1.2 },

    { key: "claimStart", label: "Claim period from", width: 0.9 },

    { key: "claimEnd", label: "Claim period to", width: 0.9 },

    { key: "portal", label: "On portal", width: 0.6 },

    { key: "createdBy", label: "Created by", width: 1 },
  ],

  filters: [
    {
      key: "status",

      label: "Stage",

      type: "select",

      options: Object.entries(BATCH_LABELS).map(([value, label]) => ({
        value,
        label,
      })),
    },
  ],

  available: (req) =>
    can(req.user!.role, "proclamation:manage") ||
    (req.user!.role === "SuperAdmin" &&
      can(req.user!.role, "export:police-global")),

  async fetch(req, f, limit) {
    const c: SQL[] = []

    const user = req.user!

    if (user.role !== "SuperAdmin" && user.zoneIds.length > 0) {
      const inZone = db

        .select({ id: proclamationBatchVehicles.batchId })

        .from(proclamationBatchVehicles)

        .innerJoin(
          vehicleCollectionRecords,

          eq(
            proclamationBatchVehicles.collectionRecordId,
            vehicleCollectionRecords.id,
          ),
        )

        .where(vehicleScope(user))

      c.push(inArray(proclamationBatches.id, inZone))
    }

    if (f.status && f.status in BATCH_LABELS)
      c.push(eq(proclamationBatches.status, f.status as "draft"))

    const where = c.length ? and(...c) : undefined

    const [rows, [count]] = await Promise.all([
      db

        .select({
          b: proclamationBatches,

          n: sql<number>`(select count(*)::int from proclamation_batch_vehicles pbv where pbv.batch_id = "proclamation_batches"."id")`,
        })

        .from(proclamationBatches)

        .where(where)

        .orderBy(desc(proclamationBatches.createdAt))

        .limit(limit),

      db
        .select({ n: sql<number>`count(*)::int` })
        .from(proclamationBatches)
        .where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map(({ b, n }) => ({
        batchNumber: b.batchNumber,

        status: BATCH_LABELS[b.status] ?? b.status,

        vehicles: n,

        submitted: day(b.submittedToCpAt),

        orderNumber: b.proclamationOrderNumber,

        orderDate: day(b.orderDate),

        pressNote: b.pressNoteReference,

        claimStart: day(b.claimPeriodStartDate),

        claimEnd: day(b.claimPeriodEndDate),

        portal: b.portalPublished ? "Yes" : "No",

        createdBy: b.createdByName,
      })),
    }
  },
}

export const courtHoldsReport: Report = {
  key: "court_holds",

  label: "Court holds",

  description:
    "Vehicles held under court orders, with hearing dates and outcome.",

  columns: [
    { key: "collectionNumber", label: "Vehicle no.", width: 1.4 },

    { key: "station", label: "Police station", width: 1.2 },

    { key: "registrationNumber", label: "Reg. no.", width: 1 },

    { key: "courtName", label: "Court", width: 1.4 },

    { key: "caseNumber", label: "Case no.", width: 1 },

    { key: "orderDate", label: "Order date", width: 0.8 },

    { key: "nextHearing", label: "Next hearing", width: 0.8 },

    { key: "status", label: "Status", width: 0.7 },

    { key: "liftedOn", label: "Lifted on", width: 0.8 },
  ],

  filters: [
    {
      key: "status",

      label: "Status",

      type: "select",

      options: [
        { value: "active", label: "Active" },

        { value: "vacated", label: "Lifted" },
      ],
    },
  ],

  available: (req) =>
    can(req.user!.role, "court-hold:place") &&
    ["export:station", "export:police-global", "export:auction-global"].some(
      (p) => can(req.user!.role, p as "export:station"),
    ),

  async fetch(req, f, limit) {
    const c: SQL[] = []

    const scope = vehicleScope(req.user!)

    if (scope) c.push(scope)

    if (f.status === "active" || f.status === "vacated")
      c.push(eq(courtStays.status, f.status))

    const where = c.length ? and(...c) : undefined

    const base = () =>
      db.select({
        h: courtStays,

        ref: vehicleCollectionRecords.collectionNumber,

        reg: vehicles.registrationNumber,

        station: policeStations.name,
      })

        .from(courtStays)

        .innerJoin(
          vehicleCollectionRecords,

          eq(courtStays.collectionRecordId, vehicleCollectionRecords.id),
        )

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,
          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

    const [rows, [count]] = await Promise.all([
      base().where(where).orderBy(desc(courtStays.recordedAt)).limit(limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(courtStays)

        .innerJoin(
          vehicleCollectionRecords,

          eq(courtStays.collectionRecordId, vehicleCollectionRecords.id),
        )

        .where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map(({ h, ref, reg, station }) => ({
        collectionNumber: ref,

        station,

        registrationNumber: reg,

        courtName: h.courtName,

        caseNumber: h.caseNumber,

        orderDate: day(h.stayOrderDate),

        nextHearing: day(h.nextHearingDate),

        status: h.status === "active" ? "Active" : "Lifted",

        liftedOn: day(h.vacatedAt),
      })),
    }
  },
}
