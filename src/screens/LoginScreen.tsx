/**
 * SVAMS — Login Screen
 * Split-screen layout: dark police branding (left) + login form (right).
 * Full-width demo environment banner at the very top.
 */

import { useState } from "react"

import { useNavigate } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { Button } from "../shared/ui"

import type { RoleCode } from "../api/types"

import { HOME_ROUTES } from "../nav"

import { ChevronRight } from "lucide-react"

const DEMO_CREDS: Record<RoleCode, { employeeId: string; name: string }> = {
  PS: { employeeId: "TS-PS-0312", name: "Ravi Kumar (PS Officer)" },
  SHO: { employeeId: "TS-SHO-0087", name: "Suresh Reddy (SHO)" },
  Legal: { employeeId: "TS-LEG-0024", name: "Anita Rao (Legal Officer)" },
  AuctionCell: {
    employeeId: "TS-AUC-0011",
    name: "Karthik Naidu (Auction Cell)",
  },
  Finance: {
    employeeId: "TS-FIN-0033",
    name: "Lakshmi Devi (Finance Officer)",
  },
  Admin: { employeeId: "TS-ADM-0001", name: "Srinivas IPS (Admin)" },
  Bidder: { employeeId: "TS-BID-0247", name: "Mohammed Ismail (Bidder)" },
}

const LIFECYCLE_STEPS = ["Seizure", "Notices", "Legal", "Auction", "Payment"]

export const LoginScreen = () => {
  const [role, setRole] = useState<RoleCode>("PS")

  const [password, setPassword] = useState("")

  const [error, setError] = useState("")

  const [loading, setLoading] = useState(false)

  const { login } = useAuth()

  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    setError("")

    setLoading(true)

    try {
      await login({ employeeId: DEMO_CREDS[role].employeeId, password, role })

      navigate(HOME_ROUTES[role], { replace: true })
    } catch {
      setError(
        "Invalid credentials. Try any password with a valid role in mock mode.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Demo environment banner */}
      <div className="shrink-0 bg-amber-500 text-white text-center text-xs font-semibold py-1.5 tracking-wide z-50">
        ⚠&nbsp; DEMO ENVIRONMENT — All data is simulated. No real records are
        modified.
      </div>

      <div className="flex flex-1 overflow-hidden">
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
            <div className="mb-7">
              <h2 className="text-2xl font-bold text-slate-900">Sign In</h2>
              <p className="text-sm text-slate-500 mt-1">
                Select your role and enter credentials to continue.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">
                  Role / User Account
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as RoleCode)}
                  className="police-input w-full"
                >
                  {Object.entries(DEMO_CREDS).map(([key, val]) => (
                    <option key={key} value={key}>
                      {val.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Employee ID:{" "}
                  <span className="font-mono font-medium text-slate-600">
                    {DEMO_CREDS[role].employeeId}
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="police-input w-full"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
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

            <div className="mt-5 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-xs font-semibold text-amber-800">
                Demo Mode Active
              </p>
              <p className="text-xs text-amber-700 mt-0.5">
                Any password works. Select a role above to sign in as that
                officer.
              </p>
            </div>

            <p className="text-xs text-slate-400 text-center mt-6">
              © Telangana Police · SVAMS v2 · Secure Government Portal
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
