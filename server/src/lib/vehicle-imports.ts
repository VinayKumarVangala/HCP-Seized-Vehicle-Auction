// Station imports (docs/FEATv3.md §5.1, §7.3): bulk vehicle registration and notice service results

import type { Request } from "express"

import { and, eq, inArray } from "drizzle-orm"

import type { ZodIssue } from "zod"

import { db } from "../db/index.js"

import {
  notices,
  ownershipClaims,
  tgpauVerifications,
  unclaimedClassifications,
  vehicleCollectionRecords,
  vehicleDocuments,
  vehicles,
  COLLECTION_NATURES,
} from "../db/schema/index.js"

import type { ImportMessage } from "../db/schema/index.js"

import { AppError } from "../middleware/error.js"

import type { ImportType } from "./imports.js"

import { SERVICE_OUTCOMES } from "./vehicle-stage.js"

import {
  VEHICLE_TYPES,
  loadCase,
  normId,
  normPlate,
  recordNoticeService,
  registerSchema,
  registerVehicle,
  serviceSchema,
} from "./vehicles.js"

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

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

const snake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)

const camel = (k: string) =>
  k.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase())

function zodMessages(issues: ZodIssue[], known: Set<string>): ImportMessage[] {
  // Missing values and option lists are already reported by the generic row checks

  return issues
    .filter((i) => i.code !== "invalid_enum_value" && i.code !== "invalid_type")
    .map((i) => {
      const key = snake(String(i.path[0] ?? ""))

      return err(known.has(key) ? key : null, i.message)
    })
}

function sho(req: Request) {
  const user = req.user!

  if (user.role !== "SHO" || !user.policeStationId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only an SHO can import for their police station",
    )
  }

  return user
}

const futureOrBad = (iso: string) => {
  const d = new Date(`${iso}T00:00:00+05:30`)

  return (
    Number.isNaN(d.getTime()) ||
    d.getTime() > Date.now() ||
    d.getFullYear() < 1990
  )
}

/* ── Vehicles ────────────────────────────────────────────────────────────── */

