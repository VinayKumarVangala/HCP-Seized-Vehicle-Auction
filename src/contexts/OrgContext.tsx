/**
 * SVAMS — Organisation context
 * Loads the Range → Zone → Division hierarchy once per staff session and
 * offers name lookups for zone / division ids.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import type { OrgDivision, OrgRange, OrgZone } from "../api/types"

import { errorMessage, staffApi } from "../api/service"

import { useAuth } from "./AuthContext"

export type ZoneWithRange = OrgZone & { rangeName: string }
export type DivisionWithZone = OrgDivision & { zoneId: string, zoneName: string }

type OrgContextType = {
  tree: OrgRange[]

  zones: ZoneWithRange[]

  divisions: DivisionWithZone[]

  loading: boolean

  error: string | null

  reload: () => void

  zoneName: (id: string) => string

  /** "City-wide" for an empty list, otherwise the zone names */

  zoneScopeLabel: (zoneIds: string[]) => string
}

const OrgContext = createContext<OrgContextType | null>(null)

export const useOrg = (): OrgContextType => {
  const ctx = useContext(OrgContext)

  if (!ctx) throw new Error("useOrg must be used within an OrgProvider")

  return ctx
}

export const OrgProvider = ({ children }: { children: ReactNode }) => {
  const [tree, setTree] = useState<OrgRange[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [version, setVersion] = useState(0)

  const { user } = useAuth()

  // Nothing but the password change is allowed until a temporary password is replaced

  const blocked = !user || user.mustChangePassword

  useEffect(() => {
    if (blocked) return

    let cancelled = false

    setLoading(true)

    setError(null)

    staffApi

      .orgTree()

      .then((t) => {
        if (!cancelled) setTree(t)
      })

      .catch((err: unknown) => {
        if (!cancelled)
          setError(
            errorMessage(err, "Could not load the organisation hierarchy."),
          )
      })

      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [version, blocked])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  const value = useMemo<OrgContextType>(() => {
    const zones = tree.flatMap((r) =>
      r.zones.map((z) => ({ ...z, rangeName: r.name })),
    )

    const divisions = zones.flatMap((z) =>
      z.divisions.map((d) => ({ ...d, zoneId: z.id, zoneName: z.name })),
    )

    const names = new Map(zones.map((z) => [z.id, z.name]))

    const zoneName = (id: string) => names.get(id) ?? "Unknown zone"

    return {
      tree,

      zones,

      divisions,

      loading,

      error,

      reload,

      zoneName,

      zoneScopeLabel: (ids) =>
        ids.length === 0 ? "City-wide" : ids.map(zoneName).join(", "),
    }
  }, [tree, loading, error, reload])

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>
}
