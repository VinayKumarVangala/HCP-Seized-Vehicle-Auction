/**
 * Shared UI for SVAMS Field. Screens use these instead of raw Pressable / TextInput so touch
 * size, contrast and loading states stay consistent (mobile equivalent of R-012).
 */
import type { ReactNode } from "react"
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type ViewStyle,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { colors, font, radius, space, TOUCH } from "./theme"

export { colors, font, radius, space, TOUCH } from "./theme"

type Variant = "primary" | "secondary" | "danger" | "ghost" | "gold"

interface ButtonProps {
  title: string
  onPress: () => void
  variant?: Variant
  loading?: boolean
  disabled?: boolean
  icon?: string
  style?: StyleProp<ViewStyle>
  testID?: string
  small?: boolean
}

const VARIANT: Record<Variant, { bg: string, fg: string, border: string }> = {
  primary: { bg: colors.primary, fg: colors.white, border: colors.primary },
  secondary: { bg: colors.white, fg: colors.primary, border: colors.primary },
  danger: { bg: colors.danger, fg: colors.white, border: colors.danger },
  ghost: { bg: "transparent", fg: colors.primary, border: "transparent" },
  gold: { bg: colors.gold, fg: colors.black, border: colors.gold },
}

export function Button({
  title,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  style,
  testID,
  small = false,
}: ButtonProps) {
  const v = VARIANT[variant]
  const off = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: off, busy: loading }}
      testID={testID}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: v.bg, borderColor: v.border },
        off && styles.disabled,
        pressed && !off && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <Text style={[styles.buttonText, small && styles.buttonTextSmall, { color: v.fg }]}>
          {icon ? `${icon}  ` : ""}
          {title}
        </Text>
      )}
    </Pressable>
  )
}

/** A tappable list row with a chevron */
export function RowLink({
  title,
  subtitle,
  right,
  onPress,
  testID,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
  onPress: () => void
  testID?: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {right}
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  )
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  edges = ["bottom"],
}: {
  children: ReactNode
  scroll?: boolean
  padded?: boolean
  edges?: ("top" | "bottom")[]
}) {
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={padded ? styles.padded : undefined}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, padded && styles.padded]}>{children}</View>
      )}
    </SafeAreaView>
  )
}

export function Card({
  children,
  title,
  style,
}: {
  children: ReactNode
  title?: string
  style?: StyleProp<ViewStyle>
}) {
  return (
    <View style={[styles.card, style]}>
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  )
}

type Tone = "info" | "success" | "warning" | "danger"

const TONE: Record<Tone, { bg: string, fg: string }> = {
  info: { bg: colors.infoSoft, fg: colors.info },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
}

export function Alert({ tone = "info", children }: { tone?: Tone, children: ReactNode }) {
  const t = TONE[tone]
  return (
    <View
      accessibilityRole="alert"
      style={[styles.alert, { backgroundColor: t.bg, borderColor: t.fg }]}
    >
      <Text style={[styles.alertText, { color: t.fg }]}>{children}</Text>
    </View>
  )
}

export function Badge({ label, tone = "info" }: { label: string, tone?: Tone }) {
  const t = TONE[tone]
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  )
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.muted}>{label}</Text>
    </View>
  )
}

export function Field({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  secure = false,
  multiline = false,
  keyboardType,
  autoCapitalize = "none",
  hint,
  testID,
  editable = true,
}: {
  label: string
  value: string
  onChangeText: (v: string) => void
  error?: string
  placeholder?: string
  secure?: boolean
  multiline?: boolean
  keyboardType?: KeyboardTypeOptions
  autoCapitalize?: "none" | "characters" | "words" | "sentences"
  hint?: string
  testID?: string
  editable?: boolean
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#6b7280"
        secureTextEntry={secure}
        // Passwords are not offered to Samsung Pass / Google autofill on shared police phones
        importantForAutofill={secure ? "no" : "auto"}
        autoComplete={secure ? "off" : undefined}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        editable={editable}
        style={[
          styles.input,
          multiline && styles.inputMulti,
          error ? styles.inputError : null,
          !editable && styles.inputDisabled,
        ]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {hint && !error ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  )
}

/** Segmented single choice, large targets instead of a dropdown */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string
  options: readonly { value: T, label: string }[]
  value: T | ""
  onChange: (v: T) => void
  error?: string
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choiceWrap}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[styles.choice, on && styles.choiceOn]}
            >
              <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

export function KeyValue({ label, value }: { label: string, value: string | null | undefined }) {
  return (
    <View style={styles.kv}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={styles.kvValue}>{value || "—"}</Text>
    </View>
  )
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>
}

export function Gap({ size = space.md }: { size?: number }) {
  return <View style={{ height: size }} />
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bg },
  padded: { padding: space.lg, paddingBottom: space.xl * 2 },
  button: {
    minHeight: TOUCH,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
  },
  buttonSmall: { minHeight: 44, paddingHorizontal: space.md },
  buttonText: { fontSize: font.lg, fontWeight: "700" },
  buttonTextSmall: { fontSize: font.md },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  row: {
    minHeight: TOUCH + 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.sm,
  },
  rowPressed: { backgroundColor: colors.primarySoft },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: font.lg, fontWeight: "600", color: colors.text },
  rowSub: { fontSize: font.sm, color: colors.muted, marginTop: 2 },
  chevron: { fontSize: 28, color: colors.muted },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    marginBottom: space.md,
  },
  cardTitle: { fontSize: font.lg, fontWeight: "700", color: colors.text, marginBottom: space.sm },
  alert: { borderLeftWidth: 4, borderRadius: radius.sm, padding: space.md, marginBottom: space.md },
  alertText: { fontSize: font.md, fontWeight: "600" },
  badge: { borderRadius: 999, paddingHorizontal: space.sm, paddingVertical: 2, alignSelf: "flex-start" },
  badgeText: { fontSize: font.sm, fontWeight: "700" },
  loading: { padding: space.xl, alignItems: "center", gap: space.md },
  muted: { fontSize: font.md, color: colors.muted },
  field: { marginBottom: space.md },
  label: { fontSize: font.md, fontWeight: "700", color: colors.text, marginBottom: space.xs },
  input: {
    minHeight: TOUCH,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    paddingHorizontal: space.md,
    fontSize: font.lg,
    color: colors.text,
  },
  inputMulti: { minHeight: 96, textAlignVertical: "top", paddingTop: space.md },
  inputError: { borderColor: colors.danger },
  inputDisabled: { backgroundColor: "#eef0ee" },
  error: { color: colors.danger, fontSize: font.sm, marginTop: 4, fontWeight: "600" },
  hint: { color: colors.muted, fontSize: font.sm, marginTop: 4 },
  choiceWrap: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  choice: {
    minHeight: 44,
    paddingHorizontal: space.md,
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  choiceOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { fontSize: font.md, color: colors.text, fontWeight: "600" },
  choiceTextOn: { color: colors.white },
  kv: { flexDirection: "row", paddingVertical: 6, gap: space.md },
  kvLabel: { width: 130, fontSize: font.md, color: colors.muted },
  kvValue: { flex: 1, fontSize: font.md, color: colors.text, fontWeight: "600" },
  title: { fontSize: font.xxl, fontWeight: "800", color: colors.text, marginBottom: space.sm },
})
