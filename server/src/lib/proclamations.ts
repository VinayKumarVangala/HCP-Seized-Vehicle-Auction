// Proclamation batches and the claim period (docs/FEATv3.md §3, §5.2)

import type { Request } from "express"

import { purgeOtps } from "./public-portal.js"

import { and, asc, desc, eq, inArray, lte, sql } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  policeStations,
  proclamationBatches,
  proclamationBatchVehicles,
  systemConfig,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import type { VehicleStatus } from "../db/schema/index.js"

import { logActivity, logMany } from "./activity.js"

import { writePdf, writeXlsx } from "./export-writers.js"

import type { ReportColumn, ReportRow } from "./reports.js"

import { STATUS_LABELS } from "./vehicle-stage.js"

export type BatchStatus = typeof proclamationBatches.$inferSelect.status

/** Batches that still hold their vehicles (a vehicle can be in one of these at a time) */

export const OPEN_BATCH: readonly BatchStatus[] = [
  "draft",

  "submitted_to_cp",

  "cp_approved",

  "published",

  "claim_period_active",
]

/** Vehicle status that follows from the stage of the batch it is in */

const STAGE_OF_BATCH: Record<BatchStatus, VehicleStatus> = {
  draft: "proclamation_pending",

  submitted_to_cp: "proclamation_pending",

  cp_approved: "proclaimed",

  cp_rejected: "unclaimed",

  published: "claim_period_active",

  claim_period_active: "claim_period_active",

  claim_period_expired: "claim_period_expired",
}

const BATCH_STAGES = new Set<VehicleStatus>([
  "unclaimed",

  "proclamation_pending",

  "proclaimed",

  "claim_period_active",

  "claim_period_expired",
])

/**
 * Status to restore after a claim is rejected or a court hold is lifted. While the vehicle was
 * held, its batch may have moved on (CP order, publication, expiry), so batch stages follow the batch.
 */

export async function statusToRestore(
  caseId: string,

  before: VehicleStatus,
): Promise<VehicleStatus> {
  if (!BATCH_STAGES.has(before)) return before

  const [latest] = await db

    .select({ status: proclamationBatches.status })

    .from(proclamationBatchVehicles)

    .innerJoin(
      proclamationBatches,

      eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
    )

    .where(eq(proclamationBatchVehicles.collectionRecordId, caseId))

    .orderBy(desc(proclamationBatchVehicles.addedAt))

    .limit(1)

  return latest ? STAGE_OF_BATCH[latest.status] : "unclaimed"
}

export async function claimPeriodDays(): Promise<number> {
  const [row] = await db

    .select({ value: systemConfig.value })

    .from(systemConfig)

    .where(eq(systemConfig.key, "claim_period_days"))

    .limit(1)

  const n = Number(row?.value)

  return Number.isInteger(n) && n > 0 ? n : 180
}

export async function nextBatchNumber(): Promise<string> {
  const year = new Date(Date.now() + 330 * 60_000).getUTCFullYear()

  const prefix = `PB/${year}/`

  const [row] = await db

    .select({
      n: sql<number>`coalesce(max(nullif(regexp_replace(${proclamationBatches.batchNumber}, '^.*/', ''), '')::int), 0)`,
    })

    .from(proclamationBatches)

    .where(sql`${proclamationBatches.batchNumber} like ${`${prefix}%`}`)

  return `${prefix}${String((row?.n ?? 0) + 1).padStart(3, "0")}`
}

/* ── Claim period expiry: hands vehicles off to the auction side ─────────── */

/**
 * Moves every batch whose claim period has ended to `claim_period_expired`, and its vehicles that are
 * still proclaimed to `claim_period_expired` (the hand-off, FEATv3 §3). Vehicles under claim or court
 * hold stay where they are; they follow the batch when the claim is rejected or the hold lifted.
 * `req` null = scheduled sweep.
 */

