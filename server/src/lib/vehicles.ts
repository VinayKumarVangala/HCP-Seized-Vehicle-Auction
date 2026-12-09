// Vehicle case services shared by the API routes and the bulk importer (docs/FEATv3.md §3, §5.1)

import type { Request } from "express"

import { z } from "zod"

import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  courtStays,
  notices,
  policeStations,
  rtoBatches,
  rtoBatchVehicles,
  storedFiles,
  vehicleCollectionRecords,
  vehicleDocuments,
  vehicles,
  COLLECTION_NATURES,
  VEHICLE_DOCUMENT_CATEGORIES,
} from "../db/schema/index.js"

import type { VehicleStatus } from "../db/schema/index.js"

import type { AuthUser } from "../middleware/auth.js"

import { AppError } from "../middleware/error.js"

import { stationScope } from "./scope.js"

import {
  HANDED_OFF,
  SERVICE_OUTCOMES,
  noticeSchedule,
  noticeSettings,
} from "./vehicle-stage.js"

/* ── Scope ───────────────────────────────────────────────────────────────── */

const AUCTION_SIDE = new Set([
  "AuctionIncharge",

  "AuctionAdmin",

  "RTOInspector",
])

/**
 * Which cases the user may see (FEATv3 §4 vehicle:view): SHO own station,
 * Police Admin own zones, Super Admin all, auction-side roles only after the
 * hand-off (Auction Incharge also limited to their zones).
 */

export function vehicleScope(user: AuthUser): SQL | undefined {
  const conditions: SQL[] = []

  const station = stationScope(user, vehicleCollectionRecords.policeStationId)

  if (station) conditions.push(station)

  if (AUCTION_SIDE.has(user.role)) {
    // A court hold placed during the auction stage keeps the vehicle on the auction side

    const heldAfterHandOff = db

      .select({ id: courtStays.collectionRecordId })

      .from(courtStays)

      .where(
        and(
          eq(courtStays.status, "active"),

          inArray(courtStays.statusBefore, [...HANDED_OFF]),
        ),
      )

    conditions.push(
      or(
        inArray(vehicleCollectionRecords.status, [...HANDED_OFF]),

        and(
          eq(vehicleCollectionRecords.status, "court_hold"),

          inArray(vehicleCollectionRecords.id, heldAfterHandOff),
        ),
      )!,
    )
  }

  // Auction Inspectors see the vehicles of batches forwarded to them

  if (user.role === "RTOInspector") {
    const assigned = db

      .select({ id: rtoBatchVehicles.caseId })

      .from(rtoBatchVehicles)

      .innerJoin(rtoBatches, eq(rtoBatchVehicles.batchId, rtoBatches.id))

      .where(
        and(
          eq(rtoBatches.inspectorId, user.sub),

          inArray(rtoBatches.status, ["forwarded", "completed"]),
        ),
      )

    conditions.push(inArray(vehicleCollectionRecords.id, assigned))
  }

  return conditions.length ? and(...conditions) : undefined
}

export async function loadCase(user: AuthUser, id: string) {
  const scope = vehicleScope(user)

  const [row] = await db

    .select({
      c: vehicleCollectionRecords,

      v: vehicles,

      station: policeStations,
    })

    .from(vehicleCollectionRecords)

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(
      scope
        ? and(eq(vehicleCollectionRecords.id, id), scope)
        : eq(vehicleCollectionRecords.id, id),
    )

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")

  return row
}

export type CaseRow = Awaited<ReturnType<typeof loadCase>>

/** Only the SHO of the vehicle's own station may change it, and only before the hand-off */

export function assertStationOfficer(
  user: AuthUser,

  row: CaseRow,

  allowed: readonly VehicleStatus[],
) {
  if (user.role !== "SHO" || user.policeStationId !== row.c.policeStationId) {
    throw new AppError(
      403,

      "FORBIDDEN",

      "Only the SHO of this vehicle's police station can do this",
    )
  }

  if (!allowed.includes(row.c.status)) {
    throw new AppError(
      409,

      "WRONG_STAGE",

      "This action is not possible at the vehicle's current stage",
    )
  }
}

/* ── Normalisation and validation ────────────────────────────────────────── */

export const normPlate = (v: string) => v.toUpperCase().replace(/[\s.-]+/g, "")

export const normId = (v: string) => v.toUpperCase().replace(/\s+/g, "")

export const VEHICLE_TYPES = [
  "2W",

  "3W",

  "LMV",

  "LGV",

  "MMV",

  "HMV",

  "Farm",

  "Construction",

  "Special",
] as const

const optText = (max: number) =>
  z.string()

    .trim()

    .max(max)

    .optional()

    .or(z.literal(""))

    .transform((v) => v || undefined)

