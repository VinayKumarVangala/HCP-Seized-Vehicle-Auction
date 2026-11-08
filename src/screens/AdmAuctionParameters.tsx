import { useCallback, useEffect, useState } from "react"
import { apiService } from "../api/service"
import type { SystemConfig } from "../api/types"
import { Alert, Button, Card, PageHeader, Spinner } from "../shared/ui"
import { SlidersIcon } from "../shared/ui"

type DraftConfig = { [K in keyof SystemConfig]: string }

function toDraft(c: SystemConfig): DraftConfig {
  return {
    autoExtendMinutes: String(c.autoExtendMinutes),
    autoExtendWindowMinutes: String(c.autoExtendWindowMinutes),
    maxExtensions: String(c.maxExtensions),
    emdRefundWindowDays: String(c.emdRefundWindowDays),
    salePaymentDeadlineDays: String(c.salePaymentDeadlineDays),
    claimPeriodDays: String(c.claimPeriodDays),
    defaultBidIncrement: String(c.defaultBidIncrement),
    bidRateLimitMs: String(c.bidRateLimitMs),
  }
}

function fromDraft(d: DraftConfig): SystemConfig {
  return {
    autoExtendMinutes: Number(d.autoExtendMinutes),
    autoExtendWindowMinutes: Number(d.autoExtendWindowMinutes),
    maxExtensions: Number(d.maxExtensions),
    emdRefundWindowDays: Number(d.emdRefundWindowDays),
    salePaymentDeadlineDays: Number(d.salePaymentDeadlineDays),
    claimPeriodDays: Number(d.claimPeriodDays),
    defaultBidIncrement: Number(d.defaultBidIncrement),
    bidRateLimitMs: Number(d.bidRateLimitMs),
  }
}

type ParamGroup = {
  title: string
  description: string
  fields: {
    key: keyof SystemConfig
    label: string
    hint: string
    min: number
    max?: number
    unit?: string
  }[]
}

const PARAM_GROUPS: ParamGroup[] = [
  {
    title: "Anti-Sniping Rules",
    description: "Prevent last-second bids from winning unfairly",
    fields: [
      {
        key: "autoExtendMinutes",
        label: "Extension Duration (minutes)",
        hint: "How many minutes to extend the lot when a bid lands in the sniping window",
        min: 1,
        max: 30,
        unit: "min",
      },
      {
        key: "autoExtendWindowMinutes",
        label: "Sniping Window (minutes)",
        hint: "Bids placed within this many minutes of close trigger an extension",
        min: 1,
        max: 30,
        unit: "min",
      },
      {
        key: "maxExtensions",
        label: "Max Extensions per Lot",
        hint: "Hard ceiling on how many times a single lot can be extended",
        min: 0,
        max: 20,
      },
    ],
  },
  {
    title: "Bidding Controls",
    description: "Minimum increment and rate limiting per bidder",
    fields: [
      {
        key: "defaultBidIncrement",
        label: "Default Bid Increment (₹)",
        hint: "Minimum amount each bid must exceed the current highest bid",
        min: 100,
        unit: "₹",
      },
      {
        key: "bidRateLimitMs",
        label: "Bid Rate Limit (ms)",
        hint: "Minimum milliseconds between bids from the same bidder to prevent flooding",
        min: 500,
        max: 30000,
        unit: "ms",
      },
    ],
  },
  {
    title: "Financial Deadlines",
    description: "Post-auction payment and refund windows",
    fields: [
      {
        key: "salePaymentDeadlineDays",
        label: "Sale Payment Deadline (days)",
        hint: "Days the winning bidder has to complete payment after sale confirmation",
        min: 1,
        max: 30,
        unit: "days",
      },
      {
        key: "emdRefundWindowDays",
        label: "EMD Refund Window (days)",
        hint: "Days within which EMD refunds must be processed for unsuccessful bidders",
        min: 1,
        max: 30,
        unit: "days",
      },
    ],
  },
  {
    title: "Legal Claim Period",
    description: "Pre-auction compliance window for vehicle owners",
    fields: [
      {
        key: "claimPeriodDays",
        label: "Claim Period (days)",
        hint: "Number of days after seizure notification that owners can claim their vehicle (Rule 448-A)",
        min: 30,
        max: 365,
        unit: "days",
      },
    ],
  },
]

