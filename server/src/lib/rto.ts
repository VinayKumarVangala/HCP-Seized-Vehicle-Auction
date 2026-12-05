// RTO inspection: classification of forwarded vehicles as scrap or roadworthy (docs/FEATv3.md §5.3)
import type { Request } from "express"
import { and, eq, inArray, isNull, sql } from "drizzle-orm"
import { db } from "../db/index.js"
import {
  rtoBatches,
  rtoBatchVehicles,
  storedFiles,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"
import type { ImportMessage, VehicleStatus } from "../db/schema/index.js"
import type { AuthUser } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"
import { ISO_DAY, changed, invalid, istDay, istToday } from "./auction-stage.js"
import type { ImportType } from "./imports.js"

export type Classification = "scrap" | "roadworthy"

export const CLASSIFIABLE: readonly VehicleStatus[] = [
  "rto_forwarded",
  "scrap",
  "roadworthy",
]

export interface ClassifyInput {
  classification: Classification
  inspectionDate: string
  certificateNumber?: string | undefined
  certificateDate?: string | undefined
  chassisMatches?: boolean | undefined
  remarks?: string | undefined
  certificateFileId?: string | undefined
  /** Needed to change an earlier classification */
  overrideReason?: string | undefined
}

/** One vehicle in a batch, as the inspector works on it */
export async function loadBatchVehicle(
  user: AuthUser,
  batchId: string,
  caseId: string,
) {
  const [row] = await db
    .select({
      rbv: rtoBatchVehicles,
      batch: rtoBatches,
      status: vehicleCollectionRecords.status,
      ref: vehicleCollectionRecords.collectionNumber,
    })
    .from(rtoBatchVehicles)
    .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))
    .innerJoin(
      vehicleCollectionRecords,
      eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
    )
    .where(
      and(
        eq(rtoBatchVehicles.batchId, batchId),
        eq(rtoBatchVehicles.caseId, caseId),
      ),
    )
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")
  if (user.role === "RTOInspector" && row.batch.inspectorId !== user.sub)
    throw new AppError(404, "NOT_FOUND", "Record not found")
  return row
}

export type BatchVehicle = Awaited<ReturnType<typeof loadBatchVehicle>>

/** Plain-language problems with a classification; empty when it can be saved */
export function classifyProblems(
  row: BatchVehicle,
  input: ClassifyInput,
): ImportMessage[] {
  const out: ImportMessage[] = []
  const e = (field: string | null, message: string) =>
    out.push({ field, level: "error", message })
  if (!["forwarded", "completed"].includes(row.batch.status))
    e(null, "The batch has not been forwarded for inspection")
  if (!CLASSIFIABLE.includes(row.status))
    e(
      null,
      "The vehicle has moved on from the inspection stage and cannot be reclassified",
    )
  const today = istToday()
  const forwarded = istDay(row.batch.forwardedAt)
  if (!ISO_DAY.test(input.inspectionDate) || input.inspectionDate > today)
    e("inspection_date", "Use YYYY-MM-DD, not in the future")
  else if (forwarded && input.inspectionDate < forwarded)
    e(
      "inspection_date",
      `The vehicle was forwarded on ${forwarded}; inspection cannot be earlier`,
    )
  if (input.certificateDate) {
    if (!ISO_DAY.test(input.certificateDate) || input.certificateDate > today)
      e("certificate_date", "Use YYYY-MM-DD, not in the future")
    else if (
      ISO_DAY.test(input.inspectionDate) &&
      input.certificateDate < input.inspectionDate
    )
      e(
        "certificate_date",
        "The certificate cannot be dated before the inspection",
      )
  }
  if (input.certificateDate && !input.certificateNumber)
    e(
      "certificate_number",
      "Enter the certificate number for the certificate date",
    )
  const previous = row.rbv.classification
  if (
    previous &&
    previous !== input.classification &&
    !input.overrideReason?.trim()
  )
    e(
      "override_reason",
      `Already classified as ${previous}. Give a reason to change it to ${input.classification}.`,
    )
  return out
}

