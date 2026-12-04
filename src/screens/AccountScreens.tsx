/**
 * SVAMS — My account and Change password (all staff roles)
 * The password screen is also the forced first-login step (mustChangePassword).
 */

import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "../contexts/AuthContext"
import { useOrg } from "../contexts/OrgContext"
import { ROLE_LABELS, HOME_ROUTES } from "../nav"
import { ApiError, staffApi } from "../api/service"
import { ZONE_SCOPED_ROLES } from "../api/permissions"
import { Alert, Button, Card, Input, PageHeader } from "../shared/ui"
import { formatDateTime, WING_LABELS } from "../shared/format"
import { CHANGE_PASSWORD_ROUTE } from "../routes/AppRoutes"

const PASSWORD_RULE = "At least 10 characters, including a letter and a digit."

export const passwordProblem = (pw: string): string | null => {
  if (pw.length < 10 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw))
    return PASSWORD_RULE
  if (pw.length > 128) return "At most 128 characters."
  return null
}

const Row = ({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) => (
  <div className="grid grid-cols-1 gap-1 border-b border-police-border py-3 last:border-0 sm:grid-cols-3">
    <dt className="text-sm text-police-muted">{label}</dt>
    <dd className="text-sm font-medium text-police-text sm:col-span-2">
      {children}
    </dd>
  </div>
)

export const AccountScreen = () => {
  const { user } = useAuth()
  const { zoneScopeLabel } = useOrg()
  if (!user) return null

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="My account"
        subtitle="Your profile is managed by the Super Admin."
      />
      <Card padding="lg">
        <dl>
          <Row label="Name">{user.name}</Row>
          <Row label="Employee ID">{user.employeeId}</Row>
          <Row label="Role">{ROLE_LABELS[user.role]}</Row>
          {user.role === "SHO" && (
            <Row label="Police station">
              {user.policeStationName ?? "—"}
              {user.stationWing ? ` (${WING_LABELS[user.stationWing]})` : ""}
              {user.stationZoneName ? ` · ${user.stationZoneName}` : ""}
            </Row>
          )}
          {ZONE_SCOPED_ROLES.includes(user.role) && (
            <Row label="Zones">{zoneScopeLabel(user.zoneIds)}</Row>
          )}
          <Row label="Email">{user.email}</Row>
          <Row label="Phone">{user.phone}</Row>
          <Row label="Last sign-in">{formatDateTime(user.lastLoginAt)}</Row>
        </dl>
        <div className="mt-4">
          <Link
            to={CHANGE_PASSWORD_ROUTE}
            className="text-sm font-medium text-police-green hover:underline"
          >
            Change password
          </Link>
        </div>
      </Card>
    </div>
  )
}

export const ChangePasswordScreen = () => {
  const { user, applySession } = useAuth()
  const navigate = useNavigate()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [errors, setErrors] = useState<{
    current?: string
    next?: string
    confirm?: string
    form?: string
  }>({})
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  if (!user) return null
  const forced = user.mustChangePassword

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found: typeof errors = {}
    if (!current) found.current = "Enter your current password."
    const problem = passwordProblem(next)
    if (problem) found.next = problem
    else if (next === current)
      found.next = "Choose a password different from the current one."
    if (next !== confirm) found.confirm = "The two new passwords do not match."
    setErrors(found)
    if (Object.keys(found).length) return

    setSaving(true)
    try {
      const session = await staffApi.changePassword(current, next)
      applySession(session)
      setDone(true)
      setCurrent("")
      setNext("")
      setConfirm("")
      if (forced) navigate(HOME_ROUTES[session.user.role], { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.code === "WRONG_PASSWORD")
        setErrors({ current: err.message })
      else if (
        err instanceof ApiError &&
        (err.code === "WEAK_PASSWORD" || err.code === "SAME_PASSWORD")
      )
        setErrors({ next: err.message })
      else
        setErrors({
          form:
            err instanceof Error
              ? err.message
              : "Could not change the password.",
        })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader
        title={forced ? "Set your own password" : "Change password"}
        subtitle={
          forced
            ? "You signed in with a temporary password. Choose a new one to continue."
            : "Other devices signed in to your account will be signed out."
        }
      />
      <Card padding="lg">
        {done && !forced && (
          <Alert type="success" className="mb-4">
            Password changed. Other sessions have been signed out.
          </Alert>
        )}
        {errors.form && (
          <Alert type="danger" className="mb-4">
            {errors.form}
          </Alert>
        )}
        <form onSubmit={submit} noValidate>
          <Input
            id="pw-current"
            type="password"
            label={forced ? "Temporary password" : "Current password"}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            error={errors.current}
            required
          />
          <Input
            id="pw-new"
            type="password"
            label="New password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            error={errors.next}
            helper={PASSWORD_RULE}
            required
          />
          <Input
            id="pw-confirm"
            type="password"
            label="Confirm new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={errors.confirm}
            required
          />
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              {forced ? "Save and continue" : "Change password"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
