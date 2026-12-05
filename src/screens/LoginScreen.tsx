/**
 * SVAMS — Login Screen
 * Split-screen layout: dark police branding (left) + login form (right).
 */

import { useState } from "react"

import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"

import { LOGIN_NOTICE_KEY, useAuth } from "../contexts/AuthContext"

import { Button, ChevronLeft } from "../shared/ui"

import { HOME_ROUTES } from "../nav"

import { ApiError } from "../api/service"

import type { LoginRedirectState } from "../routes/AppRoutes"

import { ChevronRight } from "lucide-react"

const LIFECYCLE_STEPS = ["Register", "Notices", "Proclaim", "RTO", "Auction"]

const takeNotice = (): string => {
  try {
    const notice = sessionStorage.getItem(LOGIN_NOTICE_KEY) ?? ""

    sessionStorage.removeItem(LOGIN_NOTICE_KEY)

    return notice
  } catch {
    return ""
  }
}

/** Only same-app paths are followed after login (no open redirects) */

const safeReturnPath = (from: string | undefined): string | null =>
  from && from.startsWith("/") && !from.startsWith("//") && from !== "/login"
    ? from
    : null

export const LoginScreen = () => {
  const [employeeId, setEmployeeId] = useState("")

  const [password, setPassword] = useState("")

  const [error, setError] = useState("")

  const [loading, setLoading] = useState(false)

  const [notice] = useState(takeNotice)

  const { login, isAuthenticated, user, loading: authLoading } = useAuth()

  const navigate = useNavigate()

  const location = useLocation()

  const returnTo = safeReturnPath(
    (location.state as LoginRedirectState | null)?.from,
  )

  if (!authLoading && isAuthenticated && user) {
    return <Navigate to={returnTo ?? HOME_ROUTES[user.role]} replace />
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    setError("")

    if (!employeeId.trim() || !password) {
      setError("Please enter your Employee ID and password.")

      return
    }

    setLoading(true)

    try {
      const signedIn = await login({ employeeId: employeeId.trim(), password })

      navigate(returnTo ?? HOME_ROUTES[signedIn.role], { replace: true })
    } catch (err) {
      setPassword("")

      if (err instanceof ApiError && (err.status === 429 || err.status === 0))
        setError(err.message)
      else setError("Invalid Employee ID or password.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Left panel: dark police branding */}
      <div className="hidden lg:flex lg:w-[55%] flex-col items-center justify-center bg-police-green relative overflow-hidden px-14">
        {/* Subtle diagonal stripe texture */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg,#fff 0,#fff 1px,transparent 0,transparent 50%)",

            backgroundSize: "20px 20px",
          }}
        />

        {/* Logos */}
        <div className="flex items-center gap-5 mb-10 relative z-10">
          <img
            src="/assets/logos/ts-logo.jpeg"
            alt="Government of Telangana"
            className="h-16 w-auto drop-shadow-sm"
          />
          <div className="w-px h-12 bg-white/25" />
          <img
            src="/assets/logos/hyd-city-police.png"
            alt="Hyderabad City Police"
            className="h-16 w-auto drop-shadow-sm"
          />
        </div>

        {/* Title block */}
        <div className="text-center mb-10 relative z-10">
          <h1 className="text-4xl font-black text-white tracking-tight mb-2">
            SVAMS
          </h1>
          <p className="text-white/80 text-lg font-medium">
            Seized Vehicle Auction Management System
          </p>
          <p className="text-white/50 text-sm mt-1 tracking-wide">
            Telangana Police · Hyderabad City
          </p>
        </div>

        {/* Lifecycle pipeline */}
        <div className="relative z-10 w-full max-w-xs">
          <p className="text-white/40 text-[10px] font-bold uppercase tracking-widest mb-4 text-center">
            Complete Lifecycle Management
          </p>
          <div className="flex items-center justify-between">
            {LIFECYCLE_STEPS.map((step, i) => (
              <div key={step} className="flex items-center">
                <div className="flex flex-col items-center gap-1">
                  <div className="w-8 h-8 rounded-full border-2 border-white/30 bg-white/10 flex items-center justify-center">
                    <span className="text-white text-[11px] font-bold">
                      {i + 1}
                    </span>
                  </div>
                  <span className="text-white/60 text-[9px] font-semibold uppercase tracking-wide">
                    {step}
                  </span>
                </div>
                {i < LIFECYCLE_STEPS.length - 1 && (
                  <ChevronRight
                    size={14}
                    className="text-white/25 mx-0.5 mb-4"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-5 left-0 right-0 text-center z-10">
          <p className="text-white/30 text-[11px]">
            Government of Telangana · Hyderabad City Police Commissionerate
          </p>
        </div>
      </div>

      {/* Right panel: login form */}
      <div className="flex-1 flex flex-col items-center justify-center bg-slate-50 px-6 py-10 overflow-y-auto">
        {/* Mobile logos */}
        <div className="flex items-center gap-3 mb-8 lg:hidden">
          <img
            src="/assets/logos/ts-logo.jpeg"
            alt="Government of Telangana"
            className="h-10 w-auto"
          />
          <img
            src="/assets/logos/hyd-city-police.png"
            alt="Hyderabad City Police"
            className="h-10 w-auto"
          />
        </div>

        <div className="w-full max-w-sm">
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-1 text-sm font-medium text-police-green hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green rounded"
          >
            <ChevronLeft size={16} />
            Back to public portal
          </Link>

          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900">Sign In</h2>
            <p className="text-sm text-slate-500 mt-1">
              Staff only. Enter your Employee ID and password to continue.
            </p>
          </div>

          {notice && (
            <div
              className="mb-5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm"
              role="status"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="employeeId"
                className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5"
              >
                Employee ID
              </label>
              <input
                id="employeeId"
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                placeholder="e.g. SHO-CHARMINAR"
                maxLength={64}
                autoCapitalize="characters"
                spellCheck={false}
                autoComplete="username"
                className="police-input w-full font-mono"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                maxLength={128}
                autoComplete="current-password"
                className="police-input w-full"
              />
            </div>

            {error && (
              <div
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm"
                role="alert"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={loading}
            >
              Sign In to SVAMS
            </Button>
          </form>

          <p className="text-sm text-slate-500 text-center mt-8">
            Citizen looking for a vehicle?{" "}
            <Link
              to="/vehicles"
              className="font-medium text-police-green hover:underline"
            >
              Visit the public portal
            </Link>
          </p>
          <p className="text-xs text-slate-400 text-center mt-3">
            © Hyderabad City Police · SVAMS · Authorised use only. Sign-ins are
            logged.
          </p>
        </div>
      </div>
    </div>
  )
}
