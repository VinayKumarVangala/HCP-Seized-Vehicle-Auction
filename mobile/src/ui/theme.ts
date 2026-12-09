/** SVAMS Field colours: police green and gold (FEAT_MOBILE §8), high contrast for outdoor use. */
export const colors = {
  primary: "#145a43",
  primaryDark: "#0d3d2d",
  primarySoft: "#e3efe9",
  gold: "#d4a017",
  goldSoft: "#fbf3dc",
  bg: "#f6f7f5",
  card: "#ffffff",
  text: "#111827",
  muted: "#4b5563",
  border: "#d1d5db",
  danger: "#b42318",
  dangerSoft: "#fde8e7",
  warning: "#92600a",
  warningSoft: "#fff4d6",
  success: "#146c2e",
  successSoft: "#e3f4e8",
  info: "#1d4f91",
  infoSoft: "#e6eefa",
  white: "#ffffff",
  black: "#000000",
} as const

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const

export const radius = { sm: 6, md: 10, lg: 14 } as const

/** Minimum touch target in dp: larger than the 48 dp guideline for gloved, one-handed use */
export const TOUCH = 52

export const font = { sm: 13, md: 15, lg: 17, xl: 20, xxl: 24 } as const