export async function classifyVehicle(
  user: AuthUser,
  row: BatchVehicle,
  input: ClassifyInput,
): Promise<{
  before: Record<string, unknown>
  after: Record<string, unknown>
  batchCompleted: boolean
}> {
  if (user.role !== "RTOInspector" || row.batch.inspectorId !== user.sub)
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the inspector assigned to this batch can classify its vehicles",
    )
  const problems = classifyProblems(row, input)
  if (problems.length) {
    const p = problems[0]!
    throw invalid(p.field ?? "classification", p.message)
  }
  if (input.certificateFileId) {
    const [file] = await db
      .select({ by: storedFiles.uploadedBy, purpose: storedFiles.purpose })
      .from(storedFiles)
      .where(eq(storedFiles.id, input.certificateFileId))
      .limit(1)
    if (!file || file.by !== user.sub || file.purpose !== "auction_document")
      throw invalid("certificateFileId", "Upload the certificate again")
  }
  const now = new Date()
  const before = {
    status: row.status,
    classification: row.rbv.classification,
    certificateNumber: row.rbv.certificateNumber,
  }
  const remarks = [
    input.remarks?.trim(),
    input.overrideReason?.trim() &&
      `Reclassified: ${input.overrideReason.trim()}`,
  ]
    .filter(Boolean)
    .join(" · ")
  const completed = await db.transaction(async (tx) => {
    const [moved] = await tx
      .update(vehicleCollectionRecords)
      .set({ status: input.classification, updatedAt: now })
      .where(
        and(
          eq(vehicleCollectionRecords.id, row.rbv.caseId),
          eq(vehicleCollectionRecords.status, row.status),
        ),
      )
      .returning({ id: vehicleCollectionRecords.id })
    if (!moved) throw changed()
    await tx
      .update(rtoBatchVehicles)
      .set({
        classification: input.classification,
        inspectionDate: input.inspectionDate,
        certificateNumber: input.certificateNumber?.trim() || null,
        certificateDate: input.certificateDate || null,
        chassisMatches: input.chassisMatches ?? null,
        remarks: remarks || null,
        ...(input.certificateFileId
          ? { certificateFileId: input.certificateFileId }
          : {}),
        inspectedBy: user.sub,
        inspectedByName: user.name,
        inspectedAt: now,
      })
      .where(eq(rtoBatchVehicles.id, row.rbv.id))
    const [pending] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(rtoBatchVehicles)
      .where(
        and(
          eq(rtoBatchVehicles.batchId, row.batch.id),
          isNull(rtoBatchVehicles.classification),
        ),
      )
    if ((pending?.n ?? 0) === 0) {
      const [done] = await tx
        .update(rtoBatches)
        .set({ status: "completed", completedAt: now, updatedAt: now })
        .where(
          and(
            eq(rtoBatches.id, row.batch.id),
            eq(rtoBatches.status, "forwarded"),
          ),
        )
        .returning({ id: rtoBatches.id })
      return Boolean(done)
    }
    return false
  })
  return {
    before,
    after: {
      status: input.classification,
      classification: input.classification,
      certificateNumber: input.certificateNumber ?? null,
      inspectionDate: input.inspectionDate,
    },
    batchCompleted: completed,
  }
}

/** Undoes a classification (import rollback) while nothing has followed from it */
export async function unclassify(
  user: AuthUser,
  caseId: string,
  expected: Classification,
) {
  const [row] = await db
    .select({
      rbv: rtoBatchVehicles,
      batch: rtoBatches,
      status: vehicleCollectionRecords.status,
    })
    .from(rtoBatchVehicles)
    .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))
    .innerJoin(
      vehicleCollectionRecords,
      eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
    )
    .where(
      and(
        eq(rtoBatchVehicles.caseId, caseId),
        eq(rtoBatches.inspectorId, user.sub),
      ),
    )
    .orderBy(sql`${rtoBatchVehicles.inspectedAt} desc nulls last`)
    .limit(1)
  if (!row) return "no longer exists"
  if (row.rbv.classification !== expected || row.status !== expected)
    throw new AppError(
      409,
      "IN_USE",
      "The vehicle has been reclassified or has moved on; kept",
    )
  await db.transaction(async (tx) => {
    const [moved] = await tx
      .update(vehicleCollectionRecords)
      .set({ status: "rto_forwarded", updatedAt: new Date() })
      .where(
        and(
          eq(vehicleCollectionRecords.id, caseId),
          eq(vehicleCollectionRecords.status, expected),
        ),
      )
      .returning({ id: vehicleCollectionRecords.id })
    if (!moved)
      throw new AppError(409, "IN_USE", "The vehicle has moved on; kept")
    await tx
      .update(rtoBatchVehicles)
      .set({
        classification: null,
        inspectionDate: null,
        certificateNumber: null,
        certificateDate: null,
        chassisMatches: null,
        remarks: null,
        inspectedBy: null,
        inspectedByName: null,
        inspectedAt: null,
      })
      .where(eq(rtoBatchVehicles.id, row.rbv.id))
    await tx
      .update(rtoBatches)
      .set({ status: "forwarded", completedAt: null, updatedAt: new Date() })
      .where(
        and(
          eq(rtoBatches.id, row.batch.id),
          eq(rtoBatches.status, "completed"),
        ),
      )
  })
  return "classification removed"
}

