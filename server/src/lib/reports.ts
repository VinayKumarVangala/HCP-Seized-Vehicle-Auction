// Export Builder report registry (docs/FEATv3.md §7.8). Every report applies the same

// data scope as its screen; the builder only chooses columns, filters and format.

import type { Request } from "express"

import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lt,
  sql,
  type SQL,
} from "drizzle-orm"

import { db } from "../db/index.js"

import {
  activityLogs,
  approvalOrders,
  divisions,
  importJobs,
  policeStations,
  storedFiles,
  users,
  zones,
  ROLE_CODES,
} from "../db/schema/index.js"

import { MANAGEABLE_ROLES, can } from "./permissions.js"

import { stationScope } from "./scope.js"

import { activityScope } from "../routes/activity-logs.js"

import { noticesReport, vehiclesReport } from "./vehicle-reports.js"

import { batchesReport, courtHoldsReport } from "./uv-reports.js"

import {
  inspectionsReport,
  salesReport,
  scrapReport,
} from "./auction-reports.js"

export const MAX_EXPORT_ROWS = 10_000

export interface ReportColumn {
  key: string

  label: string

  /** Relative width in the PDF layout */

  width?: number
}

export interface ReportFilter {
  key: string

  label: string

  type: "select" | "date"

  options?: { value: string, label: string }[]
}

export type ReportRow = Record<string, string | number | null>

export interface Report {
  key: string

  label: string

  description: string

  columns: ReportColumn[]

  filters: ReportFilter[]

  available(req: Request): boolean

  /** Returns at most `limit` rows plus the total that match */

  fetch(req: Request, filters: Record<string, string>, limit: number): Promise<{
    rows: ReportRow[]

    total: number
  }>
}

const isoDay = (v: string | undefined) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined

// India Standard Time, sortable: "2026-12-04 22:05"

const ts = (d: Date | null) =>
  d
    ? new Date(d.getTime() + 330 * 60_000)

        .toISOString()

        .slice(0, 16)

        .replace("T", " ")
    : null

const WING = { LawAndOrder: "Law & Order", Traffic: "Traffic" } as const

async function counted<T>(rows: Promise<T[]>, total: Promise<{ n: number }[]>) {
  const [r, [t]] = await Promise.all([rows, total])

  return { rows: r, total: Number(t?.n ?? 0) }
}

const countAll = sql<number>`count(*)::int`

/* ── Users ───────────────────────────────────────────────────────────────── */

const usersReport: Report = {
  key: "users",

  label: "User accounts",

  description: "Staff accounts you manage, with role, scope and status.",

  columns: [
    { key: "employeeId", label: "Employee ID", width: 1 },

    { key: "name", label: "Name", width: 1.5 },

    { key: "role", label: "Role", width: 1 },

    { key: "station", label: "Police station", width: 1.3 },

    { key: "zones", label: "Zones", width: 1.3 },

    { key: "email", label: "Email", width: 1.6 },

    { key: "phone", label: "Phone", width: 1 },

    { key: "status", label: "Status", width: 0.8 },

    { key: "lastLoginAt", label: "Last sign-in", width: 1.2 },

    { key: "createdAt", label: "Created", width: 1.2 },
  ],

  filters: [
    {
      key: "role",

      label: "Role",

      type: "select",

      options: ROLE_CODES.map((r) => ({ value: r, label: r })),
    },

    {
      key: "status",

      label: "Status",

      type: "select",

      options: ["active", "inactive", "suspended"].map((s) => ({
        value: s,

        label: s,
      })),
    },
  ],

  available: (req) => can(req.user!.role, "user:manage"),

  async fetch(req, f, limit) {
    const roles = [...(MANAGEABLE_ROLES[req.user!.role] ?? [])]

    const conditions: SQL[] = [inArray(users.role, roles)]

    if (f.role && roles.includes(f.role as typeof roles[number]))
      conditions.push(eq(users.role, f.role as typeof roles[number]))

    if (
      f.status === "active" ||
      f.status === "inactive" ||
      f.status === "suspended"
    )
      conditions.push(eq(users.status, f.status))

    const where = and(...conditions)

    const [zoneRows, result] = await Promise.all([
      db.select({ id: zones.id, name: zones.name }).from(zones),

      counted(
        db

          .select({
            employeeId: users.employeeId,

            name: users.name,

            role: users.role,

            station: policeStations.name,

            zoneIds: users.zoneIds,

            email: users.email,

            phone: users.phone,

            status: users.status,

            lastLoginAt: users.lastLoginAt,

            createdAt: users.createdAt,
          })

          .from(users)

          .leftJoin(
            policeStations,

            eq(users.policeStationId, policeStations.id),
          )

          .where(where)

          .orderBy(asc(users.role), asc(users.employeeId))

          .limit(limit),

        db.select({ n: countAll }).from(users).where(where),
      ),
    ])

    const zoneName = new Map(zoneRows.map((z) => [z.id, z.name]))

    return {
      total: result.total,

      rows: result.rows.map((u) => ({
        employeeId: u.employeeId,

        name: u.name,

        role: u.role,

        station: u.station,

        zones: u.zoneIds.length
          ? u.zoneIds.map((z) => zoneName.get(z) ?? z).join("; ")
          : u.role === "PoliceAdmin" || u.role === "AuctionIncharge"
            ? "City-wide"
            : "",

        email: u.email,

        phone: u.phone,

        status: u.status,

        lastLoginAt: ts(u.lastLoginAt),

        createdAt: ts(u.createdAt),
      })),
    }
  },
}

