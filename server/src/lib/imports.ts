// Bulk import registry (docs/FEATv3.md §7.3). Each import type declares its columns once;

// the template, the validator, the row-edit form and the apply step all follow from it.

import type { Request } from "express"

import { eq, sql } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  divisions,
  policeStations,
  users,
  zones,
  ROLE_CODES,
} from "../db/schema/index.js"

import type { ImportMessage, RoleCode } from "../db/schema/index.js"

import { MANAGEABLE_ROLES, type Permission } from "./permissions.js"

import { hashPassword, temporaryPassword } from "./password.js"

import { noticeServiceImport, vehiclesImport } from "./vehicle-imports.js"

import { rtoRoadworthyImport, rtoScrapImport } from "./rto.js"

import { lotResultsImport } from "./sales.js"

export interface ImportColumn {
  key: string

  label: string

  required: boolean

  example: string

  help: string

  maxLength: number

  options?: readonly string[]
}

export interface ApplyOutcome {
  entityId: string

  entityRef: string

  summary: string

  after: unknown

  /** Shown once to the importer (e.g. a temporary password); never stored */

  secret?: string
}

export interface PreparedImport {
  /** Normalises a raw row (trims, upper-cases codes). Pure. */

  normalize(row: Record<string, string>): Record<string, string>

  /** Type-specific checks against current data. Generic checks (required, length, options) run first. */

  check(row: Record<string, string>): ImportMessage[]

  apply(row: Record<string, string>): Promise<ApplyOutcome>
}

export interface ImportType {
  type: string

  label: string

  description: string

  permission: Permission

  entityType: string

  /** Activity action for each applied row; defaults to "<entityType>.import" */

  activityAction?: string

  columns: readonly ImportColumn[]

  /** Columns whose values must be unique within one file */

  uniqueColumns: readonly string[]

  prepare(req: Request): Promise<PreparedImport>

  /** Rows to pre-fill the template with (from query parameters); null = the example row */

  prefill?(req: Request): Promise<Record<string, string>[] | null>

  /** Undoes one applied row; returns what was done. Throws (AppError) when the record must be kept. */

  rollback(entityId: string, entityRef: string, req: Request): Promise<string>
}

const err = (field: string | null, message: string): ImportMessage => ({
  field,

  level: "error",

  message,
})

const warn = (field: string | null, message: string): ImportMessage => ({
  field,

  level: "warning",

  message,
})

const PHONE = /^[0-9+\- ]{6,20}$/

const CODE = /^[A-Z0-9-]{3,32}$/

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/* ── Police stations ─────────────────────────────────────────────────────── */

const WING_ALIASES: Record<string, "LawAndOrder" | "Traffic"> = {
  LAWANDORDER: "LawAndOrder",

  "L&O": "LawAndOrder",

  LO: "LawAndOrder",

  "LAW&ORDER": "LawAndOrder",

  TRAFFIC: "Traffic",

  TRF: "Traffic",
}

