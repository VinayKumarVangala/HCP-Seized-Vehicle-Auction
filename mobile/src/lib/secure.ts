/**
 * Screenshot and screen-recording block for screens with sensitive data only: owner details
 * and evidence (photos, scans, certificates). Other screens (tasks, search, Outbox, settings)
 * can be captured, e.g. to share a task list or report a problem.
 * QA builds set EXPO_PUBLIC_ALLOW_SCREENSHOTS=1 so every screen can be captured for the manual.
 */
import { useFocusEffect } from "expo-router"
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from "expo-screen-capture"
import { useCallback } from "react"

export const ALLOW_SCREENSHOTS = process.env.EXPO_PUBLIC_ALLOW_SCREENSHOTS === "1"

/** Blocks capture while this screen is focused; `key` keeps screens from releasing each other's block. */
export function useSensitiveScreen(key: string): void {
  useFocusEffect(
    useCallback(() => {
      if (ALLOW_SCREENSHOTS) return undefined
      void preventScreenCaptureAsync(key).catch(() => undefined)
      return () => {
        void allowScreenCaptureAsync(key).catch(() => undefined)
      }
    }, [key]),
  )
}
