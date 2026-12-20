/**
 * Onboarding — three calm slides, then THE hierarchy question:
 * whose phone is this? The answer shapes everything:
 *
 *  Dad's phone (Owner)  → pairs with the glasses FIRST, shares contacts /
 *                          WiFi / live location. Gets no error alerts.
 *  Family phone (Companion) → claims a companion code, receives the alerts.
 */

import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, Screen, Text } from "../theme/ui";
import { space } from "../theme/tokens";
import { useApp } from "../store/app";

const SLIDES = [
  {
    icon: "👓",
    title: "Nyra looks after him",
    body:
      "Nyra is the glasses Dad wears every day. She checks his medicine before he takes it, walks him to the bus stop, and calls for help the moment he falls.",
  },
  {
    icon: "📱",
    title: "This app keeps you close",
    body:
      "See his day — doses taken, medicine checks, where he is. When something truly needs you, Nyra reaches you straight away. Everything else waits quietly in the feed.",
  },
  {
    icon: "🔒",
    title: "His life stays his",
    body:
      "The family sees what matters — never his whole life. No ads, no games, no selling anything. And his phone is the hub: only Dad's phone holds the glasses' link.",
  },
];

export function Onboarding() {
  const { setRole, setOnboardingDone } = useApp();
  const [step, setStep] = useState(0);
  const slide = SLIDES[step];

  const pick = async (role: "owner" | "companion") => {
    await setRole(role);
    await setOnboardingDone();
  };

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <View style={s.slide}>
          <Text style={{ fontSize: 64, textAlign: "center" }}>{slide.icon}</Text>
          <Text variant="title" accessibilityRole="header" style={{ textAlign: "center", marginTop: space.lg }}>
            {slide.title}
          </Text>
          <Text variant="body" style={{ textAlign: "center", marginTop: space.md, color: "#5B6B7C" }}>
            {slide.body}
          </Text>
        </View>

        {step < SLIDES.length - 1 ? (
          <>
            <View style={{ flexDirection: "row", justifyContent: "center", marginTop: space.xl }}>
              {SLIDES.map((_, i) => (
                <View key={i} style={[s.dot, i === step && { backgroundColor: "#2563EB", width: 8 }]} />
              ))}
            </View>
            <Button label="Next" onPress={() => setStep(step + 1)} />
          </>
        ) : (
          <>
            <Banner tone="info">
              One last thing — whose phone is this? This decides what it can do.
            </Banner>
            <Button
              label="Dad's phone — the glasses link"
              icon="👓"
              onPress={() => pick("owner")}
              accessibilityHint="Owner phone: pairs with Nyra first and shares data with her"
            />
            <Button
              label="Family member's phone"
              icon="👨‍👩‍👧"
              kind="soft"
              onPress={() => pick("companion")}
              accessibilityHint="Companion phone: receives alerts from Nyra"
            />
            <Text variant="caption" style={{ textAlign: "center", marginTop: space.sm, paddingHorizontal: space.xl }}>
              Nyra must be linked to Dad's phone before any family code will work.
            </Text>
          </>
        )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  slide: { paddingHorizontal: space.xxl, marginBottom: space.xl },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D4DBE3",
    marginHorizontal: 4,
  },
});