const stationsImport: ImportType = {
  type: "stations",

  label: "Police stations",

  description:
    "Add Law & Order or Traffic police stations under an existing division.",

  permission: "masters:manage",

  entityType: "police_station",

  uniqueColumns: ["station_code"],

  columns: [
    {
      key: "station_code",

      label: "Station code",

      required: true,

      example: "HYD-LO-NEW01",

      help: "3–32 capital letters, digits or hyphens. Must not already exist.",

      maxLength: 32,
    },

    {
      key: "name",

      label: "Station name",

      required: true,

      example: "Sample Nagar",

      help: "Name without the 'PS' suffix.",

      maxLength: 120,
    },

    {
      key: "wing",

      label: "Wing",

      required: true,

      example: "LawAndOrder",

      help: "LawAndOrder (or L&O) / Traffic (or TRF).",

      maxLength: 20,

      options: ["LawAndOrder", "Traffic"],
    },

    {
      key: "division_code",

      label: "Division code",

      required: true,

      example: "MALAKPET",

      help: "Code of an existing division, e.g. MALAKPET.",

      maxLength: 40,
    },

    {
      key: "address",

      label: "Address",

      required: false,

      example: "Main Road, Hyderabad",

      help: "Optional.",

      maxLength: 300,
    },

    {
      key: "phone",

      label: "Phone",

      required: false,

      example: "040-27852000",

      help: "Optional. Digits, spaces, + or -.",

      maxLength: 20,
    },
  ],

  async prepare() {
    const [divRows, stationRows] = await Promise.all([
      db

        .select({
          id: divisions.id,

          code: divisions.code,

          isActive: divisions.isActive,
        })

        .from(divisions),

      db

        .select({
          code: policeStations.stationCode,

          name: policeStations.name,

          wing: policeStations.wing,
        })

        .from(policeStations),
    ])

    const divisionByCode = new Map(
      divRows.map((d) => [d.code.toUpperCase(), d]),
    )

    const codes = new Set(stationRows.map((s) => s.code.toUpperCase()))

    const names = new Set(
      stationRows.map((s) => `${s.wing}|${s.name.toLowerCase()}`),
    )

    return {
      normalize(row) {
        const wingKey = (row.wing ?? "").toUpperCase().replace(/\s+/g, "")

        return {
          ...row,

          station_code: (row.station_code ?? "").toUpperCase(),

          division_code: (row.division_code ?? "").toUpperCase(),

          wing: WING_ALIASES[wingKey] ?? row.wing ?? "",
        }
      },

      check(row) {
        const out: ImportMessage[] = []

        if (row.station_code && !CODE.test(row.station_code))
          out.push(
            err("station_code", "Use 3–32 capital letters, digits or hyphens"),
          )
        else if (codes.has(row.station_code!))
          out.push(
            err("station_code", "A station with this code already exists"),
          )

        const div = divisionByCode.get(row.division_code ?? "")

        if (row.division_code && !div)
          out.push(err("division_code", "Unknown division code"))
        else if (div && !div.isActive)
          out.push(warn("division_code", "This division is marked inactive"))

        if (row.phone && !PHONE.test(row.phone))
          out.push(err("phone", "Enter a valid phone number"))

        if (row.name && names.has(`${row.wing}|${row.name.toLowerCase()}`)) {
          out.push(
            warn(
              "name",

              "A station with the same name and wing already exists",
            ),
          )
        }

        return out
      },

      async apply(row) {
        const div = divisionByCode.get(row.division_code!)!

        const wing = row.wing as "LawAndOrder" | "Traffic"

        const [created] = await db

          .insert(policeStations)

          .values({
            stationCode: row.station_code!,

            name: row.name!,

            wing,

            divisionId: div.id,

            address: row.address || null,

            phone: row.phone || null,
          })

          .returning()

        codes.add(row.station_code!)

        names.add(`${wing}|${row.name!.toLowerCase()}`)

        return {
          entityId: created!.id,

          entityRef: created!.stationCode,

          summary: `Added police station ${created!.name} (${
            wing === "Traffic" ? "Traffic" : "Law & Order"
          })`,

          after: created,
        }
      },
    }
  },

  async rollback(entityId, entityRef) {
    await db

      .update(policeStations)

      .set({ isActive: false, updatedAt: new Date() })

      .where(eq(policeStations.id, entityId))

    return `Deactivated ${entityRef}`
  },
}

/* ── Users ───────────────────────────────────────────────────────────────── */

const ROLE_ALIASES = new Map<string, RoleCode>(
  ROLE_CODES.map((r) => [r.toUpperCase(), r]),
)

const ZONE_SCOPED: readonly RoleCode[] = ["PoliceAdmin", "AuctionIncharge"]