/* ── Police stations ─────────────────────────────────────────────────────── */

const stationsReport: Report = {
  key: "stations",

  label: "Police stations",

  description: "Police stations in your scope with division and zone.",

  columns: [
    { key: "stationCode", label: "Code", width: 1.2 },

    { key: "name", label: "Station", width: 1.5 },

    { key: "wing", label: "Wing", width: 0.9 },

    { key: "division", label: "Division", width: 1.2 },

    { key: "zone", label: "Zone", width: 1.2 },

    { key: "address", label: "Address", width: 2 },

    { key: "phone", label: "Phone", width: 1 },

    { key: "active", label: "Active", width: 0.6 },
  ],

  filters: [
    {
      key: "wing",

      label: "Wing",

      type: "select",

      options: [
        { value: "LawAndOrder", label: "Law & Order" },

        { value: "Traffic", label: "Traffic" },
      ],
    },
  ],

  available: () => true,

  async fetch(req, f, limit) {
    const conditions: SQL[] = []

    const scope = stationScope(req.user!, policeStations.id)

    if (scope) conditions.push(scope)

    if (!can(req.user!.role, "masters:manage"))
      conditions.push(eq(policeStations.isActive, true))

    if (f.wing === "LawAndOrder" || f.wing === "Traffic")
      conditions.push(eq(policeStations.wing, f.wing))

    const where = conditions.length ? and(...conditions) : undefined

    const result = await counted(
      db

        .select({
          stationCode: policeStations.stationCode,

          name: policeStations.name,

          wing: policeStations.wing,

          division: divisions.name,

          zone: zones.name,

          address: policeStations.address,

          phone: policeStations.phone,

          isActive: policeStations.isActive,
        })

        .from(policeStations)

        .leftJoin(divisions, eq(policeStations.divisionId, divisions.id))

        .leftJoin(zones, eq(divisions.zoneId, zones.id))

        .where(where)

        .orderBy(asc(zones.name), asc(divisions.name), asc(policeStations.name))

        .limit(limit),

      db.select({ n: countAll }).from(policeStations).where(where),
    )

    return {
      total: result.total,

      rows: result.rows.map(({ isActive, ...s }) => ({
        ...s,

        wing: WING[s.wing],

        active: isActive ? "Yes" : "No",
      })),
    }
  },
}

/* ── Activity log ────────────────────────────────────────────────────────── */

const activityReport: Report = {
  key: "activity",

  label: "Activity log",

  description:
    "Recorded actions you are allowed to see (your own, plus your team's if you are an administrator).",

  columns: [
    { key: "createdAt", label: "When", width: 1.2 },

    { key: "actorName", label: "By", width: 1.2 },

    { key: "actorRole", label: "Role", width: 0.9 },

    { key: "action", label: "Action", width: 1.2 },

    { key: "summary", label: "Summary", width: 3 },

    { key: "entityType", label: "Record type", width: 1 },

    { key: "entityRef", label: "Record", width: 1.1 },
  ],

  filters: [
    { key: "from", label: "From date", type: "date" },

    { key: "to", label: "To date", type: "date" },
  ],

  available: (req) => can(req.user!.role, "audit:view"),

  async fetch(req, f, limit) {
    const conditions: SQL[] = []

    const scope = activityScope(req)

    if (scope) conditions.push(scope)

    const from = isoDay(f.from)

    const to = isoDay(f.to)

    if (from)
      conditions.push(
        gte(activityLogs.createdAt, new Date(`${from}T00:00:00+05:30`)),
      )

    if (to)
      conditions.push(
        lt(
          activityLogs.createdAt,

          new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 86_400_000),
        ),
      )

    const where = conditions.length ? and(...conditions) : undefined

    const result = await counted(
      db

        .select({
          createdAt: activityLogs.createdAt,

          actorName: activityLogs.actorName,

          actorRole: activityLogs.actorRole,

          action: activityLogs.action,

          summary: activityLogs.summary,

          entityType: activityLogs.entityType,

          entityRef: activityLogs.entityRef,
        })

        .from(activityLogs)

        .where(where)

        .orderBy(desc(activityLogs.createdAt))

        .limit(limit),

      db.select({ n: countAll }).from(activityLogs).where(where),
    )

    return {
      total: result.total,

      rows: result.rows.map((r) => ({ ...r, createdAt: ts(r.createdAt) })),
    }
  },
}

