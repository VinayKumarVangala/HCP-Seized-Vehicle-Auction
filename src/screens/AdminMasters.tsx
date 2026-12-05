/**
 * SVAMS — Super Admin masters and settings
 *  - Police Stations: the Range → Zone → Division → PS master (FEATv3 §2.4).
 *    Law & Order stations are seeded from the HCP reference page; Traffic
 *    stations are added here. `?edit=<stationId>` opens a record directly.
 *  - Workflow Settings: notice interval, claim period, payment and visit days.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react"

import { Link, useSearchParams } from "react-router-dom"

import { useOrg } from "../contexts/OrgContext"

import { useSourceFilter } from "../contexts/SourceFilterContext"

import { ApiError, errorMessage, staffApi } from "../api/service"

import type {
  StationInput,
  StationRecord,
  StationWing,
  SystemSetting,
} from "../api/types"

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
  Spinner,
  Table,
  type TableColumn,
} from "../shared/ui"

import { formatDateTime, WING_LABELS } from "../shared/format"

/* ------------------------------------------------------------------ */

/* Police stations                                                    */

/* ------------------------------------------------------------------ */

interface StationForm {
  stationCode: string

  name: string

  wing: StationWing

  divisionId: string

  address: string

  phone: string

  isActive: boolean
}

const emptyStation: StationForm = {
  stationCode: "",

  name: "",

  wing: "Traffic",

  divisionId: "",

  address: "",

  phone: "",

  isActive: true,
}

type StationErrors = Partial<Record<keyof StationForm | "form", string>>

const suggestCode = (name: string, wing: StationWing) => {
  const core = name

    .toUpperCase()

    .replace(/\b(TRAFFIC|POLICE|STATION|PS|T\.?P\.?S)\b/g, "")

    .replace(/[^A-Z0-9]/g, "")

  return core ? `${wing === "Traffic" ? "TPS" : "PS"}-${core}`.slice(0, 32) : ""
}

