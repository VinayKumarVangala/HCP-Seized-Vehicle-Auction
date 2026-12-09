import { Alert as Confirm, FlatList, StyleSheet, Text, View } from "react-native"
import { when } from "@/lib/labels"
import { useOutbox, type OutboxItem, type OutboxStatus } from "@/lib/outbox"
import { Alert, Badge, Button, colors, font, Muted, space } from "@/ui"

const STATUS: Record<OutboxStatus, { label: string, tone: "info" | "success" | "warning" | "danger" }> = {
  waiting: { label: "Waiting", tone: "warning" },
  sending: { label: "Sending", tone: "info" },
  accepted: { label: "Accepted", tone: "success" },
  attention: { label: "Needs attention", tone: "danger" },
}

function Item({ item }: { item: OutboxItem }) {
  const { retry, discard } = useOutbox()
  const s = STATUS[item.status]
  const uploaded = item.files.filter((f) => f.fileId).length
  const confirmDiscard = () =>
    Confirm.alert(
      "Discard this item?",
      "The action will not be sent and its photos on this phone are deleted. This cannot be undone.",
      [
        { text: "Keep", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: () => void discard(item.id) },
      ],
    )
  return (
    <View style={styles.item}>
      <View style={styles.head}>
        <Text style={styles.title}>{item.title}</Text>
        <Badge label={s.label} tone={s.tone} />
      </View>
      <Text style={styles.meta}>
        Saved {when(item.createdAt)} · {item.files.length} file(s), {uploaded} uploaded · tries {item.attempts}
      </Text>
      {item.result ? <Text style={styles.ok}>{item.result}</Text> : null}
      {item.message ? (
        <Text style={item.status === "attention" ? styles.bad : styles.meta}>
          {item.status === "attention" ? "Server: " : "Last try: "}
          {item.message}
        </Text>
      ) : null}
      {item.status === "attention" ? (
        <View style={styles.actions}>
          <Button title="Try again" small onPress={() => void retry(item.id)} style={styles.flex} />
          <Button title="Discard" small variant="danger" onPress={confirmDiscard} style={styles.flex} />
        </View>
      ) : null}
    </View>
  )
}

export default function Outbox() {
  const { items, online, busy, sendNow, lastSync, clearAccepted } = useOutbox()
  const accepted = items.filter((i) => i.status === "accepted").length
  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.pad}
      data={items}
      keyExtractor={(i) => i.id}
      ListHeaderComponent={
        <View>
          {!online ? <Alert tone="warning">Offline. Items are kept on this phone, encrypted, and sent when the connection returns.</Alert> : null}
          <Button title={busy ? "Sending…" : "Send now"} onPress={() => void sendNow()} loading={busy} disabled={!online} />
          <Muted>{lastSync ? `Last sent ${when(lastSync)}` : "Not sent yet in this session"}</Muted>
          {accepted > 0 ? <Button title={`Clear ${accepted} accepted`} variant="ghost" small onPress={() => void clearAccepted()} /> : null}
        </View>
      }
      ListEmptyComponent={<Muted>The Outbox is empty.</Muted>}
      renderItem={({ item }) => <Item item={item} />}
    />
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: space.lg, gap: space.md },
  item: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: space.md, gap: 4 },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm, justifyContent: "space-between" },
  title: { flex: 1, fontSize: font.lg, fontWeight: "700", color: colors.text },
  meta: { fontSize: font.sm, color: colors.muted },
  ok: { fontSize: font.md, color: colors.success, fontWeight: "700" },
  bad: { fontSize: font.md, color: colors.danger, fontWeight: "600" },
  actions: { flexDirection: "row", gap: space.sm, marginTop: space.sm },
})
