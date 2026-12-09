/**
 * SVAMS — Source filter (docs/FEATv3.md §7.7)
 * Header switch between Law & Order and Traffic police stations. Lists that
 * show station-sourced records apply it by default. Saved per user on this
 * device. Not shown to an SHO, whose scope is a single station.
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
import type { StationWing } from "../api/types"
import { useAuth } from "./AuthContext"

export type SourceFilter = StationWing | ""

type SourceFilterContextType = {
  source: SourceFilter
  setSource: (source: SourceFilter) => void
  /** False for roles limited to one station */
  available: boolean
}

const SourceFilterContext = createContext<SourceFilterContextType | null>(null)

export const useSourceFilter = (): SourceFilterContextType => {
  const ctx = useContext(SourceFilterContext)
  if (!ctx)
    throw new Error(
      "useSourceFilter must be used within a SourceFilterProvider",
    )
  return ctx
}

const keyFor = (userId: string) => `svams.source.${userId}`

const read = (userId: string | undefined): SourceFilter => {
  if (!userId) return ""
  try {
    const v = localStorage.getItem(keyFor(userId))
    return v === "LawAndOrder" || v === "Traffic" ? v : ""
  } catch {
    return ""
  }
}

export const SourceFilterProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth()
  const userId = user?.id
  const available = Boolean(user && user.role !== "SHO")
  const [source, setSourceState] = useState<SourceFilter>(() => read(userId))

  // A different account on the same browser gets its own saved choice
  useEffect(() => {
    setSourceState(read(userId))
  }, [userId])

  const setSource = useCallback(
    (next: SourceFilter) => {
      setSourceState(next)
      if (!userId) return
      try {
        if (next) localStorage.setItem(keyFor(userId), next)
        else localStorage.removeItem(keyFor(userId))
      } catch {
        // storage unavailable — choice lasts for this tab only
      }
    },
    [userId],
  )

  const value = useMemo(
    () => ({ source: available ? source : "", setSource, available }),
    [source, setSource, available],
  )

  return (
    <SourceFilterContext.Provider value={value}>
      {children}
    </SourceFilterContext.Provider>
  )
}
