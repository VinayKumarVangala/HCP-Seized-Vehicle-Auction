// Development-only demo accounts (SEED_DEMO=true). config.ts refuses SEED_DEMO in production.
import { inArray } from "drizzle-orm"
import { db } from "./index.js"
import { users, policeStations, zones } from "./schema/index.js"
import type { RoleCode } from "./schema/index.js"
import { hashPassword } from "../lib/password.js"

export const DEMO_PASSWORD = "Demo@2026svams"

interface DemoUser {
  employeeId: string
  name: string
  role: RoleCode
  stationCode?: string
  zoneCodes?: string[]
}

const DEMO_USERS: DemoUser[] = [
  { employeeId: "SHO-CHARMINAR", name: "SHO Charminar", role: "SHO", stationCode: "PS-CHARMINAR" },
  { employeeId: "SHO-BANJARAHILLS", name: "SHO Banjara Hills", role: "SHO", stationCode: "PS-BANJARAHILLS" },
  { employeeId: "PA-CITY", name: "UV Cell (City)", role: "PoliceAdmin" },
  { employeeId: "PA-SOUTH", name: "UV Cell (Charminar & Golconda)", role: "PoliceAdmin", zoneCodes: ["CHARMINAR", "GOLCONDA"] },
  { employeeId: "RTO-01", name: "MVI Hyderabad", role: "RTOInspector" },
  { employeeId: "AI-01", name: "Auction Incharge", role: "AuctionIncharge" },
  { employeeId: "AA-01", name: "Auction Admin", role: "AuctionAdmin" },
]

export async function seedDemo() {
  const passwordHash = await hashPassword(DEMO_PASSWORD)
  const stationRows = await db.select({ id: policeStations.id, code: policeStations.stationCode }).from(policeStations)
  const zoneRows = await db.select({ id: zones.id, code: zones.code }).from(zones)
  const stationId = new Map(stationRows.map((s) => [s.code, s.id]))
  const zoneId = new Map(zoneRows.map((z) => [z.code, z.id]))

  const values = DEMO_USERS.map((u) => ({
    employeeId: u.employeeId,
    name: u.name,
    role: u.role,
    policeStationId: u.stationCode ? (stationId.get(u.stationCode) ?? null) : null,
    zoneIds: (u.zoneCodes ?? []).map((c) => zoneId.get(c)).filter((id): id is string => !!id),
    email: `${u.employeeId.toLowerCase()}@demo.svams.local`,
    phone: "9000000000",
    passwordHash,
    mustChangePassword: false,
  }))

  await db.insert(users).values(values).onConflictDoNothing()
  const created = await db
    .select({ id: users.id })
    .from(users)
    .where(inArray(users.employeeId, DEMO_USERS.map((u) => u.employeeId)))
  console.log(`[seed-demo] ${created.length} demo accounts ready (password: ${DEMO_PASSWORD})`)
}
