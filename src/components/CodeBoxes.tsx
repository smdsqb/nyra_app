/**
 * Six large digit boxes for the pairing code — auto-advance, backspace-back,
 * clipboard "Paste code" support (detects any 6-digit run on the clipboard).
 * Big type, ≥44pt touch targets, full TalkBack/VoiceOver labels.
 */

import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { radius, space } from "../theme/tokens";
import { Button, Text, useTheme } from "../theme/ui";
import { extractCodeFromText, isSixDigits, normalizeCode } from "../logic/code";

export function CodeBoxes({
  value,
  onChange,
  onComplete,
  autoFocus = true,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  autoFocus?: boolean;
}) {
  const p = useTheme();
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const [clip, setClip] = useState<string | null>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const t = setTimeout(() => ref.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [autoFocus]);

  useEffect(() => {
    (async () => {
      try {
        const s = await Clipboard.getStringAsync();
        const code = extractCodeFromText(s);
        setClip(code && code !== value ? code : null);
      } catch {
        setClip(null);
      }
    })();
  }, [value]);

  const push = (raw: string) => {
    const next = normalizeCode(value + raw);
    onChange(next);
    if (isSixDigits(next)) onComplete?.(next);
  };

  const digits = value.padEnd(6, " ").slice(0, 6).split("");

  return (
    <View accessibilityLabel="Six digit pairing code">
      <Pressable onPress={() => ref.current?.focus()} accessibilityRole="button" accessibilityLabel="Enter code">
        <View style={s.boxes}>
          {digits.map((d, i) => (
            <View
              key={i}
              style={[
                s.box,
                {
                  borderColor: focused && i === value.length ? p.accent : p.border,
                  backgroundColor: focused && i === value.length ? p.accentSoft : p.card,
                },
              ]}
            >
              <Text variant="code" style={{ color: value[i] ? p.text : p.textFaint }}>
                {d === " " ? "" : d}
              </Text>
            </View>
          ))}
        </View>
      </Pressable>
      <TextInput
        ref={ref}
        value=""
        onChangeText={(t) => {
          const clean = normalizeCode(t);
          if (clean.length > 1 || t.length > 1) {
            // paste or autofill of the whole code
            const next = normalizeCode(clean || t);
            onChange(next);
            if (isSixDigits(next)) onComplete?.(next);
          } else if (t.length === 1) {
            push(t);
          } else {
            onChange(value.slice(0, -1));
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        maxLength={6}
        style={s.hiddenInput}
        accessibilityLabel="Pairing code digits"
      />
      {clip ? (
        <View style={{ marginTop: space.md }}>
          <Button
            label={`Paste code ${clip}`}
            kind="soft"
            icon="📋"
            onPress={() => {
              onChange(clip);
              if (isSixDigits(clip)) onComplete?.(clip);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  boxes: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: space.xl,
    marginBottom: space.lg,
  },
  box: {
    width: 52,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  hiddenInput: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
});
