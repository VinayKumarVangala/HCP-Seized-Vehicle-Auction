import { useState } from "react"
import { useAuth } from "@/lib/auth"
import { useSave } from "@/lib/hooks"
import { Alert, Button, Field, Gap, Muted, Screen } from "@/ui"

export default function ChangePassword() {
  const { changePassword, signOut } = useAuth()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [again, setAgain] = useState("")
  const s = useSave()

  const submit = () => {
    if (next !== again) {
      s.setError("The new passwords do not match.")
      return
    }
    void s.run(() => changePassword(current, next))
  }

  return (
    <Screen>
      <Alert tone="warning">Your account uses a temporary password. Choose a new one to continue.</Alert>
      {s.error ? <Alert tone="danger">{s.error}</Alert> : null}
      <Field label="Current password" value={current} onChangeText={setCurrent} secure error={s.field("currentPassword")} />
      <Field label="New password" value={next} onChangeText={setNext} secure error={s.field("newPassword")} />
      <Field label="Repeat new password" value={again} onChangeText={setAgain} secure />
      <Muted>At least 10 characters, including a letter and a digit.</Muted>
      <Gap />
      <Button title="Change password" onPress={submit} loading={s.busy} disabled={!current || !next || !again} />
      <Gap />
      <Button title="Sign out" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  )
}
