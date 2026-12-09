import { router } from "expo-router"
import type { ReactNode } from "react"
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import type { CaseStatus } from "@shared/types"
import { api } from "@/lib/api"
import { ROLE_LABEL, useAuth } from "@/lib/auth"
import { useLoad } from "@/lib/hooks"
import { day, makeModel, plate, when } from "@/lib/labels"
import { useOutbox } from "@/lib/outbox"
import { Alert, Badge, Button, Card, colors, font, Gap, Loading, Muted, RowLink, space } from "@/ui"

function Stat({ label, value, onPress }: { label: string, value: number, onPress?: () => void }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, value > 0 && styles.statHot]} onPress={onPress}>
        {value}
      </Text>
      <Text style={styles.statLabel} onPress={onPress}>
        {label}
      </Text>
    </View>
  )
}

const openList = (title: string, status: CaseStatus) =>
  router.push({ pathname: "/search", params: { status, title } })

function ShoTasks() {
  // Reload when the Outbox delivers something, so counts and lists drop finished work
  const { lastSync } = useOutbox()
  const summary = useLoad(() => api.vehicleSummary(), [lastSync])
  const board = useLoad(() => api.noticeBoard(), [lastSync])
  const t = summary.data?.tasks
  const serviceDue = (board.data?.data ?? []).filter((r) => r.schedule.pendingService.length > 0)
  const refreshing = summary.loading || board.loading
  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      refreshControl={
        <RefreshControl
          refreshing={refreshing && Boolean(summary.data)}
          onRefresh={() => {
            void summary.reload()
            void board.reload()
          }}
        />
      }
    >
      <Button title="Register a vehicle" icon="＋" variant="gold" onPress={() => router.push("/register")} testID="register" />
      <Gap />
      {summary.error ? <Alert tone="danger">{summary.error}</Alert> : null}
      {!summary.data && summary.loading ? <Loading /> : null}
      {t ? (
        <Card title="Station work">
          <View style={styles.stats}>
            <Stat label="TGPAU pending" value={t.tgpauPending} onPress={() => openList("TGPAU pending", "tgpau_pending")} />
            <Stat label="Service to record" value={t.serviceNotConfirmed} />
            <Stat label="Notices due" value={t.noticeDue} />
          </View>
          <View style={styles.stats}>
            <Stat label="TGPAU match" value={t.tgpauBlocked} onPress={() => openList("TGPAU match found", "tgpau_blocked")} />
            <Stat label="Claims to verify" value={t.claimsToVerify} />
            <Stat label="Handovers" value={t.handoverPending} />
          </View>
          <Muted>As of {when(summary.loadedAt)} · pull down to refresh</Muted>
        </Card>
      ) : null}
      <Text style={styles.section}>Notice service to record</Text>
      {board.error ? <Alert tone="danger">{board.error}</Alert> : null}
      {board.loading && !board.data ? <Loading /> : null}
      {board.data && serviceDue.length === 0 ? <Muted>Nothing waiting. Issued notices appear here until their service is recorded.</Muted> : null}
      {serviceDue.map((r) => (
        <RowLink
          key={r.id}
          title={plate(r)}
          subtitle={`${makeModel(r)} · ${r.collectionNumber} · notice ${r.schedule.pendingService.join(", ")}`}
          onPress={() =>
            router.push({ pathname: "/notice/[id]", params: { id: r.id, seq: String(r.schedule.pendingService[0]), plate: plate(r) } })
          }
        />
      ))}
      <Gap />
      <Button title="TGPAU pending list" variant="secondary" onPress={() => openList("TGPAU pending", "tgpau_pending")} />
    </ScrollView>
  )
}

