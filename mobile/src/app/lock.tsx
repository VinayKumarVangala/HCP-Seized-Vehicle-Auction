import { StatusBar } from "expo-status-bar"
import { useEffect, useState } from "react"
import { Image, StyleSheet, Text, View } from "react-native"
import { ROLE_LABEL, useAuth } from "@/lib/auth"
import { useOutbox } from "@/lib/outbox"
import { Alert, Button, colors, font, Gap, Screen, space } from "@/ui"

const logo = require("../../assets/brand/svams-field-icon.png") as number

export default function Lock() {
  const { user, unlock, signOut } = useAuth()
  const { pending } = useOutbox()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const tryUnlock = async () => {
    setBusy(true)
    try {
      setFailed(!(await unlock()))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void tryUnlock()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Screen edges={["top", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.center}>
        <Image source={logo} style={styles.logo} accessibilityLabel="SVAMS Field logo" />
        <Text style={styles.title}>SVAMS Field is locked</Text>
        {user ? (
          <Text style={styles.who}>
            {user.name === ROLE_LABEL[user.role] ? user.name : `${user.name} · ${ROLE_LABEL[user.role]}`}
          </Text>
        ) : null}
      </View>
      {failed ? <Alert tone="warning">Not unlocked. Use your fingerprint, face or phone PIN.</Alert> : null}
      <Button title="Unlock" onPress={tryUnlock} loading={busy} testID="unlock" />
      <Gap />
      {pending === 0 ? (
        <Button title="Sign out" variant="secondary" onPress={() => void signOut()} />
      ) : (
        <Text style={styles.note}>{pending} item(s) in the Outbox. Unlock to send them before signing out.</Text>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: "center", marginVertical: space.xl * 2 },
  logo: { width: 88, height: 88, borderRadius: 20 },
  title: { fontSize: font.xxl, fontWeight: "800", color: colors.text, marginTop: space.lg },
  who: { fontSize: font.md, color: colors.muted, marginTop: space.xs },
  note: { fontSize: font.sm, color: colors.muted, textAlign: "center" },
})
