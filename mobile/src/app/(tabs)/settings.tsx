import * as Application from "expo-application"
import * as LocalAuthentication from "expo-local-authentication"
import { useEffect, useState } from "react"
import { Alert as NativeAlert } from "react-native"
import { getServerUrl } from "@/lib/api"
import { ROLE_LABEL, useAuth } from "@/lib/auth"
import { when } from "@/lib/labels"
import { useOutbox } from "@/lib/outbox"
import { Alert, Button, Card, Gap, KeyValue, Muted, Screen } from "@/ui"

export default function Settings() {
  const { user, expiresAt, signOut } = useAuth()
  const { pending } = useOutbox()
  const [noLock, setNoLock] = useState(false)

  useEffect(() => {
    void LocalAuthentication.getEnrolledLevelAsync().then((l) =>
      setNoLock(l === LocalAuthentication.SecurityLevel.NONE),
    )
  }, [])

  if (!user) return null
  return (
    <Screen>
      {noLock ? (
        <Alert tone="warning">This phone has no screen lock. Set a PIN or fingerprint so SVAMS Field can lock itself.</Alert>
      ) : null}
      <Card title="Signed in">
        <KeyValue label="Name" value={user.name} />
        <KeyValue label="Employee ID" value={user.employeeId} />
        <KeyValue label="Role" value={ROLE_LABEL[user.role]} />
        {user.policeStationName ? <KeyValue label="Station" value={user.policeStationName} /> : null}
        <KeyValue label="Session ends" value={when(expiresAt)} />
      </Card>
      <Card title="This app">
        <KeyValue label="Version" value={`${Application.nativeApplicationVersion ?? "?"} (${Application.nativeBuildVersion ?? "?"})`} />
        <KeyValue label="Server" value={getServerUrl()} />
        <KeyValue label="Unsent items" value={String(pending)} />
      </Card>
      {pending > 0 ? (
        <Alert tone="warning">Sign-out is blocked while the Outbox has unsent items, so no evidence is lost.</Alert>
      ) : null}
      <Button title="Sign out" variant="secondary" disabled={pending > 0} onPress={() =>
          NativeAlert.alert("Sign out?", "You will need your password to sign in again.", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign out", style: "destructive", onPress: () => void signOut() },
          ])
        }
        testID="signOut"
      />
      <Gap />
      <Muted>Photos and scans stay inside the app (never in the gallery) and are deleted from the phone once the server accepts them.</Muted>
    </Screen>
  )
}
