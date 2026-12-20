/**
 * EventCard — renders any event entry, including unknown types (forward-compatible).
 * Severity is never color-only: icon + words on every card.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import type { EventEntry } from "../api/types";
import { formatEventTime, isSimulatedDelivery, locationFromEvent } from "../logic/dedup";
import { severityForType } from "../logic/severity";
import { MiniMap } from "./MiniMap";
import { Card, Text } from "../theme/ui";
import { space } from "../theme/tokens";

export function EventCard({ event, now }: { event: EventEntry; now?: Date }) {
  const spec = severityForType(event.type, event.severity);
  const sim = isSimulatedDelivery(event);
  const loc = locationFromEvent(event);
  return (
    <Card
      tone={spec.tone === "neutral" ? undefined : spec.tone}
      accessibilityLabel={`${spec.tone === "critical" ? "Urgent" : spec.tone === "warn" ? "Warning" : "Update"}: ${event.message}`}
    >
      <View style={s.header}>
        <Text style={{ fontSize: 20 }}>{spec.icon}</Text>
        <View style={{ flex: 1, marginLeft: space.sm }}>
          <Text variant="bodyStrong">{event.message}</Text>
        </View>
      </View>
      <View style={s.meta}>
        <Text variant="caption">
          {spec.tone === "critical" ? "URGENT · " : spec.tone === "warn" ? "Warning · " : ""}
          {formatEventTime(event.ts, now)}
        </Text>
        <Text variant="caption" style={{ marginTop: 2 }}>
          {describeSource(event.source)}
        </Text>
      </View>
      {loc ? (
        <View style={{ marginTop: space.md }}>
          <MiniMap lat={loc.lat} lng={loc.lng} label={loc.label} height={150} />
        </View>
      ) : null}
      {sim ? (
        <Text variant="caption" style={{ marginTop: space.sm }}>
          {"⚠️ "}Simulated delivery — no push key on the backend yet, so this arrived by polling.
        </Text>
      ) : null}
    </Card>
  );
}

function describeSource(source: string): string {
  const map: Record<string, string> = {
    tool: "Nyra's glasses",
    verification: "medicine check",
    sos: "safety",
    twilio: "phone line",
    push: "push channel",
    pair: "pairing",
    api: "companion app",
    system: "system",
    maps: "maps",
    transit: "transit",
    vision: "camera",
  };
  return map[source] ? `from ${map[source]}` : `from ${source}`;
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start" },
  meta: { marginTop: space.sm, paddingLeft: 28 },
});
