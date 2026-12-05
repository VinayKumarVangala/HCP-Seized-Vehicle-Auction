// Development-only demo accounts (SEED_DEMO=true). config.ts refuses SEED_DEMO in production.
// Like production every account has its own password, but none has to change it on first login.
// Each start resets these accounts to the passwords below (and the Super Admin to SUPERADMIN_PASSWORD),
// so the credentials in SETUP.md always work in development.
import { and, eq } from "drizzle-orm"
import { db } from "./index.js"
import { users, policeStations, zones } from "./schema/index.js"
import type { RoleCode } from "./schema/index.js"
import { hashPassword, passwordProblem } from "../lib/password.js"
import { config } from "../config.js"

interface DemoUser {
  employeeId: string
  name: string
  role: RoleCode
  stationCode?: string
  zoneCodes?: string[]
  password: string
}

const DEMO_USERS: DemoUser[] = [
  {
    employeeId: "SHO-CHARMINAR",
    name: "SHO Charminar",
    role: "SHO",
    stationCode: "PS-CHARMINAR",
    password: "Charminar@2026",
  },
  {
    employeeId: "SHO-BANJARAHILLS",
    name: "SHO Banjara Hills",
    role: "SHO",
    stationCode: "PS-BANJARAHILLS",
    password: "Banjara@2026",
  },
  {
    employeeId: "PA-CITY",
    name: "UV Cell (City)",
    role: "PoliceAdmin",
    password: "PaCity@2026",
  },
  {
    employeeId: "PA-SOUTH",
    name: "UV Cell (Charminar & Golconda)",
    role: "PoliceAdmin",
    zoneCodes: ["CHARMINAR", "GOLCONDA"],
    password: "PaSouth@2026",
  },
  {
    employeeId: "RTO-01",
    name: "MVI Hyderabad",
    role: "RTOInspector",
    password: "Inspector@2026",
  },
  {
    employeeId: "AI-01",
    name: "Auction Incharge",
    role: "AuctionIncharge",
    password: "Incharge@2026",
  },
  {
    employeeId: "AA-01",
    name: "Auction Admin",
    role: "AuctionAdmin",
    password: "AucAdmin@2026",
  },
]

export async function seedDemo() {
  const stationRows = await db
    .select({ id: policeStations.id, code: policeStations.stationCode })
    .from(policeStations)
  const zoneRows = await db
    .select({ id: zones.id, code: zones.code })
    .from(zones)
  const stationId = new Map(stationRows.map((s) => [s.code, s.id]))
  const zoneId = new Map(zoneRows.map((z) => [z.code, z.id]))
  const reset = {
    mustChangePassword: false,
    failedLoginCount: 0,
    lockedUntil: null,
    status: "active" as const,
  }
  for (const u of DEMO_USERS) {
    const passwordHash = await hashPassword(u.password)
    await db
      .insert(users)
      .values({
        employeeId: u.employeeId,
        name: u.name,
        role: u.role,
        policeStationId: u.stationCode
          ? (stationId.get(u.stationCode) ?? null)
          : null,
        zoneIds: (u.zoneCodes ?? [])
          .map((c) => zoneId.get(c))
          .filter((id): id is string => !!id),
        email: `${u.employeeId.toLowerCase()}@demo.svams.local`,
        phone: "9000000000",
        passwordHash,
        ...reset,
      })
      .onConflictDoUpdate({
        target: users.employeeId,
        set: { passwordHash, ...reset },
      })
  }
  // The Super Admin keeps the password from .env (SUPERADMIN_PASSWORD), without a forced change
  const {
    SUPERADMIN_EMPLOYEE_ID: adminId,
    SUPERADMIN_PASSWORD: adminPassword,
  } = config
  if (adminId && adminPassword && !passwordProblem(adminPassword))
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(adminPassword), ...reset })
      .where(and(eq(users.employeeId, adminId), eq(users.role, "SuperAdmin")))
  console.log(
    `[seed-demo] ${DEMO_USERS.length} demo accounts and the Super Admin reset to the passwords in SETUP.md`,
  )
}