function InspectorTasks() {
  const { lastSync } = useOutbox()
  const sum = useLoad(() => api.rtoSummary(), [lastSync])
  const batches = useLoad(() => api.rtoBatches({ limit: 50 }), [lastSync])
  const s = sum.data
  return (
    <ScrollView
      contentContainerStyle={styles.pad}
      refreshControl={
        <RefreshControl
          refreshing={(sum.loading || batches.loading) && Boolean(sum.data)}
          onRefresh={() => {
            void sum.reload()
            void batches.reload()
          }}
        />
      }
    >
      {sum.error ? <Alert tone="danger">{sum.error}</Alert> : null}
      {s ? (
        <Card title="My inspections">
          <View style={styles.stats}>
            <Stat label="Pending" value={s.pending} />
            <Stat label="Inspected today" value={s.inspectedToday} />
            <Stat label="Certificate missing" value={s.certificateMissing} />
          </View>
          <Muted>As of {when(sum.loadedAt)} · pull down to refresh</Muted>
        </Card>
      ) : sum.loading ? (
        <Loading />
      ) : null}
      <Text style={styles.section}>Assigned batches</Text>
      {batches.error ? <Alert tone="danger">{batches.error}</Alert> : null}
      {batches.loading && !batches.data ? <Loading /> : null}
      {batches.data?.data.length === 0 ? <Muted>No batch is assigned to you.</Muted> : null}
      {batches.data?.data.map((b) => (
        <RowLink
          key={b.id}
          title={`${b.batchNumber} · ${b.rtoOffice}`}
          subtitle={`${b.classifiedCount}/${b.vehicleCount} inspected · ${b.certificateMissing} certificate(s) missing`}
          right={<Badge label={b.status.replace(/_/g, " ")} tone={b.classifiedCount === b.vehicleCount ? "success" : "warning"} />}
          onPress={() => router.push({ pathname: "/batch/[id]", params: { id: b.id } })}
        />
      ))}
    </ScrollView>
  )
}

/** Read-only view of what is waiting on the web app, so a desk role can follow up from the field. */
function WebWork({ title, rows, loadedAt }: { title: string, rows: readonly (readonly [string, number])[], loadedAt: string | null }) {
  const busy = rows.filter(([, n]) => n > 0)
  return (
    <Card title={title}>
      {busy.length === 0 ? <Muted>Nothing waiting.</Muted> : null}
      {busy.map(([label, n]) => (
        <View key={label} style={styles.workRow}>
          <Text style={styles.workLabel}>{label}</Text>
          <Text style={styles.workValue}>{n}</Text>
        </View>
      ))}
      <Gap size={space.sm} />
      <Muted>On the web app · as of {when(loadedAt)} · pull down to refresh</Muted>
    </Card>
  )
}

function PoliceAdminWork() {
  const sum = useLoad(() => api.uvSummary(), [])
  const s = sum.data
  return (
    <LightTasks
      note="Batches, orders and claim decisions stay on the web app. Court holds can be recorded from a vehicle's page."
      refreshing={sum.loading && Boolean(s)}
      onRefresh={() => void sum.reload()}
    >
      {sum.error ? <Alert tone="danger">{sum.error}</Alert> : null}
      {!s && sum.loading ? <Loading /> : null}
      {s ? (
        <WebWork
          title="UV Cell work"
          loadedAt={sum.loadedAt}
          rows={[
            ["Unclaimed, not in a batch", s.unclaimedNotInBatch],
            ["Draft batches", s.draftBatches],
            ["Batches awaiting order", s.batchesAwaitingOrder],
            ["Batches to publish", s.batchesToPublish],
            ["Claim periods ending in 30 days", s.claimPeriodEnding30],
            ["Batches due for hand-off", s.batchesDueForHandOff],
            ["Claim decisions pending", s.claimDecisionsPending],
            ["Court holds", s.courtHolds],
          ]}
        />
      ) : null}
    </LightTasks>
  )
}

