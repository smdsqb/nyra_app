/**
 * Memory — what Nyra permanently remembers: facts, people, preferences.
 * This is a trust product: deleting a memory removes it for Nyra too (the
 * brain's forget endpoint), and the copy says so plainly. No emoji, no
 * noise, no exclamation marks.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { RefreshControl, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { Card, EmptyState, InlineNotice, ListRow, SectionHeader, Subtitle, Title } from "@/components/ui";
import { humanizeKey, memoryApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { palette, spacing, type } from "@/lib/theme";

export default function MemoryScreen() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const memory = useQuery({
    queryKey: ["memory"],
    queryFn: () => memoryApi.get(token ?? ""),
  });

  const forget = useMutation({
    mutationFn: (key: string) => memoryApi.forget(token ?? "", key),
    onMutate: async (key) => {
      // Optimistic removal — a deletion should feel instant and certain.
      await qc.cancelQueries({ queryKey: ["memory"] });
      const previous = qc.getQueryData(["memory"]);
      if (previous) {
        const next = { ...(previous as { memory: Record<string, string> }).memory };
        delete next[key];
        qc.setQueryData(["memory"], { memory: next });
      }
      return { previous };
    },
    onError: (_err, _key, ctx) => {
      qc.setQueryData(["memory"], ctx?.previous);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["memory"] });
    },
  });

  const entries = Object.entries(memory.data?.memory ?? {}).sort(([a], [b]) => a.localeCompare(b));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.l }}
        refreshControl={
          <RefreshControl refreshing={memory.isFetching} onRefresh={() => void memory.refetch()} tintColor={p.muted} />
        }
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Title text="Memory" dark={dark} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a memory"
            onPress={() => router.push("/memory-entry")}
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
        <Subtitle dark={dark} text="What Nyra permanently remembers. She adds memories as she talks; you can add or remove any of them." />

        {memory.isError && !memory.data ? (
          <InlineNotice
            dark={dark}
            tone="warn"
            message="Cannot reach Nyra right now."
            action={{ label: "Retry", onPress: () => void memory.refetch() }}
          />
        ) : null}

        {memory.data && entries.length === 0 ? (
          <EmptyState
            dark={dark}
            icon="reader-outline"
            title="Nothing remembered yet"
            body="As Nyra talks with the wearer, the things worth keeping appear here. You can add one by hand too."
            actionLabel="Add a memory"
            onAction={() => router.push("/memory-entry")}
          />
        ) : entries.length > 0 ? (
          <View style={{ gap: spacing.l }}>
            <SectionHeader text="Kept in memory" dark={dark} />
            <Card dark={dark} style={{ gap: spacing.l }}>
              {entries.map(([key, value]) => (
                <ListRow
                  key={key}
                  dark={dark}
                  title={humanizeKey(key) || key}
                  detail={value}
                  onPress={() => router.push({ pathname: "/memory-entry", params: { key } })}
                />
              ))}
            </Card>
            <Text style={[type.caption, { color: p.faint, lineHeight: 19 }]}>
              Removing a memory deletes it for Nyra as well. She will not recall it again.
            </Text>
          </View>
        ) : null}

        {forget.isError ? (
          <InlineNotice dark={dark} tone="warn" message={(forget.error as Error)?.message ?? "Could not forget that just now."} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
