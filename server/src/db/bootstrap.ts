import { fileURLToPath } from "node:url"

import { eq } from "drizzle-orm"

import { migrate } from "drizzle-orm/node-postgres/migrator"

import { config } from "../config.js"

import { db, pool } from "./index.js"

import {
  ranges,
  zones,
  divisions,
  policeStations,
  departments,
  systemConfig,
  users,
} from "./schema/index.js"

import { HCP_HIERARCHY, stationCode } from "./data/hcp-hierarchy.js"

import { hashPassword, passwordProblem } from "../lib/password.js"

import { seedDemo } from "./seed-demo.js"

const MIGRATIONS_FOLDER = fileURLToPath(
  new URL("../../migrations", import.meta.url),
)

const BOOTSTRAP_LOCK_ID = 727_274_001

const CONFIG_DEFAULTS: Array<{
  key: string
  value: string
  description: string
}> = [
  {
    key: "notice_interval_days",
    value: "7",
    description: "Days between successive notices",
  },

  {
    key: "notice_interval_basis",
    value: "issue",
    description: "Interval counted from 'issue' or 'service' date",
  },

  {
    key: "claim_period_days",
    value: "180",
    description: "Public claim period after proclamation",
  },

  {
    key: "payment_deadline_days",
    value: "15",
    description: "Days for the buyer to pay after the auction",
  },

  {
    key: "reclaim_visit_days",
    value: "15",
    description: "Days a citizen has to visit the PS after a reclaim request",
  },

  {
    key: "claim_documents",

    value:
      "Registration certificate (RC) of the vehicle; Proof of identity (Aadhaar, PAN, driving licence, voter ID or passport); Proof of address; Insurance policy (if any); For a financier: authorisation letter and loan documents; For a legal heir: death certificate and legal heir certificate",

    description:
      "Documents a claimant brings to the police station (shown on the public portal; separate with ;)",
  },

  {
    key: "public_helpline",
    value: "",
    description:
      "Helpline number shown on the public portal (leave empty to hide)",
  },

  {
    key: "public_show_reserve",
    value: "no",
    description:
      "Show reserve prices in the public auction catalogue (yes / no)",
  },
]

async function seedHierarchy() {
  let stationCount = 0

  for (const range of HCP_HIERARCHY) {
    await db

      .insert(ranges)

      .values({ code: range.code, name: range.name, headedBy: range.headedBy })

      .onConflictDoNothing()

    const [r] = await db
      .select({ id: ranges.id })
      .from(ranges)
      .where(eq(ranges.code, range.code))

    for (const zone of range.zones) {
      await db
        .insert(zones)
        .values({ code: zone.code, name: zone.name, rangeId: r!.id })
        .onConflictDoNothing()

      const [z] = await db
        .select({ id: zones.id })
        .from(zones)
        .where(eq(zones.code, zone.code))

      for (const division of zone.divisions) {
        await db

          .insert(divisions)

          .values({ code: division.code, name: division.name, zoneId: z!.id })

          .onConflictDoNothing()

        const [d] = await db
          .select({ id: divisions.id })
          .from(divisions)
          .where(eq(divisions.code, division.code))

        for (const entry of division.stations) {
          const [name, sourceName] =
            typeof entry === "string" ? [entry, entry] : entry

          await db

            .insert(policeStations)

            .values({
              stationCode: stationCode(name),

              name,

              sourceName,

              wing: "LawAndOrder",

              divisionId: d!.id,
            })

            .onConflictDoNothing()

          stationCount++
        }
      }
    }
  }

  return stationCount
}

async function seedMasters() {
  await db

    .insert(departments)

    .values([
      { code: "TRAFFIC", name: "Traffic" },

      { code: "LAW_AND_ORDER", name: "Law & Order" },
    ])

    .onConflictDoNothing()

  await db.insert(systemConfig).values(CONFIG_DEFAULTS).onConflictDoNothing()
}

async function ensureSuperAdmin() {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "SuperAdmin"))
    .limit(1)

  if (existing) return false

  const { SUPERADMIN_EMPLOYEE_ID: employeeId, SUPERADMIN_PASSWORD: password } =
    config

  if (!employeeId || !password) {
    throw new Error(
      "No Super Admin exists. Set SUPERADMIN_EMPLOYEE_ID and SUPERADMIN_PASSWORD for the first start.",
    )
  }

  const problem = passwordProblem(password)

  if (problem) throw new Error(`SUPERADMIN_PASSWORD: ${problem}`)

  await db.insert(users).values({
    employeeId,

    name: config.SUPERADMIN_NAME,

    role: "SuperAdmin",

    email: config.SUPERADMIN_EMAIL ?? `${employeeId.toLowerCase()}@svams.local`,

    phone: config.SUPERADMIN_PHONE,

    passwordHash: await hashPassword(password),

    // Production forces a new password on first login; development (demo seed) does not
    mustChangePassword: !config.SEED_DEMO,
  })

  return true
}

// Runs before the server accepts traffic. The advisory lock makes concurrent API replicas wait.

export async function bootstrap() {
  const client = await pool.connect()

  try {
    await client.query("SELECT pg_advisory_lock($1)", [BOOTSTRAP_LOCK_ID])

    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER })

    const stations = await seedHierarchy()

    await seedMasters()

    const createdAdmin = await ensureSuperAdmin()

    console.log(
      `[bootstrap] schema migrated · ${stations} reference stations checked` +
        (createdAdmin
          ? ` · Super Admin '${config.SUPERADMIN_EMPLOYEE_ID}' created`
          : ""),
    )

    if (config.SEED_DEMO) await seedDemo()
  } finally {
    await client
      .query("SELECT pg_advisory_unlock($1)", [BOOTSTRAP_LOCK_ID])
      .catch(() => undefined)

    client.release()
  }
}
