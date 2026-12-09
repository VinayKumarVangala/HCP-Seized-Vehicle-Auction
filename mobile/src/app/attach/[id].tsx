import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import type { VehicleDocumentCategory } from "@shared/types"
import { errorText } from "@/lib/hooks"
import type { Capture } from "@/lib/media"
import { useOutbox, type OutboxFile } from "@/lib/outbox"
import { Alert, Button, Gap, Muted, Screen } from "@/ui"
import { EvidenceSlot } from "@/ui/EvidenceSlot"
import { useSensitiveScreen } from "@/lib/secure"

const SLOTS: readonly { key: string, category: VehicleDocumentCategory, title: string, hint: string, mode: "photo" | "scan" }[] = [
  { key: "f", category: "photo_front", title: "Front", hint: "Number plate readable", mode: "photo" },
  { key: "r", category: "photo_rear", title: "Rear", hint: "Number plate readable", mode: "photo" },
  { key: "c", category: "photo_chassis", title: "Chassis number", hint: "Fill the frame with the stamped number", mode: "photo" },
  { key: "o", category: "photo_odometer", title: "Odometer", hint: "Reading visible", mode: "photo" },
  { key: "x1", category: "photo_other", title: "Other photo", hint: "Damage, missing parts, yard position", mode: "photo" },
  { key: "x2", category: "photo_other", title: "Other photo", hint: "Damage, missing parts, yard position", mode: "photo" },
  { key: "m", category: "seizure_memo", title: "Seizure memo", hint: "Scan all pages", mode: "scan" },
  { key: "d", category: "other", title: "Other document", hint: "Scan all pages", mode: "scan" },
]

export default function Attach() {
  useSensitiveScreen("attach")
  const { id, plate } = useLocalSearchParams<{ id: string, plate?: string }>()
  const { add } = useOutbox()
  const [shots, setShots] = useState<Record<string, Capture>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const count = Object.keys(shots).length

  const submit = async () => {
    setSaving(true)
    setError(null)
    try {
      const files: OutboxFile[] = SLOTS.flatMap((s) => (shots[s.key] ? [{ ...shots[s.key]!, category: s.category }] : []))
      await add(`Add ${files.length} file(s) to ${plate ?? "vehicle"}`, { kind: "attach", caseId: id }, files)
      router.back()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <Muted>Photos are added, never replaced: earlier proofs stay on record.</Muted>
      <Gap />
      {SLOTS.map((s) => (
        <EvidenceSlot
          key={s.key}
          label={s.category}
          title={s.title}
          hint={s.hint}
          mode={s.mode}
          value={shots[s.key] ?? null}
          onChange={(c) =>
            setShots((p) => {
              const n = { ...p }
              if (c) n[s.key] = c
              else delete n[s.key]
              return n
            })
          }
        />
      ))}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button title={`Send ${count} file(s)`} onPress={() => void submit()} loading={saving} disabled={count === 0} testID="sendAttach" />
    </Screen>
  )
}
