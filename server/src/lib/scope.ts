// Data scope (docs/FEATv3.md §2.4). Applied inside queries, never as a post-filter.
import { and, eq, inArray, sql, type SQL, type Column } from "drizzle-orm"
import { db } from "../db/index.js"
import { divisions, policeStations } from "../db/schema/index.js"
import type { AuthUser } from "../middleware/auth.js"
import { AppError } from "../middleware/error.js"

const ZONE_SCOPED_ROLES = new Set(["PoliceAdmin", "AuctionIncharge"])

// Zone ids the user is limited to, or null when the user is city-wide
export function scopedZoneIds(user: AuthUser): string[] | null {
  if (user.role === "SHO") return user.stationZoneId ? [user.stationZoneId] : []
  if (ZONE_SCOPED_ROLES.has(user.role) && user.zoneIds.length > 0) return user.zoneIds
  return null
}

/**
 * Condition restricting `stationColumn` (any column holding a police_stations.id)
 * to the user's scope. Returns undefined for city-wide users.
 */
export function stationScope(user: AuthUser, stationColumn: Column): SQL | undefined {
  if (user.role === "SHO") {
    return user.policeStationId ? eq(stationColumn, user.policeStationId) : sql`false`
  }
  if (ZONE_SCOPED_ROLES.has(user.role) && user.zoneIds.length > 0) {
    const stationsInZones = db
      .select({ id: policeStations.id })
      .from(policeStations)
      .innerJoin(divisions, eq(policeStations.divisionId, divisions.id))
      .where(inArray(divisions.zoneId, user.zoneIds))
    return inArray(stationColumn, stationsInZones)
  }
  return undefined
}

// For /:id routes: out-of-scope records answer 404 so their existence is not revealed
export async function assertStationInScope(user: AuthUser, stationId: string | null): Promise<void> {
  const scope = stationScope(user, policeStations.id)
  if (!scope) return
  if (!stationId) throw new AppError(404, "NOT_FOUND", "Record not found")
  const [row] = await db
    .select({ id: policeStations.id })
    .from(policeStations)
    .where(and(eq(policeStations.id, stationId), scope))
    .limit(1)
  if (!row) throw new AppError(404, "NOT_FOUND", "Record not found")
}