function AuctionWork({ note }: { note: string }) {
  const dash = useLoad(() => api.auctionDashboard(), [])
  const t = dash.data?.tasks
  const events = (dash.data?.events ?? []).filter((e) => e.status !== "closed")
  return (
    <LightTasks note={note} refreshing={dash.loading && Boolean(t)} onRefresh={() => void dash.reload()}>
      {dash.error ? <Alert tone="danger">{dash.error}</Alert> : null}
      {!t && dash.loading ? <Loading /> : null}
      {t ? (
        <WebWork
          title="Auction work"
          loadedAt={dash.loadedAt}
          rows={[
            ["RTO inspection in progress", t.rtoInProgress],
            ["Proposals awaiting order", t.proposalsAwaitingOrder],
            ["Requests to decide", t.requestsPending],
            ["Draft events", t.eventsDraft],
            ["Events to close", t.eventsToClose],
            ["Lots awaiting results", t.lotsAwaitingResults],
            ["Payments pending", t.paymentsPending],
            ["Payments overdue", t.paymentsOverdue],
            ["Payments to verify", t.paymentsToVerify],
            ["Handovers pending", t.handoversPending],
            ["Re-claims open", t.reclaimsOpen],
            ["Re-claims to decide", t.reclaimsToDecide],
          ]}
        />
      ) : null}
      {events.length ? (
        <Card title="Auction events">
          {events.map((e) => (
            <View key={e.id} style={styles.eventRow}>
              <View style={styles.flex}>
                <Text style={styles.workLabel}>{e.eventNumber}</Text>
                <Muted>{`${day(e.eventDate)} · ${e.venue} · ${e.lots} ${e.lots === 1 ? "lot" : "lots"}`}</Muted>
              </View>
              <Badge label={e.status === "draft" ? "Draft" : "Scheduled"} tone={e.status === "draft" ? "info" : "success"} />
            </View>
          ))}
        </Card>
      ) : null}
    </LightTasks>
  )
}

function LightTasks({
  note,
  children,
  refreshing,
  onRefresh,
}: {
  note: string
  children?: ReactNode
  refreshing: boolean
  onRefresh: () => void
}) {
  return (
    <ScrollView contentContainerStyle={styles.pad} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      {children}
      <Card title="Look up a vehicle">
        <Muted>Search by registration, chassis (last 5) or collection number to see its status, photos and history, or to record a court hold.</Muted>
        <Gap />
        <Button title="Find a vehicle" onPress={() => router.push("/search")} />
      </Card>
      <Alert tone="info">{note}</Alert>
    </ScrollView>
  )
}

export default function Tasks() {
  const { user } = useAuth()
  const { pending, online, lastSync } = useOutbox()
  if (!user) return null
  return (
    <SafeAreaView style={styles.flex} edges={[]}>
      <View style={styles.hello}>
        <Text style={styles.helloName}>{user.name}</Text>
        {/* Desk accounts are often named after the role; do not repeat it */}
        <Text style={styles.helloSub}>
          {[user.name === ROLE_LABEL[user.role] ? null : ROLE_LABEL[user.role], user.policeStationName].filter(Boolean).join(" · ") || "Hyderabad City Police"}
        </Text>
        <Text style={styles.helloSub}>
          {online ? "Online" : "Offline: work is saved to the Outbox"}
          {pending ? ` · ${pending} unsent` : ""}
          {lastSync ? ` · synced ${when(lastSync)}` : ""}
        </Text>
      </View>
      {user.role === "SHO" ? <ShoTasks /> : null}
      {user.role === "RTOInspector" ? <InspectorTasks /> : null}
      {user.role === "AuctionIncharge" ? (
        <AuctionWork note="Lot results, payments, buyer handover and disposal certificates stay on the web app in this release (FEAT_MOBILE phase M3)." />
      ) : null}
      {user.role === "AuctionAdmin" ? <AuctionWork note="Approvals and signed orders stay on the web app in this release." /> : null}
      {user.role === "PoliceAdmin" ? <PoliceAdminWork /> : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: space.lg, paddingBottom: space.xl * 2 },
  hello: { backgroundColor: colors.primaryDark, paddingHorizontal: space.lg, paddingVertical: space.md },
  helloName: { color: colors.white, fontSize: font.xl, fontWeight: "800" },
  helloSub: { color: "#d7e7df", fontSize: font.sm, marginTop: 2 },
  stats: { flexDirection: "row", marginBottom: space.md },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 30, fontWeight: "800", color: colors.muted },
  statHot: { color: colors.primary },
  statLabel: { fontSize: font.sm, color: colors.text, textAlign: "center", fontWeight: "600" },
  eventRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  workRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  workLabel: { fontSize: font.md, color: colors.text, flex: 1 },
  workValue: { fontSize: font.lg, fontWeight: "800", color: colors.primary, marginLeft: space.md },
  section: { fontSize: font.lg, fontWeight: "800", color: colors.text, marginTop: space.md, marginBottom: space.sm },
})
