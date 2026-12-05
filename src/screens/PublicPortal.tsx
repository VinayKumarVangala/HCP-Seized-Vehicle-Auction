/**
 * SVAMS — Public citizen portal (docs/FEATv3.md §6, §11 v3.6)
 * Home, unclaimed vehicles with search-to-reveal, the vehicle page with share links,
 * the auction catalogue, the reclaim request (CAPTCHA + one-time code), Track, and
 * How to claim. Telugu / English. Only the public API is used; it returns whitelisted
 * fields, masks registration numbers and never returns owner or case details.
 */

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react"

import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"

import { ApiError, publicApi } from "../api/service"

import type {
  PublicAuction,
  PublicCaptcha,
  PublicMeta,
  PublicOtp,
  PublicReclaimResult,
  PublicStation,
  PublicTrackResult,
  PublicVehicleCard,
  PublicVehicleDetail,
  PublicVehicleList,
  ReclaimRelationship,
} from "../api/types"

import {
  Alert,
  Badge,
  Button,
  Card,
  Car,
  CheckCircle,
  Checkbox,
  ClockIcon,
  FileText,
  Gavel,
  Input,
  MapPinIcon,
  PhoneIcon,
  RefreshCwIcon,
  Search,
  Select,
  ShieldCheck,
  Spinner,
  Textarea,
} from "../shared/ui"

import { formatDate } from "../shared/format"

import { isTKey, useT, type TKey } from "../components/PublicI18n"

/* ------------------------------------------------------------------ */

/* Helpers                                                            */

/* ------------------------------------------------------------------ */

