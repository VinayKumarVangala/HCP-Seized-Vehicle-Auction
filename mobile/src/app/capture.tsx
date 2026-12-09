/**
 * Guided evidence photo: framing guide, torch, review before use. Photos are taken in the app
 * only (no gallery import for evidence, FEAT_MOBILE §6).
 */
import { CameraView, useCameraPermissions } from "expo-camera"
import * as Location from "expo-location"
import { router, useLocalSearchParams } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { Image, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { resolvePhoto } from "@/lib/capture-request"
import { errorText } from "@/lib/hooks"
import { processPhoto, type Capture } from "@/lib/media"
import { Alert, Button, colors, font, space } from "@/ui"
import { useSensitiveScreen } from "@/lib/secure"

export default function CaptureScreen() {
  useSensitiveScreen("capture")
  const { label = "photo", title = "Photo", hint = "" } = useLocalSearchParams<{ label: string, title: string, hint: string }>()
  const [perm, requestPerm] = useCameraPermissions()
  const cam = useRef<CameraView>(null)
  const [torch, setTorch] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [shot, setShot] = useState<Capture | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined)
  const done = useRef(false)

  // The default picture size on many phones is small (1440×1080 on the A23). Use the largest
  // the camera offers; processPhoto then scales the long edge down to 2048.
  const onReady = async () => {
    setReady(true)
    if (pictureSize || !cam.current) return
    try {
      const sizes = await cam.current.getAvailablePictureSizesAsync()
      const area = (s: string) => s.split("x").map(Number).reduce((a, b) => a * b, 1)
      const best = sizes.filter((s) => /^\d+x\d+$/.test(s)).sort((a, b) => area(b) - area(a))[0]
      if (best) setPictureSize(best)
    } catch {
      // keep the camera default
    }
  }

  useEffect(() => {
    void Location.requestForegroundPermissionsAsync().catch(() => undefined)
    // Leaving without a photo resolves the request as cancelled
    return () => {
      if (!done.current) resolvePhoto(null)
    }
  }, [])

  const take = async () => {
    if (!cam.current) return
    setBusy(true)
    setError(null)
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.9, exif: false, shutterSound: false })
      setShot(await processPhoto(pic.uri, pic.width, pic.height, label))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const use = () => {
    done.current = true
    resolvePhoto(shot)
    router.back()
  }

  if (!perm) return <View style={styles.black} />
  if (!perm.granted)
    return (
      <SafeAreaView style={styles.permission}>
        <Alert tone="warning">SVAMS Field needs the camera to take evidence photos.</Alert>
        <Button title="Allow camera" onPress={() => void requestPerm()} />
        <View style={{ height: space.md }} />
        <Button title="Cancel" variant="secondary" onPress={() => router.back()} />
      </SafeAreaView>
    )

  return (
    <SafeAreaView style={styles.black} edges={["top", "bottom"]}>
      <View style={styles.top}>
        <Text style={styles.title}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <View style={styles.viewport}>
        {shot ? (
          <Image source={{ uri: shot.uri }} style={styles.fill} resizeMode="contain" accessibilityLabel="Photo taken" />
        ) : (
          <CameraView ref={cam} style={styles.fill} facing="back" enableTorch={torch} pictureSize={pictureSize} onCameraReady={() => void onReady()} />
        )}
        {!shot ? (
          <View pointerEvents="none" style={styles.guide}>
            <View style={[styles.corner, styles.tl]} />
            <View style={[styles.corner, styles.tr]} />
            <View style={[styles.corner, styles.bl]} />
            <View style={[styles.corner, styles.br]} />
          </View>
        ) : null}
      </View>
      {error ? (
        <View style={styles.err}>
          <Alert tone="danger">{error}</Alert>
        </View>
      ) : null}
      {shot ? (
        <View style={styles.bottom}>
          <Text style={styles.meta}>
            {(shot.size / 1024).toFixed(0)} KB ·{" "}
            {shot.latitude !== null ? `GPS ±${Math.round(shot.accuracy ?? 0)} m` : "No GPS fix"}
            {shot.mockedLocation ? " · mock location!" : ""}
          </Text>
          <Text style={styles.meta}>Check it is sharp and readable before using it.</Text>
          <View style={styles.row}>
            <Button title="Retake" variant="secondary" onPress={() => setShot(null)} style={styles.flex} />
            <Button title="Use photo" onPress={use} style={styles.flex} testID="usePhoto" />
          </View>
        </View>
      ) : (
        <View style={styles.bottom}>
          <View style={styles.row}>
            <Button title={torch ? "Torch on" : "Torch off"} variant="secondary" onPress={() => setTorch((t) => !t)} style={styles.flex} small />
            <Button title="Cancel" variant="secondary" onPress={() => router.back()} style={styles.flex} small />
          </View>
          <Button title="Take photo" variant="gold" onPress={take} loading={busy} disabled={!ready} testID="shutter" />
        </View>
      )}
    </SafeAreaView>
  )
}

const C = 36
const styles = StyleSheet.create({
  flex: { flex: 1 },
  black: { flex: 1, backgroundColor: colors.black },
  permission: { flex: 1, padding: space.lg, justifyContent: "center", backgroundColor: colors.bg },
  top: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  title: { color: colors.white, fontSize: font.xl, fontWeight: "800" },
  hint: { color: "#e5e7eb", fontSize: font.md, marginTop: 2 },
  viewport: { flex: 1 },
  fill: { flex: 1 },
  guide: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, margin: space.xl },
  corner: { position: "absolute", width: C, height: C, borderColor: colors.gold },
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4 },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4 },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4 },
  err: { paddingHorizontal: space.lg },
  bottom: { padding: space.lg, gap: space.sm },
  row: { flexDirection: "row", gap: space.sm },
  meta: { color: "#e5e7eb", fontSize: font.sm },
})
