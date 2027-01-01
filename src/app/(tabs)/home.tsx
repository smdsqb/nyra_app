/**
 * Home — wearer status at a glance: next dose, glasses battery, last sync,
 * recent alerts. Large type, calm colors, honest empty states. The screen
 * refreshes on focus and every 30 seconds; nothing is cached across
 * sessions (the brain is the only source of truth).
 */

import { useQuery } from "@tanstack/react-query";
import { RefreshControl, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Badge, Card, InlineNotice, ListRow, SectionHeader, Subtitle, Title } from "@/components/ui";
import { eventsApi, scheduleApi } from "@/lib/api";
import { BRAIN_URL, clockOf, relativeTime } from "@/lib/brain";
import { useAuth } from "@/lib/auth";
import { nextDose, type DoseState } from "@/lib/doses";
import { palette, severityTone, spacing, type, type Palette } from "@/lib/theme";
import type { AlertCard } from "@/lib/types";

const DOSE_STATE_LABEL: Record<DoseState, string> = {
  taken: "Taken",
  missed: "Missed",
  due: "Due now",
  upcoming: "Upcoming",
};

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function windowClock(time: "morning" | "evening"): string {
  return time === "morning" ? "08:00" : "18:00";
}

export default function HomeScreen() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const { token } = useAuth();

  const schedule = useQuery({
    queryKey: ["schedule"],
    queryFn: () => scheduleApi.list(token ?? ""),
    refetchInterval: 30_000,
  });
  const events = useQuery({
    queryKey: ["events"],
    queryFn: () => eventsApi.recent(token ?? "", 120),
    refetchInterval: 30_000,
  });

  const now = new Date();
  const takenKeys = events.data?.doseTakenKeys ?? [];
  const next = nextDose(schedule.data?.schedule ?? [], takenKeys, now);
  const alerts: AlertCard[] = (events.data?.alerts ?? []).slice(-4).reverse();
  const eventList = events.data?.events ?? [];
  const lastEventTs = eventList.length ? eventList[eventList.length - 1]?.ts ?? null : null;
  const refreshing = schedule.isFetching || events.isFetching;

  function batteryLine(): string {
    const lastBattery = [...eventList].reverse().find((e) => e.type === "low_battery");
    if (!lastBattery) return "No battery reading yet. It appears here once the glasses report.";
    return `Low battery reported ${relativeTime(lastBattery.ts, now)}.`;
  }

  function batteryPercent(): string {
    const last = [...eventList].reverse().find((e) => e.type === "low_battery");
    if (!last) return "—";
    const m = last.message.match(/(\d+)\s*(?:%|percent)/i);
    return m ? `${m[1]}%` : "—";
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.l }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void schedule.refetch();
              void events.refetch();
            }}
            tintColor={p.muted}
          />
        }
      >
        <Title text="Home" dark={dark} />
        <Subtitle dark={dark} text="How the glasses are doing, right now." />

        {events.isError && !events.data ? (
          <InlineNotice
            dark={dark}
            tone="warn"
            message="Cannot reach Nyra right now. The page will retry on its own."
            action={{ label: "Retry", onPress: () => void events.refetch() }}
          />
        ) : null}

        <SectionHeader text="Next dose" dark={dark} />
        <Card dark={dark}>
          {schedule.isLoading ? (
            <Text style={[type.body, { color: p.muted }]}>Loading…</Text>
          ) : next ? (
            <View style={{ gap: spacing.m }}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.l }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[type.large, { color: p.text }]} numberOfLines={2}>
                    {next.slot.item.drugGeneric} {next.slot.item.strengthMg} mg
                  </Text>
                  <Text style={[type.body, { color: p.muted }]}>
                    {next.slot.time === "morning" ? "Morning dose" : "Evening dose"}
                    {next.slot.dateKey !== toDateKey(now) ? " · tomorrow" : ""}
                  </Text>
                </View>
                <Badge dark={dark} tone={badgeTone(next.state, p)} label={DOSE_STATE_LABEL[next.state]} />
              </View>
              <Text style={[type.stat, { color: p.text }]}>{windowClock(next.slot.time)}</Text>
            </View>
          ) : schedule.data ? (
            <Text style={[type.body, { color: p.muted }]}>
              Nothing scheduled yet. Add a medication and Nyra will check every dose against it.
            </Text>
          ) : null}
        </Card>

        <SectionHeader text="Glasses" dark={dark} />
        <Card dark={dark}>
          <ListRow dark={dark} title="Battery" detail={batteryLine()} right={<Text style={[type.emphasis, { color: p.text }]}>{batteryPercent()}</Text>} />
          <ListRow
            dark={dark}
            title="Last activity from Nyra"
            detail={lastEventTs ? `${relativeTime(lastEventTs, now)} · ${clockOf(lastEventTs)}` : "No activity recorded yet."}
          />
          <ListRow dark={dark} title="Connected brain" detail={BRAIN_URL.replace(/^https?:\/\//, "")} />
        </Card>

        <SectionHeader text="Recent alerts" dark={dark} />
        {alerts.length === 0 ? (
          <Card dark={dark}>
            <Text style={[type.body, { color: p.muted }]}>
              No alerts yet. When something needs attention, it appears here and on every paired phone.
            </Text>
          </Card>
        ) : (
          <Card dark={dark} style={{ gap: spacing.l }}>
            {alerts.map((a) => {
              const tone = severityTone(a.severity, p);
              return (
                <ListRow
                  key={a.id}
                  dark={dark}
                  title={a.title}
                  detail={a.body}
                  meta={relativeTime(a.ts)}
                  badge={<Badge dark={dark} tone={tone} label={tone.label} />}
                />
              );
            })}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Calm badge tones per dose state — amber only for genuinely missed. */
function badgeTone(state: DoseState, p: Palette) {
  if (state === "missed") return { fg: p.warnText, bg: p.warnBg, border: p.warnBorder };
  if (state === "due") return { fg: p.blue, bg: p.blueSoft, border: p.blueSoft };
  if (state === "taken") return { fg: p.okText, bg: p.okBg, border: p.okBg };
  return { fg: p.muted, bg: p.gray, border: p.borderSoft };
}