export const AdmAuctionParameters = () => {
  const [config, setConfig] = useState<SystemConfig | null>(null)
  const [draft, setDraft] = useState<DraftConfig | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [dirty, setDirty] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiService.getSystemConfig()
      setConfig(res)
      setDraft(toDraft(res))
      setDirty(false)
    } catch {
      setError("Failed to load system configuration.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleChange = (key: keyof SystemConfig, value: string) => {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
    setDirty(true)
    setSuccess("")
  }

  const validate = (): string => {
    if (!draft) return "No config loaded."
    for (const group of PARAM_GROUPS) {
      for (const field of group.fields) {
        const n = Number(draft[field.key])
        if (isNaN(n) || n < field.min)
          return `${field.label} must be at least ${field.min}.`
        if (field.max !== undefined && n > field.max)
          return `${field.label} must be at most ${field.max}.`
      }
    }
    if (
      Number(draft.autoExtendWindowMinutes) >=
      Number(draft.autoExtendMinutes) * 10
    ) {
      // sanity only — not a hard constraint
    }
    return ""
  }

  const handleSave = async () => {
    if (!draft) return
    const validErr = validate()
    if (validErr) {
      setError(validErr)
      return
    }
    setSaving(true)
    setError("")
    setSuccess("")
    try {
      await apiService.updateSystemConfig(fromDraft(draft))
      setSuccess("Configuration saved successfully.")
      setDirty(false)
      load()
    } catch {
      setError("Failed to save configuration.")
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => {
    if (config) {
      setDraft(toDraft(config))
      setDirty(false)
      setError("")
      setSuccess("")
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auction Parameters"
        subtitle="System-wide configurable rules governing auction behaviour"
        actions={
          <div className="flex gap-2">
            {dirty && (
              <Button variant="ghost" onClick={handleReset}>
                Reset
              </Button>
            )}
            <Button
              variant="primary"
              loading={saving}
              onClick={handleSave}
              disabled={!dirty}
            >
              Save Changes
            </Button>
          </div>
        }
      />

      {error && <Alert type="danger">{error}</Alert>}
      {success && <Alert type="success">{success}</Alert>}

      {loading || !draft ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-6">
          {PARAM_GROUPS.map((group) => (
            <Card key={group.title} padding="lg">
              <div className="flex items-start gap-3 mb-5">
                <div className="p-2 rounded-lg bg-police-green/10 shrink-0">
                  <SlidersIcon size={18} className="text-police-green" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">
                    {group.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {group.description}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.fields.map((field) => (
                  <div key={field.key}>
                    <label
                      className="block text-xs font-medium text-slate-600 mb-1"
                      htmlFor={`param-${field.key}`}
                    >
                      {field.label}
                      {field.unit && (
                        <span className="ml-1 text-slate-400 font-normal">
                          ({field.unit})
                        </span>
                      )}
                    </label>
                    <input
                      id={`param-${field.key}`}
                      type="number"
                      min={field.min}
                      max={field.max}
                      value={draft[field.key]}
                      onChange={(e) => handleChange(field.key, e.target.value)}
                      className="police-input w-full"
                    />
                    <p className="text-xs text-slate-400 mt-1">{field.hint}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}

          {/* Summary preview */}
          <Card padding="md" className="bg-slate-50 border-dashed">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
              Current Configuration Summary
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {([
                {
                  label: "Claim Period",
                  value: `${draft.claimPeriodDays} days`,
                },
                {
                  label: "Payment Deadline",
                  value: `${draft.salePaymentDeadlineDays} days`,
                },
                {
                  label: "EMD Refund Window",
                  value: `${draft.emdRefundWindowDays} days`,
                },
                {
                  label: "Bid Increment",
                  value: `₹${Number(draft.defaultBidIncrement).toLocaleString("en-IN")}`,
                },
                {
                  label: "Anti-Snipe Window",
                  value: `${draft.autoExtendWindowMinutes} min`,
                },
                {
                  label: "Extension Duration",
                  value: `${draft.autoExtendMinutes} min`,
                },
                { label: "Max Extensions", value: draft.maxExtensions },
                { label: "Rate Limit", value: `${draft.bidRateLimitMs} ms` },
              ] as const).map(({ label, value }) => (
                <div
                  key={label}
                  className="text-center p-2 bg-white rounded-lg border border-slate-100"
                >
                  <p className="text-lg font-bold text-slate-800">{value}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          </Card>

          <div className="flex justify-end gap-2 pt-2">
            {dirty && (
              <Button variant="ghost" onClick={handleReset}>
                Discard Changes
              </Button>
            )}
            <Button
              variant="primary"
              loading={saving}
              onClick={handleSave}
              disabled={!dirty}
            >
              Save Changes
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
