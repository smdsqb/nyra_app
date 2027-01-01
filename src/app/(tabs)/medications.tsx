/**
 * Medications — the schedule list with today's taken / due / missed state.
 * A missed dose is highlighted in amber, never a red alarm. Tap a row to
 * edit it; the brain has no PATCH, so edit composes DELETE + POST (both are
 * documented routes).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Pressable, RefreshControl, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { Badge, Button, Card, EmptyState, InlineNotice, SectionHeader, Subtitle, Title } from "@/components/ui";
import { eventsApi, scheduleApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { todayRows, type DoseState } from "@/lib/doses";
import { palette, spacing, type, type Palette } from "@/lib/theme";
import type { ScheduleItem } from "@/lib/types";

const STATE_LABEL: Record<DoseState, string> = {
  taken: "Taken",
  missed: "Missed",
  due: "Due now",
  upcoming: "Upcoming",
};

export default function MedicationsScreen() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const schedule = useQuery({
    queryKey: ["schedule"],
    queryFn: () => scheduleApi.list(token ?? ""),
  });
  const events = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsApi.recent(token ?? "", 120),
  });

  const remove = useMutation({
    mutationFn: (id: string) => scheduleApi.remove(token ?? "", id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["schedule"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
    },
  });

  const now = new Date();
  const rows = todayRows(schedule.data?.schedule ?? [], events.data?.doseTakenKeys ?? [], now);

  /** Collapse slots into one row per item, carrying per-time states. */
  const items: { item: ScheduleItem; states: Record<string, DoseState> }[] = [];
  for (const row of rows) {
    const last = items[items.length - 1];
    if (last && last.item.id === row.slot.item.id) {
      last.states[row.slot.time] = row.state;
    } else {
      items.push({ item: row.slot.item, states: { [row.slot.time]: row.state } });
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.l }}
        refreshControl={
          <RefreshControl
            refreshing={schedule.isFetching}
            onRefresh={() => void schedule.refetch()}
            tintColor={p.muted}
          />
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Title text="Medications" dark={dark} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a medication"
            onPress={() => router.push("/dose")}
            hitSlop={12}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: p.blueSoft,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="add" size={24} color={p.blue} />
          </Pressable>
        </View>
        <Subtitle dark={dark} text="Nyra checks every dose against this list before anything is taken." />

        {schedule.isError && !schedule.data ? (
          <InlineNotice
            dark={dark}
            tone="warn"
            message="Cannot reach Nyra right now."
            action={{ label: "Retry", onPress: () => void schedule.refetch() }}
          />
        ) : null}

        {schedule.data && schedule.data.schedule.length === 0 ? (
          <EmptyState
            dark={dark}
            icon="medkit-outline"
            title="No medications yet"
            body="Add the first one. Nyra reads the label, checks it against this list, and tells the family what happened."
            actionLabel="Add a medication"
            onAction={() => router.push("/dose")}
          />
        ) : (
          <View style={{ gap: spacing.l }}>
            <SectionHeader text="Today" dark={dark} />
            {items.map(({ item, states }) => {
              const anyMissed = Object.values(states).some((s) => s === "missed");
              return (
                <Card
                  key={item.id}
                  dark={dark}
                  style={anyMissed ? { borderColor: p.warnBorder, backgroundColor: dark ? p.warnBg : p.warnBg } : undefined}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.drugGeneric}`}
                    onPress={() => router.push({ pathname: "/dose", params: { id: item.id } })}
                    style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1, gap: spacing.m })}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.m }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[type.large, { color: p.text }]} numberOfLines={2}>
                          {item.drugGeneric} {item.strengthMg} mg
                        </Text>
                        <Text style={[type.footnote, { color: p.muted, marginTop: 2 }]}>
                          {item.form}
                          {item.brandAliases.length ? ` · ${item.brandAliases.join(", ")}` : ""}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={p.faint} />
                    </View>
                    <View style={{ flexDirection: "row", gap: spacing.s, flexWrap: "wrap" }}>
                      {item.times.map((t) => (
                        <Badge key={t} dark={dark} tone={stateTone(states[t] ?? "upcoming", p)} label={`${t === "morning" ? "Morning" : "Evening"} · ${STATE_LABEL[states[t] ?? "upcoming"]}`} />
                      ))}
                      <Text style={[type.caption, { color: p.faint, alignSelf: "center" }]}>
                        course ends {item.courseEndDate}
                      </Text>
                    </View>
                  </Pressable>
                </Card>
              );
            })}
            {remove.isError ? (
              <InlineNotice dark={dark} tone="warn" message={(remove.error as Error)?.message ?? "Could not remove that just now."} />
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function stateTone(state: DoseState, p: Palette) {
  if (state === "missed") return { fg: p.warnText, bg: p.warnBg, border: p.warnBorder };
  if (state === "taken") return { fg: p.okText, bg: p.okBg, border: p.okBg };
  if (state === "due") return { fg: p.blue, bg: p.blueSoft, border: p.blueSoft };
  return { fg: p.muted, bg: p.gray, border: p.borderSoft };
}