const Section = ({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) => (
  <section className={`mx-auto max-w-6xl px-4 ${className ?? ""}`}>
    {children}
  </section>
)

const PageTitle = ({ title, intro }: { title: string, intro?: string }) => (
  <>
    <h1 className="text-2xl font-bold text-police-text">{title}</h1>
    {intro && <p className="mt-2 max-w-3xl text-police-muted">{intro}</p>}
  </>
)

const messageOf = (
  e: unknown,
  fallback = "Something went wrong. Please try again.",
) => (e instanceof Error && e.message ? e.message : fallback)

/** Field messages from a 400 response; the form-level message otherwise */

const errorsOf = (e: unknown): {
  form: string
  fields: Record<string, string>
} => {
  const fields: Record<string, string> = {}

  if (e instanceof ApiError)
    for (const [k, v] of Object.entries(e.details)) if (v[0]) fields[k] = v[0]

  return { form: messageOf(e), fields }
}

function usePublicLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<ApiError | Error | null>(null)

  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false

    setLoading(true)

    setError(null)

    load()

      .then((d) => !cancelled && setData(d))

      .catch(
        (e: unknown) =>
          !cancelled && setError(e instanceof Error ? e : new Error(String(e))),
      )

      .finally(() => !cancelled && setLoading(false))

    return () => {
      cancelled = true
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  return {
    data,
    loading,
    error,
    reload: useCallback(() => setTick((n) => n + 1), []),
  }
}

/** Settings shown to citizens (documents, helpline, visit days) */

export const usePublicMeta = () =>
  usePublicLoad<PublicMeta>(() => publicApi.meta(), [])

const Loading = () => {
  const { t } = useT()

  return (
    <div
      className="flex items-center justify-center gap-2 py-12 text-sm text-police-muted"
      role="status"
    >
      <Spinner size="sm" />
      {t("common.loading")}
    </div>
  )
}

const LoadError = ({
  error,
  onRetry,
}: {
  error: Error
  onRetry: () => void
}) => {
  const { t } = useT()

  return (
    <Alert type="danger" className="my-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{error.message}</span>
        <Button size="sm" variant="ghost" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      </div>
    </Alert>
  )
}

const vehicleTitle = (v: { make: string, model: string | null, color: string }) =>
  [v.make, v.model].filter(Boolean).join(" ") + ` · ${v.color}`

const typeLabel = (t: (k: TKey) => string, code: string) => {
  const key = `vt.${code}`

  return isTKey(key) ? t(key) : code
}

const sourceLabel = (t: (k: TKey) => string, code: string) => {
  const key = `source.${code}`

  return isTKey(key) ? t(key) : code
}

const inr = (v: string | null) =>
  v === null
    ? ""
    : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`

/** Photos carry a visible mark; the server never sends chassis or odometer photos */

const Photo = ({
  id,
  alt,
  className,
}: {
  id: string | null
  alt: string
  className?: string
}) => {
  const { t } = useT()

  if (!id)
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 text-police-muted ${className ?? ""}`}
      >
        <span className="flex flex-col items-center gap-1 text-xs">
          <Car size={28} />
          {t("list.noPhoto")}
        </span>
      </div>
    )

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className ?? ""}`}>
      <img
        src={publicApi.photoUrl(id)}
        alt={alt}
        loading="lazy"
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        className="h-full w-full select-none object-cover"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-end justify-end bg-[repeating-linear-gradient(-30deg,transparent_0_70px,rgba(255,255,255,0.10)_70px_72px)] p-2"
      >
        <span className="rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-white">
          {t("vehicle.watermark")}
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */

/* Home                                                               */

/* ------------------------------------------------------------------ */

const STEPS: Array<[TKey, TKey]> = [
  ["step1.title", "step1.body"],

  ["step2.title", "step2.body"],

  ["step3.title", "step3.body"],

  ["step4.title", "step4.body"],
]

const SearchBox = ({
  initial = "",
  onSearch,
  dark,
}: {
  initial?: string
  onSearch: (q: string) => void
  dark?: boolean
}) => {
  const { t } = useT()

  const [query, setQuery] = useState(initial)

  useEffect(() => setQuery(initial), [initial])

  const submit = (e: FormEvent) => {
    e.preventDefault()

    onSearch(
      query
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, ""),
    )
  }

  return (
    <form
      onSubmit={submit}
      className="flex max-w-xl flex-col gap-2 sm:flex-row sm:items-start"
      role="search"
    >
      <div className="flex-1">
        <Input
          id="public-search"
          label={t("home.searchLabel")}
          value={query}
          onChange={(e) => setQuery(e.target.value.slice(0, 20))}
          placeholder={t("home.searchPlaceholder")}
          className={`mb-0! ${
            dark ? "[&_label]:sr-only text-police-text" : ""
          }`}
        />
      </div>
      <Button
        type="submit"
        variant={dark ? "accent" : "primary"}
        className={`gap-2 ${dark ? "" : "sm:mt-6"}`}
      >
        <Search size={16} />
        {t("common.search")}
      </Button>
    </form>
  )
}

export const PublicHome = () => {
  const { t } = useT()

  const navigate = useNavigate()

  const cards: Array<{
    to: string
    icon: ReactNode
    title: TKey
    body: TKey
    tone: string
  }> = [
    {
      to: "/vehicles",
      icon: <Car size={24} />,
      title: "home.find",
      body: "home.findBody",
      tone: "bg-police-green/10 text-police-green",
    },

    {
      to: "/auctions",
      icon: <Gavel size={24} />,
      title: "home.auctions",
      body: "home.auctionsBody",
      tone: "bg-police-gold/15 text-police-gold",
    },

    {
      to: "/track",
      icon: <ClockIcon size={24} />,
      title: "home.track",
      body: "home.trackBody",
      tone: "bg-sky-100 text-sky-700",
    },
  ]

  return (
    <>
      <div className="bg-police-green text-white">
        <Section className="py-10 sm:py-14">
          <h1 className="text-2xl font-bold sm:text-3xl">{t("home.title")}</h1>
          <p className="mt-2 mb-6 max-w-2xl text-white/85">{t("home.intro")}</p>
          <p className="mb-1 text-sm text-white/85">{t("home.searchLabel")}</p>
          <SearchBox
            dark
            onSearch={(q) =>
              navigate(q ? `/vehicles?q=${encodeURIComponent(q)}` : "/vehicles")
            }
          />
        </Section>
      </div>

      <Section className="grid gap-4 py-8 sm:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.to}
            to={c.to}
            className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
          >
            <Card
              padding="lg"
              className="h-full transition-shadow group-hover:shadow-md"
            >
              <div className="flex items-start gap-4">
                <span className={`rounded-full p-3 ${c.tone}`}>{c.icon}</span>
                <div>
                  <h2 className="text-lg font-semibold text-police-text">
                    {t(c.title)}
                  </h2>
                  <p className="mt-1 text-sm text-police-muted">{t(c.body)}</p>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </Section>

      <Section className="pb-10">
        <h2 className="mb-4 text-lg font-semibold text-police-text">
          {t("home.steps")}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, body], i) => (
            <li key={title}>
              <Card padding="md" className="h-full">
                <span className="mb-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-police-green text-sm font-bold text-white">
                  {i + 1}
                </span>
                <h3 className="font-semibold text-police-text">{t(title)}</h3>
                <p className="mt-1 text-sm text-police-muted">{t(body)}</p>
              </Card>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm">
          <Link
            to="/how-to-claim"
            className="font-medium text-police-green hover:underline"
          >
            {t("home.guide")}
          </Link>
        </p>
      </Section>
    </>
  )
}

/* ------------------------------------------------------------------ */

/* Unclaimed vehicles                                                 */

/* ------------------------------------------------------------------ */

const VehicleCard = ({ v }: { v: PublicVehicleCard }) => {
  const { t } = useT()

  return (
    <Link
      to={`/vehicles/${encodeURIComponent(v.publicRef)}`}
      className="group block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
    >
      <Card
        padding="none"
        className="h-full overflow-hidden transition-shadow group-hover:shadow-md"
      >
        <Photo
          id={v.photoId}
          alt={vehicleTitle(v)}
          className="aspect-[4/3] w-full"
        />
        <div className="space-y-1 p-3 text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-police-text">{vehicleTitle(v)}</p>
            {v.revealed && <Badge variant="success">✓</Badge>}
          </div>
          <p className="font-mono text-police-text">
            {v.plate ?? t("field.noPlate")}
          </p>
          {v.chassisLast5 && (
            <p className="text-xs text-police-muted">
              {t("field.chassis5")}:{" "}
              <span className="font-mono">{v.chassisLast5}</span>
            </p>
          )}
          <p className="text-xs text-police-muted">
            {typeLabel(t, v.vehicleType)}
            {v.year ? ` · ${v.year}` : ""}
          </p>
          <p className="flex items-center gap-1 text-xs text-police-muted">
            <MapPinIcon size={12} />
            {v.stationName}
          </p>
          {v.claimDeadline && (
            <p className="text-xs font-medium text-police-warning">
              {t("field.claimBy")}: {formatDate(v.claimDeadline)}
            </p>
          )}
        </div>
      </Card>
    </Link>
  )
}

const Pager = ({
  page,
  totalPages,
  onPage,
}: {
  page: number
  totalPages: number
  onPage: (p: number) => void
}) => {
  const { t } = useT()

  if (totalPages <= 1) return null

  return (
    <div className="mt-6 flex items-center justify-between text-sm">
      <span className="text-police-muted">
        {t("common.page", { p: page, n: totalPages })}
      </span>
      <div className="flex gap-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          {t("common.previous")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          {t("common.next")}
        </Button>
      </div>
    </div>
  )
}

export const PublicVehicles = () => {
  const { t } = useT()

  const [params, setParams] = useSearchParams()

  const q = params.get("q") ?? ""

  const page = Number(params.get("page")) || 1

  const filters = {
    type: params.get("type") ?? "",

    stationId: params.get("stationId") ?? "",

    colour: params.get("colour") ?? "",

    make: params.get("make") ?? "",

    source: params.get("source") ?? "",
  }

  const meta = usePublicMeta()

  const list = usePublicLoad<PublicVehicleList>(
    () =>
      publicApi.vehicles({
        ...(q && { q }),

        ...(filters.type && { type: filters.type }),

        ...(filters.stationId && { stationId: filters.stationId }),

        ...(filters.colour && { colour: filters.colour }),

        ...(filters.make && { make: filters.make }),

        ...(filters.source && { source: filters.source }),

        page,
      }),

    [params.toString()],
  )

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)

    if (v) next.set(k, v)
    else next.delete(k)

    if (k !== "page") next.delete("page")

    setParams(next)
  }

  const f = meta.data?.filters

  const anyFilter = Object.values(filters).some(Boolean) || Boolean(q)

  const fieldError =
    list.error instanceof ApiError ? list.error.field("q") : undefined

  return (
    <Section className="py-8">
      <PageTitle title={t("list.title")} intro={t("list.intro")} />

      <Card padding="md" className="mt-6">
        <SearchBox initial={q} onSearch={(v) => set("q", v)} />
        <p className="mt-2 text-xs text-police-muted">{t("list.searchHint")}</p>
        {f && (
          <div className="mt-4 grid gap-x-3 sm:grid-cols-2 lg:grid-cols-5">
            <Select
              label={t("common.station")}
              value={filters.stationId}
              options={[
                { value: "", label: t("list.anyStation") },
                ...f.stations.map((s) => ({ value: s.id, label: s.name })),
              ]}
              onChange={(e) => set("stationId", e.target.value)}
            />
            <Select
              label={t("field.type")}
              value={filters.type}
              options={[
                { value: "", label: t("list.anyType") },
                ...f.vehicleTypes.map((v) => ({
                  value: v,
                  label: typeLabel(t, v),
                })),
              ]}
              onChange={(e) => set("type", e.target.value)}
            />
            <Select
              label={t("field.colour")}
              value={filters.colour}
              options={[
                { value: "", label: t("list.anyColour") },
                ...f.colours.map((v) => ({ value: v, label: v })),
              ]}
              onChange={(e) => set("colour", e.target.value)}
            />
            <Select
              label={t("field.make")}
              value={filters.make}
              options={[
                { value: "", label: t("list.anyMake") },
                ...f.makes.map((v) => ({ value: v, label: v })),
              ]}
              onChange={(e) => set("make", e.target.value)}
            />
            <Select
              label={t("field.source")}
              value={filters.source}
              options={[
                { value: "", label: t("list.anySource") },

                { value: "LawAndOrder", label: sourceLabel(t, "LawAndOrder") },

                { value: "Traffic", label: sourceLabel(t, "Traffic") },
              ]}
              onChange={(e) => set("source", e.target.value)}
            />
          </div>
        )}
        {anyFilter && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setParams(new URLSearchParams())}
          >
            {t("common.clear")}
          </Button>
        )}
      </Card>

      {list.loading ? (
        <Loading />
      ) : fieldError ? (
        <Alert type="warning" className="mt-6">
          {fieldError}
        </Alert>
      ) : list.error ? (
        <LoadError error={list.error} onRetry={list.reload} />
      ) : list.data && list.data.data.length === 0 ? (
        <Card padding="lg" className="mt-6 text-center">
          <p className="font-semibold text-police-text">
            {q ? t("list.noMatch", { q }) : t("list.empty")}
          </p>
          <p className="mx-auto mt-1 max-w-xl text-sm text-police-muted">
            {q ? t("list.noMatchBody") : t("list.emptyBody")}
          </p>
        </Card>
      ) : (
        list.data && (
          <>
            <p className="mt-6 mb-3 text-sm text-police-muted">
              {q ? t("list.matches", { q }) : ""}{" "}
              {t("list.count", { n: list.data.total })}
            </p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {list.data.data.map((v) => (
                <li key={v.publicRef}>
                  <VehicleCard v={v} />
                </li>
              ))}
            </ul>
            <Pager
              page={list.data.page}
              totalPages={list.data.totalPages}
              onPage={(p) => set("page", String(p))}
            />
          </>
        )
      )}
    </Section>
  )
}

/* ------------------------------------------------------------------ */

/* Vehicle page                                                       */

/* ------------------------------------------------------------------ */

const StationCard = ({ station }: { station: PublicStation | null }) => {
  const { t } = useT()

  if (!station) return null

  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold text-police-text">{station.name}</p>
      {station.address && (
        <p className="flex items-start gap-1 text-police-muted">
          <MapPinIcon size={14} className="mt-0.5 shrink-0" />
          {station.address}
        </p>
      )}
      {station.phone && (
        <p className="flex items-center gap-1 text-police-muted">
          <PhoneIcon size={14} />
          <a
            href={`tel:${station.phone.replace(/[^0-9+]/g, "")}`}
            className="text-police-green hover:underline"
          >
            {station.phone}
          </a>
        </p>
      )}
      <span className="sr-only">{t("common.station")}</span>
    </div>
  )
}

const ShareButtons = ({ v }: { v: PublicVehicleDetail }) => {
  const { t } = useT()

  const [copied, setCopied] = useState(false)

  const url = `${window.location.origin}/vehicles/${encodeURIComponent(v.publicRef)}`

  const text = t("vehicle.shareText", {
    what: `${vehicleTitle(v)} (${v.plate ?? v.publicRef})`,
  })

  const nativeShare = typeof navigator !== "undefined" && "share" in navigator

  const share = async () => {
    try {
      await navigator.share({ title: vehicleTitle(v), text, url })
    } catch {
      // The citizen closed the share sheet
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)

      setCopied(true)

      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {nativeShare && (
        <Button size="sm" variant="secondary" onClick={() => void share()}>
          {t("vehicle.share")}
        </Button>
      )}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="police-btn inline-flex items-center px-3 py-1.5 text-sm font-medium text-white bg-[#1f8f4e] hover:bg-[#187a42]"
      >
        {t("vehicle.whatsapp")}
      </a>
      <Button size="sm" variant="ghost" onClick={() => void copy()}>
        {copied ? t("vehicle.copied") : t("vehicle.copy")}
      </Button>
    </div>
  )
}

const NotListed = () => {
  const { t } = useT()

  return (
    <Card padding="lg" className="mt-6 text-center">
      <p className="font-semibold text-police-text">{t("vehicle.notFound")}</p>
      <p className="mx-auto mt-1 max-w-xl text-sm text-police-muted">
        {t("vehicle.notFoundBody")}
      </p>
      <p className="mt-4 text-sm">
        <Link
          to="/vehicles"
          className="font-medium text-police-green hover:underline"
        >
          {t("nav.vehicles")}
        </Link>
      </p>
    </Card>
  )
}

export const PublicVehicle = () => {
  const { t } = useT()

  const { publicRef = "" } = useParams()

  const {
    data: v,
    loading,
    error,
    reload,
  } = usePublicLoad<PublicVehicleDetail>(
    () => publicApi.vehicle(publicRef),
    [publicRef],
  )

  const [photo, setPhoto] = useState(0)

  useEffect(() => setPhoto(0), [publicRef])

  if (loading) return <Loading />

  if (error)
    return (
      <Section className="py-8">
        {error instanceof ApiError && error.status === 404 ? (
          <NotListed />
        ) : (
          <LoadError error={error} onRetry={reload} />
        )}
      </Section>
    )

  if (!v) return null

  const facts: Array<[string, string]> = [
    [t("field.ref"), v.publicRef],

    [t("field.plate"), v.plate ?? t("field.noPlate")],

    [
      t("field.type"),
      typeLabel(t, v.vehicleType) +
        (v.subCategory ? ` (${v.subCategory})` : ""),
    ],

    [t("field.make"), v.make],

    [t("field.model"), v.model ?? "—"],

    [t("field.colour"), v.color],

    [t("field.year"), v.year ? String(v.year) : "—"],

    [t("field.source"), sourceLabel(t, v.source)],
  ]

  return (
    <Section className="py-8">
      <Link
        to="/vehicles"
        className="text-sm text-police-green hover:underline"
      >
        ← {t("nav.vehicles")}
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-police-text">
            {vehicleTitle(v)}
          </h1>
          <p className="font-mono text-police-muted">
            {v.plate ?? t("field.noPlate")}
          </p>
        </div>
        <ShareButtons v={v} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          <Photo
            id={v.photoIds[photo] ?? null}
            alt={t("vehicle.photo", { n: photo + 1 })}
            className="aspect-[4/3] w-full rounded-lg"
          />
          {v.photoIds.length > 1 && (
            <div className="mt-2 flex gap-2">
              {v.photoIds.map((id, i) => (
                <Button
                  key={id}
                  variant={i === photo ? "primary" : "ghost"}
                  size="sm"
                  onClick={() => setPhoto(i)}
                  aria-label={t("vehicle.photo", { n: i + 1 })}
                >
                  {t("vehicle.photo", { n: i + 1 })}
                </Button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {v.proclamation?.claimDeadline && (
            <Alert type="warning">
              <p className="font-medium">
                {t("vehicle.claimOpen", {
                  d: formatDate(v.proclamation.claimDeadline),
                })}
              </p>
              {v.proclamation.orderNumber && (
                <p className="text-xs">
                  {t("vehicle.order", { n: v.proclamation.orderNumber })}
                </p>
              )}
            </Alert>
          )}
          {v.auction && (
            <Alert type="info">
              <p className="font-medium">{t("vehicle.inAuction")}</p>
              <p className="text-sm">
                {t("vehicle.lot", {
                  n: v.auction.lotNo,

                  event: v.auction.title,

                  d: formatDate(v.auction.eventDate),

                  venue: v.auction.venue,
                })}
              </p>
              {v.auction.reservePrice && (
                <p className="text-sm">
                  {t("vehicle.reserve", { p: inr(v.auction.reservePrice) })}
                </p>
              )}
            </Alert>
          )}

          <Card padding="md">
            <h2 className="mb-2 font-semibold text-police-text">
              {t("vehicle.details")}
            </h2>
            <dl className="grid grid-cols-[minmax(6rem,9rem)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
              {facts.map(([k, val]) => (
                <div key={k} className="contents">
                  <dt className="text-police-muted">{k}</dt>
                  <dd className="min-w-0 break-words text-police-text">
                    {val}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card padding="md">
            <h2 className="mb-2 font-semibold text-police-text">
              {t("vehicle.where")}
            </h2>
            <StationCard station={v.station} />
          </Card>

          <Card padding="md" className="border-police-green/40">
            <h2 className="font-semibold text-police-text">
              {t("vehicle.mine")}
            </h2>
            {v.requestsOpen ? (
              <>
                <p className="mt-1 mb-3 text-sm text-police-muted">
                  {t("vehicle.mineBody")}
                </p>
                <Link
                  to={`/reclaim/${encodeURIComponent(v.publicRef)}`}
                  className="police-btn inline-flex items-center gap-2 bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"
                >
                  <FileText size={16} />
                  {t("reclaim.title")}
                </Link>
              </>
            ) : (
              <p className="mt-1 text-sm text-police-muted">
                {t("vehicle.requestsClosed")}
              </p>
            )}
          </Card>
        </div>
      </div>
    </Section>
  )
}

/* ------------------------------------------------------------------ */

/* Auctions                                                           */

/* ------------------------------------------------------------------ */

export const PublicAuctions = () => {
  const { t } = useT()

  const { data, loading, error, reload } = usePublicLoad<{
    data: PublicAuction[]
  }>(() => publicApi.auctions(), [])

  return (
    <Section className="py-8">
      <PageTitle title={t("auctions.title")} intro={t("auctions.intro")} />
      {loading ? (
        <Loading />
      ) : error ? (
        <LoadError error={error} onRetry={reload} />
      ) : !data || data.data.length === 0 ? (
        <Card padding="lg" className="mt-6 text-center">
          <p className="font-semibold text-police-text">
            {t("auctions.empty")}
          </p>
          <p className="mx-auto mt-1 max-w-xl text-sm text-police-muted">
            {t("auctions.emptyBody")}
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-8">
          {data.data.map((e) => (
            <section key={e.eventNumber}>
              <Card padding="md" className="mb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-police-text">
                      {e.title}
                    </h2>
                    <p className="text-sm text-police-muted">
                      {e.eventNumber} ·{" "}
                      {t("auctions.lots", { n: e.lots.length })}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="flex items-center justify-end gap-1 font-semibold text-police-green">
                      <ClockIcon size={14} />
                      {formatDate(e.eventDate)}
                    </p>
                    <p className="flex items-center justify-end gap-1 text-police-muted">
                      <MapPinIcon size={14} />
                      {e.venue}
                    </p>
                  </div>
                </div>
              </Card>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {e.lots.map((l) => (
                  <li key={l.publicRef}>
                    <Link
                      to={`/vehicles/${encodeURIComponent(l.publicRef)}`}
                      className="group block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
                    >
                      <Card
                        padding="none"
                        className="h-full overflow-hidden transition-shadow group-hover:shadow-md"
                      >
                        <Photo
                          id={l.photoId}
                          alt={vehicleTitle(l)}
                          className="aspect-[4/3] w-full"
                        />
                        <div className="space-y-1 p-3 text-sm">
                          <Badge variant="primary">
                            {t("auctions.lot", { n: l.lotNo })}
                          </Badge>
                          <p className="font-semibold text-police-text">
                            {vehicleTitle(l)}
                          </p>
                          <p className="text-xs text-police-muted">
                            {typeLabel(t, l.vehicleType)}
                            {l.year ? ` · ${l.year}` : ""}
                          </p>
                          {l.inspectionDate && (
                            <p className="text-xs text-police-muted">
                              {t("auctions.inspected", {
                                d: formatDate(l.inspectionDate),
                              })}
                            </p>
                          )}
                          {l.reservePrice && (
                            <p className="text-xs font-medium text-police-text">
                              {t("vehicle.reserve", { p: inr(l.reservePrice) })}
                            </p>
                          )}
                        </div>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Section>
  )
}

/* ------------------------------------------------------------------ */

/* One-time code (CAPTCHA, send, enter)                               */

/* ------------------------------------------------------------------ */

const CaptchaField = ({
  captcha,

  answer,

  onAnswer,

  onRefresh,

  error,
}: {
  captcha: PublicCaptcha | null

  answer: string

  onAnswer: (v: string) => void

  onRefresh: () => void

  error?: string
}) => {
  const { t } = useT()

  return (
    <div className="flex items-start gap-2">
      <div className="flex-1">
        <Input
          id="captcha-answer"
          label={
            captcha
              ? t("reclaim.captcha", { q: captcha.question })
              : t("common.loading")
          }
          value={answer}
          onChange={(e) =>
            onAnswer(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))
          }
          required
          error={error}
        />
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mt-6"
        onClick={onRefresh}
        aria-label={t("reclaim.newQuestion")}
      >
        <RefreshCwIcon size={14} />
      </Button>
    </div>
  )
}

function useCaptcha() {
  const [captcha, setCaptcha] = useState<PublicCaptcha | null>(null)

  const [answer, setAnswer] = useState("")

  const refresh = useCallback(() => {
    setAnswer("")

    publicApi

      .captcha()

      .then(setCaptcha)

      .catch(() => setCaptcha(null))
  }, [])

  useEffect(refresh, [refresh])

  return { captcha, answer, setAnswer, refresh }
}

const CodeSent = ({ otp }: { otp: PublicOtp }) => {
  const { t } = useT()

  return (
    <Alert type="info" className="mb-3">
      <p>{t("reclaim.codeSent", { m: otp.sentTo })}</p>
      {otp.devCode && (
        <p className="mt-1 text-xs font-medium">
          {t("reclaim.devCode", { c: otp.devCode })}
        </p>
      )}
    </Alert>
  )
}

const Stepper = ({ steps, current }: { steps: string[], current: number }) => (
  <ol className="mb-6 flex flex-wrap gap-2 text-sm">
    {steps.map((s, i) => (
      <li
        key={s}
        aria-current={i === current ? "step" : undefined}
        className={`flex items-center gap-2 rounded-full px-3 py-1 ${
          i === current
            ? "bg-police-green text-white"
            : i < current
              ? "bg-police-green/10 text-police-green"
              : "bg-slate-100 text-police-muted"
        }`}
      >
        <span className="font-semibold">{i + 1}</span>
        {s}
      </li>
    ))}
  </ol>
)

/* ------------------------------------------------------------------ */

/* Reclaim request                                                    */

/* ------------------------------------------------------------------ */

const RELATIONSHIPS: ReclaimRelationship[] = [
  "owner",
  "financier",
  "legal_heir",
  "authorised",
]

const emptyReclaim = {
  claimantName: "",

  mobile: "",

  email: "",

  relationship: "owner" as ReclaimRelationship,

  registrationNumber: "",

  chassisLast5: "",

  message: "",

  declaration: false,
}

const DocumentList = ({ documents }: { documents: string[] }) => (
  <ul className="list-disc space-y-1 pl-5 text-sm text-police-text">
    {documents.map((d) => (
      <li key={d}>{d}</li>
    ))}
  </ul>
)

export const PublicReclaim = () => {
  const { t } = useT()

  const { publicRef = "" } = useParams()

  const vehicle = usePublicLoad<PublicVehicleDetail>(
    () => publicApi.vehicle(publicRef),
    [publicRef],
  )

  const cap = useCaptcha()

  const [form, setForm] = useState(emptyReclaim)

  const [otp, setOtp] = useState<PublicOtp | null>(null)

  const [code, setCode] = useState("")

  const [result, setResult] = useState<PublicReclaimResult | null>(null)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const [fields, setFields] = useState<Record<string, string>>({})

  const set = <K extends keyof typeof emptyReclaim,>(
    k: K,
    v: typeof emptyReclaim[K],
  ) => setForm((f) => ({ ...f, [k]: v }))

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)

    setError(null)

    setFields({})

    try {
      await fn()
    } catch (e) {
      const parsed = errorsOf(e)

      setFields(parsed.fields)

      setError(parsed.form)
    } finally {
      setBusy(false)
    }
  }

  // Step 1 → 2: check the form here, then send the code

  const sendCode = (e: FormEvent) => {
    e.preventDefault()

    const local: Record<string, string> = {}

    if (form.claimantName.trim().length < 2)
      local.claimantName = t("reclaim.name")

    if (!/^(\+?91|0)?[6-9]\d{9}$/.test(form.mobile.replace(/[\s-]/g, "")))
      local.mobile = t("reclaim.mobile")

    if (vehicle.data?.plate && !form.registrationNumber.trim())
      local.registrationNumber = t("reclaim.registration")

    if (!/^[A-Za-z0-9]{5}$/.test(form.chassisLast5.trim()))
      local.chassisLast5 = t("reclaim.chassis5")

    if (!form.declaration) local.declaration = t("reclaim.declaration")

    if (!cap.answer) local.captchaAnswer = t("reclaim.newQuestion")

    if (Object.keys(local).length) {
      setFields(local)

      setError(null)

      return
    }

    void run(async () => {
      try {
        setOtp(
          await publicApi.requestOtp({
            mobile: form.mobile,

            purpose: "reclaim",

            captchaToken: cap.captcha?.token ?? "",

            captchaAnswer: cap.answer,
          }),
        )

        setCode("")
      } finally {
        cap.refresh()
      }
    })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()

    if (!otp) return

    void run(async () => {
      const r = await publicApi.reclaim({
        ...form,

        publicRef,

        registrationNumber: form.registrationNumber.trim(),

        chassisLast5: form.chassisLast5.trim(),

        otpId: otp.otpId,

        otpCode: code.trim(),
      })

      setResult(r)

      window.scrollTo({ top: 0 })
    })
  }

  if (vehicle.loading) return <Loading />

  if (vehicle.error || !vehicle.data)
    return (
      <Section className="py-8">
        {vehicle.error instanceof ApiError && vehicle.error.status !== 404 ? (
          <LoadError error={vehicle.error} onRetry={vehicle.reload} />
        ) : (
          <NotListed />
        )}
      </Section>
    )

  const v = vehicle.data

  const step = result ? 2 : otp ? 1 : 0

  return (
    <Section className="py-8">
      <Link
        to={`/vehicles/${encodeURIComponent(publicRef)}`}
        className="text-sm text-police-green hover:underline"
      >
        ← {vehicleTitle(v)}
      </Link>
      <div className="mt-3">
        <PageTitle title={t("reclaim.title")} intro={t("reclaim.intro")} />
      </div>
      <Card padding="md" className="mt-4 mb-6">
        <p className="text-sm">
          <span className="font-semibold text-police-text">
            {vehicleTitle(v)}
          </span>
          <span className="ml-2 font-mono text-police-muted">
            {v.plate ?? t("field.noPlate")}
          </span>
          <span className="ml-2 text-police-muted">· {v.publicRef}</span>
        </p>
      </Card>

      <Stepper
        steps={[t("reclaim.step1"), t("reclaim.step2"), t("reclaim.step3")]}
        current={step}
      />

      {!v.requestsOpen && (
        <Alert type="warning">{t("vehicle.requestsClosed")}</Alert>
      )}

      {error && (
        <Alert type="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {result ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card padding="lg">
            <div className="flex items-center gap-2 text-police-green">
              <CheckCircle size={22} />
              <h2 className="text-lg font-semibold">
                {t("reclaim.done", { n: result.requestNumber })}
              </h2>
            </div>
            <p className="mt-2 text-sm text-police-text">
              {t("reclaim.doneBody", {
                d: formatDate(result.visitBy),
                days: result.visitDays,
              })}
            </p>
            <div className="mt-4">
              <StationCard station={result.station} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2 print:hidden">
              <Link
                to={`/track?request=${encodeURIComponent(result.requestNumber)}`}
                className="police-btn inline-flex items-center bg-police-green px-4 py-2 text-sm font-medium text-white hover:bg-police-green-hover"
              >
                {t("reclaim.trackIt")}
              </Link>
              <Button variant="ghost" onClick={() => window.print()}>
                {t("reclaim.print")}
              </Button>
            </div>
          </Card>
          <Card padding="lg">
            <h2 className="mb-2 font-semibold text-police-text">
              {t("reclaim.bring")}
            </h2>
            <DocumentList documents={result.documents} />
            <p className="mt-3 text-xs text-police-muted">
              {t("how.originals")}
            </p>
          </Card>
        </div>
      ) : otp ? (
        <Card padding="lg" className="max-w-xl">
          <form noValidate onSubmit={submit}>
            <CodeSent otp={otp} />
            <Input
              id="otp-code"
              label={t("reclaim.code")}
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
              }
              required
              error={fields.otpCode}
            />
            {(fields.registrationNumber || fields.chassisLast5) && (
              <Alert type="warning" className="mb-3">
                {[
                  fields.registrationNumber &&
                    `${t("reclaim.registration")}: ${fields.registrationNumber}`,
                  fields.chassisLast5 &&
                    `${t("reclaim.chassis5")}: ${fields.chassisLast5}`,
                ]

                  .filter(Boolean)

                  .join(" · ")}
              </Alert>
            )}
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setOtp(null)

                  setError(null)
                }}
                disabled={busy}
              >
                {t("reclaim.changeDetails")}
              </Button>
              <Button type="submit" loading={busy} disabled={code.length !== 6}>
                {t("reclaim.submit")}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card padding="lg" className="max-w-3xl">
          <form noValidate onSubmit={sendCode}>
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Input
                id="claimant-name"
                label={t("reclaim.name")}
                required
                value={form.claimantName}
                error={fields.claimantName}
                onChange={(e) =>
                  set("claimantName", e.target.value.slice(0, 120))
                }
              />
              <Select
                id="relationship"
                label={t("reclaim.relationship")}
                required
                value={form.relationship}
                options={RELATIONSHIPS.map((r) => ({
                  value: r,
                  label: t(`rel.${r}` as TKey),
                }))}
                onChange={(e) =>
                  set("relationship", e.target.value as ReclaimRelationship)
                }
              />
              <Input
                id="mobile"
                type="tel"
                label={t("reclaim.mobile")}
                helper={t("reclaim.mobileHelp")}
                required
                value={form.mobile}
                error={fields.mobile}
                onChange={(e) =>
                  set(
                    "mobile",
                    e.target.value.replace(/[^0-9+\s-]/g, "").slice(0, 16),
                  )
                }
              />
              <Input
                id="email"
                type="email"
                label={t("reclaim.email")}
                value={form.email}
                error={fields.email}
                onChange={(e) => set("email", e.target.value.slice(0, 120))}
              />
            </div>

            <h2 className="mt-2 font-semibold text-police-text">
              {t("reclaim.identify")}
            </h2>
            <p className="mb-3 text-xs text-police-muted">
              {t("reclaim.identifyHelp")}
            </p>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {v.plate && (
                <Input
                  id="registration"
                  label={t("reclaim.registration")}
                  required
                  placeholder="TS09AB1234"
                  value={form.registrationNumber}
                  error={fields.registrationNumber}
                  onChange={(e) =>
                    set(
                      "registrationNumber",
                      e.target.value.toUpperCase().slice(0, 20),
                    )
                  }
                />
              )}
              <Input
                id="chassis5"
                label={t("reclaim.chassis5")}
                required
                value={form.chassisLast5}
                error={fields.chassisLast5}
                onChange={(e) =>
                  set(
                    "chassisLast5",
                    e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9]/g, "")
                      .slice(0, 5),
                  )
                }
              />
            </div>
            <Textarea
              id="message"
              label={t("reclaim.message")}
              rows={2}
              value={form.message}
              error={fields.message}
              onChange={(e) => set("message", e.target.value.slice(0, 500))}
            />
            <Checkbox
              label={t("reclaim.declaration")}
              checked={form.declaration}
              error={fields.declaration}
              onChange={(e) => set("declaration", e.target.checked)}
            />
            <CaptchaField
              captcha={cap.captcha}
              answer={cap.answer}
              onAnswer={cap.setAnswer}
              onRefresh={cap.refresh}
              error={fields.captchaAnswer}
            />
            <div className="flex justify-end">
              <Button type="submit" loading={busy} disabled={!v.requestsOpen}>
                {t("reclaim.sendCode")}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </Section>
  )
}

/* ------------------------------------------------------------------ */

/* Track                                                              */

/* ------------------------------------------------------------------ */

const TRACK_STEP: Record<string, TKey> = {
  received: "track.received",

  verified: "track.verified",

  review: "track.review",

  decision: "track.decision",
}

const Timeline = ({ r }: { r: PublicTrackResult }) => {
  const { t } = useT()

  return (
    <ol className="space-y-4">
      {r.steps.map((s) => {
        const label =
          s.key === "decision" && r.outcome
            ? t(`outcome.${r.outcome}` as TKey)
            : s.key === "verified" && !s.done
              ? t("track.waiting")
              : t(TRACK_STEP[s.key] ?? "track.decision")

        return (
          <li key={s.key} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                s.done
                  ? r.outcome === "invalid" || r.outcome === "rejected"
                    ? s.key === "decision"
                      ? "bg-police-danger text-white"
                      : "bg-police-green text-white"
                    : "bg-police-green text-white"
                  : s.current
                    ? "border-2 border-police-green bg-white text-police-green"
                    : "bg-slate-200 text-police-muted"
              }`}
            >
              {s.done ? "✓" : ""}
            </span>
            <div>
              <p
                className={`text-sm ${
                  s.done || s.current
                    ? "font-medium text-police-text"
                    : "text-police-muted"
                }`}
              >
                {label}
              </p>
              {s.date && (
                <p className="text-xs text-police-muted">
                  {formatDate(s.date)}
                </p>
              )}
              {s.key === "decision" && r.closedReason && (
                <p className="text-xs text-police-muted">
                  {t("track.reason", { r: r.closedReason })}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export const PublicTrack = () => {
  const { t } = useT()

  const [params] = useSearchParams()

  const cap = useCaptcha()

  const [requestNumber, setRequestNumber] = useState(
    params.get("request") ?? "",
  )

  const [mobile, setMobile] = useState("")

  const [otp, setOtp] = useState<PublicOtp | null>(null)

  const [code, setCode] = useState("")

  const [result, setResult] = useState<PublicTrackResult | null>(null)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<string | null>(null)

  const [fields, setFields] = useState<Record<string, string>>({})

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)

    setError(null)

    setFields({})

    try {
      await fn()
    } catch (e) {
      const parsed = errorsOf(e)

      setFields(parsed.fields)

      setError(parsed.form)
    } finally {
      setBusy(false)
    }
  }

  const sendCode = (e: FormEvent) => {
    e.preventDefault()

    const local: Record<string, string> = {}

    if (!/^RCL-\d{4}-\d{6}$/i.test(requestNumber.trim()))
      local.requestNumber = "RCL-2026-000123"

    if (!/^(\+?91|0)?[6-9]\d{9}$/.test(mobile.replace(/[\s-]/g, "")))
      local.mobile = t("reclaim.mobile")

    if (!cap.answer) local.captchaAnswer = t("reclaim.newQuestion")

    if (Object.keys(local).length) {
      setFields(local)

      return
    }

    void run(async () => {
      try {
        setOtp(
          await publicApi.requestOtp({
            mobile,

            purpose: "track",

            captchaToken: cap.captcha?.token ?? "",

            captchaAnswer: cap.answer,
          }),
        )

        setCode("")
      } finally {
        cap.refresh()
      }
    })
  }

  const show = (e: FormEvent) => {
    e.preventDefault()

    if (!otp) return

    void run(async () => {
      setResult(
        await publicApi.track({
          requestNumber: requestNumber.trim().toUpperCase(),

          mobile,

          otpId: otp.otpId,

          otpCode: code,
        }),
      )
    })
  }

  const reset = () => {
    setResult(null)

    setOtp(null)

    setCode("")

    setError(null)
  }

  return (
    <Section className="py-8">
      <PageTitle title={t("track.title")} intro={t("track.intro")} />
      {error && (
        <Alert type="danger" className="mt-4">
          {error}
        </Alert>
      )}
      {result ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Card padding="lg">
            <p className="text-sm text-police-muted">
              {t("track.requestNumber")}
            </p>
            <p className="text-lg font-semibold text-police-text">
              {result.requestNumber}
            </p>
            <p className="mt-1 text-sm text-police-text">
              {vehicleTitle(result.vehicle)} ·{" "}
              <span className="font-mono">
                {result.vehicle.plate ?? t("field.noPlate")}
              </span>
            </p>
            <div className="mt-5">
              <Timeline r={result} />
            </div>
          </Card>
          <Card padding="lg">
            <h2 className="mb-2 font-semibold text-police-text">
              {t("common.station")}
            </h2>
            <StationCard station={result.station} />
            <Button variant="ghost" className="mt-4" onClick={reset}>
              {t("track.another")}
            </Button>
          </Card>
        </div>
      ) : otp ? (
        <Card padding="lg" className="mt-6 max-w-xl">
          <form noValidate onSubmit={show}>
            <CodeSent otp={otp} />
            <Input
              id="track-code"
              label={t("reclaim.code")}
              value={code}
              onChange={(e) =>
                setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
              }
              required
              error={fields.otpCode}
            />
            <div className="flex flex-wrap justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={reset}
                disabled={busy}
              >
                {t("reclaim.resend")}
              </Button>
              <Button type="submit" loading={busy} disabled={code.length !== 6}>
                {t("track.show")}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card padding="lg" className="mt-6 max-w-xl">
          <form noValidate onSubmit={sendCode}>
            <Input
              id="track-request"
              label={t("track.requestNumber")}
              placeholder="RCL-2026-000123"
              required
              value={requestNumber}
              error={fields.requestNumber}
              onChange={(e) =>
                setRequestNumber(e.target.value.toUpperCase().slice(0, 20))
              }
            />
            <Input
              id="track-mobile"
              type="tel"
              label={t("reclaim.mobile")}
              required
              value={mobile}
              error={fields.mobile}
              onChange={(e) =>
                setMobile(
                  e.target.value.replace(/[^0-9+\s-]/g, "").slice(0, 16),
                )
              }
            />
            <CaptchaField
              captcha={cap.captcha}
              answer={cap.answer}
              onAnswer={cap.setAnswer}
              onRefresh={cap.refresh}
              error={fields.captchaAnswer}
            />
            <div className="flex justify-end">
              <Button type="submit" loading={busy}>
                {t("reclaim.sendCode")}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </Section>
  )
}

/* ------------------------------------------------------------------ */

/* How to claim                                                       */

/* ------------------------------------------------------------------ */

export const PublicHowToClaim = () => {
  const { t } = useT()

  const meta = usePublicMeta()

  return (
    <Section className="py-8">
      <PageTitle title={t("how.title")} intro={t("how.intro")} />
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card padding="lg">
          <div className="mb-2 flex items-center gap-2 text-police-green">
            <FileText size={20} />
            <h2 className="font-semibold text-police-text">
              {t("how.documents")}
            </h2>
          </div>
          {meta.loading ? (
            <Loading />
          ) : meta.error ? (
            <LoadError error={meta.error} onRetry={meta.reload} />
          ) : (
            <DocumentList documents={meta.data?.documents ?? []} />
          )}
          <p className="mt-3 text-xs text-police-muted">{t("how.originals")}</p>
        </Card>
        <Card padding="lg">
          <div className="mb-2 flex items-center gap-2 text-police-green">
            <MapPinIcon size={20} />
            <h2 className="font-semibold text-police-text">{t("how.where")}</h2>
          </div>
          <p className="text-sm text-police-text">
            {t("how.whereBody", { days: meta.data?.visitDays ?? 15 })}
          </p>
        </Card>
        <Card padding="lg">
          <div className="mb-2 flex items-center gap-2 text-police-green">
            <ShieldCheck size={20} />
            <h2 className="font-semibold text-police-text">{t("how.safe")}</h2>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-police-text">
            <li>{t("how.safe1")}</li>
            <li>{t("how.safe2")}</li>
            <li>{t("how.safe3")}</li>
          </ul>
        </Card>
      </div>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(([title, body], i) => (
          <li key={title}>
            <Card padding="md" className="h-full">
              <span className="mb-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-police-green text-sm font-bold text-white">
                {i + 1}
              </span>
              <h3 className="font-semibold text-police-text">{t(title)}</h3>
              <p className="mt-1 text-sm text-police-muted">{t(body)}</p>
            </Card>
          </li>
        ))}
      </ol>
    </Section>
  )
}

export const PublicNotFound = () => {
  const { t } = useT()

  return (
    <Section className="py-8">
      <PageTitle title={t("notFound.title")} intro={t("notFound.body")} />
      <p className="mt-4 text-sm">
        <Link to="/" className="font-medium text-police-green hover:underline">
          {t("nav.home")}
        </Link>
      </p>
    </Section>
  )
}
