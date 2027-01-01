/**
 * Pair this phone with the glasses — the spoken six-digit challenge,
 * explained in plain words. The push token rides along in the same claim
 * when Firebase is available; otherwise pairing completes and push stays
 * honestly "pending" (the brain logs the same).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import * as Device from "expo-device";

import { Badge, Button, Card, CodeEntry, InlineNotice, ListRow, SectionHeader, Subtitle, Title } from "@/components/ui";
import { pairApi } from "@/lib/api";
import { ApiError, NetworkError, relativeTime } from "@/lib/brain";
import { useAuth } from "@/lib/auth";
import { acquirePushToken, pushStatusLine, type PushTokenResult } from "@/lib/fcmAuth";
import { palette, spacing, type } from "@/lib/theme";
import type { PairedApp } from "@/lib/types";

function describe(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof NetworkError) return "Cannot reach Nyra right now. Try again in a moment.";
  return "Something did not go through. Try again in a moment.";
}

function deviceName(): string {
  const os = "phone";
  const model = Device.modelName ?? Device.deviceName;
  return model ? `${model} (${os})` : `this ${os}`;
}

export default function PairModal() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const { token } = useAuth();
  const qc = useQueryClient();

  const [code, setCode] = useState(typeof params.code === "string" ? params.code.replace(/\D/g, "").slice(0, 6) : "");
  const [error, setError] = useState<string | null>(null);
  const [push, setPush] = useState<PushTokenResult | null>(null);
  const [lastSpoken, setLastSpoken] = useState<string | null>(null);

  useEffect(() => {
    acquirePushToken().then(setPush).catch(() => setPush(null));
  }, []);

  const pairings = useQuery({
    queryKey: ["pairings"],
    queryFn: () => pairApi.list(token ?? ""),
  });

  const claim = useMutation({
    mutationFn: () => {
      const input: { code: string; name: string; platform: string; pushToken?: string } = {
        code,
        name: deviceName(),
        platform: "android",
      };
      if (push?.token) input.pushToken = push.token;
      return pairApi.claim(token ?? "", input);
    },
    onSuccess: (res) => {
      setLastSpoken(res.spoken);
      setCode("");
      void qc.invalidateQueries({ queryKey: ["pairings"] });
    },
    onError: (err) => setError(describe(err)),
  });

  const remove = useMutation({
    mutationFn: (id: string) => pairApi.remove(token ?? "", id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pairings"] }),
    onError: (err) => setError(describe(err)),
  });

  const pairedApps: PairedApp[] = pairings.data?.pairedApps ?? [];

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
          <Title text="Pair this phone" dark={dark} />
        </View>
        <Subtitle dark={dark} text="Once paired, this phone receives the alerts from the glasses." />

        <Card dark={dark} style={{ gap: spacing.l }}>
          <Text style={[type.heading, { color: p.text }]}>How it works</Text>
          <View style={{ gap: spacing.m }}>
            <View style={{ flexDirection: "row", gap: spacing.m, alignItems: "flex-start" }}>
              <Ionicons name="volume-medium-outline" size={22} color={p.blue} />
              <Text style={[type.body, { color: p.text, flex: 1, lineHeight: 24 }]}>
                Tell Nyra to start pairing. She speaks a six-digit code, out loud, and holds it for ten minutes.
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.m, alignItems: "flex-start" }}>
              <Ionicons name="create-outline" size={22} color={p.blue} />
              <Text style={[type.body, { color: p.text, flex: 1, lineHeight: 24 }]}>
                Type what she says below.
              </Text>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.m, alignItems: "flex-start" }}>
              <Ionicons name="notifications-outline" size={22} color={p.blue} />
              <Text style={[type.body, { color: p.text, flex: 1, lineHeight: 24 }]}>
                From then on, alerts land on this phone. A new code is issued every time you pair again.
              </Text>
            </View>
          </View>
        </Card>

        <CodeEntry dark={dark} value={code} onChange={setCode} />

        {error ? <InlineNotice dark={dark} tone="warn" message={error} /> : null}
        {claim.isSuccess && lastSpoken ? (
          <InlineNotice dark={dark} message={lastSpoken} />
        ) : null}

        <Button dark={dark} label="Pair with this code" onPress={() => { setError(null); claim.mutate(); }} disabled={code.length !== 6} loading={claim.isPending} />

        <InlineNotice dark={dark} message={pushStatusLine(push)} />

        <SectionHeader text="Paired phones" dark={dark} />
        {pairings.data && pairedApps.length === 0 ? (
          <Card dark={dark}>
            <Text style={[type.body, { color: p.muted }]}>Nothing is paired yet. The owner link (if any) and family phones appear here.</Text>
          </Card>
        ) : (
          <Card dark={dark} style={{ gap: spacing.l }}>
            {pairedApps.map((app) => (
              <ListRow
                key={app.id}
                dark={dark}
                title={app.name}
                detail={`${app.platform} · paired ${relativeTime(app.pairedAt)}${app.pushToken ? "" : " · push pending"}`}
                badge={app.role === "owner" ? <Badge dark={dark} tone={{ fg: p.blue, bg: p.blueSoft, border: p.blueSoft }} label="Owner link" /> : <Badge dark={dark} tone={{ fg: p.muted, bg: p.gray, border: p.borderSoft }} label="Gets alerts" />}
                right={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${app.name}`}
                    onPress={() => remove.mutate(app.id)}
                    hitSlop={12}
                    style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
                  >
                    <Ionicons name="trash-outline" size={19} color={p.muted} />
                  </Pressable>
                }
              />
            ))}
          </Card>
        )}

        <Text style={[type.caption, { color: p.faint, lineHeight: 19 }]}>
          The glasses pair with one owner phone as their home base. A claimed code always adds a companion phone — it can never take over the owner link.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
