/**
 * Auction Inspector: inspection card (phase 08). Chassis match, Scrap / Roadworthy, certificate.
 * Queued: the server re-checks the assignment and stage when it arrives.
 */
import { router, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { Image, StyleSheet, Text, View } from "react-native"
import type { CaseStatus, Classification } from "@shared/types"
import { api, fileSource } from "@/lib/api"
import { errorText, useLoad } from "@/lib/hooks"
import { makeModel, plate, today } from "@/lib/labels"
import type { Capture } from "@/lib/media"
import { useOutbox } from "@/lib/outbox"
import { Alert, Button, Card, Choice, colors, Field, font, Gap, KeyValue, Loading, Muted, Screen, space } from "@/ui"
import { EvidenceSlot } from "@/ui/EvidenceSlot"
import { useSensitiveScreen } from "@/lib/secure"

const YES_NO = [
  { value: "yes", label: "Matches" },
  { value: "no", label: "Does not match" },
] as const

/** Calendar day (YYYY-MM-DD) of a timestamp in India time, as the server compares it. */
const day10 = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10)

/** Stages where the server still accepts an inspection card (server/src/lib/rto.ts CLASSIFIABLE). */
const INSPECTION_STAGE: readonly CaseStatus[] = ["rto_forwarded", "scrap", "roadworthy"]

const CLASSES: readonly { value: Classification, label: string }[] = [
  { value: "roadworthy", label: "Roadworthy" },
  { value: "scrap", label: "Scrap" },
]

