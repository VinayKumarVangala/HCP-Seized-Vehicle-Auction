// Public citizen API (docs/FEATv3.md §6). No session. Every response is built from whitelisted

// columns here; internal routes are never reused. Owner details, full chassis / engine numbers,

// case references, documents and officer names never leave this router.

import { Router, type RequestHandler } from "express"

import rateLimit from "express-rate-limit"

import { z } from "zod"

import { and, asc, desc, eq, gte, ilike, sql, type SQL } from "drizzle-orm"

import { db } from "../db/index.js"

import {
  ownershipClaims,
  policeStations,
  publicReclaimRequests,
  RECLAIM_RELATIONSHIPS,
  rtoBatchVehicles,
  saleEvents,
  saleLots,
  storedFiles,
  vehicleCollectionRecords,
  vehicleDocuments,
  vehicles,
  SOURCE_DEPARTMENTS,
} from "../db/schema/index.js"

import { validate } from "../lib/validate.js"

import { AppError } from "../middleware/error.js"

import { readUpload } from "../lib/files.js"

import { encryptField, last4 } from "../lib/crypto.js"

import { logActivity } from "../lib/activity.js"

import { sendSms, smsAvailable, smsDevMode } from "../lib/sms.js"

import { config } from "../config.js"

import { istToday, invalid } from "../lib/auction-stage.js"

import {
  OTP_TTL_MS,
  PUBLIC_PHOTO_CATEGORIES,
  catalogueCondition,
  catalogueLot,
  checkCaptcha,
  checkOtp,
  cleanMobile,
  ipHash,
  issueOtp,
  listedCondition,
  listing,
  maskPlate,
  mobileHash,
  newCaptcha,
  normalisePlate,
  photoIds,
  publicCondition,
  publicSettings,
} from "../lib/public-portal.js"

const router = Router()

const limiter = (limit: number, windowMs: number): RequestHandler =>
  rateLimit({
    windowMs,

    limit,

    standardHeaders: "draft-7",

    legacyHeaders: false,

    handler: () => {
      throw new AppError(
        429,
        "RATE_LIMITED",
        "Too many requests. Please wait a little and try again.",
      )
    },
  })

router.use(limiter(120, 60_000))

// Public data changes rarely; never let a shared cache keep personal answers

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store")

  next()
})

/* ── Shared shapes ───────────────────────────────────────────────────────── */

const cardColumns = {
  caseId: vehicleCollectionRecords.id,

  publicRef: vehicleCollectionRecords.publicRef,

  status: vehicleCollectionRecords.status,

  source: vehicleCollectionRecords.sourceDepartment,

  vehicleType: vehicles.vehicleType,

  subCategory: vehicles.vehicleSubCategory,

  make: vehicles.make,

  model: vehicles.model,

  color: vehicles.color,

  year: vehicles.year,

  registrationNumber: vehicles.registrationNumber,

  chassisNumber: vehicles.chassisNumber,

  stationId: policeStations.id,

  stationName: policeStations.name,

  claimDeadline: sql<string | null>`(select pb.claim_period_end_date from proclamation_batch_vehicles pbv join proclamation_batches pb on pb.id = pbv.batch_id where pbv.collection_record_id = ${sql.raw(`"vehicle_collection_records"."id"`)} and pb.portal_published and pb.status in ('cp_approved', 'claim_period_active') order by pb.created_at desc limit 1)`,
}

type CardRow = {
  caseId: string

  publicRef: string

  source: string

  vehicleType: string

  subCategory: string | null

  make: string

  model: string | null

  color: string

  year: number | null

  registrationNumber: string | null

  chassisNumber: string

  stationName: string

  claimDeadline: string | Date | null
}

/** The only vehicle fields a citizen sees. `reveal` follows an exact search match. */

const toCard = (r: CardRow, photos: string[], reveal: boolean) => ({
  publicRef: r.publicRef,

  source: r.source,

  vehicleType: r.vehicleType,

  subCategory: r.subCategory,

  make: r.make,

  model: r.model,

  color: r.color,

  year: r.year,

  plate:
    reveal && r.registrationNumber
      ? normalisePlate(r.registrationNumber)
      : maskPlate(r.registrationNumber),

  chassisLast5: reveal ? r.chassisNumber.slice(-5).toUpperCase() : null,

  revealed: reveal,

  stationName: r.stationName,

  claimDeadline: r.claimDeadline
    ? new Date(r.claimDeadline).toISOString()
    : null,

  photoId: photos[0] ?? null,
})

