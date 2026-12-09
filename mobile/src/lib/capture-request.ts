/**
 * Lets a form open the camera screen and await the photo, without passing callbacks
 * through navigation params.
 */
import { router } from "expo-router"
import type { Capture } from "./media"

let pending: { resolve: (c: Capture | null) => void } | null = null

export interface ShotGuide {
  /** File label, e.g. "front" */
  label: string
  /** Heading on the camera screen */
  title: string
  /** One-line framing hint */
  hint: string
}

export function requestPhoto(guide: ShotGuide): Promise<Capture | null> {
  pending?.resolve(null)
  return new Promise((resolve) => {
    pending = { resolve }
    router.push({ pathname: "/capture", params: { ...guide } })
  })
}

export function resolvePhoto(c: Capture | null): void {
  pending?.resolve(c)
  pending = null
}
