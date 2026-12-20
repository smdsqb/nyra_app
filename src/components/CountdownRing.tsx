/**
 * Countdown ring for the 10-minute pairing window. Calm blue — never amber
 * unless actually close to expiry.
 */

import React, { useEffect, useState } from "react";
import Svg, { Circle } from "react-native-svg";
import { View } from "react-native";
import { challengeMinutesLeft, challengeProgress } from "../logic/code";
import { Text } from "../theme/ui";
import { paletteFor } from "../theme/tokens";
import { useTheme } from "../theme/ui";

export function CountdownRing({
  expiresAt,
  size = 64,
  dark,
}: {
  expiresAt: string;
  size?: number;
  dark?: boolean;
}) {
  const p = useTheme();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const progress = challengeProgress(expiresAt, now);
  const mins = challengeMinutesLeft(expiresAt, now);
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const urgent = mins <= 2;
  const color = urgent ? paletteFor(!!dark).amber : p.accent;

  return (
    <View accessibilityLabel={`Code valid for ${mins} more ${mins === 1 ? "minute" : "minutes"}`} style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={p.border} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c * progress} ${c}`}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Text variant="bodyStrong" style={{ fontSize: 15, color }}>
        {mins === 0 ? "0:00" : `${mins}m`}
      </Text>
    </View>
  );
}
