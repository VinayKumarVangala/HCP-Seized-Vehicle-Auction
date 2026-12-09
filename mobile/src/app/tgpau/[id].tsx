/** SHO: attach the TGPAU check result scan and record the outcome (phase 02). */
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import type { TgpauResult } from "@shared/types"
import { errorText } from "@/lib/hooks"
import { today } from "@/lib/labels"
import type { Capture } from "@/lib/media"
import { useOutbox } from "@/lib/outbox"
import { Alert, Button, Choice, Field, Gap, Muted, Screen, Title } from "@/ui"
import { EvidenceSlot } from "@/ui/EvidenceSlot"
import { useSensitiveScreen } from "@/lib/secure"

const RESULTS: readonly { value: TgpauResult, label: string }[] = [
  { value: "clear", label: "Clear" },
  { value: "record_found", label: "Record found" },
  { value: "inconclusive", label: "Inconclusive" },
  { value: "further_required", label: "Further check" },
]

export default function Tgpau() {
  useSensitiveScreen("tgpau")
  const { id, plate } = useLocalSearchParams<{ id: string, plate?: string }>()
  const { add } = useOutbox()
  const [result, setResult] = useState<TgpauResult | "">("")
  const [date, setDate] = useState(today())
  const [ref, setRef] = useState("")
  const [notes, setNotes] = useState("")
  const [scan, setScan] = useState<Capture | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!result) return setError("Choose the result.")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today()) return setError("Enter the date as YYYY-MM-DD, not in the future.")
    setSaving(true)
    setError(null)
    try {
      await add(
        `${plate ? `${plate} · ` : ""}TGPAU result: ${RESULTS.find((r) => r.value === result)?.label}`,
        {
          kind: "tgpau",
          caseId: id,
          input: { verificationResult: result, verificationDate: date, referenceNumber: ref || undefined, resultNotes: notes || undefined },
        },
        scan ? [{ ...scan, category: "tgpau_result" }] : [],
      )
      router.back()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      {plate ? <Title>{plate}</Title> : null}
      <Muted>The outcome changes the case status, so the server re-checks the stage when it arrives.</Muted>
      <Gap />
      <EvidenceSlot label="tgpau" title="TGPAU result" hint="Scan the printed result" mode="scan" value={scan} onChange={setScan} required />
      <Choice label="Result *" options={RESULTS} value={result} onChange={setResult} />
      <Field label="Date checked *" value={date} onChangeText={setDate} hint="YYYY-MM-DD" />
      <Field label="Reference number" value={ref} onChangeText={setRef} autoCapitalize="characters" />
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline autoCapitalize="sentences" />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button title="Save to Outbox and send" onPress={() => void submit()} loading={saving} />
    </Screen>
  )
}