const StationFormModal = ({
  open,

  editing,

  onClose,

  onSaved,
}: {
  open: boolean

  editing: StationRecord | null

  onClose: () => void

  onSaved: (message: string) => void
}) => {
  const { divisions } = useOrg()

  const [form, setForm] = useState<StationForm>(emptyStation)

  const [codeTouched, setCodeTouched] = useState(false)

  const [errors, setErrors] = useState<StationErrors>({})

  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return

    setErrors({})

    setCodeTouched(Boolean(editing))

    setForm(
      editing
        ? {
            stationCode: editing.stationCode,

            name: editing.name,

            wing: editing.wing,

            divisionId: editing.divisionId ?? "",

            address: editing.address ?? "",

            phone: editing.phone ?? "",

            isActive: editing.isActive,
          }
        : emptyStation,
    )
  }, [open, editing])

  const set = <K extends keyof StationForm>(key: K, value: StationForm[K]) => {
    setForm((f) => {
      const next = { ...f, [key]: value }

      if (!codeTouched && (key === "name" || key === "wing"))
        next.stationCode = suggestCode(next.name, next.wing)

      return next
    })

    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const divisionOptions = useMemo(
    () =>
      [...divisions]

        .sort(
          (a, b) =>
            a.zoneName.localeCompare(b.zoneName) ||
            a.name.localeCompare(b.name),
        )

        .map((d) => ({ value: d.id, label: `${d.zoneName} — ${d.name}` })),

    [divisions],
  )

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()

    const found: StationErrors = {}

    if (!/^[A-Za-z0-9-]{3,32}$/.test(form.stationCode.trim()))
      found.stationCode = "Use 3–32 letters, digits or hyphens."

    if (form.name.trim().length < 2) found.name = "Enter the station name."

    if (!form.divisionId) found.divisionId = "Choose the zone and division."

    if (form.phone.trim() && !/^[0-9+\- ]{6,20}$/.test(form.phone.trim()))
      found.phone = "Enter a valid phone number."

    setErrors(found)

    if (Object.keys(found).length) return

    const input: StationInput = {
      stationCode: form.stationCode.trim().toUpperCase(),

      name: form.name.trim(),

      wing: form.wing,

      divisionId: form.divisionId,

      address: form.address.trim(),

      phone: form.phone.trim(),
    }

    setSaving(true)

    try {
      if (editing) {
        await staffApi.updateStation(editing.id, {
          ...input,

          isActive: form.isActive,
        })

        onSaved(`Saved ${input.name}.`)
      } else {
        await staffApi.createStation(input)

        onSaved(`Added ${input.name}.`)
      }
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) {
        const next: StationErrors = {}

        for (const key of Object.keys(err.details)) {
          next[((key in emptyStation ? key : "form") as keyof StationErrors)] =
            err.field(key)
        }

        setErrors({ ...next, form: next.form ?? err.message })
      } else setErrors({ form: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : "Add police station"}
    >
      <form onSubmit={submit} noValidate>
        {errors.form && (
          <Alert type="danger" className="mb-4">
            {errors.form}
          </Alert>
        )}
        {editing?.sourceName && editing.sourceName !== editing.name && (
          <Alert type="info" className="mb-4">
            Listed on the HCP reference page as &ldquo;{editing.sourceName}
            &rdquo;.
          </Alert>
        )}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Input
            id="s-name"
            label="Station name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            error={errors.name}
            placeholder="e.g. Abids Traffic PS"
            required
          />
          <Select
            id="s-wing"
            label="Wing"
            value={form.wing}
            options={[
              { value: "Traffic", label: "Traffic" },

              { value: "LawAndOrder", label: "Law & Order" },
            ]}
            onChange={(e) => set("wing", e.target.value as StationWing)}
            helper="Vehicles registered by this station take this source."
          />
          <Input
            id="s-code"
            label="Station code"
            value={form.stationCode}
            onChange={(e) => {
              setCodeTouched(true)

              set("stationCode", e.target.value.toUpperCase())
            }}
            error={errors.stationCode}
            helper="Unique short code used in imports"
            required
          />
          <Select
            id="s-division"
            label="Zone and division"
            value={form.divisionId}
            placeholder="Choose"
            options={divisionOptions}
            onChange={(e) => set("divisionId", e.target.value)}
            error={errors.divisionId}
            required
          />
          <Input
            id="s-phone"
            label="Phone"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            error={errors.phone}
          />
          <Input
            id="s-address"
            label="Address"
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
          />
        </div>
        {editing && (
          <Checkbox
            id="s-active"
            label="Active (inactive stations cannot be chosen for new accounts or vehicles)"
            checked={form.isActive}
            onChange={(e) => set("isActive", e.target.checked)}
          />
        )}
        <div className="flex justify-end gap-2 border-t border-police-border pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? "Save changes" : "Add station"}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export const AdminStations = () => {
  const {
    zones,

    divisions,

    loading: orgLoading,

    error: orgError,

    reload: reloadOrg,
  } = useOrg()

  const [params, setParams] = useSearchParams()

  const [rows, setRows] = useState<StationRecord[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const [notice, setNotice] = useState<string | null>(null)

  const [zoneId, setZoneId] = useState("")

  // Defaults to the header source switch; changing it here changes it there too

  const { source: wing, setSource: setWing } = useSourceFilter()

  const [search, setSearch] = useState("")

  const [showInactive, setShowInactive] = useState(false)

  const [formOpen, setFormOpen] = useState(false)

  const [editing, setEditing] = useState<StationRecord | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      setRows(await staffApi.listStations({ includeInactive: true }))
    } catch (err) {
      setError(errorMessage(err, "Could not load police stations."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const editId = params.get("edit")

  useEffect(() => {
    if (!editId) return

    staffApi

      .getStation(editId)

      .then((s) => {
        setEditing(s)

        setFormOpen(true)
      })

      .catch((err: unknown) => {
        setError(errorMessage(err, "That station could not be opened."))

        setParams({}, { replace: true })
      })
  }, [editId, setParams])

  const closeForm = () => {
    setFormOpen(false)

    setEditing(null)

    if (editId) setParams({}, { replace: true })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()

    return rows.filter(
      (s) =>
        (showInactive || s.isActive) &&
        (!zoneId || s.zoneId === zoneId) &&
        (!wing || s.wing === wing) &&
        (!q ||
          s.name.toLowerCase().includes(q) ||
          s.stationCode.toLowerCase().includes(q)),
    )
  }, [rows, zoneId, wing, search, showInactive])

  const counts = useMemo(() => {
    const active = rows.filter((s) => s.isActive)

    return {
      lawAndOrder: active.filter((s) => s.wing === "LawAndOrder").length,

      traffic: active.filter((s) => s.wing === "Traffic").length,
    }
  }, [rows])

  const columns: TableColumn<StationRecord>[] = [
    {
      key: "stationCode",

      label: "Code",

      sortable: true,

      render: (s) => <span className="font-mono text-xs">{s.stationCode}</span>,
    },

    { key: "name", label: "Station", sortable: true },

    {
      key: "wing",

      label: "Wing",

      render: (s) => (
        <Badge variant={s.wing === "Traffic" ? "warning" : "info"}>
          {WING_LABELS[s.wing]}
        </Badge>
      ),
    },

    { key: "zoneName", label: "Zone", sortable: true },

    { key: "divisionName", label: "Division", sortable: true },

    {
      key: "isActive",

      label: "Status",

      render: (s) => (
        <Badge variant={s.isActive ? "success" : "default"}>
          {s.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },

    {
      key: "actions",

      label: "",

      render: (s) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation()

            setParams({ edit: s.id })
          }}
        >
          Edit
        </Button>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Police stations"
        subtitle={`${counts.lawAndOrder} Law & Order · ${counts.traffic} Traffic · ${zones.length} zones · ${divisions.length} divisions`}
        actions={
          <Button
            onClick={() => {
              setEditing(null)

              setFormOpen(true)
            }}
            className="gap-1.5"
            disabled={orgLoading || Boolean(orgError)}
          >
            <Plus size={16} />
            Add station
          </Button>
        }
      />

      {orgError && (
        <Alert type="danger" className="mb-4">
          {orgError}{" "}
          <Button variant="ghost" size="sm" onClick={reloadOrg}>
            Retry
          </Button>
        </Alert>
      )}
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
      {!loading && counts.traffic === 0 && (
        <Alert type="info" className="mb-4">
          Traffic police stations are not listed on the HCP reference page, so
          none are pre-loaded. Add each one with
          <strong> Add station</strong> and wing <strong>Traffic</strong>, or
          import many at once from{" "}
          <Link to="/imports" className="font-medium underline">
            Bulk imports
          </Link>
          .
        </Alert>
      )}

      <Card padding="md" className="mb-4">
        <div className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            id="st-search"
            label="Search"
            placeholder="Name or code"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            id="st-zone"
            label="Zone"
            value={zoneId}
            options={[
              { value: "", label: "All zones" },

              ...zones.map((z) => ({ value: z.id, label: z.name })),
            ]}
            onChange={(e) => setZoneId(e.target.value)}
          />
          <Select
            id="st-wing"
            label="Wing"
            value={wing}
            options={[
              { value: "", label: "Both wings" },

              { value: "LawAndOrder", label: "Law & Order" },

              { value: "Traffic", label: "Traffic" },
            ]}
            onChange={(e) => setWing(e.target.value as StationWing | "")}
          />
          <div className="flex items-end">
            <Checkbox
              id="st-inactive"
              label="Show inactive"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
          </div>
        </div>
      </Card>

      <Table
        columns={columns}
        data={filtered}
        loading={loading}
        pageSize={25}
        emptyMessage="No station matches these filters."
        onRowClick={(s) => setParams({ edit: s.id })}
      />

      <StationFormModal
        open={formOpen}
        editing={editing}
        onClose={closeForm}
        onSaved={(m) => {
          closeForm()

          setNotice(m)

          load()

          reloadOrg()
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */

/* Workflow settings                                                  */

/* ------------------------------------------------------------------ */

const SETTING_META: Record<string, {
  label: string

  unit?: string

  options?: { value: string, label: string }[]
}> = {
  notice_interval_days: { label: "Days between notices", unit: "days" },

  notice_interval_basis: {
    label: "Count the notice interval from",

    options: [
      { value: "issue", label: "Date the notice was issued" },

      { value: "service", label: "Date the notice was served" },
    ],
  },

  claim_period_days: { label: "Claim period after proclamation", unit: "days" },

  payment_deadline_days: {
    label: "Buyer payment deadline after auction",

    unit: "days",
  },

  reclaim_visit_days: {
    label: "Days for a citizen to visit the station after a reclaim request",

    unit: "days",
  },

  claim_documents: {
    label: "Documents a claimant brings (public portal; separate with ;)",
  },

  public_helpline: {
    label: "Helpline number on the public portal (empty hides it)",
  },

  public_show_reserve: {
    label: "Show reserve prices in the public auction catalogue",

    options: [
      { value: "no", label: "No" },

      { value: "yes", label: "Yes" },
    ],
  },
}

const SettingRow = ({
  setting,

  onSaved,
}: {
  setting: SystemSetting

  onSaved: (s: SystemSetting) => void
}) => {
  const meta = SETTING_META[setting.key] ?? { label: setting.key }

  const [value, setValue] = useState(setting.value)

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const [saved, setSaved] = useState(false)

  useEffect(() => setValue(setting.value), [setting.value])

  const save = async (ev: FormEvent) => {
    ev.preventDefault()

    setSaving(true)

    setError(null)

    setSaved(false)

    try {
      const updated = await staffApi.updateSetting(setting.key, value.trim())

      onSaved(updated)

      setSaved(true)
    } catch (err) {
      setError(
        err instanceof ApiError
          ? (err.field("value") ?? err.message)
          : errorMessage(err),
      )
    } finally {
      setSaving(false)
    }
  }

  const dirty = value.trim() !== setting.value

  return (
    <form
      onSubmit={save}
      className="grid gap-2 border-b border-police-border py-4 last:border-0 md:grid-cols-[1fr_260px_auto] md:items-start"
    >
      <div>
        <p className="text-sm font-medium text-police-text">{meta.label}</p>
        <p className="text-xs text-police-muted">
          {setting.description ?? ""} · last changed{" "}
          {formatDateTime(setting.updatedAt)}
        </p>
      </div>
      {meta.options ? (
        <Select
          id={`set-${setting.key}`}
          value={value}
          options={meta.options}
          onChange={(e) => setValue(e.target.value)}
          error={error ?? undefined}
          className="mb-0!"
        />
      ) : (
        <Input
          id={`set-${setting.key}`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          error={error ?? undefined}
          helper={meta.unit}
          className="mb-0!"
        />
      )}
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" loading={saving} disabled={!dirty}>
          Save
        </Button>
        {saved && !dirty && (
          <span className="text-xs text-police-success">Saved</span>
        )}
      </div>
    </form>
  )
}

export const AdminSettings = () => {
  const [settings, setSettings] = useState<SystemSetting[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)

    setError(null)

    try {
      setSettings(await staffApi.settings())
    } catch (err) {
      setError(errorMessage(err, "Could not load settings."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Workflow settings"
        subtitle="Changes apply to new deadlines from now on and are recorded in the activity log."
      />
      {error && (
        <Alert type="danger" className="mb-4">
          {error}{" "}
          <Button variant="ghost" size="sm" onClick={load}>
            Retry
          </Button>
        </Alert>
      )}
      <Card padding="lg">
        {loading ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          settings.map((s) => (
            <SettingRow
              key={s.key}
              setting={s}
              onSaved={(u) =>
                setSettings((list) =>
                  list.map((x) => (x.key === u.key ? u : x)),
                )
              }
            />
          ))
        )}
      </Card>
    </div>
  )
}
