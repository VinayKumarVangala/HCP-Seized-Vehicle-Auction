/**
 * SVAMS — Public portal pages (docs/FEATv3.md §6)
 * v3.1 ships the shell: Home, How to claim, and honest empty states for the
 * listing pages. Live listings, reclaim requests and tracking come with the
 * public API in v3.6.
 */

import { useState, type FormEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import {
  Button,
  Card,
  Car,
  Gavel,
  Search,
  FileText,
  MapPinIcon,
  ShieldCheck,
} from "../shared/ui"

const Section = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => (
  <section className={`mx-auto max-w-6xl px-4 ${className ?? ""}`}>
    {children}
  </section>
)

const CLAIM_STEPS = [
  {
    title: "Find your vehicle",
    body: "Search by registration number or the last 5 characters of the chassis number once vehicles are published.",
  },
  {
    title: "Raise a reclaim request",
    body: "Tell us the vehicle is yours. You receive a request number to track progress.",
  },
  {
    title: "Visit the police station",
    body: "Bring the original documents to the police station shown on the vehicle page within the time given.",
  },
  {
    title: "Collect after the order",
    body: "Once the competent authority approves the claim, the station hands the vehicle over to you.",
  },
]

/* ------------------------------------------------------------------ */
/* Home                                                               */
/* ------------------------------------------------------------------ */

export const PublicHome = () => {
  const navigate = useNavigate()
  const [query, setQuery] = useState("")

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const q = query.trim().toUpperCase().replace(/\s+/g, "")
    navigate(q ? `/vehicles?q=${encodeURIComponent(q)}` : "/vehicles")
  }

  return (
    <>
      <div className="bg-police-green text-white">
        <Section className="py-10 sm:py-14">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Is your vehicle with the police?
          </h1>
          <p className="mt-2 max-w-2xl text-white/85">
            Vehicles that were seized, abandoned or found by Hyderabad City
            Police and not yet claimed are listed here. Owners can identify
            their vehicle and start a claim.
          </p>
          <form
            onSubmit={submit}
            className="mt-6 flex max-w-xl flex-col gap-2 sm:flex-row"
            role="search"
          >
            <label htmlFor="public-search" className="sr-only">
              Registration number or last 5 characters of chassis number
            </label>
            <input
              id="public-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              maxLength={20}
              autoComplete="off"
              spellCheck={false}
              placeholder="e.g. TS09AB1234 or last 5 of chassis"
              className="police-input flex-1 text-police-text"
            />
            <Button type="submit" variant="accent" className="gap-2">
              <Search size={16} />
              Search
            </Button>
          </form>
        </Section>
      </div>

      <Section className="grid gap-4 py-8 sm:grid-cols-2">
        <Link
          to="/vehicles"
          className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
        >
          <Card
            padding="lg"
            className="h-full transition-shadow group-hover:shadow-md"
          >
            <div className="flex items-start gap-4">
              <span className="rounded-full bg-police-green/10 p-3 text-police-green">
                <Car size={24} />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-police-text">
                  Find my vehicle
                </h2>
                <p className="mt-1 text-sm text-police-muted">
                  Unclaimed vehicles with an open claim period, by police
                  station, type and colour.
                </p>
              </div>
            </div>
          </Card>
        </Link>
        <Link
          to="/auctions"
          className="group rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
        >
          <Card
            padding="lg"
            className="h-full transition-shadow group-hover:shadow-md"
          >
            <div className="flex items-start gap-4">
              <span className="rounded-full bg-police-gold/15 p-3 text-police-gold">
                <Gavel size={24} />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-police-text">
                  Upcoming auctions
                </h2>
                <p className="mt-1 text-sm text-police-muted">
                  Auction dates, venues and the catalogue of roadworthy vehicles
                  once published.
                </p>
              </div>
            </div>
          </Card>
        </Link>
      </Section>

      <Section className="pb-10">
        <h2 className="mb-4 text-lg font-semibold text-police-text">
          How claiming works
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CLAIM_STEPS.map((s, i) => (
            <li key={s.title}>
              <Card padding="md" className="h-full">
                <span className="mb-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-police-green text-sm font-bold text-white">
                  {i + 1}
                </span>
                <h3 className="font-semibold text-police-text">{s.title}</h3>
                <p className="mt-1 text-sm text-police-muted">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm">
          <Link
            to="/how-to-claim"
            className="font-medium text-police-green hover:underline"
          >
            Read the full claim guide →
          </Link>
        </p>
      </Section>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* How to claim                                                       */
/* ------------------------------------------------------------------ */

export const PublicHowToClaim = () => (
  <Section className="py-8">
    <h1 className="text-2xl font-bold text-police-text">
      How to claim your vehicle
    </h1>
    <p className="mt-2 max-w-3xl text-police-muted">
      The online request only tells the police that you are the owner. The
      decision is made after your documents are checked at the police station
      and the competent authority issues an order.
    </p>

    <div className="mt-6 grid gap-4 lg:grid-cols-3">
      <Card padding="lg">
        <div className="mb-2 flex items-center gap-2 text-police-green">
          <FileText size={20} />
          <h2 className="font-semibold text-police-text">Documents to bring</h2>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-police-text">
          <li>Registration Certificate (RC) of the vehicle</li>
          <li>Photo identity proof of the claimant</li>
          <li>Proof of address</li>
          <li>
            For a financier, legal heir or authorised person: the supporting
            letter or certificate
          </li>
        </ul>
        <p className="mt-3 text-xs text-police-muted">
          Carry originals and one set of photocopies.
        </p>
      </Card>
      <Card padding="lg">
        <div className="mb-2 flex items-center gap-2 text-police-green">
          <MapPinIcon size={20} />
          <h2 className="font-semibold text-police-text">Where to go</h2>
        </div>
        <p className="text-sm text-police-text">
          The police station that holds the vehicle. Its name and address are
          shown on the vehicle&apos;s page. Visit within the period stated on
          your request confirmation.
        </p>
      </Card>
      <Card padding="lg">
        <div className="mb-2 flex items-center gap-2 text-police-green">
          <ShieldCheck size={20} />
          <h2 className="font-semibold text-police-text">Stay safe</h2>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-police-text">
          <li>Police staff never ask for money to release a vehicle.</li>
          <li>
            Only share your request number and documents at the police station.
          </li>
          <li>Unclaimed vehicles are auctioned after the claim period ends.</li>
        </ul>
      </Card>
    </div>
  </Section>
)

/* ------------------------------------------------------------------ */
/* Listing pages (empty until the public API is published)            */
/* ------------------------------------------------------------------ */

const EmptyListing = ({
  title,
  intro,
  emptyTitle,
  emptyBody,
}: {
  title: string
  intro: string
  emptyTitle: string
  emptyBody: string
}) => (
  <Section className="py-8">
    <h1 className="text-2xl font-bold text-police-text">{title}</h1>
    <p className="mt-2 max-w-3xl text-police-muted">{intro}</p>
    <Card padding="lg" className="mt-6 text-center">
      <p className="font-semibold text-police-text">{emptyTitle}</p>
      <p className="mx-auto mt-1 max-w-xl text-sm text-police-muted">
        {emptyBody}
      </p>
      <p className="mt-4 text-sm">
        <Link
          to="/how-to-claim"
          className="font-medium text-police-green hover:underline"
        >
          How to claim a vehicle
        </Link>
      </p>
    </Card>
  </Section>
)

export const PublicVehicles = () => {
  const [params] = useSearchParams()
  const q = params.get("q")
  return (
    <EmptyListing
      title="Unclaimed vehicles"
      intro="Vehicles appear here after the Commissioner's proclamation order and stay listed while the claim period is open."
      emptyTitle={
        q
          ? `No published vehicle matches "${q.slice(0, 20)}"`
          : "No vehicles are published yet"
      }
      emptyBody="If your vehicle was seized or went missing, contact the police station concerned. Check this page again later."
    />
  )
}

export const PublicAuctions = () => (
  <EmptyListing
    title="Upcoming auctions"
    intro="Auctions are held according to departmental procedure. Dates, venues and the vehicle catalogue are published here."
    emptyTitle="No auction is scheduled right now"
    emptyBody="Announcements for the next auction will appear on this page."
  />
)

export const PublicTrack = () => (
  <EmptyListing
    title="Track my request"
    intro="Use your request number and mobile number to follow a reclaim request."
    emptyTitle="Online reclaim requests are not open yet"
    emptyBody="Until then, please visit the police station that holds the vehicle with your documents."
  />
)

export const PublicNotFound = () => (
  <EmptyListing
    title="Page not found"
    intro="The page you are looking for does not exist or has moved."
    emptyTitle="Try the home page"
    emptyBody="Search for a vehicle from the home page, or read how claiming works."
  />
)
