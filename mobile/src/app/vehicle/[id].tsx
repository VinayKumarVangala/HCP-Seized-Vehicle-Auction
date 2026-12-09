import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { useCallback, useRef, useState } from "react"
import { Image, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"
import { api, fileSource } from "@/lib/api"
import { useLoad } from "@/lib/hooks"
import { useOutbox } from "@/lib/outbox"
import { day, makeModel, plate, statusTone, typeLabel, when } from "@/lib/labels"
import { Alert, Badge, Button, Card, colors, font, Gap, KeyValue, Loading, Muted, space } from "@/ui"
import { useSensitiveScreen } from "@/lib/secure"

export default function VehicleScreen() {
  useSensitiveScreen("vehicle")
  const { id } = useLocalSearchParams<{ id: string }>()
  const { lastSync } = useOutbox()
  const d = useLoad(() => api.vehicle(id), [id, lastSync])
  const [showHistory, setShowHistory] = useState(false)
  // Coming back from an online action (court hold) shows the new status
  const shown = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (shown.current) void d.reload()
      shown.current = true
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )
  const [showOwner, setShowOwner] = useState(false)
  const history = useLoad(() => (showHistory ? api.history(id) : Promise.resolve(null)), [id, showHistory])

  if (d.loading && !d.data) return <Loading />
  if (!d.data)
    return (
      <View style={styles.pad}>
        <Alert tone="danger">{d.error ?? "Not found"}</Alert>
        <Button title="Try again" onPress={() => void d.reload()} />
      </View>
    )

  const { case: c, vehicle: v, station, documents, actions, courtHolds, notices, schedule } = d.data
  const photos = documents.filter((doc) => doc.category.startsWith("photo_") && doc.file.mimeType.startsWith("image/"))
  const others = documents.filter((doc) => !photos.includes(doc))
  const activeHolds = courtHolds.filter((h) => h.status === "active")
  const serviceSeq = schedule.pendingService[0]

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.pad}
      refreshControl={<RefreshControl refreshing={d.loading} onRefresh={() => void d.reload()} />}
    >
      {d.error ? <Alert tone="danger">{d.error}</Alert> : null}
      <Text style={styles.plate}>{plate(v)}</Text>
      <Text style={styles.sub}>
        {[makeModel(v), v.color, typeLabel(v.vehicleType)].filter(Boolean).join(" · ")}
      </Text>
      <View style={styles.badges}>
        <Badge label={d.data.statusLabel} tone={statusTone(c.status)} />
        <Badge label={c.collectionNumber} />
      </View>
      {activeHolds.map((h) => (
        <Alert key={h.id} tone="danger">
          Court hold: {h.courtName}, {h.caseNumber} (stay {h.stayOrderDate}). No disposal while it is active.
        </Alert>
      ))}

      <Card title="Actions">
        {actions.addDocuments ? (
          <Button title="Add photos or documents" icon="◎" onPress={() => router.push({ pathname: "/attach/[id]", params: { id, plate: plate(v) } })} />
        ) : null}
        {actions.recordService && serviceSeq ? (
          <>
            <Gap size={space.sm} />
            <Button
              title={`Record service of notice ${serviceSeq}`}
              variant="secondary"
              onPress={() => router.push({ pathname: "/notice/[id]", params: { id, seq: String(serviceSeq), plate: plate(v) } })}
            />
          </>
        ) : null}
        {actions.recordTgpau ? (
          <>
            <Gap size={space.sm} />
            <Button title="Record TGPAU result" variant="secondary" onPress={() => router.push({ pathname: "/tgpau/[id]", params: { id, plate: plate(v) } })} />
          </>
        ) : null}
        {actions.placeCourtHold ? (
          <>
            <Gap size={space.sm} />
            <Button title="Record court hold" variant="danger" onPress={() => router.push({ pathname: "/court-hold/[id]", params: { id, plate: plate(v) } })} />
          </>
        ) : null}
        {!actions.addDocuments && !actions.recordService && !actions.recordTgpau && !actions.placeCourtHold ? (
          <Muted>No field action for you at this stage. Other steps are on the web app.</Muted>
        ) : null}
      </Card>

      <Card title={`Photos (${photos.length})`}>
        {photos.length === 0 ? <Muted>No photos yet.</Muted> : null}
        <View style={styles.grid}>
          {photos.map((p) => (
            <View key={p.id} style={styles.photoBox}>
              <Image source={fileSource(p.file.id)} style={styles.photo} accessibilityLabel={p.category} />
              <Text style={styles.photoLabel}>{p.category.replace("photo_", "")}</Text>
            </View>
          ))}
        </View>
        {others.map((o) => (
          <KeyValue key={o.id} label={o.category.replace(/_/g, " ")} value={`${o.file.fileName} · ${when(o.addedAt)}`} />
        ))}
      </Card>

      <Card title="Collection">
        <KeyValue label="Station" value={station.name} />
        <KeyValue label="Nature" value={c.collectionNature} />
        <KeyValue label="Date" value={day(c.collectionDate)} />
        <KeyValue label="Where" value={c.collectionLocation} />
        <KeyValue label="Kept at" value={c.storageLocation} />
        <KeyValue label="FIR" value={c.firNumber} />
        <KeyValue label="Chassis" value={v.chassisNumber} />
        <KeyValue label="Engine" value={v.engineNumber} />
      </Card>

      <Card title="Owner">
        {showOwner ? (
          <>
            <KeyValue label="Name" value={v.ownerName} />
            <KeyValue label="Address" value={v.ownerAddress} />
            <KeyValue label="Phone" value={v.ownerPhone} />
          </>
        ) : (
          <Button title="Show owner details" variant="ghost" small onPress={() => setShowOwner(true)} />
        )}
      </Card>

      {notices.length ? (
        <Card title="Notices">
          {notices.map((n) => (
            <KeyValue key={n.id} label={`Notice ${n.noticeSequence}`} value={`${n.noticeNumber} · ${n.serviceStatus.replace(/_/g, " ")}`} />
          ))}
        </Card>
      ) : null}

      <Card title="History">
        {!showHistory ? <Button title="Show history" variant="ghost" small onPress={() => setShowHistory(true)} /> : null}
        {showHistory && history.loading ? <Loading /> : null}
        {history.error ? <Alert tone="danger">{history.error}</Alert> : null}
        {history.data?.data.map((h) => (
          <View key={h.id} style={styles.hist}>
            <Text style={styles.histWhen}>
              {when(h.createdAt)} · {h.actorName}
            </Text>
            <Text style={styles.histText}>{h.summary}</Text>
          </View>
        ))}
      </Card>
      <Muted>As of {when(d.loadedAt)} · pull down to refresh</Muted>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: space.lg, paddingBottom: space.xl * 2 },
  plate: { fontSize: 28, fontWeight: "800", color: colors.text, letterSpacing: 1 },
  sub: { fontSize: font.md, color: colors.muted, marginTop: 2 },
  badges: { flexDirection: "row", gap: space.sm, marginVertical: space.md },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  photoBox: { width: "48%" },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 8, backgroundColor: colors.primarySoft },
  photoLabel: { fontSize: font.sm, color: colors.muted, marginTop: 2, textTransform: "capitalize" },
  hist: { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  histWhen: { fontSize: font.sm, color: colors.muted },
  histText: { fontSize: font.md, color: colors.text },
})