export async function expireClaimPeriods(
  req: Request | null,

  batchId?: string,
): Promise<{ batches: number, vehicles: number }> {
  const now = new Date()

  const due = await db

    .select()

    .from(proclamationBatches)

    .where(
      and(
        eq(proclamationBatches.status, "claim_period_active"),

        lte(proclamationBatches.claimPeriodEndDate, now),

        batchId ? eq(proclamationBatches.id, batchId) : undefined,
      ),
    )

  let moved = 0

  for (const batch of due) {
    const handed = await db.transaction(async (tx) => {
      const [locked] = await tx

        .update(proclamationBatches)

        .set({
          status: "claim_period_expired",

          expiredAt: now,

          portalPublished: false,

          updatedAt: now,
        })

        .where(
          and(
            eq(proclamationBatches.id, batch.id),

            eq(proclamationBatches.status, "claim_period_active"),
          ),
        )

        .returning({ id: proclamationBatches.id })

      if (!locked) return null

      const ids = tx

        .select({ id: proclamationBatchVehicles.collectionRecordId })

        .from(proclamationBatchVehicles)

        .where(eq(proclamationBatchVehicles.batchId, batch.id))

      return tx

        .update(vehicleCollectionRecords)

        .set({ status: "claim_period_expired", updatedAt: now })

        .where(
          and(
            inArray(vehicleCollectionRecords.id, ids),

            inArray(vehicleCollectionRecords.status, [
              "proclaimed",

              "claim_period_active",
            ]),
          ),
        )

        .returning({
          id: vehicleCollectionRecords.id,

          ref: vehicleCollectionRecords.collectionNumber,
        })
    })

    if (!handed) continue

    moved += handed.length

    const summary = `Claim period of batch ${batch.batchNumber} ended; ${handed.length} vehicle(s) handed off to the auction side`

    if (req)
      await logActivity(req, {
        action: "batch.expire",

        summary,

        entityType: "proclamation_batch",

        entityId: batch.id,

        entityRef: batch.batchNumber,
      })
    else
      await logMany(null, [
        {
          action: "batch.expire",

          summary,

          entityType: "proclamation_batch",

          entityId: batch.id,

          entityRef: batch.batchNumber,
        },
      ])

    await logMany(
      req,

      handed.map((v) => ({
        action: "vehicle.claim-period-expired",

        summary: `Claim period ended (batch ${batch.batchNumber}); handed off to the auction side`,

        entityType: "vehicle",

        entityId: v.id,

        entityRef: v.ref,
      })),
    )
  }

  return { batches: due.length, vehicles: moved }
}

let sweepTimer: NodeJS.Timeout | null = null

/** Runs the expiry once at start-up and then every hour */

export function startClaimPeriodSweep(): void {
  if (sweepTimer) return

  const run = () => {
    expireClaimPeriods(null).catch((err: unknown) =>
      console.error("[claim-period] sweep failed", err),
    )

    purgeOtps().catch((err: unknown) =>
      console.error("[public] code purge failed", err),
    )
  }

  run()

  sweepTimer = setInterval(run, 60 * 60_000)

  sweepTimer.unref()
}

/* ── Consolidated sheet sent to the CP ───────────────────────────────────── */

const day = (d: Date | null) =>
  d
    ? new Date(d.getTime() + 330 * 60_000)

        .toISOString()

        .slice(0, 10)

        .split("-")

        .reverse()

        .join("-")
    : null

export const SHEET_COLUMNS: ReportColumn[] = [
  { key: "sno", label: "S. No.", width: 0.4 },

  { key: "collectionNumber", label: "Vehicle no.", width: 1.4 },

  { key: "station", label: "Police station", width: 1.2 },

  { key: "registrationNumber", label: "Reg. no.", width: 1 },

  { key: "chassisNumber", label: "Chassis no.", width: 1.4 },

  { key: "engineNumber", label: "Engine no.", width: 1.2 },

  { key: "vehicle", label: "Vehicle", width: 1.4 },

  { key: "collectionDate", label: "Collected", width: 0.8 },

  { key: "collectionLocation", label: "Collected from", width: 1.4 },

  { key: "firNumber", label: "FIR / DD", width: 0.9 },

  { key: "status", label: "Stage", width: 1 },
]

export async function batchSheetRows(batchId: string): Promise<ReportRow[]> {
  const rows = await db

    .select({
      c: vehicleCollectionRecords,

      v: vehicles,

      station: policeStations.name,
    })

    .from(proclamationBatchVehicles)

    .innerJoin(
      vehicleCollectionRecords,

      eq(
        proclamationBatchVehicles.collectionRecordId,

        vehicleCollectionRecords.id,
      ),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(eq(proclamationBatchVehicles.batchId, batchId))

    .orderBy(
      asc(policeStations.name),

      asc(vehicleCollectionRecords.collectionNumber),
    )

  return rows.map(({ c, v, station }, i) => ({
    sno: i + 1,

    collectionNumber: c.collectionNumber,

    station,

    registrationNumber: v.registrationNumber ?? v.trNumber ?? "Not available",

    chassisNumber: v.chassisNumber,

    engineNumber: v.engineNumber,

    vehicle: [v.vehicleType, v.make, v.model, v.color]

      .filter(Boolean)

      .join(" · "),

    collectionDate: day(c.collectionDate),

    collectionLocation: c.collectionLocation,

    firNumber: c.firNumber,

    status: STATUS_LABELS[c.status],
  }))
}

export async function writeBatchSheet(
  batch: { batchNumber: string },

  rows: ReportRow[],

  format: "pdf" | "xlsx",

  by: string,

  draft: boolean,
): Promise<Buffer> {
  const meta = {
    title: `Proclamation batch ${batch.batchNumber}`,

    generatedBy: by,

    generatedAt: new Date(),

    filterSummary: `${rows.length} unclaimed vehicle(s) proposed for proclamation · ${
      draft
        ? "DRAFT PREVIEW – not submitted"
        : "Submitted to the Commissioner of Police"
    }`,
  }

  return format === "pdf"
    ? writePdf(SHEET_COLUMNS, rows, meta)
    : writeXlsx(SHEET_COLUMNS, rows, meta)
}
