/**
 * Add or edit one memory. The brain upserts on the same key; deletion uses
 * the forget endpoint. Keys are normalized exactly like the brain does
 * (lowercase, spaces to underscores).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { Button, ConfirmSheet, Field, InlineNotice, Subtitle, Title } from "@/components/ui";
import { memoryApi } from "@/lib/api";
import { ApiError, NetworkError } from "@/lib/brain";
import { useAuth } from "@/lib/auth";
import { palette, spacing, type } from "@/lib/theme";

export function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "_");
}

export default function MemoryEntryModal() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const router = useRouter();
  const params = useLocalSearchParams<{ key?: string }>();
  const editingKey = typeof params.key === "string" && params.key ? params.key : undefined;
  const { token } = useAuth();
  const qc = useQueryClient();

  const memory = useQuery({
    queryKey: ["memory"],
    queryFn: () => memoryApi.get(token ?? ""),
    enabled: !!editingKey,
  });
  const existingValue = editingKey ? memory.data?.memory[editingKey] : undefined;

  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);

  if (editingKey && memory.data && !initialized) {
    setKey(editingKey);
    setValue(existingValue ?? "");
    setInitialized(true);
  }

  function describe(err: unknown): string {
    if (err instanceof ApiError) return err.message;
    if (err instanceof NetworkError) return "Cannot reach Nyra right now. Nothing was changed.";
    return "Something did not go through. Try again in a moment.";
  }

  const save = useMutation({
    mutationFn: () => memoryApi.set(token ?? "", normalizeKey(key), value.trim()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["memory"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  const forget = useMutation({
    mutationFn: () => memoryApi.forget(token ?? "", editingKey ?? ""),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["memory"] });
      router.back();
    },
    onError: (err) => setError(describe(err)),
  });

  function onSave() {
    setError(null);
    const fe: Record<string, string> = {};
    if (!normalizeKey(key)) fe.key = "A short name is required, for example morning walk.";
    if (!value.trim()) fe.value = "The memory itself is required.";
    setFieldErrors(fe);
    if (Object.keys(fe).length === 0) save.mutate();
  }

  function onForget() {
    if (!editingKey) return;
    setConfirming(true);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.huge, gap: spacing.l }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.m }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => router.back()}
            hitSlop={10}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: p.gray,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="close" size={22} color={p.text} />
          </Pressable>
          <Title text={editingKey ? "Edit memory" : "Add a memory"} dark={dark} />
        </View>
        <Subtitle
          dark={dark}
          text={
            editingKey
              ? "Changes reach Nyra immediately — she draws on this the next time she speaks."
              : "A short name and what Nyra should keep in mind."
          }
        />

        <Field
          dark={dark}
          label="Name"
          hint="Short, plain words. For example: morning walk, tea time, close friend."
          value={key}
          onChangeText={setKey}
          placeholder="A short name, like tea time"
          autoCapitalize="none"
          editable={!editingKey}
          error={fieldErrors.key || null}
        />
        <Field
          dark={dark}
          label="What to remember"
          value={value}
          onChangeText={setValue}
          placeholder="What Nyra should keep in mind."
          multiline
          error={fieldErrors.value || null}
        />

        {error ? <InlineNotice dark={dark} tone="warn" message={error} /> : null}

        <Button dark={dark} label={editingKey ? "Save memory" : "Remember this"} onPress={onSave} loading={save.isPending || forget.isPending} />
        {editingKey ? (
          <Button dark={dark} label="Forget this memory" variant="quietDanger" onPress={onForget} disabled={save.isPending} />
        ) : null}

        <ConfirmSheet
          dark={dark}
          visible={confirming}
          title="Forget this memory"
          body="Nyra will no longer recall it. This cannot be undone."
          confirmLabel="Forget"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            forget.mutate();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
