// Citizen portal helpers (docs/FEATv3.md §6): what is public, masking, CAPTCHA and one-time codes.

// Everything here is deliberately narrow: the public API selects whitelisted columns only.

import {
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto"

import { and, desc, eq, gt, inArray, sql, type SQL } from "drizzle-orm"

import type { Request } from "express"

import { db } from "../db/index.js"

import {
  proclamationBatches,
  proclamationBatchVehicles,
  publicOtps,
  saleEvents,
  saleLots,
  systemConfig,
  vehicleCollectionRecords,
  vehicleDocuments,
} from "../db/schema/index.js"

import { keyedHash } from "./crypto.js"

import { config } from "../config.js"

import { AppError } from "../middleware/error.js"

/* ── Visibility ──────────────────────────────────────────────────────────── */

/** Vehicle statuses shown in "Unclaimed vehicles" while the batch is listed (never court holds) */

export const LISTED_STATUSES = [
  "proclaimed",
  "claim_period_active",
  "claim_under_review",
] as const

/** Batch stages in which the portal flag may show vehicles */

export const LISTED_BATCH = ["cp_approved", "claim_period_active"] as const

/** Only these photos are public: the chassis and odometer photos would reveal identifiers */

export const PUBLIC_PHOTO_CATEGORIES = ["photo_front", "photo_rear"] as const

const caseCol = sql.raw(`"vehicle_collection_records"."id"`)

/** The vehicle is in a listed batch and still claimable */

export const listedCondition: SQL = sql`(${vehicleCollectionRecords.status} in ('proclaimed', 'claim_period_active', 'claim_under_review') and exists (select 1 from proclamation_batch_vehicles pbv join proclamation_batches pb on pb.id = pbv.batch_id where pbv.collection_record_id = ${caseCol} and pb.portal_published and pb.status in ('cp_approved', 'claim_period_active')))`

/** The vehicle is an open lot of a scheduled event whose catalogue is public */

export const catalogueCondition: SQL = sql`(${vehicleCollectionRecords.status} = 'in_auction' and exists (select 1 from sale_lots sl join sale_events se on se.id = sl.event_id where sl.case_id = ${caseCol} and sl.status = 'open' and se.status = 'scheduled' and se.catalog_published))`

/** No online reclaim request is waiting on the vehicle: it is held out of proposals and lots */

export const noOpenRequest: SQL = sql`not exists (select 1 from public_reclaim_requests prr where prr.case_id = ${caseCol} and prr.status = 'received')`

export const publicCondition: SQL = sql`(${listedCondition} or ${catalogueCondition})`

/** Claim deadline and proclamation reference of a listed vehicle */

export async function listing(caseId: string) {
  const [b] = await db

    .select({
      batchNumber: proclamationBatches.batchNumber,

      orderNumber: proclamationBatches.proclamationOrderNumber,

      publicationDate: proclamationBatches.publicationDate,

      claimPeriodEndDate: proclamationBatches.claimPeriodEndDate,
    })

    .from(proclamationBatchVehicles)

    .innerJoin(
      proclamationBatches,
      eq(proclamationBatchVehicles.batchId, proclamationBatches.id),
    )

    .where(
      and(
        eq(proclamationBatchVehicles.collectionRecordId, caseId),

        eq(proclamationBatches.portalPublished, true),

        inArray(proclamationBatches.status, [...LISTED_BATCH]),
      ),
    )

    .orderBy(desc(proclamationBatches.createdAt))

    .limit(1)

  return b ?? null
}

/** Open lot of a published catalogue */

export async function catalogueLot(caseId: string) {
  const [l] = await db

    .select({
      eventNumber: saleEvents.eventNumber,

      title: saleEvents.title,

      venue: saleEvents.venue,

      eventDate: saleEvents.eventDate,

      lotNo: saleLots.lotNo,

      reservePrice: saleLots.reservePrice,
    })

    .from(saleLots)

    .innerJoin(saleEvents, eq(saleLots.eventId, saleEvents.id))

    .where(
      and(
        eq(saleLots.caseId, caseId),

        eq(saleLots.status, "open"),

        eq(saleEvents.status, "scheduled"),

        eq(saleEvents.catalogPublished, true),
      ),
    )

    .limit(1)

  return l ?? null
}

/** Public photo ids of a vehicle (front first) */

export async function photoIds(
  caseIds: string[],
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>()

  if (!caseIds.length) return out

  const rows = await db

    .select({
      id: vehicleDocuments.id,
      caseId: vehicleDocuments.collectionRecordId,
    })

    .from(vehicleDocuments)

    .where(
      and(
        inArray(vehicleDocuments.collectionRecordId, caseIds),

        inArray(vehicleDocuments.category, [...PUBLIC_PHOTO_CATEGORIES]),
      ),
    )

    .orderBy(vehicleDocuments.category, vehicleDocuments.addedAt)

  for (const r of rows) out.set(r.caseId, [...(out.get(r.caseId) ?? []), r.id])

  return out
}

/* ── Masking ─────────────────────────────────────────────────────────────── */

export const normalisePlate = (v: string) =>
  v.toUpperCase().replace(/[^A-Z0-9]/g, "")

/** TS09AB1234 → "TS09 ** **34" */

export const maskPlate = (reg: string | null): string | null => {
  if (!reg) return null

  const r = normalisePlate(reg)

  return r.length <= 6
    ? `${r.slice(0, 2)} ** **`
    : `${r.slice(0, 4)} ** **${r.slice(-2)}`
}

/* ── Settings shown to citizens ──────────────────────────────────────────── */

export const PUBLIC_SETTINGS = [
  "reclaim_visit_days",
  "claim_documents",
  "public_helpline",
  "public_show_reserve",
] as const

export async function publicSettings() {
  const rows = await db

    .select({ key: systemConfig.key, value: systemConfig.value })

    .from(systemConfig)

    .where(inArray(systemConfig.key, [...PUBLIC_SETTINGS]))

  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? ""

  return {
    visitDays: Number(get("reclaim_visit_days")) || 15,

    documents: get("claim_documents")

      .split(";")

      .map((d) => d.trim())

      .filter(Boolean),

    helpline: get("public_helpline"),

    showReserve: get("public_show_reserve") === "yes",
  }
}

/* ── Client identity ─────────────────────────────────────────────────────── */

export const ipHash = (req: Request) => keyedHash("ip", req.ip ?? "unknown")

/** Indian mobile numbers: 10 digits starting 6–9; +91 / 0 prefixes and spaces are removed */

export const cleanMobile = (v: string): string | null => {
  const d = v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "")

  return /^[6-9]\d{9}$/.test(d) ? d : null
}

