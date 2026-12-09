/** SHO: record how a notice was served, with the acknowledgement or affixture photo (phase 03). Queued. */
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import type { ServiceOutcome } from "@shared/types"
import { errorText } from "@/lib/hooks"
import { today } from "@/lib/labels"
import type { Capture } from "@/lib/media"
import { useOutbox } from "@/lib/outbox"
import { Alert, Button, Choice, Field, Gap, Muted, Screen, Title } from "@/ui"
import { EvidenceSlot } from "@/ui/EvidenceSlot"
import { useSensitiveScreen } from "@/lib/secure"

const OUTCOMES: readonly { value: ServiceOutcome, label: string }[] = [
  { value: "service_confirmed", label: "Served" },
  { value: "service_failed", label: "Could not serve" },
  { value: "returned_undelivered", label: "Returned undelivered" },
]

export default function NoticeService() {
  useSensitiveScreen("notice")
  const { id, seq, plate } = useLocalSearchParams<{ id: string, seq: string, plate?: string }>()
  const { add } = useOutbox()
  const [outcome, setOutcome] = useState<ServiceOutcome | "">("")
  const [date, setDate] = useState(today())
  const [ackNo, setAckNo] = useState("")
  const [reason, setReason] = useState("")
  const [proof, setProof] = useState<Capture | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!outcome) return setError("Choose the outcome.")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today()) return setError("Enter the service date as YYYY-MM-DD, not in the future.")
    if (outcome !== "service_confirmed" && reason.trim().length < 3) return setError("Say why it was not served.")
    setSaving(true)
    setError(null)
    try {
      await add(
        `${plate ? `${plate} · ` : ""}Notice ${seq} service: ${OUTCOMES.find((o) => o.value === outcome)?.label}`,
        {
          kind: "notice_service",
          caseId: id,
          seq: Number(seq),
          input: {
            serviceStatus: outcome,
            serviceDate: date,
            acknowledgmentNumber: ackNo || undefined,
            returnedReason: outcome === "service_confirmed" ? undefined : reason,
          },
        },
        proof ? [{ ...proof, category: "notice_acknowledgement" }] : [],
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
      <Muted>Notice {seq}. Recorded once; the server refuses it if the case has moved on.</Muted>
      <Gap />
      <Choice label="Outcome *" options={OUTCOMES} value={outcome} onChange={setOutcome} />
      <Field label="Service date *" value={date} onChangeText={setDate} hint="YYYY-MM-DD" />
      <Field label="Acknowledgement / postal number" value={ackNo} onChangeText={setAckNo} autoCapitalize="characters" />
      {outcome && outcome !== "service_confirmed" ? (
        <Field label="Reason *" value={reason} onChangeText={setReason} multiline autoCapitalize="sentences" />
      ) : null}
      <EvidenceSlot
        label="notice_ack"
        title={outcome === "service_confirmed" ? "Acknowledgement or affixture photo" : "Returned cover / proof"}
        hint="Signed acknowledgement, or the notice fixed at the address"
        value={proof}
        onChange={setProof}
      />
      <EvidenceSlot label="notice_ack_scan" title="…or scan the acknowledgement" hint="Use for paper slips" mode="scan" value={null} onChange={(c) => c && setProof(c)} />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <Button title="Save to Outbox and send" onPress={() => void submit()} loading={saving} testID="saveNotice" />
    </Screen>
  )
}
