/**
 * Family codes — issued ONLY by Dad's phone, ONLY after the glasses link exists.
 * This is the second tier of the hierarchy: companion phones claim this code and
 * become alert-receivers; they can never become the glasses' home base.
 */

import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Share as ShareSheet, View } from "react-native";
import { usePairedApps } from "../../api/hooks";
import { makeClient } from "../../api/client";
import { challengeMinutesLeft } from "../../logic/code";
import { Banner, Button, Card, EmptyState, Screen, Text } from "../../theme/ui";
import { CountdownRing } from "../../components/CountdownRing";
import { space } from "../../theme/tokens";
import { useApp } from "../../store/app";
import type { PairingChallenge } from "../../api/types";

export function FamilyScreen() {
  const { baseUrl, ownerLink } = useApp();
  const { data: pairList, refetch, isFetching } = usePairedApps(baseUrl);
  const [challenge, setChallenge] = useState<PairingChallenge | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // The backend only allows one open challenge — poll and keep it fresh.
  useEffect(() => {
    const open = pairList?.openChallenges?.[0];
    if (open && !challenge) setChallenge(open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairList]);

  const mint = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await makeClient(baseUrl).pairStart();
      setChallenge(res.challenge);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't reach Nyra's brain.");
    } finally {
      setBusy(false);
    }
  };

  const expired = challenge ? challengeMinutesLeft(challenge.expiresAt) === 0 : false;

  return (
    <Screen title="Family codes" subtitle="One code per phone. Dad decides who Nyra can wake up.">
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={undefined}
      >
        {!ownerLink ? (
          <Banner tone="warn">
            Nyra must be linked to this phone first. She never hands out family codes
            before her own link is safe.
          </Banner>
        ) : null}

        <Card tone={ownerLink ? "info" : undefined}>
          <Text variant="bodyStrong">Give a family member access</Text>
          <Text variant="body" style={{ marginTop: space.xs }}>
            Nyra speaks a six-digit code. The family member types it into their Nyra app,
            {`and from then on their phone receives what matters — medicine, safety,
            calls. Never his data, never his location history.`}
          </Text>
        </Card>

        {!ownerLink ? null : !challenge || expired ? (
          <Button label={expired ? "Code expired — mint a fresh one" : "Mint a family code"} icon="🎟️" onPress={mint} loading={busy} />
        ) : (
          <>
            <View style={s.codeWrap}>
              <CountdownRing expiresAt={challenge.expiresAt} size={72} />
              <Text variant="code" style={s.code}>
                {challenge.code}
              </Text>
            </View>
            <Card tone="info">
              <Text variant="bodyStrong">Read this out to them</Text>
              <Text variant="body" style={{ marginTop: space.xs }}>
                {"“"}Open the Nyra app and enter {challenge.code.split("").join(" ")}{"”"}
              </Text>
              <Text variant="caption" style={{ marginTop: space.sm }}>
                {`Valid ${challengeMinutesLeft(challenge.expiresAt)} more minutes · one use only.`}
                In production Nyra speaks this herself; today the family phone can also mint
                a test code from their pairing screen.
              </Text>
            </Card>
            <Button
              label="Share the code"
              kind="soft"
              onPress={() =>
                ShareSheet.share({
                  message: `Your Nyra family code: ${challenge.code} (valid 10 minutes — enter it in the Nyra app)`,
                })
              }
            />
            <Button label="Void it" kind="ghost" onPress={() => setChallenge(null)} />
          </>
        )}
        {error ? <Banner tone="warn">{error}</Banner> : null}

        <Card>
          <Text variant="bodyStrong">Family phones listening ({pairList?.pairedApps.length ?? 0})</Text>
          {(pairList?.pairedApps ?? []).length === 0 ? (
            <Text variant="caption" style={{ marginTop: space.xs }}>
              Nobody yet. Maya should pair first.
            </Text>
          ) : (
            (pairList?.pairedApps ?? []).map((a) => (
              <View key={a.id} style={s.row}>
                <Text variant="bodyStrong" style={{ flex: 1 }}>
                  {a.name}
                </Text>
                <Text variant="caption">{a.pushToken ? "push" : "polling"}</Text>
              </View>
            ))
          )}
          {(pairList?.pairedApps ?? []).length === 0 ? <EmptyState icon={"📳"} title="No family phones" body="They appear here the moment a code is claimed." /> : null}
        </Card>
        <View style={{ height: space.xxl }} />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  codeWrap: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginVertical: space.xl, gap: space.lg },
  code: { letterSpacing: 8, color: "#2563EB" },
  row: { flexDirection: "row", alignItems: "center", marginTop: space.sm },
});
