/**
 * SVAMS — Authentication Context (v3)
 * Real server sessions only: JWT from POST /auth/login, profile re-validated
 * with GET /auth/me on load. Permissions follow docs/FEATv3.md §4.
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
import type {
  AuthSession,
  LoginCredentials,
  RoleCode,
  User,
} from "../api/types"
import {
  ApiError,
  PASSWORD_CHANGE_EVENT,
  SESSION_EXPIRED_EVENT,
  staffApi,
} from "../api/service"
import { can as roleCan, type Permission } from "../api/permissions"

const TOKEN_KEY = "svams_token"
const USER_KEY = "svams_user"
const EXPIRES_KEY = "svams_expires"
/** One-shot message shown on the login page (e.g. after a session expires) */
export const LOGIN_NOTICE_KEY = "svams_login_notice"

type AuthContextType = {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  loading: boolean
  login: (creds: LoginCredentials) => Promise<User>
  logout: () => Promise<void>
  /** Store a session returned by the server (login, password change) */
  applySession: (session: AuthSession) => void
  refreshUser: () => Promise<void>
  can: (permission: Permission) => boolean
  hasPermission: (role: RoleCode, permission: Permission) => boolean
}

const AuthContext = createContext<AuthContextType | null>(null)

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider")
  return ctx
}

const readStored = (): { token: string, user: User } | null => {
  try {
    const token = localStorage.getItem(TOKEN_KEY)
    const user = localStorage.getItem(USER_KEY)
    const expires = localStorage.getItem(EXPIRES_KEY)
    if (!token || !user || !expires) return null
    if (Date.now() >= new Date(expires).getTime()) return null
    return { token, user: JSON.parse(user) as User }
  } catch {
    return null
  }
}

const clearStored = () => {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(EXPIRES_KEY)
    // v2 leftovers
    localStorage.removeItem("svams_csrf")
  } catch {
    // storage unavailable — nothing to clear
  }
}

const setNotice = (message: string) => {
  try {
    sessionStorage.setItem(LOGIN_NOTICE_KEY, message)
  } catch {
    // storage unavailable — the login page simply shows no notice
  }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [stored] = useState(readStored)
  const [user, setUser] = useState<User | null>(stored?.user ?? null)
  const [token, setToken] = useState<string | null>(stored?.token ?? null)
  const [loading, setLoading] = useState(Boolean(stored))

  const clearSession = useCallback(() => {
    clearStored()
    setUser(null)
    setToken(null)
  }, [])

  const applySession = useCallback((session: AuthSession) => {
    try {
      localStorage.setItem(TOKEN_KEY, session.token)
      localStorage.setItem(USER_KEY, JSON.stringify(session.user))
      localStorage.setItem(EXPIRES_KEY, session.expiresAt)
    } catch {
      // storage unavailable — session lasts for this tab only
    }
    setToken(session.token)
    setUser(session.user)
  }, [])

  const refreshUser = useCallback(async () => {
    const me = await staffApi.me()
    setUser(me)
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(me))
    } catch {
      // storage unavailable
    }
  }, [])

  // Re-validate a stored session: role, scope or status may have changed server-side
  useEffect(() => {
    if (!stored) {
      clearStored()
      return
    }
    let cancelled = false
    refreshUser()
      .catch((err: unknown) => {
        if (!cancelled && err instanceof ApiError && err.status === 401)
          clearSession()
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [stored, refreshUser, clearSession])

  // Any 401 on an authenticated call ends the session
  useEffect(() => {
    const onExpired = () => {
      setNotice("Your session has ended. Please sign in again.")
      clearSession()
    }
    const onPasswordChange = () => {
      setUser((u) => (u ? { ...u, mustChangePassword: true } : u))
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    window.addEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange)
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
      window.removeEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange)
    }
  }, [clearSession])

  // Drop the session when the token's expiry passes while the tab is open
  useEffect(() => {
    if (!token) return
    let expires = 0
    try {
      expires = new Date(localStorage.getItem(EXPIRES_KEY) ?? "").getTime()
    } catch {
      return
    }
    if (!Number.isFinite(expires)) return
    const timer = window.setTimeout(
      () => {
        setNotice("Your session has ended. Please sign in again.")
        clearSession()
      },
      Math.max(0, expires - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [token, clearSession])

  const login = useCallback(
    async (creds: LoginCredentials) => {
      const session = await staffApi.login(creds)
      applySession(session)
      return session.user
    },
    [applySession],
  )

  const logout = useCallback(async () => {
    try {
      await staffApi.logout()
    } catch {
      // the session is cleared locally either way
    }
    clearSession()
  }, [clearSession])

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      loading,
      login,
      logout,
      applySession,
      refreshUser,
      can: (permission) => (user ? roleCan(user.role, permission) : false),
      hasPermission: (role, permission) => roleCan(role, permission),
    }),
    [user, token, loading, login, logout, applySession, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthContext
