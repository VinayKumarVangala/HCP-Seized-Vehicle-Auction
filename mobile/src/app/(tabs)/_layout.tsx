import { Tabs } from "expo-router"
import { Text, type ColorValue } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useOutbox } from "@/lib/outbox"
import { colors } from "@/ui"

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ fontSize: 20, color }}>{glyph}</Text>
  }

export default function TabsLayout() {
  const { pending } = useOutbox()
  // Sit above the gesture / 3-button navigation bar instead of under it.
  const { bottom } = useSafeAreaInsets()
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: "700" },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 13, fontWeight: "700" },
        tabBarStyle: { height: 64 + bottom, paddingBottom: 8 + bottom, paddingTop: 4 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "My Tasks", tabBarIcon: icon("☑") }} />
      <Tabs.Screen name="search" options={{ title: "Find", tabBarLabel: "Find", tabBarIcon: icon("⌕") }} />
      <Tabs.Screen
        name="outbox"
        options={{
          title: "Outbox",
          tabBarIcon: icon("⇅"),
          tabBarBadge: pending > 0 ? pending : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.gold, color: colors.black },
        }}
      />
      <Tabs.Screen name="settings" options={{ title: "Me", tabBarIcon: icon("☰") }} />
    </Tabs>
  )
}