/* ── Approval orders ─────────────────────────────────────────────────────── */

const approvalOrdersReport: Report = {
  key: "approval_orders",

  label: "Approval orders",

  description: "Orders recorded in your register, with reference and outcome.",

  columns: [
    { key: "orderDate", label: "Order date", width: 0.9 },

    { key: "referenceNo", label: "Reference no.", width: 1.3 },

    { key: "orderType", label: "Type", width: 1.2 },

    { key: "authority", label: "Authority", width: 1.3 },

    { key: "outcome", label: "Outcome", width: 1 },

    { key: "remarks", label: "Remarks", width: 2 },

    { key: "recordedByName", label: "Recorded by", width: 1.1 },

    { key: "fileName", label: "Scanned copy", width: 1.2 },
  ],

  filters: [
    { key: "from", label: "From date", type: "date" },

    { key: "to", label: "To date", type: "date" },
  ],

  available: (req) =>
    ["SuperAdmin", "PoliceAdmin", "AuctionAdmin"].includes(req.user!.role),

  async fetch(req, f, limit) {
    const conditions: SQL[] = []

    if (req.user!.role === "PoliceAdmin")
      conditions.push(eq(approvalOrders.side, "police"))

    if (req.user!.role === "AuctionAdmin")
      conditions.push(eq(approvalOrders.side, "auction"))

    const from = isoDay(f.from)

    const to = isoDay(f.to)

    if (from) conditions.push(gte(approvalOrders.orderDate, from))

    if (to) conditions.push(sql`${approvalOrders.orderDate} <= ${to}`)

    const where = conditions.length ? and(...conditions) : undefined

    const result = await counted(
      db

        .select({
          orderDate: approvalOrders.orderDate,

          referenceNo: approvalOrders.referenceNo,

          orderType: approvalOrders.orderType,

          authority: approvalOrders.authority,

          outcome: approvalOrders.outcome,

          remarks: approvalOrders.remarks,

          recordedByName: approvalOrders.recordedByName,

          fileName: storedFiles.fileName,
        })

        .from(approvalOrders)

        .innerJoin(storedFiles, eq(approvalOrders.fileId, storedFiles.id))

        .where(where)

        .orderBy(desc(approvalOrders.orderDate))

        .limit(limit),

      db.select({ n: countAll }).from(approvalOrders).where(where),
    )

    return {
      total: result.total,

      rows: result.rows.map((r) => ({
        ...r,

        orderType: r.orderType.replace(/_/g, " "),

        outcome: r.outcome.replace(/_/g, " "),
      })),
    }
  },
}

/* ── Import jobs ─────────────────────────────────────────────────────────── */

const importJobsReport: Report = {
  key: "import_jobs",

  label: "Import history",

  description: "Bulk imports you ran (all imports for Super Admin).",

  columns: [
    { key: "createdAt", label: "Uploaded", width: 1.2 },

    { key: "type", label: "Type", width: 1 },

    { key: "fileName", label: "File", width: 1.8 },

    { key: "status", label: "Status", width: 1 },

    { key: "totalRows", label: "Rows", width: 0.6 },

    { key: "appliedRows", label: "Imported", width: 0.7 },

    { key: "createdByName", label: "By", width: 1.2 },
  ],

  filters: [],

  available: (req) =>
    can(req.user!.role, "user:manage") || can(req.user!.role, "masters:manage"),

  async fetch(req, _f, limit) {
    const where =
      req.user!.role === "SuperAdmin"
        ? undefined
        : eq(importJobs.createdBy, req.user!.sub)

    const result = await counted(
      db

        .select({
          createdAt: importJobs.createdAt,

          type: importJobs.type,

          fileName: importJobs.fileName,

          status: importJobs.status,

          totalRows: importJobs.totalRows,

          appliedRows: importJobs.appliedRows,

          createdByName: importJobs.createdByName,
        })

        .from(importJobs)

        .where(where)

        .orderBy(desc(importJobs.createdAt))

        .limit(limit),

      db.select({ n: countAll }).from(importJobs).where(where),
    )

    return {
      total: result.total,

      rows: result.rows.map((r) => ({
        ...r,

        createdAt: ts(r.createdAt),

        status: r.status.replace(/_/g, " "),
      })),
    }
  },
}

export const REPORTS: Record<string, Report> = Object.fromEntries(
  [
    usersReport,

    stationsReport,

    activityReport,

    approvalOrdersReport,

    importJobsReport,

    vehiclesReport,

    noticesReport,

    batchesReport,

    courtHoldsReport,

    inspectionsReport,

    salesReport,

    scrapReport,
  ].map((r) => [r.key, r]),
)
