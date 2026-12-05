/**
 * SVAMS — Public portal layout (docs/FEATv3.md §6.0, D5)
 * "/" is the citizen portal. Login sits top-right; a signed-in officer sees
 * "Go to dashboard" instead. No staff data is ever rendered here.
 */

import { Link, NavLink, Outlet } from "react-router-dom"

import { useAuth } from "../contexts/AuthContext"

import { HOME_ROUTES } from "../nav"

import {
  Button,
  Globe,
  LayoutDashboard,
  LockIcon,
  PhoneIcon,
} from "../shared/ui"

import { PublicLangProvider, useT, type TKey } from "./PublicI18n"

import { usePublicMeta } from "../screens/PublicPortal"

const PUBLIC_LINKS: Array<{ to: string, label: TKey, end: boolean }> = [
  { to: "/", label: "nav.home", end: true },

  { to: "/vehicles", label: "nav.vehicles", end: false },

  { to: "/auctions", label: "nav.auctions", end: false },

  { to: "/track", label: "nav.track", end: false },

  { to: "/how-to-claim", label: "nav.how", end: false },
]

const linkClass =
  "police-btn px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green focus-visible:ring-offset-2"

export const PublicLayout = () => (
  <PublicLangProvider>
    <PublicFrame />
  </PublicLangProvider>
)

const PublicFrame = () => {
  const { isAuthenticated, user } = useAuth()

  const { lang, setLang, t } = useT()

  const meta = usePublicMeta()

  return (
    <div className="flex min-h-screen flex-col bg-police-light">
      <a
        href="#public-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow-md"
      >
        {t("layout.skip")}
      </a>

      <header className="border-b border-police-border bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green"
          >
            <img
              src="/assets/logos/ts-logo.jpeg"
              alt="Government of Telangana"
              className="hidden sm:block h-10 w-auto"
            />
            <img
              src="/assets/logos/hyd-city-police.png"
              alt="Hyderabad City Police"
              className="h-10 w-auto"
            />
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-bold text-police-green sm:text-base">
                {t("layout.org")}
              </span>
              <span className="truncate text-[11px] text-police-muted sm:text-xs">
                {t("layout.tagline")}
              </span>
            </span>
          </Link>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1"
              onClick={() => setLang(lang === "en" ? "te" : "en")}
              aria-label={lang === "en" ? "తెలుగులో చూడండి" : "View in English"}
            >
              <Globe size={16} />
              {t("layout.language")}
            </Button>
            {isAuthenticated && user ? (
              <Link
                to={HOME_ROUTES[user.role]}
                className={`${linkClass} bg-police-green text-white hover:bg-police-green-hover`}
              >
                <LayoutDashboard size={16} />
                <span className="hidden sm:inline">
                  {t("layout.dashboard")}
                </span>
              </Link>
            ) : (
              <Link
                to="/login"
                className={`${linkClass} bg-police-green text-white hover:bg-police-green-hover`}
              >
                <LockIcon size={16} />
                {t("layout.login")}
              </Link>
            )}
          </div>
        </div>

        <nav
          aria-label="Public"
          className="mx-auto max-w-6xl overflow-x-auto px-2"
        >
          <ul className="flex min-w-max gap-1 pb-2">
            {PUBLIC_LINKS.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `block rounded-md px-3 py-1.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-police-green ${
                      isActive
                        ? "bg-police-green/10 font-semibold text-police-dark"
                        : "text-police-text hover:bg-slate-100"
                    }`
                  }
                >
                  {t(l.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main
        id="public-main"
        tabIndex={-1}
        className="flex-1 focus:outline-none"
      >
        <Outlet />
      </main>

      <footer className="border-t border-police-border bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-police-muted sm:flex-row sm:items-center sm:justify-between">
          <span>{t("layout.footer")}</span>
          {meta.data?.helpline && (
            <a
              href={`tel:${meta.data.helpline.replace(/[^0-9+]/g, "")}`}
              className="flex items-center gap-1 font-medium text-police-green hover:underline"
            >
              <PhoneIcon size={12} />
              {t("layout.helpline", { n: meta.data.helpline })}
            </a>
          )}
          <span>{t("layout.noPayment")}</span>
        </div>
      </footer>
    </div>
  )
}
