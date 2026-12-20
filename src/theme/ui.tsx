import React, { createContext, useContext } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text as RNText,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { paletteFor, radius, space, type as t, minTouch, type Palette } from "./tokens";

// ---------- theme context ----------

const ThemeCtx = createContext<Palette>(paletteFor(false));
export function ThemeProvider({ dark, children }: { dark: boolean; children: React.ReactNode }) {
  const p = paletteFor(dark);
  return <ThemeCtx.Provider value={p}>{children}</ThemeCtx.Provider>;
}
export function useTheme(): Palette {
  return useContext(ThemeCtx);
}

// ---------- Text ----------

type TextVariant = keyof typeof t;

export function Text({
  variant = "body",
  color,
  style,
  children,
  accessibilityRole,
  numberOfLines,
  onPress,
}: {
  variant?: TextVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
  accessibilityRole?: "header" | "text" | "button";
  numberOfLines?: number;
  onPress?: () => void;
}) {
  const p = useTheme();
  const v = t[variant];
  const lineColor = variant === "caption" ? (color ?? p.textSubtle) : (color ?? p.text);
  return (
    <RNText
      accessibilityRole={accessibilityRole}
      numberOfLines={numberOfLines}
      onPress={onPress}
      style={[v, { color: lineColor }, style]}
    >
      {children}
    </RNText>
  );
}

// ---------- Screen (page scaffold) ----------

export function Screen({
  title,
  subtitle,
  children,
  scroll = true,
  footer,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  scroll?: boolean;
  footer?: React.ReactNode;
}) {
  const p = useTheme();
  const body = (
    <>
      {title ? (
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.lg }}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <View style={{ marginTop: space.xs }}>
              <Text variant="body" color={p.textSubtle}>
                {subtitle}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: space.xxl + space.xl }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
      {footer}
    </>
  );
  return <View style={[s.screen, { backgroundColor: p.bg }]}>{body}</View>;
}

// ---------- Card ----------

export function Card({
  children,
  style,
  tone,
  onPress,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: "plain" | "info" | "good" | "warn" | "critical";
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const p = useTheme();
  const toneBg =
    tone === "info"
      ? p.accentSoft
      : tone === "good"
        ? p.greenBg
        : tone === "warn"
          ? p.amberBg
          : tone === "critical"
            ? p.redBg
            : p.card;
  const inner = <View style={[s.card, { backgroundColor: toneBg }, style]}>{children}</View>;
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}
      >
        {inner}
      </Pressable>
    );
  }
  return inner;
}

// ---------- Chip ----------

export function Chip({
  label,
  selected,
  onPress,
  color,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: string;
}) {
  const p = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        s.chip,
        {
          backgroundColor: selected ? p.accentSoft : p.card,
          borderColor: selected ? p.accent : p.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      {icon ? <RNText style={{ fontSize: 14, marginRight: 5 }}>{icon}</RNText> : null}
      <RNText
        style={{
          fontSize: 14,
          fontWeight: selected ? "700" : "500",
          color: color ?? (selected ? p.accent : p.textSubtle),
        }}
      >
        {label}
      </RNText>
    </Pressable>
  );
}

// ---------- Button ----------

export function Button({
  label,
  onPress,
  kind = "primary",
  disabled,
  loading,
  icon,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "soft" | "danger" | "ghost";
  disabled?: boolean;
  loading?: boolean;
  icon?: string;
  accessibilityHint?: string;
}) {
  const p = useTheme();
  const bg =
    kind === "primary"
      ? p.accent
      : kind === "soft"
        ? p.accentSoft
        : kind === "danger"
          ? p.redBg
          : "transparent";
  const fg =
    kind === "primary" ? "#FFFFFF" : kind === "danger" ? p.red : kind === "ghost" ? p.accent : p.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        kind === "ghost" ? { borderWidth: 0 } : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <RNText style={{ color: fg, fontSize: 16, fontWeight: "600" }}>
          {icon ? `${icon}  ` : ""}
          {label}
        </RNText>
      )}
    </Pressable>
  );
}

// ---------- Banner (inline, calm; never alarm-red unless critical) ----------