const baseQuery = () =>
  db.select(cardColumns)

    .from(vehicleCollectionRecords)

    .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

    .innerJoin(
      policeStations,
      eq(vehicleCollectionRecords.policeStationId, policeStations.id),
    )

/* ── Settings, filters ───────────────────────────────────────────────────── */

router.get("/meta", async (_req, res) => {
  const [settings, stations, types, colours, makes] = await Promise.all([
    publicSettings(),

    db

      .selectDistinct({ id: policeStations.id, name: policeStations.name })

      .from(vehicleCollectionRecords)

      .innerJoin(
        policeStations,
        eq(vehicleCollectionRecords.policeStationId, policeStations.id),
      )

      .where(listedCondition)

      .orderBy(asc(policeStations.name)),

    db

      .selectDistinct({ v: vehicles.vehicleType })

      .from(vehicleCollectionRecords)

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(listedCondition),

    db

      .selectDistinct({ v: sql<string>`initcap(${vehicles.color})` })

      .from(vehicleCollectionRecords)

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(listedCondition),

    db

      .selectDistinct({ v: sql<string>`initcap(${vehicles.make})` })

      .from(vehicleCollectionRecords)

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(listedCondition),
  ])

  res.json({
    helpline: settings.helpline,

    visitDays: settings.visitDays,

    documents: settings.documents,

    requestsOpen: smsAvailable(),

    filters: {
      stations,

      vehicleTypes: types.map((t) => t.v).sort(),

      colours: colours.map((c) => c.v).sort(),

      makes: makes.map((m) => m.v).sort(),
    },
  })
})

/* ── Unclaimed vehicles ──────────────────────────────────────────────────── */

const listSchema = z.object({
  q: z.string().trim().max(20).optional(),

  type: z.string().trim().max(20).optional(),

  source: z.enum(SOURCE_DEPARTMENTS).optional(),

  stationId: z.string().uuid().optional(),

  colour: z.string().trim().max(30).optional(),

  make: z.string().trim().max(40).optional(),

  page: z.coerce.number().int().min(1).max(200).default(1),
})

const searchLimiter = limiter(30, 60_000)

router.get(
  "/vehicles",
  validate(listSchema, "query"),
  async (req, res, next) => {
    const q = req.query as unknown as z.infer<typeof listSchema>

    if (q.q) return searchLimiter(req, res, next)

    next()
  },
  async (req, res) => {
    const q = req.query as unknown as z.infer<typeof listSchema>

    const limit = 24

    const term = q.q ? normalisePlate(q.q) : ""

    // Search-to-reveal: only an exact registration or the last 5 of the chassis matches

    let search: SQL | undefined

    if (term) {
      if (term.length === 5)
        search = sql`right(upper(${vehicles.chassisNumber}), 5) = ${term}`
      else if (term.length >= 6)
        search = sql`regexp_replace(upper(coalesce(${vehicles.registrationNumber}, '')), '[^A-Z0-9]', '', 'g') = ${term}`
      else
        throw invalid(
          "q",
          "Enter the full registration number or the last 5 characters of the chassis number",
        )
    }

    const where = and(
      listedCondition,

      search,

      q.type ? sql`${vehicles.vehicleType}::text = ${q.type}` : undefined,

      q.source
        ? eq(vehicleCollectionRecords.sourceDepartment, q.source)
        : undefined,

      q.stationId
        ? eq(vehicleCollectionRecords.policeStationId, q.stationId)
        : undefined,

      q.colour
        ? ilike(vehicles.color, q.colour.replace(/[%_\\]/g, ""))
        : undefined,

      q.make ? ilike(vehicles.make, q.make.replace(/[%_\\]/g, "")) : undefined,
    )

    const [rows, [count]] = await Promise.all([
      baseQuery()

        .where(where)

        .orderBy(
          desc(vehicleCollectionRecords.updatedAt),
          asc(vehicleCollectionRecords.publicRef),
        )

        .limit(limit)

        .offset((q.page - 1) * limit),

      db

        .select({ n: sql<number>`count(*)::int` })

        .from(vehicleCollectionRecords)

        .innerJoin(
          vehicles,
          eq(vehicleCollectionRecords.vehicleId, vehicles.id),
        )

        .where(where),
    ])

    const photos = await photoIds(rows.map((r) => r.caseId))

    const total = count?.n ?? 0

    res.json({
      data: rows.map((r) =>
        toCard(r, photos.get(r.caseId) ?? [], Boolean(term)),
      ),

      total,

      page: q.page,

      totalPages: Math.ceil(total / limit),

      searched: Boolean(term),
    })
  },
)

