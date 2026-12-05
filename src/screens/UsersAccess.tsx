/**
 * SVAMS — Users and Access (Super Admin: all roles; Auction Admin: own staff)
 * Create, edit role and scope, reset password, unlock, deactivate.
 * Every change is logged server-side; role / scope / status changes sign the
 * user out everywhere. `?edit=<userId>` opens a record directly (FEATv3 D3).
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react"

import { useSearchParams } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { useOrg } from "../contexts/OrgContext"

import { ApiError, errorMessage, staffApi } from "../api/service"

import { MANAGEABLE_ROLES, ZONE_SCOPED_ROLES } from "../api/permissions"

import type {
  ManagedUser,
  RoleCode,
  StationRecord,
  User,
  UserInput,
  UserStatus,
} from "../api/types"

import { ROLE_LABELS, ROLE_SHORT_LABELS } from "../nav"

import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Modal,
  PageHeader,
  Plus,
  Select,
  Table,
  type TableColumn,
} from "../shared/ui"

import { formatDateTime, WING_LABELS } from "../shared/format"

const PAGE_SIZE = 50

const STATUS_LABEL: Record<UserStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  suspended: "Suspended",
}

const isLocked = (u: { lockedUntil: string | null }) =>
  Boolean(u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now())

/* ------------------------------------------------------------------ */

/* Form                                                               */

/* ------------------------------------------------------------------ */

interface FormState {
  employeeId: string

  name: string

  role: RoleCode | ""

  email: string

  phone: string

  policeStationId: string

  zoneIds: string[]

  status: UserStatus
}

const emptyForm: FormState = {
  employeeId: "",

  name: "",

  role: "",

  email: "",

  phone: "",

  policeStationId: "",

  zoneIds: [],

  status: "active",
}

type FieldErrors = Partial<Record<keyof FormState | "form", string>>

