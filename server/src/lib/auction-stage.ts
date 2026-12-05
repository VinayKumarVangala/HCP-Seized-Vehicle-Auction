// Auction stage rules shared by the v3.5 routes (docs/FEATv3.md §3 rows 8–11, §5.3–5.5)

import { and, desc, eq, inArray, sql, type Column } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  disposalProposals,
  disposalProposalVehicles,
  policeStations,
  rtoBatchVehicles,
  saleEvents,
  saleLots,
  storedFiles,
  vehicleCollectionRecords,
  vehicles,
} from "../db/schema/index.js"

import type { VehicleStatus } from "../db/schema/index.js"

import type { PgTable } from "drizzle-orm/pg-core"

import { AppError } from "../middleware/error.js"

import { writePdf, writeXlsx } from "./export-writers.js"

import { storeGenerated } from "./files.js"

import type { ReportColumn, ReportRow } from "./reports.js"

import { STATUS_LABELS } from "./vehicle-stage.js"

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Auction stages in which a re-claim or a court hold can stop the vehicle */

export const AUCTION_HOLDABLE: readonly VehicleStatus[] = [
  "claim_period_expired",

  "rto_forwarded",

  "scrap",

  "roadworthy",

  "proposal_pending",

  "auction_approved",

  "in_auction",

  "unsold",
]

export const SOURCE_LABELS: Record<string, string> = {
  LawAndOrder: "L&O",

  Traffic: "TRF",
}

export const invalid = (field: string, message: string) =>
  new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
    [field]: [message],
  })

export const changed = () =>
  new AppError(
    409,
    "WRONG_STAGE",
    "The record changed meanwhile. Reload and try again.",
  )

export const wrongStage = (what: string) =>
  new AppError(409, "WRONG_STAGE", `${what} is not possible at this stage`)

/** A proof file must be an auction document the user uploaded themselves */
export async function assertAuctionFile(
  userId: string,
  fileId: string,
  field: string,
  label = "the file",
) {
  const [file] = await db
    .select({ by: storedFiles.uploadedBy, purpose: storedFiles.purpose })
    .from(storedFiles)
    .where(eq(storedFiles.id, fileId))
    .limit(1)
  if (!file || file.by !== userId || file.purpose !== "auction_document")
    throw invalid(field, `Upload ${label} again`)
}

/** Proofs the Auction Incharge / Inspector has not uploaded yet (v3.7) */
export interface MissingProof {
  caseId: string | null
  ref: string
  missing: string[]
}

/** Proofs are optional when recorded, but finalising a list or an order shows what is missing.
 *  Without acknowledgeMissingProof the request stops with 409 PROOF_MISSING and the list. */
export function cautionMissing(
  missing: MissingProof[],
  acknowledged: boolean | undefined,
  what: string,
) {
  const open = missing.filter((m) => m.missing.length)
  if (!open.length || acknowledged) return
  throw new AppError(
    409,
    "PROOF_MISSING",
    `${open.length} item(s) have no proof uploaded. Upload them, or confirm to ${what} without them.`,
    Object.fromEntries(open.map((m) => [m.ref, m.missing])),
  )
}

const CASE_ID = sql.raw(`"vehicle_collection_records"."id"`)

/** Proof columns of a vehicle; for any select that joins vehicle_collection_records */
export const proofColumns = {
  classification: sql<"scrap" | "roadworthy" | null>`(select rbv.classification from rto_batch_vehicles rbv where rbv.case_id = ${CASE_ID} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,
  certificateFileId: sql<string | null>`(select rbv.certificate_file_id from rto_batch_vehicles rbv where rbv.case_id = ${CASE_ID} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,
  assessedValue: sql<string | null>`(select v.assessed_value::text from vehicle_valuations v where v.case_id = ${CASE_ID})`,
  valuationFileId: sql<string | null>`(select v.report_file_id from vehicle_valuations v where v.case_id = ${CASE_ID})`,
}

export const PROOF_LABELS = {
  certificate: "Classification certificate",
  valuation: "Valuation report",
  sale: "Sale proof",
} as const

/** Proofs a vehicle still lacks: the inspector's certificate, and for roadworthy vehicles the
 *  Incharge's valuation report */
export function missingProofs(r: {
  classification: string | null
  certificateFileId: string | null
  valuationFileId: string | null
}): string[] {
  const out: string[] = []
  if (!r.certificateFileId) out.push(PROOF_LABELS.certificate)
  if (r.classification === "roadworthy" && !r.valuationFileId)
    out.push(PROOF_LABELS.valuation)
  return out
}

export const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** Today's date in India (YYYY-MM-DD) */

export const istToday = () =>
  new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

export const istDay = (d: Date | null) =>
  d ? new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10) : null