/* ── CSV imports: one file = one category (FEATv3 §5.3) ──────────────────── */

const inspector = (req: Request): AuthUser => {
  const user = req.user!
  if (user.role !== "RTOInspector")
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only an RTO Inspector can import classifications",
    )
  return user
}

const normReg = (v: string) => v.toUpperCase().replace(/[\s.-]+/g, "")

function classificationImport(category: Classification): ImportType {
  const label = category === "scrap" ? "Scrap" : "Roadworthy"
  return {
    type: `rto_${category}`,
    label: `RTO ${label} list`,
    description: `Mark many vehicles of your assigned RTO batches as ${label.toLowerCase()} at once, with their certificate details. A ${label.toLowerCase()} file can only mark vehicles ${label.toLowerCase()}.`,
    permission: "rto:import-csv",
    entityType: "vehicle",
    activityAction: `rto.classify.${category}.import`,
    uniqueColumns: ["vehicle_id"],
    columns: [
      {
        key: "vehicle_id",
        label: "Vehicle ID",
        required: false,
        example: "PS-EXAMPLE/2026/0001",
        help: "Vehicle number as on the forwarding letter, e.g. PS-CHARMINAR/2026/0007. Leave empty to match by registration number and chassis.",
        maxLength: 40,
      },
      {
        key: "registration_number",
        label: "Registration no.",
        required: false,
        example: "TS09AB1234",
        help: "Used with chassis_last5 when the vehicle ID is empty.",
        maxLength: 20,
      },
      {
        key: "chassis_last5",
        label: "Chassis (last 5)",
        required: false,
        example: "12345",
        help: "Last 5 characters of the chassis number, checked against the vehicle.",
        maxLength: 5,
      },
      {
        key: "certificate_number",
        label: "Certificate no.",
        required: false,
        example: "RTO/CERT/001",
        help: "Inspection certificate number.",
        maxLength: 60,
      },
      {
        key: "certificate_date",
        label: "Certificate date",
        required: false,
        example: "2026-02-01",
        help: "YYYY-MM-DD.",
        maxLength: 10,
      },
      {
        key: "inspection_date",
        label: "Inspection date",
        required: true,
        example: "2026-02-01",
        help: "YYYY-MM-DD, not before the batch was forwarded.",
        maxLength: 10,
      },
      {
        key: "remarks",
        label: "Remarks",
        required: false,
        example: "",
        help: "Condition notes.",
        maxLength: 500,
      },
      {
        key: "override_reason",
        label: "Reason to reclassify",
        required: false,
        example: "",
        help: `Only when the vehicle is already classified differently: why it is now ${label.toLowerCase()}.`,
        maxLength: 300,
      },
    ],

    async prefill(req) {
      const user = inspector(req)
      const batchId =
        typeof req.query.batchId === "string" ? req.query.batchId : null
      if (!batchId || !/^[0-9a-f-]{36}$/i.test(batchId)) return null
      const rows = await db
        .select({
          ref: vehicleCollectionRecords.collectionNumber,
          reg: vehicles.registrationNumber,
          chassis: vehicles.chassisNumber,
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
        .where(
          and(
            eq(rtoBatches.id, batchId),
            eq(rtoBatches.inspectorId, user.sub),
            isNull(rtoBatchVehicles.classification),
          ),
        )
        .orderBy(vehicleCollectionRecords.collectionNumber)
      return rows.map((r) => ({
        vehicle_id: r.ref,
        registration_number: r.reg ?? "",
        chassis_last5: r.chassis.slice(-5),
      }))
    },

    async prepare(req) {
      const user = inspector(req)
      const rows = await db
        .select({
          batchId: rtoBatchVehicles.batchId,
          caseId: rtoBatchVehicles.caseId,
          ref: vehicleCollectionRecords.collectionNumber,
          reg: vehicles.registrationNumber,
          chassis: vehicles.chassisNumber,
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
        .where(
          and(
            eq(rtoBatches.inspectorId, user.sub),
            inArray(rtoBatches.status, ["forwarded", "completed"]),
          ),
        )
      const byRef = new Map(rows.map((r) => [r.ref.toUpperCase(), r]))
      const byRegChassis = new Map(
        rows
          .filter((r) => r.reg)
          .map((r) => [
            `${normReg(r.reg!)}|${r.chassis.slice(-5).toUpperCase()}`,
            r,
          ]),
      )
      // Current state is read when checking; batch rows are cached for this preparation
      const states = new Map<string, BatchVehicle>()
      for (const r of rows) {
        if (!states.has(r.caseId))
          states.set(
            r.caseId,
            await loadBatchVehicle(user, r.batchId, r.caseId),
          )
      }
      const done = new Set<string>()
      const toInput = (row: Record<string, string>): ClassifyInput => ({
        classification: category,
        inspectionDate: row.inspection_date ?? "",
        certificateNumber: row.certificate_number || undefined,
        certificateDate: row.certificate_date || undefined,
        remarks: row.remarks || undefined,
        overrideReason: row.override_reason || undefined,
      })
      return {
        normalize(row) {
          const out = { ...row }
          out.vehicle_id = (row.vehicle_id ?? "").trim().toUpperCase()
          out.registration_number = normReg(
            (row.registration_number ?? "").trim(),
          )
          out.chassis_last5 = (row.chassis_last5 ?? "").trim().toUpperCase()
          if (!out.vehicle_id && out.registration_number && out.chassis_last5) {
            const hit = byRegChassis.get(
              `${out.registration_number}|${out.chassis_last5}`,
            )
            if (hit) out.vehicle_id = hit.ref.toUpperCase()
          }
          for (const k of [
            "certificate_number",
            "certificate_date",
            "inspection_date",
            "remarks",
            "override_reason",
          ])
            out[k] = (row[k] ?? "").trim()
          return out
        },
        check(row) {
          const out: ImportMessage[] = []
          if (!row.vehicle_id) {
            out.push({
              field: "vehicle_id",
              level: "error",
              message: row.registration_number
                ? "No vehicle of your assigned batches has this registration number and chassis"
                : "Give the vehicle ID, or the registration number with the last 5 of the chassis",
            })
            return out
          }
          const hit = byRef.get(row.vehicle_id)
          if (!hit) {
            out.push({
              field: "vehicle_id",
              level: "error",
              message: "Not in your assigned batches",
            })
            return out
          }
          if (
            row.chassis_last5 &&
            hit.chassis.slice(-5).toUpperCase() !== row.chassis_last5
          )
            out.push({
              field: "chassis_last5",
              level: "error",
              message: "Does not match the vehicle's chassis number",
            })
          if (done.has(hit.caseId))
            out.push({
              field: "vehicle_id",
              level: "error",
              message: "Already imported in this file",
            })
          const state = states.get(hit.caseId)!
          out.push(...classifyProblems(state, toInput(row)))
          if (
            state.rbv.classification === category &&
            CLASSIFIABLE.includes(state.status)
          )
            out.push({
              field: "vehicle_id",
              level: "warning",
              message: `Already ${category}; the certificate details will be replaced`,
            })
          else if (
            state.rbv.classification &&
            state.rbv.classification !== category &&
            row.override_reason
          )
            out.push({
              field: "override_reason",
              level: "warning",
              message: `Changes the classification from ${state.rbv.classification} to ${category}`,
            })
          return out
        },
        async apply(row) {
          const hit = byRef.get(row.vehicle_id ?? "")
          if (!hit) throw new AppError(404, "NOT_FOUND", "Vehicle not found")
          const state = await loadBatchVehicle(user, hit.batchId, hit.caseId)
          const result = await classifyVehicle(user, state, toInput(row))
          states.set(
            hit.caseId,
            await loadBatchVehicle(user, hit.batchId, hit.caseId),
          )
          done.add(hit.caseId)
          return {
            entityId: hit.caseId,
            entityRef: hit.ref,
            summary: `RTO inspection: ${hit.ref} classified ${category}${
              row.certificate_number
                ? ` (certificate ${row.certificate_number})`
                : ""
            }`,
            after: result.after,
          }
        },
      }
    },

    async rollback(entityId, entityRef, req) {
      const user = inspector(req)
      const what = await unclassify(user, entityId, category)
      return `${entityRef}: ${what}`
    },
  }
}

export const rtoScrapImport = classificationImport("scrap")
export const rtoRoadworthyImport = classificationImport("roadworthy")
