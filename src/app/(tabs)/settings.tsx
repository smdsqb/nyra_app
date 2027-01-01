/**
 * Settings — pairing, notification preferences, sign out. The pairing flow
 * lives in its own modal (plain words, step by step). Preferences are local
 * to this device; sign out revokes this device's session on the brain.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ScrollView, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useEffect, useState } from "react";

import { Button, Card, ConfirmSheet, InlineNotice, ListRow, SectionHeader, Subtitle, Title, ToggleRow } from "@/components/ui";
import { pairApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ApiError, BRAIN_URL } from "@/lib/brain";
import { DEFAULT_PREFS, loadPrefs, savePrefs, type Prefs } from "@/lib/prefs";
import { palette, spacing, type } from "@/lib/theme";

export default function SettingsScreen() {
  const dark = useColorScheme() === "dark";
  const p = dark ? palette.dark : palette.light;
  const { token, household, signOut } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const pairings = useQuery({
    queryKey: ["pairings"],
    queryFn: () => pairApi.list(token ?? ""),
  });

  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    loadPrefs().then(setPrefs).catch(() => undefined);
  }, []);

  function updatePrefs(next: Prefs) {
    setPrefs(next);
    void savePrefs(next);
  }

  const signOutMutation = useMutation({
    mutationFn: async () => {
      await signOut();
    },
    onSuccess: () => {
      qc.clear();
    },
    onError: (err) => {
      setSignOutError(err instanceof ApiError ? err.message : "Could not sign out. Check the connection and try again.");
    },
  });

  const [signOutError, setSignOutError] = useState<string | null>(null);

  function onSignOut() {
    setConfirming(true);
  }

  const pairedApps = pairings.data?.pairedApps ?? [];
  const companions = pairedApps.filter((a) => a.role === "companion").length;
  const owners = pairedApps.filter((a) => a.role === "owner").length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.l }}>
        <Title text="Settings" dark={dark} />
        <Subtitle dark={dark} text="Pairing, notifications and the household this phone belongs to." />

        <SectionHeader text="Household" dark={dark} />
        <Card dark={dark}>
          <ListRow dark={dark} title={household?.name ?? "our home"} detail={`Household id ${household?.id ?? "—"}`} />
          <ListRow dark={dark} title="Nyra brain" detail={BRAIN_URL.replace(/^https?:\/\//, "")} />
        </Card>

        <SectionHeader text="Pair the glasses" dark={dark} />
        <Card dark={dark}>
          <Text style={[type.body, { color: p.text, lineHeight: 24 }]}>
            The glasses have no screen. Nyra speaks a six-digit code, and this phone answers with it.
          </Text>
          <Button dark={dark} label="Pair this phone" onPress={() => router.push("/pair")} icon="link-outline" />
          <Text style={[type.caption, { color: p.faint, lineHeight: 19 }]}>
            {pairings.isLoading
              ? "Checking paired phones…"
              : pairedApps.length === 0
                ? "No phones are paired yet."
                : `${pairedApps.length} paired · ${owners} owner link · ${companions} receiving alerts`}
          </Text>
          {pairings.isError && !pairings.data ? (
            <InlineNotice dark={dark} tone="warn" message="Could not load the paired phones." action={{ label: "Retry", onPress: () => void pairings.refetch() }} />
          ) : null}
        </Card>

        <SectionHeader text="Notifications on this phone" dark={dark} />
        <Card dark={dark}>
          <ToggleRow
            dark={dark}
            label="Attention and urgent alerts"
            description="Missed doses, medication warnings, falls. Urgent alerts break through quiet mode."
            value={prefs.alerts}
            onChange={(v) => updatePrefs({ ...prefs, alerts: v })}
          />
          <ToggleRow
            dark={dark}
            label="Everyday updates"
            description="Dose confirmations and gentle news from the glasses."
            value={prefs.doseUpdates}
            onChange={(v) => updatePrefs({ ...prefs, doseUpdates: v })}
          />
          <Text style={[type.caption, { color: p.faint, lineHeight: 19 }]}>
            Preferences stay on this phone. Push delivery appears once the phone is paired with a Firebase-configured build.
          </Text>
        </Card>

        <SectionHeader text="About" dark={dark} />
        <Card dark={dark}>
          <ListRow dark={dark} title="Nyra Companion" detail="A calm companion for the family of a Nyra wearer." />
          <Text style={[type.caption, { color: p.faint, lineHeight: 19 }]}>
            Everything on these screens comes from the Nyra brain at {BRAIN_URL.replace(/^https?:\/\//, "")}. Nothing is stored on this phone except the sign-in token and these preferences.
          </Text>
        </Card>

        {signOutError ? <InlineNotice dark={dark} tone="warn" message={signOutError} /> : null}

        <Button dark={dark} label="Sign out" variant="quietDanger" onPress={onSignOut} loading={signOutMutation.isPending} />

        <ConfirmSheet
          dark={dark}
          visible={confirming}
          title="Sign out"
          body="This phone stops receiving alerts until you sign in again."
          confirmLabel="Sign out"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            signOutMutation.mutate();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