const dmy = (iso: string | null) =>
  iso ? iso.split("-").reverse().join("-") : null

/** "PREFIX/YYYY/NNN" from the highest number so far */

export async function nextNumber(
  prefix: string,

  table: PgTable,

  column: Column,
): Promise<string> {
  const year = new Date(Date.now() + 330 * 60_000).getUTCFullYear()

  const p = `${prefix}/${year}/`

  const [row] = await db

    .select({
      n: sql<number>`coalesce(max(nullif(regexp_replace(${column}, '^.*/', ''), '')::int), 0)`,
    })

    .from(table)

    .where(sql`${column} like ${`${p}%`}`)

  return `${p}${String((row?.n ?? 0) + 1).padStart(3, "0")}`
}

/** Latest RTO classification of the vehicle (scrap | roadworthy) or null */

export async function classificationOf(
  caseId: string,

  tx: Tx | typeof db = db,
): Promise<"scrap" | "roadworthy" | null> {
  const [row] = await tx

    .select({ c: rtoBatchVehicles.classification })

    .from(rtoBatchVehicles)

    .where(
      and(
        eq(rtoBatchVehicles.caseId, caseId),

        sql`${rtoBatchVehicles.classification} is not null`,
      ),
    )

    .orderBy(desc(rtoBatchVehicles.inspectedAt))

    .limit(1)

  return row?.c === "scrap" || row?.c === "roadworthy" ? row.c : null
}

/**
 * Takes the vehicle out of draft work before a re-claim or court hold stops it, and returns the
 * status to restore afterwards. A vehicle waiting for a CP order or in a scheduled event must be
 * released by the Auction Admin first (reopen the proposal, or withdraw the lot).
 */

export async function releaseForHold(
  tx: Tx,

  caseId: string,

  status: VehicleStatus,
): Promise<VehicleStatus> {
  if (status === "proposal_pending") {
    const [p] = await tx

      .select({
        rowId: disposalProposalVehicles.id,

        category: disposalProposalVehicles.category,

        status: disposalProposals.status,

        number: disposalProposals.proposalNumber,
      })

      .from(disposalProposalVehicles)

      .innerJoin(
        disposalProposals,
        eq(disposalProposalVehicles.proposalId, disposalProposals.id),
      )

      .where(
        and(
          eq(disposalProposalVehicles.caseId, caseId),

          inArray(disposalProposals.status, ["draft", "submitted"]),
        ),
      )

      .limit(1)

    if (p?.status === "submitted")
      throw new AppError(
        409,

        "WRONG_STAGE",

        `The vehicle is in proposal ${p.number}, which waits for the CP order. The Auction Admin must reopen it first.`,
      )

    if (p) {
      await tx
        .delete(disposalProposalVehicles)
        .where(eq(disposalProposalVehicles.id, p.rowId))

      return p.category === "scrap" ? "scrap" : "roadworthy"
    }

    return (await classificationOf(caseId, tx)) ?? "rto_forwarded"
  }

  if (status === "in_auction" || status === "auction_approved") {
    const [lot] = await tx

      .select({
        id: saleLots.id,
        eventStatus: saleEvents.status,
        number: saleEvents.eventNumber,
      })

      .from(saleLots)

      .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

      .where(and(eq(saleLots.caseId, caseId), eq(saleLots.status, "open")))

      .limit(1)

    if (lot && lot.eventStatus !== "draft")
      throw new AppError(
        409,

        "WRONG_STAGE",

        `The vehicle is a lot in scheduled event ${lot.number}. Ask the Auction Admin to withdraw the lot first.`,
      )

    if (lot) await tx.delete(saleLots).where(eq(saleLots.id, lot.id))

    return "auction_approved"
  }

  return status
}

/* ── Vehicle columns shared by the auction-stage lists ───────────────────── */

export const caseColumns = {
  caseId: vehicleCollectionRecords.id,

  collectionNumber: vehicleCollectionRecords.collectionNumber,

  status: vehicleCollectionRecords.status,

  sourceDepartment: vehicleCollectionRecords.sourceDepartment,

  storageLocation: vehicleCollectionRecords.storageLocation,

  stationId: policeStations.id,

  stationName: policeStations.name,

  registrationNumber: vehicles.registrationNumber,

  trNumber: vehicles.trNumber,

  chassisNumber: vehicles.chassisNumber,

  engineNumber: vehicles.engineNumber,

  vehicleType: vehicles.vehicleType,

  make: vehicles.make,

  model: vehicles.model,

  color: vehicles.color,

  year: vehicles.year,
}

