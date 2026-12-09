import { useCallback, useEffect, useRef, useState } from "react"
import { ApiError } from "./api"

export function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.message
  return e instanceof Error ? e.message : "Something went wrong"
}

/** Loading (R-008) and error (R-007) state for a read, with reload */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loadedAt, setLoadedAt] = useState<string | null>(null)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await fnRef.current())
      setLoadedAt(new Date().toISOString())
    } catch (e) {
      setError(errorText(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, loading, error, reload, loadedAt }
}

/** Saving state for an action: busy flag, form error and field errors */
export function useSave() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fields, setFields] = useState<Record<string, string[]>>({})

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true)
    setError(null)
    setFields({})
    try {
      return await fn()
    } catch (e) {
      setError(errorText(e))
      if (e instanceof ApiError) setFields(e.details)
      return undefined
    } finally {
      setBusy(false)
    }
  }, [])

  const field = (name: string) => fields[name]?.[0]

  return { busy, error, setError, run, field }
}