export const mobileHash = (mobile: string) => keyedHash("mobile", mobile)

/* ── CAPTCHA: a signed arithmetic question, usable once ─────────────────── */

const CAPTCHA_TTL_MS = 10 * 60_000

const usedCaptchas = new Map<string, number>()

const sign = (payload: string) =>
  createHmac("sha256", `${config.JWT_SECRET}:captcha`)
    .update(payload)
    .digest("base64url")

export function newCaptcha(): { token: string, question: string } {
  const a = randomInt(2, 10)

  const b = randomInt(2, 10)

  const plus = randomInt(0, 2) === 0

  const answer = plus ? a + b : a * b

  const payload = Buffer.from(
    JSON.stringify({
      h: sign(`answer:${answer}`),
      e: Date.now() + CAPTCHA_TTL_MS,
      n: randomBytes(9).toString("base64url"),
    }),
  ).toString("base64url")

  return {
    token: `${payload}.${sign(payload)}`,
    question: `${a} ${plus ? "+" : "×"} ${b}`,
  }
}

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a)

  const y = Buffer.from(b)

  return x.length === y.length && timingSafeEqual(x, y)
}

export function checkCaptcha(token: string, answer: string): void {
  const fail = () => {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Check the answer to the question",
      {
        captchaAnswer: ["The answer is not right. Try the new question."],
      },
    )
  }

  const [payload, mac] = token.split(".")

  if (!payload || !mac || !safeEqual(sign(payload), mac)) fail()

  let data: { h: string, e: number, n: string }

  try {
    data = (JSON.parse(Buffer.from(payload!, "base64url").toString("utf8")) as {
      h: string
      e: number
      n: string
    })
  } catch {
    return fail()
  }

  const now = Date.now()

  for (const [n, exp] of usedCaptchas) if (exp < now) usedCaptchas.delete(n)

  if (data.e < now || usedCaptchas.has(data.n)) fail()

  usedCaptchas.set(data.n, data.e)

  if (!safeEqual(sign(`answer:${answer.trim()}`), data.h)) fail()
}

