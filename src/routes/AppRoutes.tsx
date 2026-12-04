/**
 * SVAMS — Route guards (v3)
 * Staff routes need a session; role guards send other roles to their own home.
 * The server enforces every permission again — these guards only steer the UI.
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

/** Location state carried to /login so the user returns to the page they wanted */
export interface LoginRedirectState {
  from: string
}

export const CHANGE_PASSWORD_ROUTE = "/account/password"

const FullPageSpinner = () => (
  <div className="flex min-h-screen items-center justify-center bg-police-light">
    <Spinner />
  </div>
)

export const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageSpinner />

  if (!isAuthenticated || !user) {
    const state: LoginRedirectState = {
      from: location.pathname + location.search,
    }
    return <Navigate to="/login" replace state={state} />
  }

  // A temporary password must be replaced before any other staff page opens
  if (user.mustChangePassword && location.pathname !== CHANGE_PASSWORD_ROUTE) {
    return <Navigate to={CHANGE_PASSWORD_ROUTE} replace />
  }

  return <>{children}</>
}

export const RouteGuard = ({
  children,
  roles,
}: {
  children: React.ReactNode
  roles: RoleCode[]
}) => {
  const { user } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace />

  if (!roles.includes(user.role)) {
    const state: AccessDeniedState = { accessDenied: location.pathname }
    return <Navigate to={HOME_ROUTES[user.role]} replace state={state} />
  }

  return <>{children}</>
}

/** True when the signed-in user has one of the given roles */
export const useRequiredRole = (allowed: RoleCode[]) => {
  const { user } = useAuth()
  return user ? allowed.includes(user.role) : false
}