const refSchema = z.string().regex(/^HCP-UV-\d{4}-\d{6}$/)

async function loadPublic(ref: unknown) {
  const parsed = refSchema.safeParse(ref)

  if (!parsed.success)
    throw new AppError(404, "NOT_FOUND", "This vehicle is not listed")

  const [row] = await baseQuery()

    .where(
      and(eq(vehicleCollectionRecords.publicRef, parsed.data), publicCondition),
    )

    .limit(1)

  if (!row) throw new AppError(404, "NOT_FOUND", "This vehicle is not listed")

  return row
}

router.get("/vehicles/:ref", async (req, res) => {
  const row = await loadPublic(req.params.ref)

  const [station] = await db

    .select({
      name: policeStations.name,
      address: policeStations.address,
      phone: policeStations.phone,
    })

    .from(policeStations)

    .where(eq(policeStations.id, row.stationId))

  const [photos, batch, lot, settings] = await Promise.all([
    photoIds([row.caseId]),

    listing(row.caseId),

    catalogueLot(row.caseId),

    publicSettings(),
  ])

  res.json({
    ...toCard(row, photos.get(row.caseId) ?? [], false),

    photoIds: photos.get(row.caseId) ?? [],

    station,

    proclamation: batch
      ? {
          orderNumber: batch.orderNumber,

          publicationDate: batch.publicationDate,

          claimDeadline: batch.claimPeriodEndDate,
        }
      : null,

    auction: lot
      ? {
          eventNumber: lot.eventNumber,

          title: lot.title,

          venue: lot.venue,

          eventDate: lot.eventDate,

          lotNo: lot.lotNo,

          reservePrice: settings.showReserve ? lot.reservePrice : null,
        }
      : null,

    requestsOpen: smsAvailable(),
  })
})

/* ── Photos (front and rear only, of public vehicles) ────────────────────── */

router.get("/photos/:id", async (req, res) => {
  const id = z.string().uuid().safeParse(req.params.id)

  if (!id.success) throw new AppError(404, "NOT_FOUND", "Photo not found")

  const [doc] = await db

    .select({
      storageKey: storedFiles.storageKey,
      mimeType: storedFiles.mimeType,
    })

    .from(vehicleDocuments)

    .innerJoin(storedFiles, eq(vehicleDocuments.fileId, storedFiles.id))

    .innerJoin(
      vehicleCollectionRecords,
      eq(vehicleDocuments.collectionRecordId, vehicleCollectionRecords.id),
    )

    .where(
      and(
        eq(vehicleDocuments.id, id.data),

        sql`${vehicleDocuments.category} in (${sql.join(
          PUBLIC_PHOTO_CATEGORIES.map((c) => sql`${c}`),
          sql`, `,
        )})`,

        publicCondition,
      ),
    )

    .limit(1)

  if (!doc || !doc.mimeType.startsWith("image/"))
    throw new AppError(404, "NOT_FOUND", "Photo not found")

  const bytes = await readUpload(doc.storageKey)

  res.setHeader("Content-Type", doc.mimeType)

  res.setHeader("Cache-Control", "public, max-age=300")

  res.setHeader("Content-Disposition", "inline")

  res.send(bytes)
})

/* ── Upcoming auctions and catalogue ─────────────────────────────────────── */

