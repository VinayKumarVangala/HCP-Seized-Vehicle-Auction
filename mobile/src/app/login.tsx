import { StatusBar } from "expo-status-bar"
import { useState } from "react"
import { Image, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native"
import { checkServer, getServerUrl, normaliseServerUrl, setServerUrl } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { useSave } from "@/lib/hooks"
import { Alert, Button, colors, Field, font, Gap, Screen, space } from "@/ui"

const logo = require("../../assets/brand/svams-field-icon.png") as number

export default function Login() {
  const { signIn, expired } = useAuth()
  const [employeeId, setEmployeeId] = useState("")
  const [password, setPassword] = useState("")
  const [server, setServer] = useState(getServerUrl())
  const [showServer, setShowServer] = useState(false)
  const [check, setCheck] = useState<{ busy: boolean, result: string | null, ok: boolean } | null>(null)
  const s = useSave()

  const submit = () =>
    s.run(async () => {
      if (normaliseServerUrl(server) !== getServerUrl()) await setServerUrl(server)
      await signIn(employeeId, password)
    })

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen edges={["top", "bottom"]}>
        <StatusBar style="dark" />
        <View style={styles.brand}>
          <Image source={logo} style={styles.logo} accessibilityLabel="SVAMS Field logo" />
          <Text style={styles.name}>SVAMS Field</Text>
          <Text style={styles.tag}>Seized Vehicle Auction Management · field app</Text>
        </View>
        {expired ? <Alert tone="warning">Your session ended. Sign in again; unsent items stay in the Outbox.</Alert> : null}
        {s.error ? <Alert tone="danger">{s.error}</Alert> : null}
        <Field
          label="Employee ID"
          value={employeeId}
          onChangeText={setEmployeeId}
          autoCapitalize="characters"
          placeholder="e.g. SHO-CHARMINAR"
          testID="employeeId"
          error={s.field("employeeId")}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secure
          testID="password"
          error={s.field("password")}
        />
        <Button
          title="Sign in"
          onPress={submit}
          loading={s.busy}
          disabled={!employeeId.trim() || !password}
          testID="signIn"
        />
        <Gap size={space.xl} />
        {showServer ? (
          <>
            <Field
              label="Server address"
              value={server}
              onChangeText={(v) => {
                setServer(v)
                setCheck(null)
              }}
              keyboardType="url"
              autoCapitalize="none"
              hint={`Paste the address from your administrator, e.g. abc-xyz.trycloudflare.com. Will use: ${normaliseServerUrl(server) || "—"}`}
              testID="server"
            />
            {check?.result ? <Alert tone={check.ok ? "success" : "danger"}>{check.result}</Alert> : null}
            <Button
              title="Test connection"
              variant="secondary"
              small
              loading={check?.busy}
              disabled={!server.trim()}
              onPress={async () => {
                setCheck({ busy: true, result: null, ok: false })
                const err = await checkServer(server)
                if (!err) await setServerUrl(server)
                setCheck({ busy: false, result: err ?? "Connected. Address saved.", ok: !err })
              }}
              testID="testServer"
            />
          </>
        ) : (
          <Button title="Server settings" variant="ghost" small onPress={() => setShowServer(true)} />
        )}
        <Text style={styles.note}>
          For authorised police and auction staff only. Accounts are issued by the Super Admin on the web app.
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  brand: { alignItems: "center", marginTop: space.xl, marginBottom: space.xl },
  logo: { width: 96, height: 96, borderRadius: 22 },
  name: { fontSize: 28, fontWeight: "800", color: colors.primary, marginTop: space.md },
  tag: { fontSize: font.sm, color: colors.muted, marginTop: 2 },
  note: { fontSize: font.sm, color: colors.muted, textAlign: "center", marginTop: space.lg },
})
