/**
 * Owner link — the MANDATORY first pairing.
 *
 * Hierarchy rule #1: when the glasses are started for the first time, they pair
 * with Dad's phone before anything else. Family (companion) codes are only
 * issued after this link exists.
 *
 * This link is DIRECT (phone ↔ glasses, no cloud): the phone mints the code,
 * Nyra confirms it back. Honest about the demo: until real glasses exist,
 * the "confirmation" is typed back in on this screen.
 */

import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { Banner, Button, Card, Screen, Text } from "../../theme/ui";
import { space } from "../../theme/tokens";
import { CodeBoxes } from "../../components/CodeBoxes";
import { isSixDigits } from "../../logic/code";
import { useApp } from "../../store/app";

function mintCode(): string {
  // crypto-grade when available; deterministic fallback for old JS engines
  const arr = new Uint32Array(1);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(arr);
  } else {
    arr[0] = Math.floor(Math.random() * 4294967296);
  }
  return String(100000 + (arr[0] % 900000));
}

type Step = "intro" | "code" | "confirm" | "linked";

export function OwnerLinkScreen({ onLinked }: { onLinked?: () => void }) {
  const { ownerLink, setOwnerLink } = useApp();
  const [step, setStep] = useState<Step>(ownerLink ? "linked" : "intro");
  const [code, setCode] = useState<string>("");
  const [confirm, setConfirm] = useState<string>("");
  const [mismatch, setMismatch] = useState(false);
  const expires = useMemo(() => new Date(Date.now() + 10 * 60 * 1000).toISOString(), [code]);

  const link = async () => {
    await setOwnerLink({
      linkedAt: new Date().toISOString(),
      deviceLabel: "Nyra glasses",
      channel: "direct-link",
      linkCode: code,
    });
    setStep("linked");
    onLinked?.();
  };

  if (step === "linked") {
    return (
      <Screen title="Nyra is linked to this phone" subtitle={`Linked ${new Date(ownerLink?.linkedAt ?? Date.now()).toLocaleString()}`}>
        <Card tone="good">
          <Text variant="bodyStrong">{"👓"} Dad's phone is Nyra's home base</Text>
          <Text variant="body" style={{ marginTop: space.sm }}>
            The glasses know this phone. From here you share contacts, WiFi and live
            location — and you give family members their codes.
          </Text>
        </Card>
        <Banner tone="info">
          Only this phone holds the glasses link. Family phones get alert-only access — never Dad's data.
        </Banner>
      </Screen>
    );
  }

  if (step === "intro") {
    return (
      <Screen title="Link Nyra to this phone" subtitle="First thing, before anything else — the glasses pair with Dad's phone.">
        <Card tone="info">
          <Text variant="bodyStrong">How it works</Text>
          <Text variant="body" style={{ marginTop: space.sm }}>
            1.  Turn Nyra on. On her first start she says she's looking for Dad's phone.
          </Text>
          <Text variant="body" style={{ marginTop: space.xs }}>
            2.  This phone shows a six-digit link code.
          </Text>
          <Text variant="body" style={{ marginTop: space.xs }}>
            3.  Say the code to Nyra, or tap it on her arm.
          </Text>
          <Text variant="body" style={{ marginTop: space.xs }}>
            4.  She confirms back — enter what she says to finish the link.
          </Text>
        </Card>
        <Banner tone="warn">
          The glasses won't accept family codes during first start. Dad's phone first — always.
        </Banner>
        <Button label="Start the link" onPress={() => { setCode(mintCode()); setStep("code"); }} icon="🔗" />
      </Screen>
    );
  }

  if (step === "code") {
    return (
      <Screen title="Say this code to Nyra" subtitle="She asks for it on first start. She listens — no typing on her side.">
        <View style={{ alignItems: "center", marginVertical: space.xxl }}>
          <Text variant="code" style={{ letterSpacing: 10, color: "#2563EB" }}>
            {code}
          </Text>
          <Text variant="caption" style={{ marginTop: space.sm }}>
            valid for 10 minutes
          </Text>
        </View>
        <Banner tone="info">
          Nyra repeats the code back to confirm. When she does, enter it below.
        </Banner>
        <Button label="She's confirmed — enter it" onPress={() => setStep("confirm")} />
        <Button label="Cancel" kind="ghost" onPress={() => setStep("intro")} />
      </Screen>
    );
  }

  // confirm
  const match = isSixDigits(confirm) && confirm === code;
  return (
    <Screen title="Enter Nyra's confirmation" subtitle="The six digits she repeated back.">
      <CodeBoxes value={confirm} onChange={(v) => { setConfirm(v); setMismatch(false); }} />
      {mismatch || (confirm.length === 6 && !match) ? (
        <Banner tone="critical">
          That doesn't match the code this phone showed. Start the link again — never guess.
        </Banner>
      ) : null}
      {match ? (
        <Card tone="good">
          <Text variant="bodyStrong">Codes match {"✅"}</Text>
          <Text variant="caption" style={{ marginTop: space.xs }}>
            In production Nyra signs this exchange with the same secret. For today's demo,
            this typed confirmation stands in for her voice — the link is stored on this phone only.
          </Text>
        </Card>
      ) : null}
      <Button
        label="Finish the link"
        disabled={!match}
        onPress={() => {
          if (confirm === code) link();
          else setMismatch(true);
        }}
      />
      <Button label="Start over" kind="ghost" onPress={() => { setConfirm(""); setMismatch(false); setStep("code"); }} />
    </Screen>
  );
}
