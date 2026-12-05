// Export Builder reports for vehicle cases and notices (docs/FEATv3.md §5.1 station exports, §7.8)

import type { Request } from "express"

import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  notices,
  policeStations,
  vehicleCollectionRecords,
  vehicles,
  COLLECTION_NATURES,
} from "../db/schema/index.js"

import type { Report } from "./reports.js"

import { can } from "./permissions.js"

import {
  STATUS_GROUPS,
  STATUS_LABELS,
  type StatusGroup,
} from "./vehicle-stage.js"

import { vehicleScope } from "./vehicles.js"

const isoDay = (v: string | undefined) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined

const day = (d: Date | null) =>
  d ? new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10) : null

const SOURCE = { LawAndOrder: "Law & Order", Traffic: "Traffic" } as const

const countAll = sql<number>`count(*)::int`

const canExport = (req: Request) =>
  ["export:station", "export:police-global", "export:auction-global"].some(
    (p) => can(req.user!.role, p as "export:station"),
  )

const GROUP_LABELS: Record<StatusGroup, string> = {
  tgpau: "TGPAU stage",

  notices: "Notice stage",

  unclaimed: "Unclaimed",

  proclaimed: "Proclaimed",

  claims: "Claim under review",

  auction: "Auction stage",

  returned: "Returned to owner",

  held: "Court hold",
}

const commonFilters: Report["filters"] = [
  {
    key: "wing",

    label: "Source",

    type: "select",

    options: [
      { value: "LawAndOrder", label: "Law & Order" },

      { value: "Traffic", label: "Traffic" },
    ],
  },

  { key: "from", label: "Collected from", type: "date" },

  { key: "to", label: "Collected to", type: "date" },
]

function caseConditions(req: Request, f: Record<string, string>): SQL[] {
  const c: SQL[] = []

  const scope = vehicleScope(req.user!)

  if (scope) c.push(scope)

  if (f.wing === "LawAndOrder" || f.wing === "Traffic")
    c.push(eq(vehicleCollectionRecords.sourceDepartment, f.wing))

  const from = isoDay(f.from)

  const to = isoDay(f.to)

  if (from)
    c.push(
      gte(
        vehicleCollectionRecords.collectionDate,

        new Date(`${from}T00:00:00+05:30`),
      ),
    )

  if (to)
    c.push(
      lte(
        vehicleCollectionRecords.collectionDate,

        new Date(`${to}T23:59:59+05:30`),
      ),
    )

  return c
}

