/**
 * The calm design system: white surfaces, near-black text, one blue accent,
 * pill buttons, 18px cards, generous whitespace. Every control meets the
 * 44pt touch target; severity is never color alone.
 */

import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useState } from "react";
import { palette as pal, radius, spacing, type } from "@/lib/theme";
import type { Palette } from "@/lib/theme";

export function useScheme(dark: boolean): Palette {
  return dark ? pal.dark : pal.light;
}

// ---------- surfaces ----------

export function Screen({
  dark,
  children,
  scroll = true,
  style,
}: {
  dark: boolean;
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useScheme(dark);
  const inner = (
    <View style={[{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.l }, style]}>
      {children}
    </View>
  );
  if (!scroll) {
    return <View style={{ flex: 1, backgroundColor: p.bg }}>{inner}</View>;
  }
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: p.bg }}
      contentContainerStyle={{ paddingBottom: spacing.xxxl }}
      keyboardShouldPersistTaps="handled"
    >
      {inner}
    </ScrollView>
  );
}

export function Card({
  dark,
  children,
  style,
}: {
  dark: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useScheme(dark);
  return (
    <View
      style={[
        {
          backgroundColor: p.card,
          borderRadius: radius.card,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.border,
          padding: spacing.xl,
          gap: spacing.m,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeader({ text, dark }: { text: string; dark: boolean }) {
  const p = useScheme(dark);
  return (
    <Text
      accessibilityRole="header"
      style={[type.caption, { color: p.muted, textTransform: "uppercase", letterSpacing: 0.6, marginTop: spacing.m }]}
    >
      {text}
    </Text>
  );
}

export function Title({ text, dark }: { text: string; dark: boolean }) {
  const p = useScheme(dark);
  return (
    <Text accessibilityRole="header" aria-level={1} style={[type.display, { color: p.text }]}>
      {text}
    </Text>
  );
}

export function Subtitle({ text, dark }: { text: string; dark: boolean }) {
  const p = useScheme(dark);
  return (
    <Text style={[type.body, { color: p.muted, lineHeight: 24 }]}>{text}</Text>
  );
}

// ---------- buttons ----------

interface ButtonProps {
  dark: boolean;
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "quietDanger";
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function Button({ dark, label, onPress, variant = "primary", disabled, loading, icon }: ButtonProps) {
  const p = useScheme(dark);
  const bg = {
    primary: p.blue,
    secondary: p.gray,
    ghost: "transparent",
    quietDanger: p.gray,
  }[variant];
  const fg = {
    primary: p.onBlue,
    secondary: p.text,
    ghost: p.blue,
    quietDanger: p.criticalText,
  }[variant];
  const border: StyleProp<ViewStyle> =
    variant === "ghost" ? { borderWidth: StyleSheet.hairlineWidth, borderColor: p.border } : {};
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          minHeight: 52,
          borderRadius: radius.pill,
          backgroundColor: bg,
          paddingHorizontal: spacing.xxl,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: spacing.s,
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
        border,
      ]}
    >
      {loading ? (
        <Text style={[type.emphasis, { color: fg }]}>Working...</Text>
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
          <Text style={[type.emphasis, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

// ---------- fields ----------

export function Field({
  dark,
  label,
  hint,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize = "none",
  multiline,
  secure,
  maxLength,
  editable = true,
  error,
}: {
  dark: boolean;
  label: string;
  hint?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "numeric" | "phone-pad" | "email-address";
  autoCapitalize?: "none" | "sentences" | "words";
  multiline?: boolean;
  secure?: boolean;
  maxLength?: number;
  editable?: boolean;
  error?: string | null;
}) {
  const p = useScheme(dark);
  const labelStyle: StyleProp<TextStyle> = [type.footnote, { color: p.muted, marginBottom: spacing.xs }];
  return (
    <View style={{ gap: 0 }}>
      <Text style={labelStyle}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={p.faint}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={!secure}
        multiline={multiline}
        secureTextEntry={secure}
        maxLength={maxLength}
        editable={editable}
        style={[
          type.body,
          {
            color: p.text,
            backgroundColor: p.gray,
            borderRadius: radius.small + 4,
            paddingHorizontal: spacing.l,
            minHeight: multiline ? 88 : 52,
            paddingTop: multiline ? spacing.m : 14,
            paddingBottom: spacing.m,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: error ? p.criticalBorder : p.border,
          },
        ]}
      />
      {hint && !error ? (
        <Text style={[type.caption, { color: p.faint, marginTop: spacing.xs }]}>{hint}</Text>
      ) : null}
      {error ? (
        <Text style={[type.caption, { color: p.criticalText, marginTop: spacing.xs }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Six-digit code entry: one quiet box per digit, keyboard numeric. */
export function CodeEntry({
  dark,
  value,
  onChange,
}: {
  dark: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  const p = useScheme(dark);
  const digits = value.padEnd(6, " ").slice(0, 6).split("");
  return (
    <Pressable
      accessibilityRole="none"
      onPress={() => {}}
      style={{ gap: spacing.m }}
    >
      <TextInput
        accessibilityLabel="Six digit code"
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoFocus
        style={{ position: "absolute", width: "100%", height: "100%", opacity: 0 }}
      />
      <View style={{ flexDirection: "row", gap: spacing.m, justifyContent: "center" }} pointerEvents="none">
        {digits.map((d, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 64,
              borderRadius: radius.small + 4,
              backgroundColor: p.gray,
              borderWidth: value.length === i ? 1.5 : StyleSheet.hairlineWidth,
              borderColor: value.length === i ? p.blue : p.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={[type.stat, { color: d.trim() ? p.text : p.faint }]}>{d.trim()}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

/** Quiet choice chips (morning / evening / tablet / capsule ...). */
export function Chip({
  dark,
  label,
  selected,
  onToggle,
}: {
  dark: boolean;
  label: string;
  selected: boolean;
  onToggle: () => void;
}) {
  const p = useScheme(dark);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onToggle}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: spacing.l,
        borderRadius: radius.pill,
        borderWidth: selected ? 1.5 : StyleSheet.hairlineWidth,
        borderColor: selected ? p.blue : p.border,
        backgroundColor: selected ? p.blueSoft : p.gray,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={[type.body, { color: selected ? p.blue : p.text }]}>{label}</Text>
    </Pressable>
  );
}

export function ToggleRow({
  dark,
  label,
  description,
  value,
  onChange,
}: {
  dark: boolean;
  label: string;
  description?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const p = useScheme(dark);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.l }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.body, { color: p.text }]}>{label}</Text>
        {description ? <Text style={[type.caption, { color: p.faint }]}>{description}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: p.border, true: p.blue }}
        thumbColor="#ffffff"
      />
    </View>
  );
}

// ---------- rows / lists ----------

export function ListRow({
  dark,
  title,
  detail,
  meta,
  right,
  onPress,
  badge,
}: {
  dark: boolean;
  title: string;
  detail?: string;
  meta?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  badge?: React.ReactNode;
}) {
  const p = useScheme(dark);
  const content = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.l, minHeight: 52 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.s }}>
          <Text style={[type.emphasis, { color: p.text }]} numberOfLines={1}>
            {title}
          </Text>
          {badge}
        </View>
        {detail ? (
          <Text style={[type.body, { color: p.muted }]}>{detail}</Text>
        ) : null}
        {meta ? <Text style={[type.caption, { color: p.faint }]}>{meta}</Text> : null}
      </View>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={p.faint} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
      {content}
    </Pressable>
  );
}

export function Badge({ dark, tone, label }: { dark: boolean; tone: { fg: string; bg: string; border: string }; label: string }) {
  return (
    <View
      accessibilityLabel={label}
      style={{
        backgroundColor: tone.bg,
        borderColor: tone.border,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.m,
        paddingVertical: 3,
      }}
    >
      <Text style={[type.caption, { color: tone.fg, fontWeight: "600" }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  dark,
  icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  dark: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const p = useScheme(dark);
  return (
    <View
      style={{
        alignItems: "center",
        gap: spacing.m,
        paddingVertical: spacing.huge,
        paddingHorizontal: spacing.xl,
      }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: p.gray,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={30} color={p.faint} />
      </View>
      <Text style={[type.heading, { color: p.text, textAlign: "center" }]}>{title}</Text>
      <Text style={[type.body, { color: p.muted, textAlign: "center", lineHeight: 24 }]}>{body}</Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.m, minWidth: 220 }}>
          <Button dark={dark} label={actionLabel} onPress={onAction} icon="add" />
        </View>
      ) : null}
    </View>
  );
}

/** Calm inline error banner — network trouble never shouts. */
export function InlineNotice({
  dark,
  message,
  tone = "neutral",
  action,
}: {
  dark: boolean;
  message: string;
  tone?: "neutral" | "warn" | "critical";
  action?: { label: string; onPress: () => void };
}) {
  const p = useScheme(dark);
  const colors = {
    neutral: { fg: p.muted, bg: p.gray, border: p.borderSoft },
    warn: { fg: p.warnText, bg: p.warnBg, border: p.warnBorder },
    critical: { fg: p.criticalText, bg: p.criticalBg, border: p.criticalBorder },
  }[tone];
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: colors.bg,
        borderColor: colors.border,
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: radius.card,
        padding: spacing.l,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.m,
      }}
    >
      <Text style={[type.footnote, { color: colors.fg, flex: 1, lineHeight: 21 }]}>{message}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          hitSlop={12}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.s }}
        >
          <Text style={[type.footnote, { color: p.blue, fontWeight: "600" }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Divider({ dark }: { dark: boolean }) {
  const p = useScheme(dark);
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.borderSoft }} />;
}

/**
 * Calm in-app confirmation — used instead of Alert.alert so the web preview
 * behaves exactly like the native app. Plain words, no exclamation marks.
 */
export function ConfirmSheet({
  dark,
  visible,
  title,
  body,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  dark: boolean;
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const p = useScheme(dark);
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel} accessibilityViewIsModal>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center", padding: spacing.xxl }}>
        <View
          style={{
            width: "100%",
            maxWidth: 420,
            backgroundColor: p.card,
            borderRadius: radius.sheet,
            padding: spacing.xl,
            gap: spacing.m,
          }}
        >
          <Text style={[type.heading, { color: p.text }]}>{title}</Text>
          <Text style={[type.body, { color: p.muted, lineHeight: 24 }]}>{body}</Text>
          <View style={{ flexDirection: "row", gap: spacing.m, marginTop: spacing.m }}>
            <View style={{ flex: 1 }}>
              <Button dark={dark} label="Keep it" variant="secondary" onPress={onCancel} />
            </View>
            <View style={{ flex: 1 }}>
              <Button dark={dark} label={confirmLabel} variant="quietDanger" onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