router.get("/auctions", async (_req, res) => {
  const settings = await publicSettings()

  const events = await db

    .select({
      id: saleEvents.id,

      eventNumber: saleEvents.eventNumber,

      title: saleEvents.title,

      venue: saleEvents.venue,

      eventDate: saleEvents.eventDate,
    })

    .from(saleEvents)

    .where(
      and(
        eq(saleEvents.status, "scheduled"),
        eq(saleEvents.catalogPublished, true),
        gte(saleEvents.eventDate, istToday()),
      ),
    )

    .orderBy(asc(saleEvents.eventDate))

  const out = []

  for (const e of events) {
    const lots = await db

      .select({
        lotNo: saleLots.lotNo,

        reservePrice: saleLots.reservePrice,

        caseId: vehicleCollectionRecords.id,

        publicRef: vehicleCollectionRecords.publicRef,

        source: vehicleCollectionRecords.sourceDepartment,

        vehicleType: vehicles.vehicleType,

        make: vehicles.make,

        model: vehicles.model,

        color: vehicles.color,

        year: vehicles.year,

        inspectionDate: sql<string | null>`(select rbv.inspection_date from rto_batch_vehicles rbv where rbv.case_id = ${saleLots.caseId} and rbv.classification is not null order by rbv.inspected_at desc limit 1)`,
      })

      .from(saleLots)

      .innerJoin(
        vehicleCollectionRecords,
        eq(saleLots.caseId, vehicleCollectionRecords.id),
      )

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .where(
        and(
          eq(saleLots.eventId, e.id),
          eq(saleLots.status, "open"),
          catalogueCondition,
        ),
      )

      .orderBy(asc(saleLots.lotNo))

    const photos = await photoIds(lots.map((l) => l.caseId))

    out.push({
      eventNumber: e.eventNumber,

      title: e.title,

      venue: e.venue,

      eventDate: e.eventDate,

      lots: lots.map(({ caseId, reservePrice, ...l }) => ({
        ...l,

        reservePrice: settings.showReserve ? reservePrice : null,

        photoId: photos.get(caseId)?.[0] ?? null,
      })),
    })
  }

  res.json({ data: out })
})

/* ── CAPTCHA and one-time codes ──────────────────────────────────────────── */

router.get("/captcha", (_req, res) => {
  res.json(newCaptcha())
})

const otpSchema = z.object({
  mobile: z.string().trim().max(20),

  purpose: z.enum(["reclaim", "track"]),

  captchaToken: z.string().max(400),

  captchaAnswer: z.string().trim().max(5),
})

const mobileOf = (v: string) => {
  const m = cleanMobile(v)

  if (!m) throw invalid("mobile", "Enter a 10-digit mobile number")

  return m
}

const requestsClosed = () =>
  new AppError(
    503,
    "UNAVAILABLE",
    "Online requests are not available yet. Please visit the police station.",
  )

router.post(
  "/otp",
  limiter(6, 10 * 60_000),
  validate(otpSchema),
  async (req, res) => {
    if (!smsAvailable()) throw requestsClosed()

    const body = req.body as z.infer<typeof otpSchema>

    const mobile = mobileOf(body.mobile)

    checkCaptcha(body.captchaToken, body.captchaAnswer)

    const otp = await issueOtp(mobile, body.purpose, ipHash(req))

    try {
      await sendSms(
        mobile,
        `${otp.code} is your SVAMS code (Hyderabad City Police). Valid for 10 minutes. Do not share it.`,
      )
    } catch (err) {
      console.error("[public] SMS failed", err)

      throw new AppError(
        502,
        "SMS_FAILED",
        "The code could not be sent. Try again in a few minutes.",
      )
    }

    res.status(201).json({
      otpId: otp.id,

      expiresInSeconds: OTP_TTL_MS / 1000,

      sentTo: `******${mobile.slice(-4)}`,

      // Development without an SMS gateway only: lets testers continue

      ...(smsDevMode() ? { devCode: otp.code } : {}),
    })
  },
)

/* ── Reclaim request ─────────────────────────────────────────────────────── */

const reclaimSchema = z.object({
  publicRef: refSchema,

  claimantName: z.string().trim().min(2).max(120),

  mobile: z.string().trim().max(20),

  email: z.string().trim().email().max(120).optional().or(z.literal("")),

  relationship: z.enum(RECLAIM_RELATIONSHIPS),

  registrationNumber: z.string().trim().max(20).optional().or(z.literal("")),

  chassisLast5: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{5}$/, "Enter exactly 5 letters or digits"),

  message: z.string().trim().max(500).optional().or(z.literal("")),

  declaration: z.literal(true, {
    errorMap: () => ({ message: "Confirm the declaration" }),
  }),

  otpId: z.string().uuid(),

  otpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
})

async function nextRequestNumber(): Promise<string> {
  const year = istToday().slice(0, 4)

  const prefix = `RCL-${year}-`

  const [r] = await db

    .select({
      n: sql<number>`coalesce(max(right(${publicReclaimRequests.requestNumber}, 6)::int), 0)`,
    })

    .from(publicReclaimRequests)

    .where(sql`${publicReclaimRequests.requestNumber} like ${`${prefix}%`}`)

  return `${prefix}${String((r?.n ?? 0) + 1).padStart(6, "0")}`
}

