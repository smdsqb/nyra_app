/**
 * Home — "Dad's day" for the companion.
 * Timeline of today's dose events, live verification line, battery (honest "—"
 * when no battery event has arrived yet). Header: "Nyra is looking after him."
 */

import React, { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useCritical } from "../../polling/CriticalWatcher";
import { newestFirst, useEvents, useSchedule, useVerification } from "../../api/hooks";
import { batteryFromEvent, formatEventTime } from "../../logic/dedup";
import { severityForType, verificationHeadline } from "../../logic/severity";
import { medicineLine } from "../../logic/scheduleForm";
import { Card, Screen, Text, useTheme } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";

export function HomeScreen({ onOpenAlerts }: { onOpenAlerts: () => void }) {
  const { baseUrl } = useApp();
  const p = useTheme();
  const { data: events, isFetching, refetch } = useEvents(baseUrl);
  const { data: verification } = useVerification(baseUrl);
  const { data: schedule } = useSchedule(baseUrl);
  const { battery } = useCritical();

  const todayEvents = useMemo(() => {
    const list = newestFirst(events?.events);
    const today = new Date().toDateString();
    return list.filter((e) => {
      const d = new Date(e.ts);
      return d.toDateString() === today;
    });
  }, [events]);

  const doseEvents = todayEvents.filter((e) =>
    ["dose_taken", "dose_skipped", "medication_warning", "dose_check_started", "verification_aborted"].includes(e.type),
  );

  const batteryPct = battery ?? batteryFromEvent(todayEvents.find((e) => e.type === "low_battery"));

  return (
    <Screen title="Dad's day">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        <Card tone="info" style={s.heroCard}>
          <Text variant="h3" accessibilityRole="header">
            Nyra is looking after him.
          </Text>
          <Text variant="body" style={{ marginTop: space.xs }}>
            {verification?.session?.state && verification.session.state !== "IDLE"
              ? verificationHeadline(verification.session)
              : "Quiet and steady \u2014 she'll speak up the moment something matters."}
          </Text>
        </Card>

        <Card>
          <View style={s.statusRow}>
            <StatusDot label="Medicine checks" value={verification?.session?.state && verification.session.state !== "IDLE" ? "in progress" : "calm"} />
            <View style={{ width: 12 }} />
            <StatusDot label="Nyra battery" value={batteryPct !== null ? `${batteryPct}%` : "— (no battery event yet)"} warn={batteryPct !== null && batteryPct <= 20} />
          </View>
          <Text variant="caption" style={{ marginTop: space.md }}>
            Live from Nyra's brain — refreshed every 20 seconds while you're here.
          </Text>
        </Card>

        <View style={{ paddingHorizontal: space.xl, marginTop: space.lg, marginBottom: space.sm }}>
          <Text variant="h3" accessibilityRole="header">
            Today's medicine
          </Text>
        </View>

        {(schedule?.schedule ?? []).length === 0 ? (
          <Card>
            <Text variant="body">
              No medicines in Nyra's plan yet. Add them in the Medicines tab — she checks
              every strip against this list.
            </Text>
          </Card>
        ) : (
          schedule?.schedule.map((item) => {
            const taken = doseEvents.find(
              (e) =>
                e.type === "dose_taken" &&
                e.data?.drugGeneric === item.drugGeneric &&
                e.data?.strengthMg === item.strengthMg,
            );
            const checking = doseEvents.find((e) => e.type === "dose_check_started" && e.data?.drugGeneric === item.drugGeneric);
            const warn = doseEvents.find((e) => ["medication_warning", "dose_skipped", "verification_aborted"].includes(e.type) && e.data?.drugGeneric === item.drugGeneric);
            const mark: "done" | "pending" | "warn" = taken ? "done" : warn ? "warn" : checking ? "pending" : "pending";
            const dot = mark === "done" ? "✅" : mark === "warn" ? "⚠️" : "○";
            const line = medicineLine(item);
            const note = checking && !taken ? "checking his medicine…" : warn ? warn.message : taken ? `taken ✓ ${formatEventTime(taken.ts)}` : item.times.join(" & ");
            return (
              <Card key={item.id}>
                <View style={s.medRow}>
                  <Text style={{ fontSize: 20 }}>{dot}</Text>
                  <View style={{ flex: 1, marginLeft: space.md }}>
                    <Text variant="bodyStrong">{line}</Text>
                    <Text variant="caption" style={{ marginTop: 2 }}>
                      {note}
                    </Text>
                  </View>
                </View>
              </Card>
            );
          })
        )}

        <View style={{ paddingHorizontal: space.xl, marginTop: space.lg, marginBottom: space.sm, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text variant="h3" accessibilityRole="header">
            Today with Nyra
          </Text>
          <Text
            onPress={onOpenAlerts}
            style={{ color: p.accent, fontSize: 14, fontWeight: "600" }}
            accessibilityRole="button"
          >
            See all
          </Text>
        </View>
        {todayEvents.length === 0 ? (
          <Card>
            <Text variant="body">
              Quiet day so far. Nyra only speaks up when something matters — that's the point.
            </Text>
          </Card>
        ) : (
          todayEvents.slice(0, 4).map((e) => {
            const spec = severityForType(e.type, e.severity);
            return (
              <Card key={e.id}>
                <Text variant="bodyStrong">
                  {spec.icon} {e.message}
                </Text>
                <Text variant="caption" style={{ marginTop: space.xs }}>
                  {formatEventTime(e.ts)}
                </Text>
              </Card>
            );
          })
        )}
        <View style={{ height: space.xl }} />
      </ScrollView>
    </Screen>
  );
}

function StatusDot({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  const p = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <View
          accessibilityLabel={`${label}: ${value}`}
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            marginRight: 8,
            backgroundColor: warn ? p.amber : p.green,
          }}
        />
        <Text variant="caption">{label}</Text>
      </View>
      <Text variant="bodyStrong" style={{ marginTop: 4, marginLeft: 18 }}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  heroCard: { marginBottom: space.md },
  statusRow: { flexDirection: "row" },
  medRow: { flexDirection: "row", alignItems: "flex-start" },
});
