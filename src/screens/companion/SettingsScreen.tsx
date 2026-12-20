/**
 * Settings — backend URL + Test connection, notification prefs with REAL
 * quiet hours (critical NEVER muted — enforced in logic, shown honestly),
 * diagnostics log viewer, version. Role switch lives here too.
 */

import React, { useState } from "react";
import { Alert, ScrollView, Share, StyleSheet, View } from "react-native";
import { makeClient, normalizeBaseUrl } from "../../api/client";
import { useApp } from "../../store/app";
import { Banner, Button, Card, Field, Input, Screen, SectionTitle, SettingRow, Text } from "../../theme/ui";
import { space, radius } from "../../theme/tokens";
import { isInQuietHours } from "../../logic/severity";

interface LogLine {
  ts: string;
  text: string;
}

let diagLog: LogLine[] = [];
export function diag(...parts: string[]) {
  diagLog = [...diagLog.slice(-99), { ts: new Date().toISOString(), text: parts.join(" ") }];
}

export function SettingsScreen() {
  const app = useApp();
  const [url, setUrl] = useState(app.baseUrl);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [log, setLog] = useState(false);
  const prefs = app.prefs;

  const test = async () => {
    setTesting(true);
    setResult(null);
    const candidate = normalizeBaseUrl(url);
    await app.setBaseUrl(candidate);
    try {
      const r = await makeClient(candidate).testConnection();
      diag("testConnection ok", `${r.ms}ms`, candidate);
      setResult(`Connected — Nyra's brain answered in ${r.ms} ms.`);
    } catch (e) {
      diag("testConnection failed", e instanceof Error ? e.message : "?", candidate);
      setResult(e instanceof Error ? e.message : "Connection failed.");
    } finally {
      setTesting(false);
    }
  };

  const now = new Date();
  const inQuiet = isInQuietHours(prefs.quietFrom, prefs.quietTo, now);

  return (
    <Screen title="Settings" subtitle="Where Nyra's brain lives, and how loudly it may speak.">
      <ScrollView showsVerticalScrollIndicator={false}>
        <Field label="Nyra's brain (API base URL)" hint="The deployed nyra-brain address. Test before you trust it.">
          <Input value={url} onChangeText={setUrl} placeholder="https://nyra-brain.vercel.app" autoCapitalize="none" keyboardType="url" />
        </Field>
        <Button label="Test connection" onPress={test} loading={testing} />
        {result ? (
          <Banner tone={result.startsWith("Connected") ? "good" : "warn"}>{result}</Banner>
        ) : null}

        <SectionTitle>Notifications</SectionTitle>
        <SettingRow
          icon={"🌙"}
          label="Quiet hours"
          sub={
            prefs.quietHoursEnabled
              ? `${inQuiet ? "Silent right now — " : ""}${prefs.quietFrom}–${prefs.quietTo}. Urgent still breaks through.`
              : "Off. Everything arrives as it happens."
          }
          value={prefs.quietHoursEnabled}
          onToggle={(v) => app.setPrefs({ ...prefs, quietHoursEnabled: v })}
        />
        <View style={s.hoursRow}>
          <View style={{ flex: 1 }}>
            <Text variant="caption">From</Text>
            <Input value={prefs.quietFrom} onChangeText={(v) => app.setPrefs({ ...prefs, quietFrom: v })} placeholder="22:00" />
          </View>
          <View style={{ width: space.md }} />
          <View style={{ flex: 1 }}>
            <Text variant="caption">Until</Text>
            <Input value={prefs.quietTo} onChangeText={(v) => app.setPrefs({ ...prefs, quietTo: v })} placeholder="07:00" />
          </View>
        </View>
        <Card tone="info">
          <Text variant="caption">
            {"⛔"} A fall or a wrong medicine is never muted — not by quiet hours, not by
            anything. Nyra's voice reaches you when it matters.
          </Text>
        </Card>
        <SettingRow
          icon={"🔔"}
          label="Local notifications from polling"
          sub="Turns polled updates into phone notifications (works without Firebase)."
          value={prefs.localNotifications}
          onToggle={(v) => app.setPrefs({ ...prefs, localNotifications: v })}
        />

        <SectionTitle>This phone</SectionTitle>
        <SettingRow
          label="Role"
          valueText={app.role === "owner" ? "Dad's phone · glasses link" : "Family · alerts"}
          icon={"🧩"}
        />
        <Button
          label="Switch role (resets pairing)"
          kind="ghost"
          onPress={() =>
            Alert.alert(
              "Switch role?",
              "This clears the pairing on this phone — owner data never leaks to a family phone.",
              [
                { text: "Stay", style: "cancel" },
                {
                  text: app.role === "owner" ? "Become family phone" : "Become Dad's phone",
                  style: "destructive",
                  onPress: async () => {
                    await app.setRole(app.role === "owner" ? "companion" : "owner");
                  },
                },
              ],
            )
          }
        />
        <Button
          label="Unpair from Nyra"
          kind="ghost"
          onPress={async () => {
            await app.signOutPairing();
          }}
        />

        <SectionTitle>Diagnostics</SectionTitle>
        <Button label={log ? "Hide diagnostics log" : "Show diagnostics log"} kind="soft" onPress={() => setLog(!log)} />
        {log ? (
          <Card>
            <Button
              label="Copy / share log"
              kind="ghost"
              onPress={() =>
                Share.share({
                  message: diagLog.map((l) => `${l.ts} ${l.text}`).join("\n") || "empty",
                })
              }
            />
            {diagLog.length === 0 ? (
              <Text variant="caption">Log is empty — actions will appear here.</Text>
            ) : (
              diagLog.slice().reverse().map((l, i) => (
                <Text key={i} variant="caption" style={s.logLine}>
                  {l.ts.slice(11, 19)} {l.text}
                </Text>
              ))
            )}
          </Card>
        ) : null}

        <Text variant="caption" style={{ textAlign: "center", marginTop: space.xl }}>
          Nyra Companion · 1.0.0 · talks to nyra-brain REST v1
        </Text>
        <Text variant="caption" style={{ textAlign: "center", marginTop: space.xs }}>
          She never shows ads, never gamifies his care, never sells anything.
        </Text>
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  hoursRow: { flexDirection: "row", marginHorizontal: space.xl, marginBottom: space.md },
  logLine: { fontFamily: undefined, marginTop: space.xs },
});