const UserFormModal = ({
  open,

  editing,

  roles,

  stations,

  onClose,

  onSaved,

  /** Existing record when editing; null when creating */
}: {
  open: boolean

  editing: User | null

  roles: readonly RoleCode[]

  stations: StationRecord[]

  onClose: () => void

  onSaved: (
    message: string,
    temporaryPassword?: { employeeId: string, password: string },
  ) => void
}) => {
  const { user: me } = useAuth()

  const { zones } = useOrg()

  const [form, setForm] = useState<FormState>(emptyForm)

  const [errors, setErrors] = useState<FieldErrors>({})

  const [saving, setSaving] = useState(false)

  const [busyAction, setBusyAction] = useState<"reset" | "unlock" | null>(null)

  useEffect(() => {
    if (!open) return

    setErrors({})

    if (editing) {
      setForm({
        employeeId: editing.employeeId,

        name: editing.name,

        role: editing.role,

        email: editing.email,

        phone: editing.phone,

        policeStationId: editing.policeStationId ?? "",

        zoneIds: editing.zoneIds,

        status: editing.status,
      })
    } else {
      setForm({ ...emptyForm, role: roles.length === 1 ? roles[0]! : "" })
    }
  }, [open, editing, roles])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))

    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const isSelf = editing?.id === me?.id

  const stationOptions = useMemo(
    () =>
      stations

        .filter((s) => s.isActive || s.id === form.policeStationId)

        .map((s) => ({
          value: s.id,

          label: `${s.name} — ${s.zoneName ?? "No zone"} (${WING_LABELS[s.wing]})`,
        })),

    [stations, form.policeStationId],
  )

  const validate = (): FieldErrors => {
    const e: FieldErrors = {}

    if (!editing && !/^[A-Za-z0-9-]{3,32}$/.test(form.employeeId.trim()))
      e.employeeId = "Use 3–32 letters, digits or hyphens."

    if (form.name.trim().length < 2) e.name = "Enter the full name."

    if (!form.role) e.role = "Choose a role."

    if (!/^[0-9+\- ]{6,20}$/.test(form.phone.trim()))
      e.phone = "Enter a valid phone number."

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    )
      e.email = "Enter a valid email."

    if (form.role === "SHO" && !form.policeStationId)
      e.policeStationId = "An SHO must be linked to a police station."

    return e
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()

    const found = validate()

    setErrors(found)

    if (Object.keys(found).length || !form.role) return

    const role = form.role

    const input: UserInput = {
      name: form.name.trim(),

      role,

      email: form.email.trim(),

      phone: form.phone.trim(),

      policeStationId: role === "SHO" ? form.policeStationId : null,

      zoneIds: ZONE_SCOPED_ROLES.includes(role) ? form.zoneIds : [],
    }

    setSaving(true)

    try {
      if (editing) {
        await staffApi.updateUser(editing.id, { ...input, status: form.status })

        onSaved(`Saved ${editing.employeeId}.`)
      } else {
        const res = await staffApi.createUser({
          ...input,
          employeeId: form.employeeId.trim().toUpperCase(),
        })

        onSaved(`Created ${res.user.employeeId}.`, {
          employeeId: res.user.employeeId,

          password: res.temporaryPassword,
        })
      }
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) {
        const next: FieldErrors = {}

        for (const key of Object.keys(err.details)) {
          next[((key in emptyForm ? key : "form") as keyof FieldErrors)] =
            err.field(key)
        }

        setErrors({ ...next, form: next.form ?? err.message })
      } else {
        setErrors({ form: errorMessage(err) })
      }
    } finally {
      setSaving(false)
    }
  }

  const resetPassword = async () => {
    if (!editing) return

    setBusyAction("reset")

    try {
      const res = await staffApi.resetUserPassword(editing.id)

      onSaved(
        `Password reset for ${editing.employeeId}. Their other sessions were signed out.`,
        {
          employeeId: editing.employeeId,

          password: res.temporaryPassword,
        },
      )
    } catch (err) {
      setErrors({ form: errorMessage(err) })
    } finally {
      setBusyAction(null)
    }
  }

  const unlock = async () => {
    if (!editing) return

    setBusyAction("unlock")

    try {
      await staffApi.unlockUser(editing.id)

      onSaved(`Unlocked ${editing.employeeId}.`)
    } catch (err) {
      setErrors({ form: errorMessage(err) })
    } finally {
      setBusyAction(null)
    }
  }

  const toggleZone = (id: string, checked: boolean) =>
    set(
      "zoneIds",
      checked ? [...form.zoneIds, id] : form.zoneIds.filter((z) => z !== id),
    )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.employeeId}` : "Create account"}
    >
      <form onSubmit={submit} noValidate>
        {errors.form && (
          <Alert type="danger" className="mb-4">
            {errors.form}
          </Alert>
        )}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Input
            id="u-emp"
            label="Employee ID"
            value={form.employeeId}
            onChange={(e) => set("employeeId", e.target.value.toUpperCase())}
            error={errors.employeeId}
            disabled={Boolean(editing)}
            helper={
              editing
                ? "Cannot be changed"
                : "Used to sign in, e.g. SHO-CHARMINAR"
            }
            required
          />
          <Input
            id="u-name"
            label="Name or post"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            error={errors.name}
            required
          />
          <Select
            id="u-role"
            label="Role"
            value={form.role}
            placeholder="Choose a role"
            options={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
            onChange={(e) => set("role", e.target.value as RoleCode)}
            error={errors.role}
            disabled={isSelf}
            helper={isSelf ? "You cannot change your own role" : undefined}
            required
          />
          {editing && (
            <Select
              id="u-status"
              label="Status"
              value={form.status}
              options={(Object.keys(STATUS_LABEL) as UserStatus[]).map((s) => ({
                value: s,
                label: STATUS_LABEL[s],
              }))}
              onChange={(e) => set("status", e.target.value as UserStatus)}
              disabled={isSelf}
              helper={
                form.status !== "active" ? "The user cannot sign in" : undefined
              }
            />
          )}
          <Input
            id="u-phone"
            label="Phone"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            error={errors.phone}
            required
          />
          <Input
            id="u-email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            error={errors.email}
            helper={editing ? undefined : "Optional"}
          />
        </div>

        {form.role === "SHO" && (
          <Select
            id="u-station"
            label="Police station"
            value={form.policeStationId}
            placeholder="Choose the station"
            options={stationOptions}
            onChange={(e) => set("policeStationId", e.target.value)}
            error={errors.policeStationId}
            helper="The SHO sees only this station's vehicles."
            required
          />
        )}

        {form.role && ZONE_SCOPED_ROLES.includes(form.role) && (
          <fieldset className="mb-4">
            <legend className="mb-1 text-sm font-medium text-police-text">
              Zones
            </legend>
            <p className="mb-2 text-xs text-police-muted">
              Leave all unticked for a city-wide account.
            </p>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {zones.map((z) => (
                <Checkbox
                  key={z.id}
                  id={`zone-${z.id}`}
                  label={`${z.name} (${z.rangeName})`}
                  checked={form.zoneIds.includes(z.id)}
                  onChange={(e) => toggleZone(z.id, e.target.checked)}
                  className="mb-1"
                />
              ))}
            </div>
            {errors.zoneIds && (
              <p className="text-xs text-police-danger">{errors.zoneIds}</p>
            )}
          </fieldset>
        )}

        <div className="mt-2 flex flex-col-reverse gap-2 border-t border-police-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {editing && !isSelf && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={resetPassword}
                loading={busyAction === "reset"}
              >
                Reset password
              </Button>
            )}
            {editing && isLocked(editing) && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={unlock}
                loading={busyAction === "unlock"}
              >
                Unlock
              </Button>
            )}
          </div>
          <div className="flex gap-2 sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save changes" : "Create account"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

const TemporaryPasswordModal = ({
  value,

  onClose,
}: {
  value: { employeeId: string, password: string } | null

  onClose: () => void
}) => {
  const [copied, setCopied] = useState(false)

  useEffect(() => setCopied(false), [value])

  if (!value) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value.password)

      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Temporary password">
      <Alert type="warning" className="mb-4">
        This password is shown only once. Give it to the officer in person or
        over a trusted channel. They must change it at first sign-in.
      </Alert>
      <p className="text-sm text-police-muted">Employee ID</p>
      <p className="mb-3 font-mono text-lg font-semibold">{value.employeeId}</p>
      <p className="text-sm text-police-muted">Temporary password</p>
      <p className="mb-4 select-all rounded-md border border-police-border bg-slate-50 px-3 py-2 font-mono text-lg tracking-wider">
        {value.password}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button type="button" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */

/* Screen                                                             */

/* ------------------------------------------------------------------ */

export const UsersAccess = () => {
  const { user } = useAuth()

  const { zoneScopeLabel } = useOrg()

  const [params, setParams] = useSearchParams()

  const roles = useMemo(
    () => (user ? (MANAGEABLE_ROLES[user.role] ?? []) : []),
    [user],
  )

  const [rows, setRows] = useState<ManagedUser[]>([])

  const [total, setTotal] = useState(0)

  const [page, setPage] = useState(1)

  const [role, setRole] = useState<RoleCode | "">("")

  const [status, setStatus] = useState<UserStatus | "">("")

  const [search, setSearch] = useState("")

  const [query, setQuery] = useState("")

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)

  const [stations, setStations] = useState<StationRecord[]>([])

  const [formOpen, setFormOpen] = useState(false)

  const [editing, setEditing] = useState<User | null>(null)

  const [tempPassword, setTempPassword] = useState<{
    employeeId: string
    password: string
  } | null>(null)

  // Debounce the search box

  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(search.trim())

      setPage(1)
    }, 300)

    return () => window.clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      const res = await staffApi.listUsers({
        ...(role && { role }),

        ...(status && { status }),

        ...(query && { q: query }),

        page,

        limit: PAGE_SIZE,
      })

      setRows(res.data)

      setTotal(res.total)
    } catch (err) {
      setError(errorMessage(err, "Could not load accounts."))
    } finally {
      setLoading(false)
    }
  }, [role, status, query, page])

  useEffect(() => {
    load()
  }, [load])

  // Stations are only needed when SHO accounts can be managed

  useEffect(() => {
    if (!roles.includes("SHO")) return

    staffApi

      .listStations()

      .then(setStations)

      .catch((err: unknown) =>
        setError(errorMessage(err, "Could not load police stations.")),
      )
  }, [roles])

  // Deep link: ?edit=<id>

  const editId = params.get("edit")

  useEffect(() => {
    if (!editId) return

    staffApi

      .getUser(editId)

      .then((u) => {
        setEditing(u)

        setFormOpen(true)
      })

      .catch((err: unknown) => {
        setError(errorMessage(err, "That account could not be opened."))

        setParams({}, { replace: true })
      })
  }, [editId, setParams])

  const openEdit = (id: string) => setParams({ edit: id })

  const openCreate = () => {
    setEditing(null)

    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)

    setEditing(null)

    if (editId) setParams({}, { replace: true })
  }

  const onSaved = (
    message: string,
    temp?: { employeeId: string, password: string },
  ) => {
    closeForm()

    setNotice(message)

    if (temp) setTempPassword(temp)

    load()
  }

  const scopeOf = (u: ManagedUser): string => {
    if (u.role === "SHO") return u.policeStationName ?? "No station"

    if (ZONE_SCOPED_ROLES.includes(u.role)) return zoneScopeLabel(u.zoneIds)

    return "City-wide"
  }

  const columns: TableColumn<ManagedUser>[] = [
    {
      key: "employeeId",

      label: "Employee ID",

      render: (u) => (
        <span className="font-mono text-xs font-semibold">{u.employeeId}</span>
      ),
    },

    { key: "name", label: "Name" },

    { key: "role", label: "Role", render: (u) => ROLE_SHORT_LABELS[u.role] },

    {
      key: "scope",
      label: "Scope",
      render: (u) => <span className="text-xs">{scopeOf(u)}</span>,
    },

    {
      key: "status",

      label: "Status",

      render: (u) => (
        <span className="flex flex-wrap gap-1">
          <Badge variant={u.status === "active" ? "success" : "danger"}>
            {STATUS_LABEL[u.status]}
          </Badge>
          {isLocked(u) && <Badge variant="warning">Locked</Badge>}
          {u.mustChangePassword && <Badge variant="info">Temp password</Badge>}
        </span>
      ),
    },

    {
      key: "lastLoginAt",
      label: "Last sign-in",
      render: (u) => (
        <span className="text-xs">{formatDateTime(u.lastLoginAt)}</span>
      ),
    },

    {
      key: "actions",

      label: "",

      render: (u) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()

            openEdit(u.id)
          }}
        >
          Edit
        </Button>
      ),
    },
  ]

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <PageHeader
        title={
          user?.role === "AuctionAdmin" ? "Staff accounts" : "Users and access"
        }
        subtitle={
          user?.role === "AuctionAdmin"
            ? "Auction Incharge and Auction Inspector accounts"
            : "Accounts, roles, station and zone scope"
        }
        actions={
          <Button onClick={openCreate} className="gap-1.5">
            <Plus size={16} />
            Create account
          </Button>
        }
      />

      {notice && (
        <Alert type="success" className="mb-4">
          <div className="flex items-center justify-between gap-3">
            <span>{notice}</span>
            <Button variant="ghost" size="sm" onClick={() => setNotice(null)}>
              Dismiss
            </Button>
          </div>
        </Alert>
      )}
      {error && (
        <Alert type="danger" className="mb-4">
          {error}{" "}
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </Alert>
      )}

      <Card padding="md" className="mb-4">
        <div className="grid gap-x-4 sm:grid-cols-3">
          <Input
            id="f-search"
            label="Search"
            placeholder="Name, employee ID or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            id="f-role"
            label="Role"
            value={role}
            options={[
              { value: "", label: "All roles" },
              ...roles.map((r) => ({ value: r, label: ROLE_SHORT_LABELS[r] })),
            ]}
            onChange={(e) => {
              setRole(e.target.value as RoleCode | "")

              setPage(1)
            }}
          />
          <Select
            id="f-status"
            label="Status"
            value={status}
            options={[
              { value: "", label: "Any status" },

              ...(Object.keys(STATUS_LABEL) as UserStatus[]).map((s) => ({
                value: s,
                label: STATUS_LABEL[s],
              })),
            ]}
            onChange={(e) => {
              setStatus(e.target.value as UserStatus | "")

              setPage(1)
            }}
          />
        </div>
      </Card>

      <Table
        columns={columns}
        data={rows}
        loading={loading}
        emptyMessage={
          query || role || status
            ? "No account matches these filters."
            : "No accounts yet. Create the first one."
        }
        onRowClick={(u) => openEdit(u.id)}
      />

      {total > PAGE_SIZE && (
        <div className="mt-3 flex items-center justify-between text-sm text-police-muted">
          <span>
            {total} accounts · page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <UserFormModal
        open={formOpen}
        editing={editing}
        roles={roles}
        stations={stations}
        onClose={closeForm}
        onSaved={onSaved}
      />
      <TemporaryPasswordModal
        value={tempPassword}
        onClose={() => setTempPassword(null)}
      />
    </div>
  )
}