const phone = z

  .string()

  .trim()

  .regex(/^[0-9+\- ]{6,20}$/, "Enter a valid phone number")

  .optional()

  .or(z.literal(""))

  .transform((v) => v || undefined)

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")

export const vehicleDetailsSchema = z.object({
  registrationNumber: optText(15).transform((v) =>
    v ? normPlate(v) : undefined,
  ),

  chassisNumber: z

    .string()

    .trim()

    .min(5, "Enter at least the last 5 characters of the chassis number")

    .max(30)

    .transform(normId),

  engineNumber: optText(30).transform((v) => (v ? normId(v) : undefined)),

  trNumber: optText(30).transform((v) => (v ? normPlate(v) : undefined)),

  vehicleType: z.enum(VEHICLE_TYPES),

  vehicleSubCategory: optText(60),

  make: z.string().trim().min(2).max(60),

  model: optText(60),

  // Blank means unknown; coerce would turn "" into 0

  year: z.preprocess(
    (v) => (v === "" || v === null ? undefined : v),

    z.coerce

      .number()

      .int()

      .min(1950, "Enter a year from 1950")

      .max(new Date().getFullYear() + 1, "The year cannot be in the future")

      .optional(),
  ),

  color: z.string().trim().min(2).max(40),

  fuelType: optText(20),

  ownerName: optText(120),

  ownerAddress: optText(300),

  ownerPhone: phone,
})

export const collectionSchema = z.object({
  collectionNature: z.enum(COLLECTION_NATURES),

  collectionDate: isoDay,

  collectionLocation: z.string().trim().min(3).max(200),

  collectionReason: optText(300),

  firNumber: optText(40),

  firDate: isoDay

    .optional()

    .or(z.literal(""))

    .transform((v) => v || undefined),

  caseReference: optText(60),

  storageLocation: z.string().trim().min(2).max(120),
})

export const registerSchema = vehicleDetailsSchema

  .merge(collectionSchema)

  .extend({
    documents: z

      .array(
        z.object({
          fileId: z.string().uuid(),

          category: z.enum(VEHICLE_DOCUMENT_CATEGORIES),
        }),
      )

      .max(20)

      .default([]),
  })

export type RegisterInput = z.infer<typeof registerSchema>

function assertDate(field: string, iso: string | undefined) {
  if (!iso) return

  const d = new Date(`${iso}T00:00:00+05:30`)

  if (
    Number.isNaN(d.getTime()) ||
    d.getTime() > Date.now() + 60_000 ||
    d.getFullYear() < 1990
  ) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      [field]: ["Enter a real date that is not in the future"],
    })
  }
}

/* ── Duplicates ──────────────────────────────────────────────────────────── */

export interface DuplicateHit {
  field: "registrationNumber" | "chassisNumber" | "engineNumber"

  caseId: string

  collectionNumber: string

  stationName: string
}

/** Finds vehicles already registered with the same identifiers (any station) */

export async function findDuplicates(
  ids: {
    registrationNumber?: string | undefined

    chassisNumber?: string | undefined

    engineNumber?: string | undefined
  },

  excludeVehicleId?: string,
): Promise<DuplicateHit[]> {
  const checks: SQL[] = []

  if (ids.registrationNumber)
    checks.push(
      eq(vehicles.registrationNumber, normPlate(ids.registrationNumber)),
    )

  if (ids.chassisNumber)
    checks.push(eq(vehicles.chassisNumber, normId(ids.chassisNumber)))

  if (ids.engineNumber)
    checks.push(eq(vehicles.engineNumber, normId(ids.engineNumber)))

  if (!checks.length) return []

  const rows = await db

    .select({
      vehicleId: vehicles.id,

      registrationNumber: vehicles.registrationNumber,

      chassisNumber: vehicles.chassisNumber,

      engineNumber: vehicles.engineNumber,

      caseId: vehicleCollectionRecords.id,

      collectionNumber: vehicleCollectionRecords.collectionNumber,

      stationName: policeStations.name,
    })

    .from(vehicles)

    .innerJoin(
      vehicleCollectionRecords,

      eq(vehicleCollectionRecords.vehicleId, vehicles.id),
    )

    .innerJoin(
      policeStations,

      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

    .where(or(...checks))

    .limit(10)

  const hits: DuplicateHit[] = []

  for (const r of rows) {
    if (r.vehicleId === excludeVehicleId) continue

    const base = {
      caseId: r.caseId,

      collectionNumber: r.collectionNumber,

      stationName: r.stationName,
    }

    if (
      ids.registrationNumber &&
      r.registrationNumber === normPlate(ids.registrationNumber)
    )
      hits.push({ field: "registrationNumber", ...base })

    if (ids.chassisNumber && r.chassisNumber === normId(ids.chassisNumber))
      hits.push({ field: "chassisNumber", ...base })

    if (ids.engineNumber && r.engineNumber === normId(ids.engineNumber))
      hits.push({ field: "engineNumber", ...base })
  }

  return hits
}

export function duplicateError(hits: DuplicateHit[]): AppError {
  const details: Record<string, string[]> = {}

  for (const h of hits)
    details[h.field] = [
      `Already registered as ${h.collectionNumber} at ${h.stationName}`,
    ]

  return new AppError(
    409,

    "DUPLICATE",

    "This vehicle is already registered",

    details,
  )
}

/* ── Files ───────────────────────────────────────────────────────────────── */

/** Files must have been uploaded by this user and not attached anywhere yet */

export async function assertFilesUsable(user: AuthUser, fileIds: string[]) {
  if (!fileIds.length) return

  const unique = [...new Set(fileIds)]

  const files = await db

    .select({
      id: storedFiles.id,

      uploadedBy: storedFiles.uploadedBy,

      purpose: storedFiles.purpose,
    })

    .from(storedFiles)

    .where(inArray(storedFiles.id, unique))

  const used = await db

    .select({ fileId: vehicleDocuments.fileId })

    .from(vehicleDocuments)

    .where(inArray(vehicleDocuments.fileId, unique))

  if (
    files.length !== unique.length ||
    files.some(
      (f) => f.uploadedBy !== user.sub || f.purpose !== "vehicle_document",
    ) ||
    used.length
  ) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      documents: ["Upload the photos and documents again"],
    })
  }
}