export const vehiclesReport: Report = {
  key: "vehicles",

  label: "Vehicles",

  description:
    "Vehicle register for your scope: identifiers, collection details and current stage.",

  columns: [
    { key: "collectionNumber", label: "Vehicle no.", width: 1.4 },

    { key: "station", label: "Police station", width: 1.2 },

    { key: "source", label: "Source", width: 0.8 },

    { key: "nature", label: "Nature", width: 0.8 },

    { key: "registrationNumber", label: "Reg. no.", width: 1 },

    { key: "chassisNumber", label: "Chassis no.", width: 1.4 },

    { key: "engineNumber", label: "Engine no.", width: 1.2 },

    { key: "vehicleType", label: "Type", width: 0.6 },

    { key: "makeModel", label: "Make / model", width: 1.2 },

    { key: "color", label: "Colour", width: 0.7 },

    { key: "ownerName", label: "Owner", width: 1.2 },

    { key: "collectionDate", label: "Collected", width: 0.9 },

    { key: "collectionLocation", label: "Collected from", width: 1.5 },

    { key: "firNumber", label: "FIR / DD", width: 0.9 },

    { key: "storageLocation", label: "Stored at", width: 1 },

    { key: "status", label: "Stage", width: 1.1 },
  ],

  filters: [
    ...commonFilters,

    {
      key: "group",

      label: "Stage",

      type: "select",

      options: (Object.keys(STATUS_GROUPS) as StatusGroup[]).map((g) => ({
        value: g,

        label: GROUP_LABELS[g],
      })),
    },

    {
      key: "nature",

      label: "Nature",

      type: "select",

      options: COLLECTION_NATURES.map((n) => ({ value: n, label: n })),
    },
  ],

  available: (req) => canExport(req) && can(req.user!.role, "vehicle:view"),

  async fetch(req, f, limit) {
    const c = caseConditions(req, f)

    if (f.group && f.group in STATUS_GROUPS)
      c.push(
        inArray(vehicleCollectionRecords.status, [
          ...STATUS_GROUPS[(f.group as StatusGroup)],
        ]),
      )

    if ((COLLECTION_NATURES as readonly string[]).includes(f.nature ?? "")) {
      c.push(
        eq(
          vehicleCollectionRecords.collectionNature,

          f.nature as typeof COLLECTION_NATURES[number],
        ),
      )
    }

    const where = c.length ? and(...c) : undefined

    const [rows, [count]] = await Promise.all([
      db

        .select({
          c: vehicleCollectionRecords,

          v: vehicles,

          station: policeStations.name,
        })

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,

          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .innerJoin(
          policeStations,

          eq(vehicleCollectionRecords.policeStationId, policeStations.id),
        )

        .where(where)

        .orderBy(
          desc(vehicleCollectionRecords.collectionDate),

          asc(vehicleCollectionRecords.collectionNumber),
        )

        .limit(limit),

      db.select({ n: countAll }).from(vehicleCollectionRecords).where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map(({ c: r, v, station }) => ({
        collectionNumber: r.collectionNumber,

        station,

        source: SOURCE[r.sourceDepartment],

        nature: r.collectionNature,

        registrationNumber: v.registrationNumber ?? v.trNumber,

        chassisNumber: v.chassisNumber,

        engineNumber: v.engineNumber,

        vehicleType: v.vehicleType,

        makeModel: [v.make, v.model].filter(Boolean).join(" "),

        color: v.color,

        ownerName: v.ownerName,

        collectionDate: day(r.collectionDate),

        collectionLocation: r.collectionLocation,

        firNumber: r.firNumber,

        storageLocation: r.storageLocation,

        status: STATUS_LABELS[r.status],
      })),
    }
  },
}

const SERVICE_LABELS: Record<string, string> = {
  pending: "Pending",

  sent: "Sent",

  service_confirmed: "Served",

  service_failed: "Service failed",

  returned_undelivered: "Returned",
}

export const noticesReport: Report = {
  key: "notices",

  label: "Notices",

  description:
    "Notices issued to owners, with delivery method and service result.",

  columns: [
    { key: "noticeNumber", label: "Notice no.", width: 1.6 },

    { key: "station", label: "Police station", width: 1.2 },

    { key: "registrationNumber", label: "Reg. no.", width: 1 },

    { key: "addressee", label: "Addressed to", width: 1.4 },

    { key: "deliveryMethod", label: "Sent by", width: 0.9 },

    { key: "issueDate", label: "Issued", width: 0.8 },

    { key: "dueDate", label: "Reply by", width: 0.8 },

    { key: "serviceStatus", label: "Service", width: 0.8 },

    { key: "serviceDate", label: "Service date", width: 0.8 },

    { key: "acknowledgment", label: "Ack. no.", width: 1 },

    { key: "response", label: "Owner response", width: 1 },
  ],

  filters: [
    ...commonFilters,

    {
      key: "service",

      label: "Service",

      type: "select",

      options: Object.entries(SERVICE_LABELS).map(([value, label]) => ({
        value,

        label,
      })),
    },
  ],

  available: (req) => canExport(req) && can(req.user!.role, "vehicle:view"),

  async fetch(req, f, limit) {
    const c = caseConditions(req, f)

    if (f.service && f.service in SERVICE_LABELS)
      c.push(eq(notices.serviceStatus, f.service as "sent"))

    const where = c.length ? and(...c) : undefined

    const [rows, [count]] = await Promise.all([
      db

        .select({
          n: notices,

          reg: vehicles.registrationNumber,

          chassis: vehicles.chassisNumber,

          station: policeStations.name,
        })

        .from(notices)

        .innerJoin(
          vehicleCollectionRecords,

          eq(notices.collectionRecordId, vehicleCollectionRecords.id),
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

        .orderBy(desc(notices.issueDate), asc(notices.noticeNumber))

        .limit(limit),

      db

        .select({ n: countAll })

        .from(notices)

        .innerJoin(
          vehicleCollectionRecords,

          eq(notices.collectionRecordId, vehicleCollectionRecords.id),
        )

        .where(where),
    ])

    return {
      total: count?.n ?? 0,

      rows: rows.map(({ n, reg, chassis, station }) => ({
        noticeNumber: n.noticeNumber,

        station,

        registrationNumber: reg ?? `…${chassis.slice(-5)}`,

        addressee: n.addresseeName,

        deliveryMethod: n.deliveryMethod.replace(/_/g, " "),

        issueDate: day(n.issueDate),

        dueDate: day(n.dueDate),

        serviceStatus: SERVICE_LABELS[n.serviceStatus] ?? n.serviceStatus,

        serviceDate: day(n.serviceDate),

        acknowledgment: n.acknowledgmentNumber,

        response: n.ownerResponseStatus.replace(/_/g, " "),
      })),
    }
  },
}