export default function Inspect() {
  useSensitiveScreen("inspect")
  const { batchId, caseId, run } = useLocalSearchParams<{ batchId: string, caseId: string, run?: string }>()
  const b = useLoad(() => api.rtoBatch(batchId), [batchId])
  const { add, items } = useOutbox()
  const [match, setMatch] = useState<"yes" | "no" | "">("")
  const [cls, setCls] = useState<Classification | "">("")
  const [date, setDate] = useState(today())
  const [certNo, setCertNo] = useState("")
  const [certDate, setCertDate] = useState("")
  const [remarks, setRemarks] = useState("")
  const [override, setOverride] = useState("")
  const [cert, setCert] = useState<Capture | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Classified vehicles open in "add certificate" mode; the full card only while still at inspection
  const [editCard, setEditCard] = useState(false)

  const v = b.data?.vehicles.find((x) => x.caseId === caseId)

  useEffect(() => {
    if (!v) return
    if (v.classification) setCls(v.classification)
    if (v.certificateNumber) setCertNo(v.certificateNumber)
    if (v.certificateDate) setCertDate(v.certificateDate.slice(0, 10))
    if (v.inspectionDate) setDate(v.inspectionDate.slice(0, 10))
    if (v.remarks) setRemarks(v.remarks)
    if (v.chassisMatches !== null) setMatch(v.chassisMatches ? "yes" : "no")
  }, [v])

  if (b.loading && !b.data) return <Loading />
  if (!v)
    return (
      <Screen>
        <Alert tone="danger">{b.error ?? "This vehicle is not in the batch."}</Alert>
      </Screen>
    )

  const canEditCard = INSPECTION_STAGE.includes(v.status)
  const certOnly = Boolean(v.classification) && !editCard
  const reclassify = Boolean(v.classification && cls && cls !== v.classification)

  const queuedIds = new Set(
    items
      .filter((i) => i.payload.kind === "classify" && i.payload.batchId === batchId && i.status !== "accepted")
      .map((i) => (i.payload.kind === "classify" ? i.payload.caseId : "")),
  )

  const saveCertificate = async () => {
    if (!cert) return setError("Scan the certificate first.")
    if (certDate && (!/^\d{4}-\d{2}-\d{2}$/.test(certDate) || certDate > today())) return setError("Certificate date: YYYY-MM-DD, not in the future.")
    if (certDate && !certNo) return setError("Enter the certificate number for the certificate date.")
    setSaving(true)
    setError(null)
    try {
      await add(
        `Certificate ${plate(v)}${certNo ? ` (${certNo})` : ""}`,
        { kind: "certificate", batchId, caseId, input: { certificateNumber: certNo || undefined, certificateDate: certDate || undefined } },
        [{ ...cert, category: "certificate" }],
      )
      router.back()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const submit = async () => {
    if (!match) return setError("Say whether the chassis number matches.")
    if (!cls) return setError("Choose Roadworthy or Scrap.")
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today()) return setError("Inspection date: YYYY-MM-DD, not in the future.")
    const forwarded = b.data?.forwardedAt ? day10(b.data.forwardedAt) : null
    if (forwarded && date < forwarded) return setError(`The batch was forwarded on ${forwarded}; the inspection cannot be earlier.`)
    if (certDate && (!/^\d{4}-\d{2}-\d{2}$/.test(certDate) || certDate > today())) return setError("Certificate date: YYYY-MM-DD, not in the future.")
    if (certDate && certDate < date) return setError("The certificate cannot be dated before the inspection.")
    if (certDate && !certNo) return setError("Enter the certificate number for the certificate date.")
    if (reclassify && !override.trim()) return setError(`Already ${v.classification}. Give a reason to change it.`)
    setSaving(true)
    setError(null)
    try {
      await add(
        `Inspection ${plate(v)}: ${cls}`,
        {
          kind: "classify",
          batchId,
          caseId,
          input: {
            classification: cls,
            inspectionDate: date,
            chassisMatches: match === "yes",
            certificateNumber: certNo || undefined,
            certificateDate: certDate || undefined,
            remarks: remarks || undefined,
            overrideReason: reclassify ? override : undefined,
          },
        },
        cert ? [{ ...cert, category: "certificate" }] : [],
      )
      const next = run
        ? b.data?.vehicles.find((x) => !x.classification && x.caseId !== caseId && !queuedIds.has(x.caseId))
        : undefined
      if (next) router.replace({ pathname: "/inspect", params: { batchId, caseId: next.caseId, run: "1" } })
      else router.back()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <Card>
        <Text style={styles.plate}>{plate(v)}</Text>
        <Text style={styles.sub}>
          {[makeModel(v), v.color, v.year].filter(Boolean).join(" · ")}
        </Text>
        {v.photoFileId ? <Image source={fileSource(v.photoFileId)} style={styles.photo} accessibilityLabel="Station photo" /> : null}
        <KeyValue label="Chassis on record" value={v.chassisNumber} />
        <KeyValue label="Engine on record" value={v.engineNumber} />
        <KeyValue label="Station / yard" value={`${v.stationName}${v.storageLocation ? ` · ${v.storageLocation}` : ""}`} />
      </Card>
      {v.classification ? (
        <Alert tone={v.certificateFileId ? "success" : "warning"}>
          {`Inspected${v.inspectionDate ? ` on ${v.inspectionDate.slice(0, 10)}` : ""}${v.inspectedByName ? ` by ${v.inspectedByName}` : ""}: ${v.classification === "scrap" ? "Scrap" : "Roadworthy"}. `}
          {v.certificateFileId ? "Certificate on file. A new scan replaces it." : "Certificate missing: scan it below and save."}
        </Alert>
      ) : null}
      {queuedIds.has(caseId) ? <Alert tone="warning">An inspection card for this vehicle is already in the Outbox.</Alert> : null}
      {certOnly ? null : (
        <>
          <Choice label="Chassis number on the vehicle *" options={YES_NO} value={match} onChange={setMatch} />
          {match === "no" ? <Alert tone="warning">Record what you found in the remarks. The case is flagged for the auction cell.</Alert> : null}
          <Choice label="Classification *" options={CLASSES} value={cls} onChange={setCls} />
          {reclassify ? <Field label="Reason to change the classification *" value={override} onChangeText={setOverride} multiline autoCapitalize="sentences" /> : null}
          <Field label="Inspection date *" value={date} onChangeText={setDate} hint="YYYY-MM-DD" />
        </>
      )}
      <EvidenceSlot label="certificate" title="Certificate" hint="Scan the signed scrap / roadworthy certificate" mode="scan" value={cert} onChange={setCert} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Field label="Certificate no." value={certNo} onChangeText={setCertNo} autoCapitalize="characters" />
        </View>
        <View style={styles.flex}>
          <Field label="Certificate date" value={certDate} onChangeText={setCertDate} placeholder="YYYY-MM-DD" />
        </View>
      </View>
      {certOnly ? null : <Field label="Remarks" value={remarks} onChangeText={setRemarks} multiline autoCapitalize="sentences" />}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {certOnly ? (
        <>
          <Button title="Save certificate to Outbox" onPress={() => void saveCertificate()} loading={saving} disabled={!cert} testID="saveCertificate" />
          {canEditCard ? (
            <>
              <Gap />
              <Button title="Change the inspection card" variant="ghost" small onPress={() => setEditCard(true)} />
            </>
          ) : (
            <Muted>The vehicle has moved past inspection, so only the certificate can be added.</Muted>
          )}
        </>
      ) : (
        <>
          <Button title={run ? "Save and next vehicle" : "Save to Outbox"} onPress={() => void submit()} loading={saving} testID="saveInspection" />
          <Gap />
          <Muted>A fresh chassis photo needs a new server endpoint for inspectors (FEAT_MOBILE §5.2); until then the certificate scan is the proof.</Muted>
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", gap: space.sm },
  plate: { fontSize: font.xxl, fontWeight: "800", color: colors.text },
  sub: { fontSize: font.md, color: colors.muted, marginBottom: space.sm },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 8, marginBottom: space.sm, backgroundColor: colors.primarySoft },
})