export const vehiclesImport: ImportType = {
  type: "vehicles",

  label: "Vehicles",

  description:
    "Register many vehicles at your police station at once. Add photos afterwards from each vehicle's page.",

  permission: "vehicle:import-csv",

  entityType: "vehicle",

  uniqueColumns: ["chassis_number", "registration_number", "engine_number"],

  columns: [
    {
      key: "chassis_number",
      label: "Chassis number",
      required: true,
      example: "MA3EXAMPLE0000001",
      help: "Full chassis number, or at least the last 5 characters.",
      maxLength: 30,
    },

    {
      key: "registration_number",
      label: "Registration number",
      required: false,
      example: "TS09EX0001",
      help: "Leave blank if the vehicle has no plate.",
      maxLength: 15,
    },

    {
      key: "engine_number",
      label: "Engine number",
      required: false,
      example: "",
      help: "Optional.",
      maxLength: 30,
    },

    {
      key: "tr_number",
      label: "TR number",
      required: false,
      example: "",
      help: "Temporary registration, if any.",
      maxLength: 30,
    },

    {
      key: "vehicle_type",
      label: "Vehicle type",
      required: true,
      example: "2W",
      help: VEHICLE_TYPES.join(" / "),
      maxLength: 20,
      options: VEHICLE_TYPES,
    },

    {
      key: "vehicle_sub_category",
      label: "Sub-category",
      required: false,
      example: "Motorcycle",
      help: "Optional, e.g. Motorcycle, Auto, Car.",
      maxLength: 60,
    },

    {
      key: "make",
      label: "Make",
      required: true,
      example: "Hero",
      help: "Manufacturer.",
      maxLength: 60,
    },

    {
      key: "model",
      label: "Model",
      required: false,
      example: "Splendor",
      help: "Optional.",
      maxLength: 60,
    },

    {
      key: "year",
      label: "Year",
      required: false,
      example: "2018",
      help: "Year of manufacture, optional.",
      maxLength: 4,
    },

    {
      key: "color",
      label: "Colour",
      required: true,
      example: "Black",
      help: "Main colour.",
      maxLength: 40,
    },

    {
      key: "fuel_type",
      label: "Fuel",
      required: false,
      example: "Petrol",
      help: "Optional.",
      maxLength: 20,
    },

    {
      key: "owner_name",
      label: "Owner name",
      required: false,
      example: "",
      help: "If known (needed for notices by post).",
      maxLength: 120,
    },

    {
      key: "owner_address",
      label: "Owner address",
      required: false,
      example: "",
      help: "If known.",
      maxLength: 300,
    },

    {
      key: "owner_phone",
      label: "Owner phone",
      required: false,
      example: "",
      help: "If known.",
      maxLength: 20,
    },

    {
      key: "collection_nature",
      label: "Nature",
      required: true,
      example: "Abandoned",
      help: COLLECTION_NATURES.join(" / "),
      maxLength: 20,
      options: COLLECTION_NATURES,
    },

    {
      key: "collection_date",
      label: "Collection date",
      required: true,
      example: "2026-01-15",
      help: "YYYY-MM-DD, not in the future.",
      maxLength: 10,
    },

    {
      key: "collection_location",
      label: "Collected from",
      required: true,
      example: "Near bus stop, Main Road",
      help: "Where the vehicle was found or seized.",
      maxLength: 200,
    },

    {
      key: "collection_reason",
      label: "Reason",
      required: false,
      example: "",
      help: "Optional.",
      maxLength: 300,
    },

    {
      key: "fir_number",
      label: "FIR / DD number",
      required: false,
      example: "",
      help: "Optional.",
      maxLength: 40,
    },

    {
      key: "fir_date",
      label: "FIR date",
      required: false,
      example: "",
      help: "YYYY-MM-DD, optional.",
      maxLength: 10,
    },

    {
      key: "case_reference",
      label: "Case reference",
      required: false,
      example: "",
      help: "Optional.",
      maxLength: 60,
    },

    {
      key: "storage_location",
      label: "Stored at",
      required: true,
      example: "Station yard",
      help: "Where the vehicle is kept now.",
      maxLength: 120,
    },
  ],

  async prepare(req) {
    const user = sho(req)

    const known = new Set(vehiclesImport.columns.map((c) => c.key))

    const existing = await db

      .select({
        r: vehicles.registrationNumber,
        c: vehicles.chassisNumber,
        e: vehicles.engineNumber,
      })

      .from(vehicles)

    const regs = new Set(existing.map((v) => v.r).filter(Boolean))

    const chassis = new Set(existing.map((v) => v.c))

    const engines = new Set(existing.map((v) => v.e).filter(Boolean))

    const toInput = (row: Record<string, string>) => {
      const input: Record<string, unknown> = { documents: [] }

      for (const k of known) if (row[k]) input[camel(k)] = row[k]

      return registerSchema.safeParse(input)
    }

    return {
      normalize(row) {
        const out = { ...row }

        if (out.registration_number)
          out.registration_number = normPlate(out.registration_number)

        if (out.chassis_number) out.chassis_number = normId(out.chassis_number)

        if (out.engine_number) out.engine_number = normId(out.engine_number)

        if (out.tr_number) out.tr_number = normPlate(out.tr_number)

        const type = VEHICLE_TYPES.find(
          (t) => t.toUpperCase() === (out.vehicle_type ?? "").toUpperCase(),
        )

        if (type) out.vehicle_type = type

        const nature = COLLECTION_NATURES.find(
          (n) =>
            n.toUpperCase() === (out.collection_nature ?? "").toUpperCase(),
        )

        if (nature) out.collection_nature = nature

        return out
      },

      check(row) {
        const out: ImportMessage[] = []

        const parsed = toInput(row)

        if (!parsed.success)
          out.push(...zodMessages(parsed.error.issues, known))

        if (
          row.collection_date &&
          ISO_DAY.test(row.collection_date) &&
          futureOrBad(row.collection_date)
        ) {
          out.push(
            err(
              "collection_date",
              "Enter a real date that is not in the future",
            ),
          )
        }

        if (
          row.fir_date &&
          ISO_DAY.test(row.fir_date) &&
          futureOrBad(row.fir_date)
        )
          out.push(
            err("fir_date", "Enter a real date that is not in the future"),
          )

        if (row.registration_number && regs.has(row.registration_number))
          out.push(
            err(
              "registration_number",
              "A vehicle with this registration number is already registered",
            ),
          )

        if (row.chassis_number && chassis.has(row.chassis_number))
          out.push(
            err(
              "chassis_number",
              "A vehicle with this chassis number is already registered",
            ),
          )

        if (row.engine_number && engines.has(row.engine_number))
          out.push(
            err(
              "engine_number",
              "A vehicle with this engine number is already registered",
            ),
          )

        if (!row.owner_address)
          out.push(
            warn(
              "owner_address",
              "Owner address unknown: notices will have to be published in a newspaper",
            ),
          )

        return out
      },

      async apply(row) {
        const parsed = toInput(row)

        if (!parsed.success)
          throw new AppError(
            400,
            "VALIDATION_ERROR",
            parsed.error.issues[0]?.message ?? "Invalid row",
          )

        const created = await registerVehicle(user, parsed.data)

        if (parsed.data.registrationNumber)
          regs.add(parsed.data.registrationNumber)

        chassis.add(parsed.data.chassisNumber)

        if (parsed.data.engineNumber) engines.add(parsed.data.engineNumber)

        const label =
          parsed.data.registrationNumber ??
          `chassis …${parsed.data.chassisNumber.slice(-5)}`

        return {
          entityId: created.id,

          entityRef: created.collectionNumber,

          summary: `Registered ${label} (${parsed.data.make}) as ${created.collectionNumber}`,

          after: created,
        }
      },
    }
  },

  // Only a vehicle nobody has worked on since the import can be removed

  async rollback(entityId, entityRef, req) {
    const user = sho(req)

    const [c] = await db
      .select()
      .from(vehicleCollectionRecords)
      .where(eq(vehicleCollectionRecords.id, entityId))
      .limit(1)

    if (!c) return `${entityRef} was already removed`

    if (c.policeStationId !== user.policeStationId)
      throw new AppError(403, "FORBIDDEN", "Not your police station")

    if (c.status !== "registered")
      throw new AppError(
        409,
        "IN_USE",
        `${entityRef} has moved on (${c.status.replace(/_/g, " ")}); kept`,
      )

    const used = await Promise.all([
      db
        .select({ id: tgpauVerifications.id })
        .from(tgpauVerifications)
        .where(eq(tgpauVerifications.collectionRecordId, c.id))
        .limit(1),

      db
        .select({ id: notices.id })
        .from(notices)
        .where(eq(notices.collectionRecordId, c.id))
        .limit(1),

      db
        .select({ id: ownershipClaims.id })
        .from(ownershipClaims)
        .where(eq(ownershipClaims.collectionRecordId, c.id))
        .limit(1),

      db
        .select({ id: unclaimedClassifications.id })
        .from(unclaimedClassifications)
        .where(eq(unclaimedClassifications.collectionRecordId, c.id))
        .limit(1),

      db
        .select({ id: vehicleDocuments.id })
        .from(vehicleDocuments)
        .where(eq(vehicleDocuments.collectionRecordId, c.id))
        .limit(1),
    ])

    if (used.some((u) => u.length))
      throw new AppError(
        409,
        "IN_USE",
        `${entityRef} already has photos or later records; kept`,
      )

    await db.transaction(async (tx) => {
      await tx
        .delete(vehicleCollectionRecords)
        .where(
          and(
            eq(vehicleCollectionRecords.id, c.id),
            eq(vehicleCollectionRecords.status, "registered"),
          ),
        )

      await tx.delete(vehicles).where(eq(vehicles.id, c.vehicleId))
    })

    return `Removed ${entityRef}`
  },
}

