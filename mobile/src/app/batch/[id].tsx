import { router, useFocusEffect, useLocalSearchParams } from "expo-router"
import { useCallback } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import { api } from "@/lib/api"
import { useLoad } from "@/lib/hooks"
import { makeModel, plate, when } from "@/lib/labels"
import { useOutbox } from "@/lib/outbox"
import { Alert, Badge, Button, Card, colors, Gap, KeyValue, Loading, Muted, RowLink, space } from "@/ui"

export default function Batch() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const b = useLoad(() => api.rtoBatch(id), [id])
  const { items } = useOutbox()

  useFocusEffect(
    useCallback(() => {
      void b.reload()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )

  // Vehicles with an inspection card waiting in the Outbox
  const queued = new Set(
    items
      .filter((i) => i.payload.kind === "classify" && i.payload.batchId === id && i.status !== "accepted")
      .map((i) => (i.payload.kind === "classify" ? i.payload.caseId : "")),
  )

  if (b.loading && !b.data) return <Loading />
  if (!b.data)
    return (
      <View style={styles.pad}>
        <Alert tone="danger">{b.error ?? "Not found"}</Alert>
      </View>
    )
  const d = b.data
  const next = d.vehicles.find((v) => !v.classification && !queued.has(v.caseId))

  return (
    <FlatList
      style={styles.flex}
      data={d.vehicles}
      keyExtractor={(v) => v.caseId}
      ListHeaderComponent={
        <View style={styles.pad}>
          {b.error ? <Alert tone="danger">{b.error}</Alert> : null}
          <Card title={`${d.batchNumber} · ${d.rtoOffice}`}>
            <KeyValue label="Inspected" value={`${d.summary.classified} of ${d.summary.vehicles}`} />
            <KeyValue label="Roadworthy / scrap" value={`${d.summary.roadworthy} / ${d.summary.scrap}`} />
            <KeyValue label="Certificates missing" value={String(d.summary.certificateMissing)} />
            <Muted>As of {when(b.loadedAt)}</Muted>
          </Card>
          {!d.actions.classify ? <Alert tone="info">This batch is not open for inspection by you.</Alert> : null}
          {d.actions.classify && next ? (
            <Button
              title={`Start yard run (${d.vehicles.filter((v) => !v.classification).length} left)`}
              variant="gold"
              onPress={() => router.push({ pathname: "/inspect", params: { batchId: id, caseId: next.caseId, run: "1" } })}
              testID="yardRun"
            />
          ) : null}
          <Gap size={space.sm} />
        </View>
      }
      renderItem={({ item: v }) => (
        <RowLink
          title={plate(v)}
          subtitle={`${makeModel(v)} · ${v.color} · ${v.stationName}${v.storageLocation ? ` · ${v.storageLocation}` : ""}`}
          right={
            queued.has(v.caseId) ? (
              <Badge label="In Outbox" tone="warning" />
            ) : v.classification ? (
              <Badge label={v.classification} tone={v.classification === "scrap" ? "danger" : "success"} />
            ) : (
              <Badge label="Pending" tone="info" />
            )
          }
          onPress={() =>
            d.actions.classify
              ? router.push({ pathname: "/inspect", params: { batchId: id, caseId: v.caseId } })
              : router.push({ pathname: "/vehicle/[id]", params: { id: v.caseId } })
          }
        />
      )}
    />
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: space.lg, paddingBottom: 0 },
})
