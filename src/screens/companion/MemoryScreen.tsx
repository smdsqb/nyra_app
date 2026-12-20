/**
 * "What Nyra remembers" — the memory store (names, preferences, little facts).
 * Warm, honest, small. Empty state speaks Nyra's promise.
 */

import React, { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useAddMemory, useMemory } from "../../api/hooks";
import { Banner, Button, Card, EmptyState, Field, Input, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";

export function MemoryScreen() {
  const { baseUrl } = useApp();
  const { data, refetch, isFetching } = useMemory(baseUrl);
  const add = useAddMemory(baseUrl);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");

  const entries = Object.entries(data?.memory ?? {});

  const submit = async () => {
    if (!key.trim() || !value.trim()) return;
    await add.mutateAsync({ key: key.trim(), value: value.trim() });
    setKey("");
    setValue("");
  };

  return (
    <Screen title="What Nyra remembers" subtitle="Small things she keeps between you and him.">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => void refetch()} />}
      >
        {entries.length === 0 ? (
          <EmptyState
            icon={"💭"}
            title="Nothing yet"
            body="Teach Nyra a birthday and she'll remember it forever."
          />
        ) : (
          entries.map(([k, v]) => (
            <Card key={k}>
              <Text variant="bodyStrong">{k}</Text>
              <Text variant="body" style={{ marginTop: space.xs }}>
                {typeof v === "string" ? v : JSON.stringify(v)}
              </Text>
            </Card>
          ))
        )}

        {add.error ? <Banner tone="warn">{add.error.message}</Banner> : null}

        <Field label="Teach her something" hint={'e.g. "Anju’s birthday" — "March 4"'}>
          <Input value={key} onChangeText={setKey} placeholder="Anju's birthday" autoCapitalize="sentences" />
        </Field>
        <View style={{ marginTop: -space.md }}>
          <Input value={value} onChangeText={setValue} placeholder="March 4" />
        </View>
        <Button label="Remember this" onPress={submit} loading={add.isPending} disabled={!key.trim() || !value.trim()} />
        <Text variant="caption" style={{ marginTop: space.sm, textAlign: "center" }}>
          Memories stay on Nyra's brain — the family can add, he can recall, nobody else sees this.
        </Text>
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({ gap: { height: space.md } });
