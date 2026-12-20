/**
 * CriticalOverlay — full-screen critical alert (fall / wrong medicine).
 * Calm red, huge text, one tap to call, one tap to reply. Blocks everything
 * behind it. Dialing uses tel: with the contact's exact E.164.
 */

import React, { useMemo } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MiniMap } from "../../components/MiniMap";
import { locationFromEvent } from "../../logic/dedup";
import { prettyPhone, telUri } from "../../logic/phone";
import type { Contact, EventEntry } from "../../api/types";
import { Button, Card, Text } from "../../theme/ui";
import { palette, radius, space } from "../../theme/tokens";
import { useApp } from "../../store/app";
import { useContacts } from "../../api/hooks";

export function CriticalOverlay({
  event,
  onDismiss,
  onOpenApp,
}: {
  event: EventEntry;
  onDismiss: () => void;
  onOpenApp: () => void;
}) {
  const app = useApp();
  const { data: contactsData } = useContacts(app.baseUrl);
  const isFall = event.type === "fall_alert";
  const loc = locationFromEvent(event);

  const primary: Contact | null = useMemo(() => {
    const list = contactsData?.contacts ?? [];
    return list.find((c) => !!telUri(c.phone)) ?? null;
  }, [contactsData]);

  const tel = telUri(primary?.phone ?? null);

  const headline = isFall
    ? "Nyra detected a fall"
    : "Nyra stopped a wrong medicine";

  const body = isFall
    ? "She's with him, speaking calmly. She has his location and photos. He has 60 seconds to say \"I'm okay\" before the family is called."
    : event.message || "He picked up the wrong strip. Nyra refused loudly and stood by him.";

  return (
    <View style={s.screen} accessibilityLiveRegion="assertive" accessibilityLabel={`${headline}. ${body}`}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.badge}>{isFall ? "🚨 URGENT" : "⛔ URGENT"}</Text>
        <Text style={s.title}>{headline}</Text>
        <Text style={s.body}>{body}</Text>

        {loc ? (
          <View style={s.mapWrap}>
            <MiniMap lat={loc.lat} lng={loc.lng} label={loc.label ?? "where Nyra is right now"} />
          </View>
        ) : null}

        <Card tone="critical" style={s.card}>
          <Text variant="bodyStrong" style={{ color: palette.red }}>
            {event.message}
          </Text>
          <Text variant="caption" style={{ marginTop: space.xs, color: palette.red }}>
            {`${new Date(event.ts).toLocaleTimeString()} · from Nyra's glasses`}
          </Text>
        </Card>

        <Text style={s.label}>
          {isFall ? "Call him back, or tell him you're close:" : "Speak to him now:"}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tel ? `Call ${primary?.name}` : "No number available"}
          onPress={() => tel && Linking.openURL(tel)}
          style={[s.callBtn, !tel && { opacity: 0.4 }]}
        >
          <Text style={s.callIcon}>{"📞"}</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.callLabel}>{tel ? `Call ${primary?.name ?? "him"}` : "No number yet"}</Text>
            <Text style={s.callSub}>{tel ? prettyPhone(primary?.phone ?? null) : "Add a number in Contacts"}</Text>
          </View>
        </Pressable>

        <View style={s.rowBtns}>
          <Pressable style={[s.replyBtn, { backgroundColor: palette.greenBg }]} accessibilityRole="button" onPress={() => onDismiss()}>
            <Text style={[s.replyText, { color: palette.green }]}>{isFall ? "“I'm nearby”" : "I'll take it from here"}</Text>
          </Pressable>
          <Pressable style={[s.replyBtn, { backgroundColor: "#EFF4FF" }]} accessibilityRole="button" onPress={onOpenApp}>
            <Text style={[s.replyText, { color: palette.accent }]}>Open the app</Text>
          </Pressable>
        </View>

        <Button label="Dismiss (Nyra keeps watching)" kind="ghost" onPress={onDismiss} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: palette.redBg,
    zIndex: 1000,
  },
  content: { paddingTop: 64, paddingHorizontal: space.xl, paddingBottom: space.xxl },
  badge: { fontSize: 15, fontWeight: "800", color: palette.red, letterSpacing: 1.5 },
  title: { fontSize: 30, lineHeight: 38, fontWeight: "800", color: palette.text, marginTop: space.md },
  body: { fontSize: 17, lineHeight: 25, color: palette.text, marginTop: space.md },
  mapWrap: { marginTop: space.lg, marginHorizontal: -space.lg },
  card: { marginTop: space.lg, marginHorizontal: 0 },
  label: { fontSize: 14, color: palette.textSubtle, marginTop: space.lg, marginBottom: space.sm },
  callBtn: {
    backgroundColor: palette.red,
    borderRadius: radius.lg,
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    marginBottom: space.md,
  },
  callIcon: { fontSize: 26, marginRight: space.md },
  callLabel: { color: "#fff", fontSize: 18, fontWeight: "700" },
  callSub: { color: "rgba(255,255,255,0.85)", fontSize: 13, marginTop: 2 },
  rowBtns: { flexDirection: "row", marginBottom: space.md },
  replyBtn: {
    flex: 1,
    borderRadius: radius.md,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 4,
    paddingHorizontal: 10,
  },
  replyText: { fontSize: 15, fontWeight: "700", textAlign: "center" },
});
