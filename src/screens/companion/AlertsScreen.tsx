/**
 * Alerts — the full history feed, newest first, filter chips
 * (All / Medicine / Safety / Device / Family), pull-to-refresh,
 * honest "simulated" banner, calm network-error inline message with retry.
 */

import React, { useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { EventCard } from "../../components/EventCard";
import { newestFirst, useEvents } from "../../api/hooks";
import { groupForType } from "../../logic/severity";
import { Banner, Button, Chip, EmptyState, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";

type Filter = "all" | "medicine" | "safety" | "device" | "family";

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "all", label: "All" },
  { key: "medicine", label: "Medicine" },
  { key: "safety", label: "Safety" },
  { key: "device", label: "Device" },
  { key: "family", label: "Family" },
];

export function AlertsScreen() {
  const { baseUrl } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const { data, isFetching, refetch, error, isLoading } = useEvents(baseUrl, { limit: 100 });

  const events = useMemo(() => {
    const list = newestFirst(data?.events);
    if (filter === "all") return list;
    return list.filter((e) => groupForType(e.type) === filter);
  }, [data, filter]);

  return (
    <Screen title="Alerts" subtitle="Everything Nyra has told the family — newest first.">
      <View style={s.chips}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </View>

      {error ? (
        <Banner tone="warn">
          Can't reach Nyra's brain right now. {error instanceof Error ? error.message : ""} Nothing is
          lost — it will catch up when the internet returns.
        </Banner>
      ) : null}

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        {isLoading ? (
          <View style={s.loading}>
            <ActivityIndicator />
          </View>
        ) : events.length === 0 ? (
          <EmptyState
            icon={"🔔"}
            title={filter === "all" ? "Nothing yet" : "Nothing here yet"}
            body={
              filter === "all"
                ? "When Nyra has something to tell the family, it lands here — medicine checks, calls, anything. Quiet is good."
                : "No events in this category. Quiet is good."
            }
          />
        ) : (
          events.map((e) => <EventCard key={e.id} event={e} />)
        )}
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
  loading: { paddingVertical: space.xxl },
});