/* ── Stored generated files ──────────────────────────────────────────────── */

export async function saveGenerated(
  data: Buffer,

  format: "pdf" | "xlsx",

  fileName: string,

  purpose: string,

  user: { sub: string, name: string },
): Promise<string> {
  const stored = await storeGenerated(data, format)

  const [file] = await db

    .insert(storedFiles)

    .values({
      fileName,

      storageKey: stored.key,

      mimeType: stored.mime,

      size: data.length,

      sha256: stored.sha256,

      purpose,

      uploadedBy: user.sub,

      uploadedByName: user.name,
    })

    .returning({ id: storedFiles.id })

  return file!.id
}

/* ── RTO forwarding letter ───────────────────────────────────────────────── */

const LETTER_COLUMNS: ReportColumn[] = [
  { key: "sno", label: "S. No.", width: 0.4 },

  { key: "collectionNumber", label: "Vehicle no.", width: 1.4 },

  { key: "station", label: "Police station", width: 1.2 },

  { key: "registrationNumber", label: "Reg. no.", width: 1 },

  { key: "chassisNumber", label: "Chassis no.", width: 1.4 },

  { key: "engineNumber", label: "Engine no.", width: 1.2 },

  { key: "vehicle", label: "Vehicle", width: 1.4 },

  { key: "storage", label: "Kept at", width: 1.2 },
]

