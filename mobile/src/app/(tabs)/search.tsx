import { router, useLocalSearchParams, useNavigation } from "expo-router"
import { useEffect, useState } from "react"
import { FlatList, StyleSheet, View } from "react-native"
import type { CaseStatus } from "@shared/types"
import { api } from "@/lib/api"
import { useLoad } from "@/lib/hooks"
import { makeModel, plate, STATUS_LABEL, statusTone, when } from "@/lib/labels"
import { Alert, Badge, Button, colors, Field, Loading, Muted, RowLink, space } from "@/ui"

export default function Search() {
  const params = useLocalSearchParams<{ status?: string, title?: string }>()
  const navigation = useNavigation()
  const [status, setStatus] = useState<CaseStatus | undefined>(params.status as CaseStatus | undefined)
  const [text, setText] = useState("")
  const [q, setQ] = useState("")

  useEffect(() => {
    setStatus(params.status as CaseStatus | undefined)
  }, [params.status])

  useEffect(() => {
    navigation.setOptions({ title: status ? (params.title ?? STATUS_LABEL[status]) : "Find a vehicle" })
  }, [navigation, status, params.title])

  // Search after typing pauses
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 400)
    return () => clearTimeout(t)
  }, [text])

  const enabled = Boolean(status) || q.length >= 3
  const list = useLoad(
    () => (enabled ? api.vehicles({ q: q || undefined, status, limit: 50 }) : Promise.resolve(null)),
    [q, status, enabled],
  )

  return (
    <View style={styles.flex}>
      <View style={styles.bar}>
        <Field
          label="Registration, chassis (last 5) or collection number"
          value={text}
          onChangeText={setText}
          autoCapitalize="characters"
          placeholder="e.g. TS09 or 4F21A"
          testID="search"
        />
        {status ? (
          <Button
            title={`Showing: ${STATUS_LABEL[status]} · clear`}
            variant="ghost"
            small
            onPress={() => {
              setStatus(undefined)
              router.setParams({ status: "", title: "" })
            }}
          />
        ) : null}
      </View>
      {list.error ? (
        <View style={styles.pad}>
          <Alert tone="danger">{list.error}</Alert>
        </View>
      ) : null}
      {list.loading && enabled ? <Loading /> : null}
      {!enabled ? (
        <View style={styles.pad}>
          <Muted>Type at least 3 characters.</Muted>
        </View>
      ) : null}
      {list.data ? (
        <FlatList
          data={list.data.data}
          keyExtractor={(r) => r.id}
          ListEmptyComponent={
            <View style={styles.pad}>
              <Muted>No vehicle in your scope matches.</Muted>
            </View>
          }
          ListFooterComponent={
            <View style={styles.pad}>
              <Muted>
                {list.data.total} found · as of {when(list.loadedAt)}
              </Muted>
            </View>
          }
          renderItem={({ item: r }) => (
            <RowLink
              title={plate(r)}
              subtitle={`${makeModel(r)} · ${r.color} · ${r.collectionNumber} · ${r.stationName}`}
              right={<Badge label={STATUS_LABEL[r.status]} tone={statusTone(r.status)} />}
              onPress={() => router.push({ pathname: "/vehicle/[id]", params: { id: r.id } })}
            />
          )}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  bar: { padding: space.lg, paddingBottom: 0 },
  pad: { padding: space.lg },
})