const usersImport: ImportType = {
  type: "users",

  label: "User accounts",

  description:
    "Create staff accounts. Each account gets a one-time temporary password, shown once after import.",

  permission: "user:manage",

  entityType: "user",

  uniqueColumns: ["employee_id", "email"],

  columns: [
    {
      key: "employee_id",

      label: "Employee ID",

      required: true,

      example: "EMP-10001",

      help: "3–32 capital letters, digits or hyphens. Used to sign in.",

      maxLength: 32,
    },

    {
      key: "name",

      label: "Full name",

      required: true,

      example: "K. Ramesh",

      help: "2–120 characters.",

      maxLength: 120,
    },

    {
      key: "role",

      label: "Role",

      required: true,

      example: "SHO",

      help: "One of the roles you are allowed to manage.",

      maxLength: 32,

      options: ROLE_CODES,
    },

    {
      key: "station_code",

      label: "Station code",

      required: false,

      example: "HYD-LO-NEW01",

      help: "Required for SHO. Leave blank for other roles.",

      maxLength: 32,
    },

    {
      key: "zone_codes",

      label: "Zone codes",

      required: false,

      example: "",

      help: "Police Admin / Auction Incharge only. Separate with ';'. Blank = city-wide.",

      maxLength: 200,
    },

    {
      key: "email",

      label: "Email",

      required: false,

      example: "",

      help: "Optional. Must be unique.",

      maxLength: 200,
    },

    {
      key: "phone",

      label: "Phone",

      required: true,

      example: "9000000001",

      help: "Digits, spaces, + or -.",

      maxLength: 20,
    },
  ],

  async prepare(req) {
    const allowed = MANAGEABLE_ROLES[req.user!.role] ?? []

    const [stationRows, zoneRows, userRows] = await Promise.all([
      db

        .select({
          id: policeStations.id,

          code: policeStations.stationCode,

          isActive: policeStations.isActive,
        })

        .from(policeStations),

      db.select({ id: zones.id, code: zones.code }).from(zones),

      db

        .select({ employeeId: users.employeeId, email: users.email })

        .from(users),
    ])

    const stationByCode = new Map(
      stationRows.map((s) => [s.code.toUpperCase(), s]),
    )

    const zoneByCode = new Map(zoneRows.map((z) => [z.code.toUpperCase(), z]))

    const employeeIds = new Set(userRows.map((u) => u.employeeId.toUpperCase()))

    const emails = new Set(userRows.map((u) => u.email.toLowerCase()))

    const zoneCodes = (row: Record<string, string>) =>
      (row.zone_codes ?? "")

        .split(";")

        .map((z) => z.trim().toUpperCase())

        .filter(Boolean)

    return {
      normalize(row) {
        const role = ROLE_ALIASES.get(
          (row.role ?? "").replace(/[\s_-]/g, "").toUpperCase(),
        )

        return {
          ...row,

          employee_id: (row.employee_id ?? "").toUpperCase(),

          role: role ?? row.role ?? "",

          station_code: (row.station_code ?? "").toUpperCase(),

          zone_codes: zoneCodes(row).join(";"),

          email: (row.email ?? "").toLowerCase(),
        }
      },

      check(row) {
        const out: ImportMessage[] = []

        const role = row.role as RoleCode

        if (row.employee_id && !CODE.test(row.employee_id))
          out.push(
            err("employee_id", "Use 3–32 capital letters, digits or hyphens"),
          )
        else if (employeeIds.has(row.employee_id!))
          out.push(
            err(
              "employee_id",

              "An account with this employee ID already exists",
            ),
          )

        if (row.name && row.name.length < 2)
          out.push(err("name", "Enter the full name"))

        if (ROLE_CODES.includes(role) && !allowed.includes(role))
          out.push(err("role", "You cannot create accounts with this role"))

        if (row.phone && !PHONE.test(row.phone))
          out.push(err("phone", "Enter a valid phone number"))

        if (row.email) {
          if (!EMAIL.test(row.email))
            out.push(err("email", "Enter a valid email address"))
          else if (emails.has(row.email))
            out.push(err("email", "This email is already in use"))
        }

        if (role === "SHO") {
          const ps = stationByCode.get(row.station_code ?? "")

          if (!row.station_code)
            out.push(err("station_code", "An SHO account needs a station code"))
          else if (!ps) out.push(err("station_code", "Unknown station code"))
          else if (!ps.isActive)
            out.push(err("station_code", "This station is inactive"))
        } else if (row.station_code) {
          out.push(
            warn(
              "station_code",

              "Ignored: only SHO accounts are linked to a station",
            ),
          )
        }

        if (ZONE_SCOPED.includes(role)) {
          const codes = zoneCodes(row)

          const unknown = codes.filter((c) => !zoneByCode.has(c))

          if (unknown.length)
            out.push(
              err("zone_codes", `Unknown zone code: ${unknown.join(", ")}`),
            )
          else if (!codes.length)
            out.push(
              warn(
                "zone_codes",

                "No zones given: the account will be city-wide",
              ),
            )
        } else if (row.zone_codes) {
          out.push(
            warn(
              "zone_codes",

              "Ignored: zones apply only to Police Admin and Auction Incharge",
            ),
          )
        }

        return out
      },

      async apply(row) {
        const role = row.role as RoleCode

        const policeStationId =
          role === "SHO" ? stationByCode.get(row.station_code!)!.id : null

        const zoneIds = ZONE_SCOPED.includes(role)
          ? zoneCodes(row).map((c) => zoneByCode.get(c)!.id)
          : []

        const email =
          row.email || `${row.employee_id!.toLowerCase()}@svams.local`

        const password = temporaryPassword()

        const [created] = await db

          .insert(users)

          .values({
            employeeId: row.employee_id!,

            name: row.name!,

            role,

            email,

            phone: row.phone!,

            policeStationId,

            zoneIds,

            passwordHash: await hashPassword(password),

            mustChangePassword: true,

            createdBy: req.user!.sub,
          })

          .returning()

        employeeIds.add(row.employee_id!)

        emails.add(email)

        return {
          entityId: created!.id,

          entityRef: created!.employeeId,

          summary: `Created ${role} account ${created!.employeeId}`,

          after: {
            employeeId: created!.employeeId,

            name: created!.name,

            role: created!.role,

            email: created!.email,

            phone: created!.phone,

            policeStationId: created!.policeStationId,

            zoneIds: created!.zoneIds,
          },

          secret: password,
        }
      },
    }
  },

  async rollback(entityId, entityRef) {
    await db

      .update(users)

      .set({
        status: "inactive",

        tokenVersion: sql`${users.tokenVersion} + 1`,

        updatedAt: new Date(),
      })

      .where(eq(users.id, entityId))

    return `Deactivated ${entityRef}`
  },
}

