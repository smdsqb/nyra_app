/**
 * Devices — every companion app paired to Nyra, with role badges.
 * "This phone" highlighted; remove is real (POST /api/pair action:remove).
 */

import React from "react";
import { Alert, RefreshControl, ScrollView, View } from "react-native";
import { usePairedApps, useInvalidateAll } from "../../api/hooks";
import { makeClient } from "../../api/client";
import { Banner, Button, Card, EmptyState, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";

export function DevicesScreen() {
  const { baseUrl, pairedApp, signOutPairing } = useApp();
  const { data, refetch, isFetching } = usePairedApps(baseUrl);
  const invalidate = useInvalidateAll();

  const apps = data?.pairedApps ?? [];
  const myId = pairedApp?.id;

  return (
    <Screen title="Devices" subtitle="Phones Nyra talks to. Eight is the limit — she's careful.">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        <Banner tone="info">
          Dad's phone holds the glasses link itself — it never appears here. This list is
          family members only, so Nyra never mixes up who gets alerts.
        </Banner>

        {apps.length === 0 ? (
          <EmptyState
            icon={"📱"}
            title="No family phones paired"
            body="Pair this phone with the code Nyra speaks, and it will show up here."
          />
        ) : (
          apps.map((a) => (
            <Card key={a.id} tone={a.id === myId ? "info" : undefined}>
              <Text variant="bodyStrong">
                {a.name}
                {a.id === myId ? "  · This phone" : ""}
              </Text>
              <Text variant="caption" style={{ marginTop: 2 }}>
                {a.platform} · paired {new Date(a.pairedAt).toLocaleDateString()} ·{" "}
                {a.pushToken ? "push registered" : "polling only"}
              </Text>
              <View style={{ marginTop: space.md, flexDirection: "row" }}>
                <View style={{ flex: 1 }}>
                  {a.id === myId ? (
                    <Button
                      label="Unpair this phone"
                      kind="ghost"
                      onPress={() =>
                        Alert.alert("Unpair this phone?", "Nyra will stop sending alerts here until you pair again.", [
                          { text: "Keep paired", style: "cancel" },
                          {
                            text: "Unpair",
                            style: "destructive",
                            onPress: async () => {
                              try {
                                await makeClient(baseUrl).pairRemove(a.id);
                              } finally {
                                await signOutPairing();
                                invalidate();
                              }
                            },
                          },
                        ])
                      }
                    />
                  ) : (
                    <Button
                      label="Remove"
                      kind="ghost"
                      onPress={() =>
                        Alert.alert(`Remove ${a.name}?`, "That phone stops receiving Nyra's alerts.", [
                          { text: "Keep", style: "cancel" },
                          {
                            text: "Remove",
                            style: "destructive",
                            onPress: async () => {
                              try {
                                await makeClient(baseUrl).pairRemove(a.id);
                                invalidate();
                              } catch {
                                // calm inline failure — list refresh will show truth
                              }
                            },
                          },
                        ])
                      }
                    />
                  )}
                </View>
              </View>
            </Card>
          ))
        )}
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}