export async function attachDocuments(
  user: AuthUser,

  caseId: string,

  docs: { fileId: string, category: string }[],
) {
  if (!docs.length) return

  await db.insert(vehicleDocuments).values(
    docs.map((d) => ({
      collectionRecordId: caseId,

      fileId: d.fileId,

      category: d.category,

      addedBy: user.sub,

      addedByName: user.name,
    })),
  )
}

/* ── Numbering ───────────────────────────────────────────────────────────── */

const isUniqueViolation = (e: unknown) =>
  typeof e === "object" &&
  e !== null &&
  "code" in e &&
  (e as { code: string }).code === "23505"

/** "PS-CHARMINAR/2026/0007": station, year of registration, running number */

async function nextCollectionNumber(
  stationId: string,

  stationCode: string,
): Promise<string> {
  const year = new Date(Date.now() + 330 * 60_000).getUTCFullYear()

  const prefix = `${stationCode}/${year}/`

  const [row] = await db

    // Highest number so far, not the count: rolled-back imports leave gaps

    .select({
      n: sql<number>`coalesce(max(nullif(regexp_replace(${vehicleCollectionRecords.collectionNumber}, '^.*/', ''), '')::int), 0)`,
    })

    .from(vehicleCollectionRecords)

    .where(
      and(
        eq(vehicleCollectionRecords.policeStationId, stationId),

        sql`${vehicleCollectionRecords.collectionNumber} like ${`${prefix}%`}`,
      ),
    )

  return `${prefix}${String((row?.n ?? 0) + 1).padStart(4, "0")}`
}

/* ── Register ────────────────────────────────────────────────────────────── */

/** Creates the vehicle and its case at the SHO's own station. Source comes from the station's wing. */

export async function registerVehicle(user: AuthUser, input: RegisterInput) {
  if (user.role !== "SHO" || !user.policeStationId) {
    throw new AppError(
      403,

      "FORBIDDEN",

      "Only an SHO can register vehicles, at their own police station",
    )
  }

  assertDate("collectionDate", input.collectionDate)

  assertDate("firDate", input.firDate)

  const [station] = await db

    .select()

    .from(policeStations)

    .where(eq(policeStations.id, user.policeStationId))

    .limit(1)

  if (!station || !station.isActive)
    throw new AppError(
      409,

      "STATION_INACTIVE",

      "Your police station is inactive",
    )

  const hits = await findDuplicates(input)

  if (hits.length) throw duplicateError(hits)

  await assertFilesUsable(
    user,

    input.documents.map((d) => d.fileId),
  )

  for (let attempt = 0; attempt < 5; attempt++) {
    const collectionNumber = await nextCollectionNumber(
      station.id,

      station.stationCode,
    )

    try {
      return await db.transaction(async (tx) => {
        const [v] = await tx

          .insert(vehicles)

          .values({
            registrationNumber: input.registrationNumber ?? null,

            chassisNumber: input.chassisNumber,

            engineNumber: input.engineNumber ?? null,

            trNumber: input.trNumber ?? null,

            vehicleType: input.vehicleType,

            vehicleSubCategory: input.vehicleSubCategory ?? null,

            make: input.make,

            model: input.model ?? null,

            year: input.year ?? null,

            color: input.color,

            fuelType: input.fuelType ?? null,

            ownerName: input.ownerName ?? null,

            ownerAddress: input.ownerAddress ?? null,

            ownerPhone: input.ownerPhone ?? null,
          })

          .returning({ id: vehicles.id })

        const [c] = await tx

          .insert(vehicleCollectionRecords)

          .values({
            collectionNumber,

            vehicleId: v!.id,

            policeStationId: station.id,

            sourceDepartment: station.wing,

            collectionNature: input.collectionNature,

            collectedBy: user.sub,

            collectedByName: user.name,

            collectionDate: new Date(`${input.collectionDate}T00:00:00+05:30`),

            collectionLocation: input.collectionLocation,

            collectionReason: input.collectionReason ?? null,

            firNumber: input.firNumber ?? null,

            firDate: input.firDate ?? null,

            caseReference: input.caseReference ?? null,

            storageLocation: input.storageLocation,

            status: "registered",
          })

          .returning()

        if (input.documents.length) {
          await tx.insert(vehicleDocuments).values(
            input.documents.map((d) => ({
              collectionRecordId: c!.id,

              fileId: d.fileId,

              category: d.category,

              addedBy: user.sub,

              addedByName: user.name,
            })),
          )
        }

        return c!
      })
    } catch (e) {
      // Another registration took the same running number; try the next one

      if (isUniqueViolation(e) && attempt < 4) {
        const again = await findDuplicates(input)

        if (again.length) throw duplicateError(again)

        continue
      }

      throw e
    }
  }

  throw new AppError(
    503,

    "BUSY",

    "Could not allocate a vehicle number. Try again.",
  )
}

/* ── Notice service ──────────────────────────────────────────────────────── */

export const serviceSchema = z.object({
  serviceStatus: z.enum(SERVICE_OUTCOMES),

  serviceDate: isoDay,

  acknowledgmentNumber: optText(60),

  returnedReason: optText(300),

  acknowledgmentFileId: z.string().uuid().optional(),
})

export type ServiceInput = z.infer<typeof serviceSchema>

/** Records how a notice was served. Allowed once per notice while the case is in the notice stage. */

export async function recordNoticeService(
  user: AuthUser,

  row: CaseRow,

  sequence: number,

  input: ServiceInput,
) {
  assertStationOfficer(user, row, [
    "notice_1",

    "notice_2",

    "notice_3",

    "notices_complete",

    "claim_under_review",
  ])

  assertDate("serviceDate", input.serviceDate)

  const [notice] = await db

    .select()

    .from(notices)

    .where(
      and(
        eq(notices.collectionRecordId, row.c.id),

        eq(notices.noticeSequence, sequence),
      ),
    )

    .limit(1)

  if (!notice)
    throw new AppError(
      404,

      "NOT_FOUND",

      `Notice ${sequence} has not been issued`,
    )

  if ((SERVICE_OUTCOMES as readonly string[]).includes(notice.serviceStatus)) {
    throw new AppError(
      409,

      "ALREADY_RECORDED",

      `Service of notice ${sequence} is already recorded`,
    )
  }

  const served = new Date(`${input.serviceDate}T00:00:00+05:30`)

  if (
    served.getTime() <
    new Date(notice.issueDate.toISOString().slice(0, 10)).getTime() - 86_400_000
  ) {
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", {
      serviceDate: ["Service cannot be before the notice was issued"],
    })
  }

  if (input.acknowledgmentFileId)
    await assertFilesUsable(user, [input.acknowledgmentFileId])

  const [updated] = await db

    .update(notices)

    .set({
      serviceStatus: input.serviceStatus,

      serviceDate: served,

      serviceConfirmedBy: user.sub,

      acknowledgmentNumber: input.acknowledgmentNumber ?? null,

      acknowledgmentFileId: input.acknowledgmentFileId ?? null,

      returnedReason: input.returnedReason ?? null,

      deliveryAttempts: sql`${notices.deliveryAttempts} + 1`,

      updatedAt: new Date(),
    })

    .where(eq(notices.id, notice.id))

    .returning()

  if (input.acknowledgmentFileId) {
    await attachDocuments(user, row.c.id, [
      {
        fileId: input.acknowledgmentFileId,

        category: "notice_acknowledgement",
      },
    ])
  }

  return { before: notice, after: updated! }
}

/** Notices of a case plus what may happen next */

export async function caseNotices(caseId: string, status: VehicleStatus) {
  const [list, settings] = await Promise.all([
    db

      .select()

      .from(notices)

      .where(eq(notices.collectionRecordId, caseId))

      .orderBy(notices.noticeSequence),

    noticeSettings(),
  ])

  return {
    notices: list,

    schedule: noticeSchedule(status, list, settings),

    settings,
  }
}

export const actorOf = (req: Request): AuthUser => req.user!