export const IMPORT_TYPES: Record<string, ImportType> = {
  [stationsImport.type]: stationsImport,

  [usersImport.type]: usersImport,

  [vehiclesImport.type]: vehiclesImport,

  [noticeServiceImport.type]: noticeServiceImport,

  [rtoScrapImport.type]: rtoScrapImport,

  [rtoRoadworthyImport.type]: rtoRoadworthyImport,

  [lotResultsImport.type]: lotResultsImport,
}

export const MAX_IMPORT_ROWS = 2000

/** Generic checks every import type shares, followed by the type's own checks */

export function validateRow(
  type: ImportType,

  prepared: PreparedImport,

  row: Record<string, string>,
): { status: "ready" | "warning" | "error", messages: ImportMessage[] } {
  const messages: ImportMessage[] = []

  for (const col of type.columns) {
    const v = row[col.key] ?? ""

    if (col.required && !v)
      messages.push(err(col.key, `${col.label} is required`))
    else if (v.length > col.maxLength)
      messages.push(
        err(
          col.key,

          `${col.label} must be at most ${col.maxLength} characters`,
        ),
      )
    else if (v && col.options && !col.options.includes(v)) {
      messages.push(
        err(col.key, `${col.label} must be one of: ${col.options.join(", ")}`),
      )
    }
  }

  // The template ships with one example row; its key value marks it even if other cells were changed

  const key = type.uniqueColumns[0]!

  const isExample =
    Boolean(row[key]) && row[key] === prepared.normalize(exampleRow(type))[key]

  if (isExample)
    messages.push(
      err(
        null,

        "This is the example row from the template. Delete it or replace it with real data.",
      ),
    )

  messages.push(...prepared.check(row))

  const status = messages.some((m) => m.level === "error")
    ? "error"
    : messages.length
      ? "warning"
      : "ready"

  return { status, messages }
}

export function exampleRow(type: ImportType): Record<string, string> {
  return Object.fromEntries(type.columns.map((c) => [c.key, c.example]))
}
