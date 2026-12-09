/**
 * Session for SVAMS Field: token and user in SecureStore, app lock with the phone's
 * biometric or screen lock, auto-lock after a short time in the background (FEAT_MOBILE §6).
 * The server still checks every request; `can()` only hides what a user cannot do.
 */
import * as LocalAuthentication from "expo-local-authentication"
import * as SecureStore from "expo-secure-store"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { AppState } from "react-native"
import { can as roleCan, type Permission } from "@shared/permissions"
import type { RoleCode, User } from "@shared/types"
import { api, ApiError, initApi, setToken, setUnauthorizedHandler } from "./api"

const USER_KEY = "svams_user"
const EXPIRES_KEY = "svams_expires"
/** Lock after this long in the background */
const LOCK_AFTER_MS = 2 * 60 * 1000

/** Roles that may use the field app (FEAT_MOBILE §2). Super Admin manages from the web. */
export const FIELD_ROLES: readonly RoleCode[] = [
  "SHO",
  "RTOInspector",
  "AuctionIncharge",
  "PoliceAdmin",
  "AuctionAdmin",
]

export const ROLE_LABEL: Record<RoleCode, string> = {
  SuperAdmin: "Super Admin",
  SHO: "SHO",
  PoliceAdmin: "Police Admin (UV Cell)",
  RTOInspector: "Auction Inspector",
  AuctionIncharge: "Auction Incharge",
  AuctionAdmin: "Auction Admin",
}

type Phase = "booting" | "signedOut" | "locked" | "ready"

interface AuthState {
  phase: Phase
  user: User | null
  expiresAt: string | null
  /** Session expired or revoked while the app was open; the officer signs in again */
  expired: boolean
  signIn: (employeeId: string, password: string) => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
  signOut: () => Promise<void>
  unlock: () => Promise<boolean>
  can: (p: Permission) => boolean
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>("booting")
  const [user, setUser] = useState<User | null>(null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const backgroundAt = useRef<number | null>(null)

  const clear = useCallback(async () => {
    await setToken("")
    await SecureStore.deleteItemAsync(USER_KEY)
    await SecureStore.deleteItemAsync(EXPIRES_KEY)
    setUser(null)
    setExpiresAt(null)
    setPhase("signedOut")
  }, [])

  // Start-up: restore a saved session, then require unlock
  useEffect(() => {
    let alive = true
    void (async () => {
      const { token } = await initApi()
      const saved = await SecureStore.getItemAsync(USER_KEY)
      const exp = await SecureStore.getItemAsync(EXPIRES_KEY)
      if (!alive) return
      if (!token || !saved || !exp || new Date(exp).getTime() <= Date.now()) {
        await clear()
        return
      }
      setUser(JSON.parse(saved) as User)
      setExpiresAt(exp)
      setPhase("locked")
    })()
    return () => {
      alive = false
    }
  }, [clear])

  // A 401 from any call ends the session (token expired, password reset or account revoked)
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setExpired(true)
      void clear()
    })
    return () => setUnauthorizedHandler(null)
  }, [clear])

  // Auto-lock after time in the background
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") backgroundAt.current = Date.now()
      if (s === "active" && backgroundAt.current !== null) {
        const away = Date.now() - backgroundAt.current
        backgroundAt.current = null
        setPhase((p) => (p === "ready" && away > LOCK_AFTER_MS ? "locked" : p))
      }
    })
    return () => sub.remove()
  }, [])

  const saveSession = useCallback(async (token: string, u: User, exp: string) => {
    await setToken(token)
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(u))
    await SecureStore.setItemAsync(EXPIRES_KEY, exp)
    setUser(u)
    setExpiresAt(exp)
  }, [])

  const signIn = useCallback(
    async (employeeId: string, password: string) => {
      const s = await api.login(employeeId.trim().toUpperCase(), password)
      if (!FIELD_ROLES.includes(s.user.role)) {
        await setToken(s.token)
        await api.logout().catch(() => undefined)
        await setToken("")
        throw new ApiError(
          403,
          "ROLE_NOT_IN_FIELD_APP",
          `${ROLE_LABEL[s.user.role]} accounts work on the web app, not SVAMS Field.`,
        )
      }
      await saveSession(s.token, s.user, s.expiresAt)
      setExpired(false)
      setPhase("ready")
    },
    [saveSession],
  )

  const changePassword = useCallback(
    async (current: string, next: string) => {
      const s = await api.changePassword(current, next)
      await saveSession(s.token, s.user, s.expiresAt)
    },
    [saveSession],
  )

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined)
    await clear()
  }, [clear])

  const unlock = useCallback(async () => {
    const hasHardware = await LocalAuthentication.hasHardwareAsync()
    const level = await LocalAuthentication.getEnrolledLevelAsync()
    if (!hasHardware || level === LocalAuthentication.SecurityLevel.NONE) {
      // No screen lock on the phone: allowed for the pilot, shown as a warning on Settings
      setPhase("ready")
      return true
    }
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock SVAMS Field",
      cancelLabel: "Cancel",
      disableDeviceFallback: false,
    })
    if (r.success) setPhase("ready")
    return r.success
  }, [])

  const can = useCallback((p: Permission) => (user ? roleCan(user.role, p) : false), [user])

  const value = useMemo<AuthState>(
    () => ({ phase, user, expiresAt, expired, signIn, changePassword, signOut, unlock, can }),
    [phase, user, expiresAt, expired, signIn, changePassword, signOut, unlock, can],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
  return ctx
}