export function Banner({
  tone = "info",
  children,
}: {
  tone?: "info" | "good" | "warn" | "critical";
  children: React.ReactNode;
}) {
  const p = useTheme();
  const map = {
    info: { bg: p.accentSoft, fg: p.accent, icon: "ℹ️" }, // ℹ️
    good: { bg: p.greenBg, fg: p.green, icon: "✅" }, // ✅
    warn: { bg: p.amberBg, fg: p.amber, icon: "⚠️" }, // ⚠️
    critical: { bg: p.redBg, fg: p.red, icon: "⛔" }, // ⛔
  } as const;
  const m = map[tone];
  return (
    <View accessibilityLiveRegion="polite" style={[s.banner, { backgroundColor: m.bg }]}>
      <RNText style={{ fontSize: 15, marginRight: space.sm }}>{m.icon}</RNText>
      <View style={{ flex: 1 }}>
        <Text variant="caption" color={m.fg}>
          {children}
        </Text>
      </View>
    </View>
  );
}

// ---------- EmptyState ----------

export function EmptyState({ icon, title, body }: { icon: string; title: string; body: string }) {
  const p = useTheme();
  return (
    <View style={s.empty}>
      <RNText style={{ fontSize: 40, marginBottom: space.md }}>{icon}</RNText>
      <Text variant="h3" accessibilityRole="header" style={{ textAlign: "center" }}>
        {title}
      </Text>
      <Text variant="body" color={p.textSubtle} style={{ textAlign: "center", marginTop: space.sm }}>
        {body}
      </Text>
    </View>
  );
}

// ---------- SectionTitle ----------

export function SectionTitle({ children }: { children: React.ReactNode }) {
  const p = useTheme();
  return (
    <Text
      variant="caption"
      color={p.textFaint}
      style={{
        marginTop: space.xl,
        marginBottom: space.sm,
        marginHorizontal: space.xl,
        textTransform: "uppercase",
        letterSpacing: 0.6,
        fontWeight: "700",
      }}
    >
      {children}
    </Text>
  );
}

// ---------- Field (label + input) ----------

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const p = useTheme();
  return (
    <View style={{ marginHorizontal: space.xl, marginBottom: space.lg }}>
      <Text variant="bodyStrong" style={{ marginBottom: space.xs }}>
        {label}
      </Text>
      {hint ? (
        <Text variant="caption" color={p.textFaint} style={{ marginBottom: space.sm }}>
          {hint}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  const p = useTheme();
  return (
    <TextInput
      placeholderTextColor={p.textFaint}
      {...props}
      style={[
        {
          backgroundColor: p.card,
          borderWidth: 1,
          borderColor: p.border,
          borderRadius: radius.md,
          paddingHorizontal: space.lg,
          minHeight: minTouch,
          fontSize: 16,
          color: p.text,
        },
        props.style,
      ]}
    />
  );
}

// ---------- SettingRow (label + switch / value) ----------

export function SettingRow({
  label,
  sub,
  value,
  onToggle,
  valueText,
  icon,
}: {
  label: string;
  sub?: string;
  value?: boolean;
  onToggle?: (v: boolean) => void;
  valueText?: string;
  icon?: string;
}) {
  const p = useTheme();
  return (
    <View style={[s.row, { backgroundColor: p.card }]}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">
          {icon ? `${icon} ` : ""}
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" color={p.textSubtle} style={{ marginTop: 2 }}>
            {sub}
          </Text>
        ) : null}
      </View>
      {onToggle ? (
        <Switch
          value={!!value}
          onValueChange={onToggle}
          accessibilityLabel={label}
          trackColor={{ false: p.border, true: p.accent }}
        />
      ) : valueText !== undefined ? (
        <Text variant="body" color={p.textSubtle}>
          {valueText}
        </Text>
      ) : null}
    </View>
  );
}

// ---------- divider ----------

export function Divider() {
  const p = useTheme();
  return <View style={{ height: 1, backgroundColor: p.border, marginHorizontal: space.xl }} />;
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  card: {
    borderRadius: radius.lg,
    padding: space.lg,
    marginHorizontal: space.xl,
    marginBottom: space.md,
    borderWidth: 1,
    borderColor: "rgba(128,140,155,0.14)",
  },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    minHeight: minTouch - 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  button: {
    borderRadius: radius.md,
    minHeight: minTouch + 4,
    paddingHorizontal: space.xl,
    marginHorizontal: space.xl,
    marginBottom: space.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.md,
    padding: space.md,
    marginHorizontal: space.xl,
    marginBottom: space.md,
  },
  empty: { alignItems: "center", paddingHorizontal: space.xxl, paddingVertical: space.xxl },
  row: {
    borderRadius: radius.lg,
    padding: space.lg,
    marginHorizontal: space.xl,
    marginBottom: space.sm,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(128,140,155,0.14)",
  },
});