/* ── One-time codes ──────────────────────────────────────────────────────── */

export const OTP_TTL_MS = 10 * 60_000

const OTP_MAX_ATTEMPTS = 5

const OTP_PER_MOBILE_15M = 3

const OTP_PER_IP_HOUR = 10

const codeHash = (otpId: string, code: string) =>
  keyedHash("otp", `${otpId}:${code}`)

export async function issueOtp(
  mobile: string,

  purpose: "reclaim" | "track",

  ip: string,
): Promise<{ id: string, code: string }> {
  const since15 = new Date(Date.now() - 15 * 60_000)

  const sinceHour = new Date(Date.now() - 60 * 60_000)

  const mh = mobileHash(mobile)

  const [[byMobile], [byIp]] = await Promise.all([
    db

      .select({ n: sql<number>`count(*)::int` })

      .from(publicOtps)

      .where(
        and(eq(publicOtps.mobileHash, mh), gt(publicOtps.createdAt, since15)),
      ),

    db

      .select({ n: sql<number>`count(*)::int` })

      .from(publicOtps)

      .where(
        and(eq(publicOtps.ipHash, ip), gt(publicOtps.createdAt, sinceHour)),
      ),
  ])

  if (
    (byMobile?.n ?? 0) >= OTP_PER_MOBILE_15M ||
    (byIp?.n ?? 0) >= OTP_PER_IP_HOUR
  )
    throw new AppError(
      429,
      "TOO_MANY_REQUESTS",
      "Too many codes were requested. Try again after some time.",
    )

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")

  const id = randomUUID()

  await db.insert(publicOtps).values({
    id,

    mobileHash: mh,

    purpose,

    codeHash: codeHash(id, code),

    ipHash: ip,

    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  })

  return { id, code }
}

/**
 * Checks a code for this mobile and purpose. Every check counts as an attempt, so the code
 * cannot be guessed; `consume` marks it used once the whole request succeeded.
 */

export async function checkOtp(
  otpId: string,
  mobile: string,
  purpose: "reclaim" | "track",
  code: string,
) {
  const bad = (message: string) =>
    new AppError(400, "VALIDATION_ERROR", message, { otpCode: [message] })

  const [otp] = await db
    .select()
    .from(publicOtps)
    .where(eq(publicOtps.id, otpId))
    .limit(1)

  if (
    !otp ||
    otp.mobileHash !== mobileHash(mobile) ||
    otp.purpose !== purpose ||
    otp.consumed
  )
    throw bad("Request a new code")

  if (otp.expiresAt.getTime() < Date.now())
    throw bad("The code has expired. Request a new one.")

  if (otp.attempts >= OTP_MAX_ATTEMPTS)
    throw bad("Too many wrong attempts. Request a new code.")

  const [counted] = await db

    .update(publicOtps)

    .set({ attempts: sql`${publicOtps.attempts} + 1` })

    .where(
      and(
        eq(publicOtps.id, otp.id),
        sql`${publicOtps.attempts} < ${OTP_MAX_ATTEMPTS}`,
      ),
    )

    .returning({ attempts: publicOtps.attempts })

  if (!counted) throw bad("Too many wrong attempts. Request a new code.")

  if (!safeEqual(codeHash(otp.id, code.trim()), otp.codeHash))
    throw bad("The code is not right")

  return {
    attemptsLeft: OTP_MAX_ATTEMPTS - counted.attempts,

    consume: () =>
      db.update(publicOtps)
        .set({ consumed: true })
        .where(eq(publicOtps.id, otp.id)),
  }
}

/** Removes expired codes (called from the hourly sweep) */

export const purgeOtps = () =>
  db.delete(publicOtps).where(
    sql`${publicOtps.expiresAt} < now() - interval '1 day'`,
  )
