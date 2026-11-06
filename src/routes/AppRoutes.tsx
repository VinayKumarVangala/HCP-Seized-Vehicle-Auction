/**
 * SVAMS — Role-Based Routes with Guards
 * RBAC-001: All routes check user role before rendering.
 */

import { Navigate, useLocation } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import type { RoleCode } from "../api/types"

import { Spinner } from "../shared/ui/DataDisplay"

import { HOME_ROUTES } from "../nav"

/** Location state set when a signed-in user is redirected away from a page */

export interface AccessDeniedState {
  accessDenied: string
}

export type RoleGuard = RoleCode | RoleCode[]

interface RouteGuardProps {
  children: React.ReactNode

  roles: RoleGuard
}

export const RouteGuard = ({ children, roles }: RouteGuardProps) => {
  const { user, isAuthenticated, loading } = useAuth()

  const location = useLocation()

  const allowed = Array.isArray(roles) ? roles : [roles]

  if (loading) return <Spinner />

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  // Wrong role: stay signed in, go home and explain why (FRONTEND_DOC §14.3)

  if (!allowed.includes(user.role)) {
    const state: AccessDeniedState = { accessDenied: location.pathname }

    return <Navigate to={HOME_ROUTES[user.role]} replace state={state} />
  }

  return <>{children}</>
}

interface RequireAuthProps {
  children: React.ReactNode
}

export const RequireAuth = ({ children }: RequireAuthProps) => {
  const { isAuthenticated, loading } = useAuth()

  if (loading) return <Spinner />

  if (!isAuthenticated) return <Navigate to="/login" replace />

  return <>{children}</>
}

// Helper to check role from current route match (used by screens that self-guard)

export const useRequiredRole = (allowed: RoleGuard) => {
  const { user } = useAuth()

  const roles = Array.isArray(allowed) ? allowed : [allowed]

  return user ? roles.includes(user.role) : false
}