const isUnique = (e: unknown) =>
  typeof e === "object" &&
  e !== null &&
  "code" in e &&
  (e as { code: string }).code === "23505"

router.post(
  "/reclaim",
  limiter(10, 60 * 60_000),
  validate(reclaimSchema),
  async (req, res) => {
    if (!smsAvailable()) throw requestsClosed()

    const body = req.body as z.infer<typeof reclaimSchema>

    const mobile = mobileOf(body.mobile)

    const otp = await checkOtp(body.otpId, mobile, "reclaim", body.otpCode)

    const row = await loadPublic(body.publicRef)

    // Identify: the full registration (when the vehicle has one) and the last 5 of the chassis

    const reg = row.registrationNumber
      ? normalisePlate(row.registrationNumber)
      : null

    const problems: Record<string, string[]> = {}

    if (reg && normalisePlate(body.registrationNumber ?? "") !== reg)
      problems.registrationNumber = [
        "Does not match our record of this vehicle",
      ]

    if (
      body.chassisLast5.toUpperCase() !==
      row.chassisNumber.slice(-5).toUpperCase()
    )
      problems.chassisLast5 = ["Does not match our record of this vehicle"]

    if (Object.keys(problems).length)
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `The vehicle details do not match. ${otp.attemptsLeft} attempt(s) left with this code.`,
        problems,
      )

    const mh = mobileHash(mobile)

    const [open] = await db

      .select({ n: publicReclaimRequests.requestNumber })

      .from(publicReclaimRequests)

      .where(
        and(
          eq(publicReclaimRequests.caseId, row.caseId),

          eq(publicReclaimRequests.mobileHash, mh),

          eq(publicReclaimRequests.status, "received"),
        ),
      )

      .limit(1)

    if (open)
      throw new AppError(
        409,
        "REQUEST_OPEN",
        `You already have request ${open.n} open for this vehicle. Track it on the Track request page.`,
      )

    const [listed] = await db

      .select({ ok: sql<boolean>`${listedCondition}` })

      .from(vehicleCollectionRecords)

      .where(eq(vehicleCollectionRecords.id, row.caseId))

    const stage = listed?.ok ? "police" : "auction"

    let requestNumber = ""

    for (let attempt = 0; attempt < 5 && !requestNumber; attempt++) {
      const n = await nextRequestNumber()

      try {
        await db.insert(publicReclaimRequests).values({
          requestNumber: n,

          caseId: row.caseId,

          stage,

          claimantName: body.claimantName,

          mobileEncrypted: encryptField(mobile),

          mobileHash: mh,

          mobileLast4: last4(mobile),

          emailEncrypted: body.email ? encryptField(body.email) : null,

          relationship: body.relationship,

          message: body.message || null,

          ipHash: ipHash(req),
        })

        requestNumber = n
      } catch (e) {
        if (!isUnique(e)) throw e
      }
    }

    if (!requestNumber) throw new AppError(503, "BUSY", "Please try again")

    await otp.consume()

    const [ref] = await db

      .select({ collectionNumber: vehicleCollectionRecords.collectionNumber })

      .from(vehicleCollectionRecords)

      .where(eq(vehicleCollectionRecords.id, row.caseId))

    await logActivity(req, {
      action: "public.reclaim-request",

      summary: `Online reclaim request ${requestNumber} received (${
        stage === "police"
          ? "for the police station"
          : "for the Auction Incharge"
      })`,

      entityType: "vehicle",

      entityId: row.caseId,

      entityRef: ref?.collectionNumber ?? row.publicRef,
    })

    const [station] = await db

      .select({
        name: policeStations.name,
        address: policeStations.address,
        phone: policeStations.phone,
      })

      .from(policeStations)

      .where(eq(policeStations.id, row.stationId))

    const settings = await publicSettings()

    const visitBy = new Date(Date.now() + settings.visitDays * 86_400_000)
      .toISOString()
      .slice(0, 10)

    const track = config.PUBLIC_BASE_URL
      ? ` Track: ${config.PUBLIC_BASE_URL}/track`
      : ""

    sendSms(
      mobile,

      `Request ${requestNumber} received for vehicle ${row.publicRef}. Visit ${station?.name ?? "the police station"} with original documents by ${visitBy}.${track}`,
    ).catch((err: unknown) =>
      console.error("[public] confirmation SMS failed", err),
    )

    res.status(201).json({
      requestNumber,

      publicRef: row.publicRef,

      station,

      visitDays: settings.visitDays,

      visitBy,

      documents: settings.documents,
    })
  },
)

