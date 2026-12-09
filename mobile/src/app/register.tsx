/**
 * SHO: register a vehicle at the spot with guided photos and the seizure memo
 * (FEAT_MOBILE §3, case-study phase 01). Works offline: the record and photos go to the
 * Outbox and the collection number is issued by the server when it arrives.
 */
import { router } from "expo-router"
import { useState } from "react"
import { Alert as Confirm, StyleSheet, Text } from "react-native"
import type { CollectionNature, DuplicateHit, VehicleDocumentCategory, VehicleTypeCode } from "@shared/types"
import { api, ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { errorText } from "@/lib/hooks"
import { NATURES, today, VEHICLE_TYPES } from "@/lib/labels"
import type { Capture } from "@/lib/media"
import { useOutbox, type OutboxFile } from "@/lib/outbox"
import { Alert, Button, Card, Choice, colors, Field, font, Gap, Muted, Screen, space } from "@/ui"
import { EvidenceSlot } from "@/ui/EvidenceSlot"
import { useSensitiveScreen } from "@/lib/secure"

const SHOTS: readonly { category: VehicleDocumentCategory, title: string, hint: string, mode: "photo" | "scan" }[] = [
  { category: "photo_front", title: "Front", hint: "Whole vehicle from the front, number plate readable", mode: "photo" },
  { category: "photo_rear", title: "Rear", hint: "Whole vehicle from the back, number plate readable", mode: "photo" },
  { category: "photo_chassis", title: "Chassis number", hint: "Fill the frame with the stamped chassis number", mode: "photo" },
  { category: "photo_odometer", title: "Odometer", hint: "Reading clearly visible (skip if none)", mode: "photo" },
  { category: "seizure_memo", title: "Seizure memo / panchanama", hint: "Scan all pages; saved as one PDF", mode: "scan" },
]

type Shots = Partial<Record<VehicleDocumentCategory, Capture>>

export default function Register() {
  useSensitiveScreen("register")
  const { can } = useAuth()
  const { add, online } = useOutbox()
  const [shots, setShots] = useState<Shots>({})
  const [f, setF] = useState({
    registrationNumber: "",
    chassisNumber: "",
    engineNumber: "",
    make: "",
    model: "",
    color: "",
    year: "",
    collectionLocation: "",
    collectionDate: today(),
    collectionReason: "",
    firNumber: "",
    storageLocation: "",
    ownerName: "",
  })
  const [vehicleType, setVehicleType] = useState<VehicleTypeCode | "">("")
  const [nature, setNature] = useState<CollectionNature | "">("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dups, setDups] = useState<DuplicateHit[] | null>(null)
  const [checking, setChecking] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (!can("vehicle:create"))
    return (
      <Screen>
        <Alert tone="warning">Only the station SHO registers vehicles.</Alert>
      </Screen>
    )

  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }))

  const checkDuplicates = async () => {
    setChecking(true)
    setNote(null)
    try {
      const r = await api.duplicates({
        registrationNumber: f.registrationNumber || undefined,
        chassisNumber: f.chassisNumber || undefined,
        engineNumber: f.engineNumber || undefined,
      })
      setDups(r.data)
    } catch (e) {
      setDups(null)
      setNote(e instanceof ApiError && e.isNetwork ? "Offline: the server checks for duplicates when the record arrives." : errorText(e))
    } finally {
      setChecking(false)
    }
  }

  const validate = (): boolean => {
    const e: Record<string, string> = {}
    if (f.chassisNumber.trim().length < 5) e.chassisNumber = "Enter at least the last 5 characters"
    if (f.make.trim().length < 2) e.make = "Enter the make"
    if (f.color.trim().length < 2) e.color = "Enter the colour"
    if (!vehicleType) e.vehicleType = "Choose the type"
    if (!nature) e.collectionNature = "Choose how it was collected"
    if (f.collectionLocation.trim().length < 3) e.collectionLocation = "Enter where it was collected"
    if (f.storageLocation.trim().length < 2) e.storageLocation = "Enter where it is kept"
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.collectionDate) || f.collectionDate > today())
      e.collectionDate = "Use YYYY-MM-DD, not in the future"
    if (f.year && !/^\d{4}$/.test(f.year)) e.year = "Four digits"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const files: OutboxFile[] = SHOTS.flatMap((s) => {
        const c = shots[s.category]
        return c ? [{ ...c, category: s.category }] : []
      })
      const title = `Register ${f.registrationNumber || `chassis …${f.chassisNumber.slice(-5)}`} (${f.make})`
      await add(
        title,
        {
          kind: "register",
          input: {
            registrationNumber: f.registrationNumber || undefined,
            chassisNumber: f.chassisNumber,
            engineNumber: f.engineNumber || undefined,
            vehicleType,
            make: f.make,
            model: f.model || undefined,
            year: f.year || undefined,
            color: f.color,
            ownerName: f.ownerName || undefined,
            collectionNature: nature,
            collectionDate: f.collectionDate,
            collectionLocation: f.collectionLocation,
            collectionReason: f.collectionReason || undefined,
            firNumber: f.firNumber || undefined,
            storageLocation: f.storageLocation,
          },
        },
        files,
      )
      router.replace("/outbox")
    } catch (e) {
      setNote(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  const confirmSubmit = () => {
    const missing = SHOTS.filter((s) => s.category !== "photo_odometer" && !shots[s.category]).map((s) => s.title)
    if (missing.length === 0) return void submit()
    // Proofs are optional when recorded and flagged (R-022): caution, do not block
    Confirm.alert("Some proofs are missing", `${missing.join(", ")}. You can add them later from the vehicle's page.`, [
      { text: "Go back", style: "cancel" },
      { text: "Save anyway", onPress: () => void submit() },
    ])
  }

  const taken = SHOTS.filter((s) => shots[s.category]).length

  return (
    <Screen>
      {!online ? <Alert tone="warning">Offline. The record is saved to the Outbox; the collection number is issued when it reaches the server.</Alert> : null}
      <Text style={styles.step}>1 · Photos and memo ({taken}/{SHOTS.length})</Text>
      {SHOTS.map((s) => (
        <EvidenceSlot
          key={s.category}
          label={s.category}
          title={s.title}
          hint={s.hint}
          mode={s.mode}
          required={s.category !== "photo_odometer"}
          value={shots[s.category] ?? null}
          onChange={(c) =>
            setShots((p) => {
              const n = { ...p }
              if (c) n[s.category] = c
              else delete n[s.category]
              return n
            })
          }
        />
      ))}

      <Text style={styles.step}>2 · Vehicle</Text>
      <Card>
        <Field label="Registration number" value={f.registrationNumber} onChangeText={set("registrationNumber")} autoCapitalize="characters" placeholder="TS09AB1234 (blank if none)" />
        <Field label="Chassis number *" value={f.chassisNumber} onChangeText={set("chassisNumber")} autoCapitalize="characters" error={errors.chassisNumber} hint="Full number, or at least the last 5" />
        <Field label="Engine number" value={f.engineNumber} onChangeText={set("engineNumber")} autoCapitalize="characters" />
        <Button title="Check for duplicates" variant="secondary" small onPress={() => void checkDuplicates()} loading={checking} disabled={!f.chassisNumber && !f.registrationNumber} />
        <Gap size={space.sm} />
        {dups && dups.length === 0 ? <Alert tone="success">No existing record with these numbers.</Alert> : null}
        {dups && dups.length > 0 ? (
          <Alert tone="danger">
            {dups.map((d) => `Already registered as ${d.collectionNumber} at ${d.stationName} (${d.field})`).join("\n")}
          </Alert>
        ) : null}
        {note ? <Alert tone="info">{note}</Alert> : null}
        <Choice label="Type *" options={VEHICLE_TYPES} value={vehicleType} onChange={setVehicleType} error={errors.vehicleType} />
        <Field label="Make *" value={f.make} onChangeText={set("make")} autoCapitalize="words" error={errors.make} placeholder="e.g. Honda" />
        <Field label="Model" value={f.model} onChangeText={set("model")} autoCapitalize="words" />
        <Field label="Colour *" value={f.color} onChangeText={set("color")} autoCapitalize="words" error={errors.color} />
        <Field label="Year" value={f.year} onChangeText={set("year")} keyboardType="number-pad" error={errors.year} />
        <Field label="Owner name (if known)" value={f.ownerName} onChangeText={set("ownerName")} autoCapitalize="words" />
      </Card>

      <Text style={styles.step}>3 · Collection</Text>
      <Card>
        <Choice label="How collected *" options={NATURES} value={nature} onChange={setNature} error={errors.collectionNature} />
        <Field label="Date collected *" value={f.collectionDate} onChangeText={set("collectionDate")} error={errors.collectionDate} hint="YYYY-MM-DD" />
        <Field label="Where collected *" value={f.collectionLocation} onChangeText={set("collectionLocation")} autoCapitalize="sentences" error={errors.collectionLocation} />
        <Field label="Reason" value={f.collectionReason} onChangeText={set("collectionReason")} autoCapitalize="sentences" />
        <Field label="FIR number" value={f.firNumber} onChangeText={set("firNumber")} autoCapitalize="characters" />
        <Field label="Kept at (yard / bay) *" value={f.storageLocation} onChangeText={set("storageLocation")} autoCapitalize="sentences" error={errors.storageLocation} />
      </Card>
      {Object.keys(errors).length ? <Alert tone="danger">Fix the fields marked above.</Alert> : null}
      <Button title="Save to Outbox and send" onPress={confirmSubmit} loading={saving} testID="saveRegister" />
      <Gap />
      <Muted>The server checks permission, station and duplicates when the record arrives. The Outbox shows the collection number or the reason it was refused.</Muted>
    </Screen>
  )
}

const styles = StyleSheet.create({
  step: { fontSize: font.lg, fontWeight: "800", color: colors.primary, marginTop: space.md, marginBottom: space.sm },
})
