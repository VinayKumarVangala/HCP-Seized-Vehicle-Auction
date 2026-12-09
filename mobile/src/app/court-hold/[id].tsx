/**
 * Record a court stay on a vehicle. Online only: it blocks disposal, so it must reach the server
 * now, not sit in a queue (FEAT_MOBILE §3).
 */
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { api } from "@/lib/api"
import { useSave } from "@/lib/hooks"
import { today } from "@/lib/labels"
import { useOutbox } from "@/lib/outbox"
import { Alert, Button, Field, Gap, Muted, Screen, Title } from "@/ui"

export default function CourtHold() {
  const { id, plate } = useLocalSearchParams<{ id: string, plate?: string }>()
  const { online } = useOutbox()
  const [courtName, setCourtName] = useState("")
  const [caseNumber, setCaseNumber] = useState("")
  const [stayDate, setStayDate] = useState(today())
  const [hearing, setHearing] = useState("")
  const [reason, setReason] = useState("")
  const s = useSave()

  const submit = async () => {
    const ok = await s.run(() =>
      api.placeCourtHold({
        caseId: id,
        courtName,
        caseNumber,
        stayOrderDate: stayDate,
        nextHearingDate: hearing || undefined,
        stayReason: reason,
      }),
    )
    if (ok) router.back()
  }

  return (
    <Screen>
      {plate ? <Title>{plate}</Title> : null}
      {!online ? <Alert tone="warning">Offline. A court hold must reach the server immediately; try again when connected.</Alert> : null}
      <Muted>The signed stay order is uploaded on the web app. This records the hold now so no disposal can proceed.</Muted>
      <Gap />
      {s.error ? <Alert tone="danger">{s.error}</Alert> : null}
      <Field label="Court *" value={courtName} onChangeText={setCourtName} autoCapitalize="words" error={s.field("courtName")} />
      <Field label="Case number *" value={caseNumber} onChangeText={setCaseNumber} autoCapitalize="characters" error={s.field("caseNumber")} />
      <Field label="Stay order date *" value={stayDate} onChangeText={setStayDate} hint="YYYY-MM-DD" error={s.field("stayOrderDate")} />
      <Field label="Next hearing" value={hearing} onChangeText={setHearing} hint="YYYY-MM-DD" error={s.field("nextHearingDate")} />
      <Field label="Reason for stay *" value={reason} onChangeText={setReason} multiline autoCapitalize="sentences" error={s.field("stayReason")} hint="At least 10 characters" />
      <Button title="Record court hold" variant="danger" onPress={() => void submit()} loading={s.busy} disabled={!online || !courtName || !caseNumber || reason.trim().length < 10} />
    </Screen>
  )
}