/* ── Track my request ────────────────────────────────────────────────────── */

const trackSchema = z.object({
  requestNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^RCL-\d{4}-\d{6}$/, "Enter the request ID, e.g. RCL-2026-000123"),

  mobile: z.string().trim().max(20),

  otpId: z.string().uuid(),

  otpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code"),
})

const DECIDED = ["approved", "rejected", "handed_over", "withdrawn"]

router.post(
  "/track",
  limiter(20, 60 * 60_000),
  validate(trackSchema),
  async (req, res) => {
    if (!smsAvailable()) throw requestsClosed()

    const body = req.body as z.infer<typeof trackSchema>

    const mobile = mobileOf(body.mobile)

    const otp = await checkOtp(body.otpId, mobile, "track", body.otpCode)

    const [r] = await db

      .select({
        requestNumber: publicReclaimRequests.requestNumber,

        status: publicReclaimRequests.status,

        closedReason: publicReclaimRequests.closedReason,

        createdAt: publicReclaimRequests.createdAt,

        handledAt: publicReclaimRequests.handledAt,

        claimId: publicReclaimRequests.claimId,

        publicRef: vehicleCollectionRecords.publicRef,

        make: vehicles.make,

        model: vehicles.model,

        color: vehicles.color,

        registrationNumber: vehicles.registrationNumber,

        stationName: policeStations.name,

        stationAddress: policeStations.address,

        stationPhone: policeStations.phone,
      })

      .from(publicReclaimRequests)

      .innerJoin(
        vehicleCollectionRecords,
        eq(publicReclaimRequests.caseId, vehicleCollectionRecords.id),
      )

      .innerJoin(vehicles, eq(vehicleCollectionRecords.vehicleId, vehicles.id))

      .innerJoin(
        policeStations,
        eq(vehicleCollectionRecords.policeStationId, policeStations.id),
      )

      .where(
        and(
          eq(publicReclaimRequests.requestNumber, body.requestNumber),
          eq(publicReclaimRequests.mobileHash, mobileHash(mobile)),
        ),
      )

      .limit(1)

    // Same answer whether the number does not exist or belongs to another mobile

    if (!r)
      throw new AppError(
        404,
        "NOT_FOUND",
        "No request was found for this request ID and mobile number",
      )

    await otp.consume()

    const [claim] = r.claimId
      ? await db

          .select({
            status: ownershipClaims.status,

            verifiedAt: ownershipClaims.verifiedAt,

            decidedAt: ownershipClaims.decidedAt,

            handoverAt: ownershipClaims.handoverAt,
          })

          .from(ownershipClaims)

          .where(eq(ownershipClaims.id, r.claimId))
      : []

    const verified =
      Boolean(claim?.verifiedAt) ||
      (claim
        ? ["approved", "rejected", "handed_over"].includes(claim.status)
        : false)

    const decided = claim ? DECIDED.includes(claim.status) : false

    const outcome =
      r.status === "invalid" ? "invalid" : decided ? claim!.status : null

    res.json({
      requestNumber: r.requestNumber,

      createdAt: r.createdAt,

      vehicle: {
        publicRef: r.publicRef,

        make: r.make,

        model: r.model,

        color: r.color,

        plate: maskPlate(r.registrationNumber),
      },

      station: {
        name: r.stationName,
        address: r.stationAddress,
        phone: r.stationPhone,
      },

      outcome,

      // Shown to the citizen only when staff closed the request as invalid

      closedReason: r.status === "invalid" ? r.closedReason : null,

      steps: [
        { key: "received", done: true, date: r.createdAt },

        { key: "verified", done: verified, date: claim?.verifiedAt ?? null },

        {
          key: "review",
          done: decided,
          current: verified && !decided,
          date: null,
        },

        {
          key: "decision",

          done: decided || r.status === "invalid",

          date:
            r.status === "invalid"
              ? r.handledAt
              : (claim?.handoverAt ?? claim?.decidedAt ?? null),
        },
      ],
    })
  },
)

export default router
