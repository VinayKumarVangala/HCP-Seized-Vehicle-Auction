/** SVAMS — display formatting helpers (en-IN, Asia/Kolkata) */

const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
})

const DATE = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
})

export const formatDateTime = (iso: string | null | undefined): string =>
  iso ? DATE_TIME.format(new Date(iso)) : "—"

export const formatDate = (iso: string | null | undefined): string =>
  iso ? DATE.format(new Date(iso)) : "—"

/** "5 min ago", "3 h ago", or the date for anything older than a day */
export const formatRelative = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.round(diff / 60_000)
  if (minutes < 1) return "just now"
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return formatDateTime(iso)
}

export const WING_LABELS = {
  LawAndOrder: "Law & Order",
  Traffic: "Traffic",
} as const
