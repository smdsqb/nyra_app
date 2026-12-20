/**
 * Owner home — "Nyra status". CALM ONLY.
 * Hierarchy rule #3: Gramps' phone never receives error alerts. This screen
 * shows the link state, medicine-check progress and battery as quiet lines —
 * no alarms, no red, no sound. Errors belong to the family phones.
 */

import React from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useEvents, useSchedule, useVerification } from "../../api/hooks";
import { batteryFromEvent } from "../../logic/dedup";
import { verificationHeadline } from "../../logic/severity";
import { medicineLine } from "../../logic/scheduleForm";
import { Banner, Card, EmptyState, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";
import { useTheme } from "../../theme/ui";

export function OwnerHomeScreen() {
  const { baseUrl, ownerLink } = useApp();
  const { data: events, isFetching, refetch } = useEvents(baseUrl);
  const { data: verification } = useVerification(baseUrl);
  const { data: schedule } = useSchedule(baseUrl);

  const battery = batteryFromEvent(events?.events?.find((e) => e.type === "low_battery"));

  return (
    <Screen title="Nyra">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        {ownerLink ? (
          <Card tone="good">
            <Text variant="h3">{"👓"} Nyra is linked to this phone</Text>
            <Text variant="body" style={{ marginTop: space.xs }}>
              {`Linked ${new Date(ownerLink.linkedAt).toLocaleString()} · direct link to the glasses. This phone is her home base.`}
            </Text>
          </Card>
        ) : (
          <Banner tone="warn">{`Link Nyra to this phone first — everything else waits until then.`}</Banner>
        )}

        <Card>
          <Text variant="bodyStrong">Right now</Text>
          <QuietLine label="Her words" value={verificationHeadline(verification?.session ?? null)} />
          <QuietLine label="Battery" value={battery !== null ? `${battery}% — she has time` : "— (no battery event yet)"} />
          <QuietLine
            label="Medicines in her plan"
            value={`${schedule?.schedule.length ?? 0} ${schedule?.schedule.length === 1 ? "course" : "courses"}`}
          />
        </Card>

        <Card>
          <Text variant="bodyStrong">His day, quietly</Text>
          <Text variant="caption" style={{ marginTop: space.xs }}>
            {`The last few things Nyra has done. Nothing here is an alarm — alarms go to
            the family phones, not to Dad.`}
          </Text>
          {(events?.events ?? []).slice(0, 5).map((e) => (
            <View key={e.id} style={s.eventRow}>
              <Text variant="caption" style={s.eventTime}>
                {new Date(e.ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </Text>
              <Text variant="body" style={{ flex: 1 }}>
                {e.message}
              </Text>
            </View>
          ))}
          {(events?.events ?? []).length === 0 ? (
            <EmptyState
              icon={"🌥️"}
              title="All quiet"
              body="Nyra hasn't needed to do anything yet. When she does, it will show here calmly."
            />
          ) : null}
        </Card>

        {(schedule?.schedule ?? []).length > 0 ? (
          <Card>
            <Text variant="bodyStrong">Today's plan</Text>
            {schedule?.schedule.map((m) => (
              <Text key={m.id} variant="body" style={s.planLine}>
                {"○"} {`${medicineLine(m)} · ${m.times.join(" & ")}`}
              </Text>
            ))}
          </Card>
        ) : null}

        <Banner tone="info">
          Dad's phone sees status, never alarms. If something's wrong, the family's phones
          {`are the ones that ring — so his evenings stay calm.`}
        </Banner>
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}

function QuietLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.lineRow}>
      <Text variant="caption" style={{ width: 120 }}>
        {label}
      </Text>
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  lineRow: { flexDirection: "row", alignItems: "center", paddingVertical: 8 },
  eventRow: { flexDirection: "row", alignItems: "flex-start", marginTop: space.sm },
  eventTime: { width: 72, marginTop: 2 },
  planLine: { marginTop: space.xs },
});
