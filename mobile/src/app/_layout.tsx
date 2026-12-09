import { Stack } from "expo-router"
import { usePreventScreenCapture } from "expo-screen-capture"
import { StatusBar } from "expo-status-bar"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { AuthProvider, useAuth } from "@/lib/auth"
import { OutboxProvider } from "@/lib/outbox"
import { colors, Loading, Screen } from "@/ui"

/** Release builds block screenshots and screen recording (FEAT_MOBILE §6). Test builds set
 *  EXPO_PUBLIC_ALLOW_SCREENSHOTS=1 so the app can be captured for the manual and QA. */
const ALLOW_SCREENSHOTS = process.env.EXPO_PUBLIC_ALLOW_SCREENSHOTS === "1"

function SecureScreen() {
  usePreventScreenCapture()
  return null
}

function Routes() {
  const { phase, user } = useAuth()
  if (phase === "booting")
    return (
      <Screen>
        <Loading label="Starting SVAMS Field…" />
      </Screen>
    )
  const ready = phase === "ready"
  const mustChange = ready && user?.mustChangePassword === true
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: "700" },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={phase === "signedOut"}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={phase === "locked"}>
        <Stack.Screen name="lock" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={mustChange}>
        <Stack.Screen name="change-password" options={{ title: "Change password" }} />
      </Stack.Protected>
      <Stack.Protected guard={ready && !mustChange}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="vehicle/[id]" options={{ title: "Vehicle" }} />
        <Stack.Screen name="register" options={{ title: "Register vehicle" }} />
        <Stack.Screen name="attach/[id]" options={{ title: "Add photos" }} />
        <Stack.Screen name="notice/[id]" options={{ title: "Notice service" }} />
        <Stack.Screen name="tgpau/[id]" options={{ title: "TGPAU result" }} />
        <Stack.Screen name="court-hold/[id]" options={{ title: "Court hold" }} />
        <Stack.Screen name="batch/[id]" options={{ title: "Inspection batch" }} />
        <Stack.Screen name="inspect" options={{ title: "Inspection card" }} />
        <Stack.Screen name="capture" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      {ALLOW_SCREENSHOTS ? null : <SecureScreen />}
      <StatusBar style="light" />
      <AuthProvider>
        <OutboxProvider>
          <Routes />
        </OutboxProvider>
      </AuthProvider>
    </SafeAreaProvider>
  )
}
