/**
 * Companion pairing — claim the six-digit code Nyra speaks.
 * Hierarchy rule #2: this code exists only AFTER Nyra is linked to Dad's phone.
 *
 * Flow (exact backend contract):
 *   Nyra speaks the code → app claims POST /api/pair {action:"claim"} → paired.
 * Demo honesty: a "Test mode" button can mint a code here via the same endpoint
 * (labelled clearly), so the flow works end-to-end without glasses.
 */

import React, { useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Banner, Button, Card, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { CodeBoxes } from "../../components/CodeBoxes";
import { CountdownRing } from "../../components/CountdownRing";
import { useApp } from "../../store/app";
import { getFcmToken } from "../../push/fcm";
import { ApiError, makeClient } from "../../api/client";
import type { PairingChallenge } from "../../api/types";
import { Platform } from "react-native";

export function CompanionPairingScreen() {
  const { baseUrl, setPairedApp, pairedApp } = useApp();
  const [challenge, setChallenge] = useState<PairingChallenge | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pairingName, setPairingName] = useState("");

  const defaultName = Platform.select({ android: "Maya's phone", ios: "Maya's iPhone", default: "Maya's app" });

  const claim = async (finalCode: string) => {
    setError("");
    if (finalCode.length !== 6) {
      setError("the code is six digits");
      return;
    }
    setBusy(true);
    try {
      const pushToken = await getFcmToken(); // null without Firebase config — fine
      const c = makeClient(baseUrl);
      const res = await c.pairClaim({
        code: finalCode,
        name: pairingName || defaultName || "Companion app",
        pushToken,
        platform: Platform.OS,
      });
      await setPairedApp(res.app);
    } catch (e) {
      // Backend copy is quoted verbatim on purpose — Nyra's words, not ours.
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const mintDemoCode = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await makeClient(baseUrl).pairStart();
      setChallenge(res.challenge);
      setCode("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Can't reach Nyra's brain.");
    } finally {
      setBusy(false);
    }
  };

  if (pairedApp) {
    return (
      <Screen title="You're paired" subtitle={`${pairedApp.name} · paired ${new Date(pairedApp.pairedAt).toLocaleString()}`}>
        <Card tone="good">
          <Text variant="bodyStrong">{"✅"} Nyra will reach this phone</Text>
          <Text variant="body" style={{ marginTop: space.sm }}>
            Medicine updates land quietly in your feed. If she stops a wrong medicine,
            or he falls, this phone rings first — before anything else.
          </Text>
        </Card>
        <Banner tone="info">
          No Firebase set up? Everything still works — the app checks Nyra's event feed
          every 20 seconds while it's open.
        </Banner>
      </Screen>
    );
  }

  return (
    <Screen
      title="Pair with Nyra"
      subtitle="Ask Nyra for her code — she speaks it aloud. Dad's phone must be linked first."
    >
      {!challenge ? (
        <>
          <Card tone="info">
            <Text variant="bodyStrong">Where the code comes from</Text>
            <Text variant="body" style={{ marginTop: space.sm }}>
              Nyra says: {"“"}Open the Nyra app and enter 4 8 2 9 1 3{"”"} — six digits,
              valid for ten minutes. Each code works once.
            </Text>
          </Card>
          <Banner tone="warn">
            If the code doesn't work, Nyra was probably never linked to Dad's phone.
            Family codes only exist after that first link.
          </Banner>
          <Button label="Enter the code Nyra said" onPress={() => setChallenge({ code: "", pairingId: "manual", createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(), claimed: false })} />
          <Button label="Test mode — mint a code here (demo)" kind="ghost" onPress={mintDemoCode} loading={busy} accessibilityHint="Same endpoint Nyra calls; lets you demo without glasses" />
        </>
      ) : (
        <>
          <View style={{ alignItems: "center", marginBottom: space.lg }}>
            <CountdownRing expiresAt={challenge.expiresAt} />
          </View>
          {challenge.code ? (
            <Card tone="info">
              <Text variant="bodyStrong">{"🔑 "} Test-mode code: {challenge.code}</Text>
              <Text variant="caption" style={{ marginTop: space.xs }}>
                You minted it here, so you can see it. Normally Nyra speaks this aloud and
                nobody writes it down. Type it below as a family phone would.
              </Text>
            </Card>
          ) : null}
          <CodeBoxes
            value={code}
            onChange={setCode}
            onComplete={(v) => claim(v)}
          />
          {error ? (
            <Banner tone="warn">{error}</Banner>
          ) : (
            <Banner tone="info">
              Paste works too — copy the six digits anywhere, then tap the paste chip.
            </Banner>
          )}
          <Button
            label="Pair this phone"
            disabled={code.length !== 6 || busy}
            loading={busy}
            onPress={() => claim(code)}
          />
          <View style={{ marginTop: space.md }}>
            <Button
              label="Use a name"
              kind="ghost"
              onPress={async () => {
                const clip = await Clipboard.getStringAsync();
                setPairingName(clip.trim().slice(0, 24) || defaultName || "Companion app");
              }}
              accessibilityHint="Names this pairing, e.g. Maya's phone"
            />
          </View>
          <Text variant="caption" style={{ textAlign: "center", marginTop: space.xl }}>
            {pairingName ? `This phone will appear as "${pairingName}"` : `This phone will appear as "${defaultName}"`}
          </Text>
        </>
      )}
    </Screen>
  );
}