/* ── Notice service results ──────────────────────────────────────────────── */

const SERVICE_ALIASES: Record<string, typeof SERVICE_OUTCOMES[number]> = {
  SERVED: "service_confirmed",

  DELIVERED: "service_confirmed",

  SERVICE_CONFIRMED: "service_confirmed",

  FAILED: "service_failed",

  SERVICE_FAILED: "service_failed",

  RETURNED: "returned_undelivered",

  RETURNED_UNDELIVERED: "returned_undelivered",
}

export const noticeServiceImport: ImportType = {
  type: "notice_service",

  label: "Notice service results",

  description:
    "Record how issued notices were served (post acknowledgements, returned covers) for many vehicles at once.",

  permission: "notice:record-service",

  entityType: "vehicle",

  activityAction: "notice.service.import",

  uniqueColumns: ["notice_number"],

  columns: [
    {
      key: "notice_number",
      label: "Notice number",
      required: true,
      example: "PS-EXAMPLE/2026/0001/N1",
      help: "As printed on the notice, e.g. PS-CHARMINAR/2026/0007/N2.",
      maxLength: 60,
    },

    {
      key: "service_status",
      label: "Result",
      required: true,
      example: "service_confirmed",
      help: "service_confirmed (or served) / service_failed / returned_undelivered (or returned).",
      maxLength: 30,
      options: SERVICE_OUTCOMES,
    },

    {
      key: "service_date",
      label: "Date",
      required: true,
      example: "2026-02-01",
      help: "YYYY-MM-DD: delivery or return date.",
      maxLength: 10,
    },

    {
      key: "acknowledgment_number",
      label: "Acknowledgement no.",
      required: false,
      example: "",
      help: "Postal acknowledgement or tracking number.",
      maxLength: 60,
    },

    {
      key: "returned_reason",
      label: "Return reason",
      required: false,
      example: "",
      help: "Why it was not delivered, if returned or failed.",
      maxLength: 300,
    },
  ],

  async prepare(req) {
    const user = sho(req)

    const rows = await db

      .select({
        noticeNumber: notices.noticeNumber,

        sequence: notices.noticeSequence,

        serviceStatus: notices.serviceStatus,

        issueDate: notices.issueDate,

        caseId: notices.collectionRecordId,
      })

      .from(notices)

      .innerJoin(
        vehicleCollectionRecords,
        eq(notices.collectionRecordId, vehicleCollectionRecords.id),
      )

      .where(
        eq(vehicleCollectionRecords.policeStationId, user.policeStationId!),
      )

    const byNumber = new Map(rows.map((r) => [r.noticeNumber.toUpperCase(), r]))

    const done = new Set<string>()

    return {
      normalize(row) {
        const status = (row.service_status ?? "")
          .trim()
          .toUpperCase()
          .replace(/[\s-]+/g, "_")

        return {
          ...row,

          notice_number: (row.notice_number ?? "").trim().toUpperCase(),

          service_status: SERVICE_ALIASES[status] ?? row.service_status ?? "",
        }
      },

      check(row) {
        const out: ImportMessage[] = []

        const n = byNumber.get(row.notice_number ?? "")

        if (row.notice_number && !n)
          out.push(
            err(
              "notice_number",
              "No notice with this number at your police station",
            ),
          )
        else if (
          n &&
          ((SERVICE_OUTCOMES as readonly string[]).includes(n.serviceStatus) ||
            done.has(row.notice_number!))
        ) {
          out.push(
            err("notice_number", "Service of this notice is already recorded"),
          )
        }

        if (row.service_date) {
          if (!ISO_DAY.test(row.service_date) || futureOrBad(row.service_date))
            out.push(err("service_date", "Use YYYY-MM-DD, not in the future"))
          else if (
            n &&
            new Date(`${row.service_date}T23:59:59+05:30`) < n.issueDate
          )
            out.push(
              err(
                "service_date",
                "Service cannot be before the notice was issued",
              ),
            )
        }

        if (
          row.service_status &&
          row.service_status !== "service_confirmed" &&
          !row.returned_reason
        ) {
          out.push(
            warn(
              "returned_reason",
              "Add the reason the notice was not delivered",
            ),
          )
        }

        return out
      },

      async apply(row) {
        const n = byNumber.get(row.notice_number!)

        if (!n) throw new AppError(404, "NOT_FOUND", "Notice not found")

        const caseRow = await loadCase(user, n.caseId)

        const input = serviceSchema.parse({
          serviceStatus: row.service_status,

          serviceDate: row.service_date,

          acknowledgmentNumber: row.acknowledgment_number ?? "",

          returnedReason: row.returned_reason ?? "",
        })

        const { after } = await recordNoticeService(
          user,
          caseRow,
          n.sequence,
          input,
        )

        done.add(row.notice_number!)

        return {
          entityId: caseRow.c.id,

          entityRef: after.noticeNumber,

          summary: `Recorded service of notice ${n.sequence} for ${caseRow.c.collectionNumber}: ${after.serviceStatus.replace(/_/g, " ")}`,

          after,
        }
      },
    }
  },

  // Undo only while nothing has followed from the recorded service

  async rollback(entityId, entityRef, req) {
    const user = sho(req)

    const [n] = await db

      .select({
        id: notices.id,
        sequence: notices.noticeSequence,
        status: vehicleCollectionRecords.status,
        stationId: vehicleCollectionRecords.policeStationId,
      })

      .from(notices)

      .innerJoin(
        vehicleCollectionRecords,
        eq(notices.collectionRecordId, vehicleCollectionRecords.id),
      )

      .where(
        and(
          eq(notices.collectionRecordId, entityId),
          eq(notices.noticeNumber, entityRef),
        ),
      )

      .limit(1)

    if (!n) return `${entityRef} no longer exists`

    if (n.stationId !== user.policeStationId)
      throw new AppError(403, "FORBIDDEN", "Not your police station")

    const later = await db

      .select({ id: notices.id })

      .from(notices)

      .where(
        and(
          eq(notices.collectionRecordId, entityId),
          inArray(notices.noticeSequence, [n.sequence + 1, n.sequence + 2]),
        ),
      )

      .limit(1)

    if (later.length || n.status !== `notice_${n.sequence}`)
      throw new AppError(
        409,
        "IN_USE",
        `The case of ${entityRef} has moved on; kept`,
      )

    await db

      .update(notices)

      .set({
        serviceStatus: "sent",
        serviceDate: null,
        serviceConfirmedBy: null,
        acknowledgmentNumber: null,
        returnedReason: null,
        updatedAt: new Date(),
      })

      .where(eq(notices.id, n.id))

    return `Cleared the service result of ${entityRef}`
  },
}