export async function writeRtoLetter(
  batch: {
    id: string
    batchNumber: string
    rtoOffice: string
    inspectorName: string | null
  },

  by: string,

  draft: boolean,
): Promise<Buffer> {
  const rows = await db

    .select(caseColumns)

    .from(rtoBatchVehicles)

    .innerJoin(
      vehicleCollectionRecords,
      eq(rtoBatchVehicles.caseId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(eq(rtoBatchVehicles.batchId, batch.id))

    .orderBy(policeStations.name, vehicleCollectionRecords.collectionNumber)

  const data: ReportRow[] = rows.map((r, i) => ({
    sno: i + 1,

    collectionNumber: r.collectionNumber,

    station: r.stationName,

    registrationNumber: r.registrationNumber ?? r.trNumber ?? "Not available",

    chassisNumber: r.chassisNumber,

    engineNumber: r.engineNumber,

    vehicle: [r.vehicleType, r.make, r.model, r.color]
      .filter(Boolean)
      .join(" · "),

    storage: r.storageLocation,
  }))

  return writePdf(LETTER_COLUMNS, data, {
    title: `RTO forwarding ${batch.batchNumber} – ${batch.rtoOffice}`,

    generatedBy: by,

    generatedAt: new Date(),

    filterSummary: `${data.length} vehicle(s) forwarded for inspection and classification (scrap / roadworthy)${
      batch.inspectorName ? ` · Inspector: ${batch.inspectorName}` : ""
    }${draft ? " · DRAFT PREVIEW – not forwarded" : ""}`,
  })
}

/* ── Final report for the CP / DCP (FEATv3 §5.5) ─────────────────────────── */

export const REPORT_COLUMNS: ReportColumn[] = [
  { key: "sno", label: "S. No.", width: 0.4 },

  { key: "collectionNumber", label: "Vehicle ID", width: 1.3 },

  { key: "registrationNumber", label: "Reg. no.", width: 0.9 },

  { key: "chassisNumber", label: "Chassis no.", width: 1.3 },

  { key: "engineNumber", label: "Engine no.", width: 1.1 },

  { key: "vehicle", label: "Vehicle", width: 1.2 },

  { key: "source", label: "Source", width: 0.5 },

  { key: "station", label: "Police station", width: 1 },

  { key: "proclamation", label: "Proclamation", width: 1.1 },

  { key: "claimPeriodEnd", label: "Claim period end", width: 0.8 },

  { key: "certificate", label: "RTO certificate", width: 1.1 },

  { key: "category", label: "Classification", width: 0.8 },

  { key: "reservePrice", label: "Reserve price (₹)", width: 0.8 },
]

export async function proposalReportRows(
  proposalId: string,
): Promise<ReportRow[]> {
  const rows = await db

    .select({
      ...caseColumns,

      category: disposalProposalVehicles.category,

      reservePrice: disposalProposalVehicles.reservePrice,

      proclamationNo: sql<string | null>`(select pb.proclamation_order_number from proclamation_batch_vehicles pbv join proclamation_batches pb on pb.id = pbv.batch_id where pbv.collection_record_id = ${sql.raw(`"vehicle_collection_records"."id"`)} order by pbv.added_at desc limit 1)`,

      proclamationDate: sql<Date | null>`(select pb.order_date from proclamation_batch_vehicles pbv join proclamation_batches pb on pb.id = pbv.batch_id where pbv.collection_record_id = ${sql.raw(`"vehicle_collection_records"."id"`)} order by pbv.added_at desc limit 1)`,

      claimEnd: sql<Date | null>`(select pb.claim_period_end_date from proclamation_batch_vehicles pbv join proclamation_batches pb on pb.id = pbv.batch_id where pbv.collection_record_id = ${sql.raw(`"vehicle_collection_records"."id"`)} order by pbv.added_at desc limit 1)`,

      certNo: sql<string | null>`(select rbv.certificate_number from rto_batch_vehicles rbv where rbv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,

      certDate: sql<string | null>`(select rbv.certificate_date::text from rto_batch_vehicles rbv where rbv.case_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,
    })

    .from(disposalProposalVehicles)

    .innerJoin(
      vehicleCollectionRecords,

      eq(disposalProposalVehicles.caseId, vehicleCollectionRecords.id),
    )

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(eq(disposalProposalVehicles.proposalId, proposalId))

    .orderBy(
      disposalProposalVehicles.category,
      vehicleCollectionRecords.collectionNumber,
    )

  const asDate = (d: Date | string | null) =>
    d ? istDay(typeof d === "string" ? new Date(d) : d) : null

  return rows.map((r, i) => ({
    sno: i + 1,

    collectionNumber: r.collectionNumber,

    registrationNumber: r.registrationNumber ?? r.trNumber ?? "Not available",

    chassisNumber: r.chassisNumber,

    engineNumber: r.engineNumber,

    vehicle: [r.vehicleType, r.make, r.model].filter(Boolean).join(" · "),

    source: SOURCE_LABELS[r.sourceDepartment] ?? r.sourceDepartment,

    station: r.stationName,

    proclamation:
      [r.proclamationNo, dmy(asDate(r.proclamationDate))]
        .filter(Boolean)
        .join(" dt. ") || null,

    claimPeriodEnd: dmy(asDate(r.claimEnd)),

    certificate:
      [r.certNo, dmy(r.certDate)].filter(Boolean).join(" dt. ") || null,

    category: r.category === "scrap" ? "Scrap" : "Roadworthy",

    reservePrice: Number(r.reservePrice),
  }))
}

export async function writeProposalReport(
  proposal: { proposalNumber: string },

  rows: ReportRow[],

  format: "pdf" | "xlsx",

  by: string,

  draft: boolean,
): Promise<Buffer> {
  const count = (k: string, v: string) => rows.filter((r) => r[k] === v).length

  const total = rows.reduce((s, r) => s + Number(r.reservePrice ?? 0), 0)

  const summary = [
    `${rows.length} vehicle(s): ${count("category", "Roadworthy")} roadworthy, ${count("category", "Scrap")} scrap`,

    `L&O ${count("source", "L&O")} · TRF ${count("source", "TRF")}`,

    `Total reserve ₹${total.toLocaleString("en-IN")}`,

    draft
      ? "DRAFT PREVIEW – not submitted"
      : "Version sent for approval of the Commissioner of Police",
  ].join(" · ")

  const meta = {
    title: `Disposal proposal ${proposal.proposalNumber}`,

    generatedBy: by,

    generatedAt: new Date(),

    filterSummary: summary,
  }

  return format === "pdf"
    ? writePdf(REPORT_COLUMNS, rows, meta)
    : writeXlsx(REPORT_COLUMNS, rows, meta)
}

/* ── Labels used in activity summaries ───────────────────────────────────── */

export const label = (s: VehicleStatus) => STATUS_LABELS[s]

/** Logs a status change of many vehicles with one helper (activity per vehicle) */

export function vehicleEntries(
  rows: { id: string, ref: string }[],

  action: string,

  summary: string,

  extra: { approvalOrderId?: string } = {},
) {
  return rows.map((v) => ({
    action,

    summary,

    entityType: "vehicle",

    entityId: v.id,

    entityRef: v.ref,

    ...extra,
  }))
}
