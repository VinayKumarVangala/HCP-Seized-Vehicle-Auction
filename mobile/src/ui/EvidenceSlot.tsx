import { useState } from "react"
import { Image, StyleSheet, Text, View } from "react-native"
import { requestPhoto } from "@/lib/capture-request"
import { errorText } from "@/lib/hooks"
import { discardLocal, scanDocument, type Capture } from "@/lib/media"
import { Button } from "./index"
import { colors, font, radius, space } from "./theme"

interface Props {
  label: string
  title: string
  hint: string
  value: Capture | null
  onChange: (c: Capture | null) => void
  /** "photo" opens the guided camera; "scan" opens the document scanner (PDF) */
  mode?: "photo" | "scan"
  required?: boolean
}

/** One proof in a shot checklist: shows what is missing, lets the officer take or retake it */
export function EvidenceSlot({ label, title, hint, value, onChange, mode = "photo", required = false }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const capture = async () => {
    setError(null)
    setBusy(true)
    try {
      const c = mode === "scan" ? await scanDocument(label) : await requestPhoto({ label, title, hint })
      if (c) {
        if (value) discardLocal(value.uri)
        onChange(c)
      }
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    if (value) discardLocal(value.uri)
    onChange(null)
  }

  return (
    <View style={[styles.slot, value ? styles.done : required ? styles.missing : null]}>
      <View style={styles.head}>
        {value && value.mimeType === "image/jpeg" ? (
          <Image source={{ uri: value.uri }} style={styles.thumb} accessibilityLabel={`${title} photo`} />
        ) : (
          <View style={[styles.thumb, styles.placeholder]}>
            <Text style={styles.placeholderText}>{value ? "PDF" : mode === "scan" ? "▤" : "◎"}</Text>
          </View>
        )}
        <View style={styles.body}>
          <Text style={styles.title}>
            {value ? "✓ " : ""}
            {title}
            {required && !value ? " (needed)" : ""}
          </Text>
          <Text style={styles.hint}>
            {value ? `${(value.size / 1024).toFixed(0)} KB · ${value.latitude !== null ? "GPS recorded" : "no GPS"}` : hint}
          </Text>
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.row}>
        <Button
          small
          title={value ? "Retake" : mode === "scan" ? "Scan document" : "Take photo"}
          variant={value ? "secondary" : "primary"}
          onPress={() => void capture()}
          loading={busy}
          style={styles.flex}
        />
        {value ? <Button small title="Remove" variant="ghost" onPress={remove} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  slot: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space.md,
    marginBottom: space.sm,
    gap: space.sm,
  },
  done: { borderColor: colors.success },
  missing: { borderColor: colors.gold },
  head: { flexDirection: "row", gap: space.md, alignItems: "center" },
  thumb: { width: 64, height: 64, borderRadius: radius.sm, backgroundColor: colors.primarySoft },
  placeholder: { alignItems: "center", justifyContent: "center" },
  placeholderText: { fontSize: 24, color: colors.primary, fontWeight: "800" },
  body: { flex: 1 },
  title: { fontSize: font.lg, fontWeight: "700", color: colors.text },
  hint: { fontSize: font.sm, color: colors.muted, marginTop: 2 },
  error: { color: colors.danger, fontSize: font.sm, fontWeight: "600" },
  row: { flexDirection: "row", gap: space.sm, alignItems: "center" },
})
