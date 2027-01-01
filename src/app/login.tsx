/**
 * Login — enter the six-digit household code; the first device in a family
 * can also create the household. Errors surface the brain's own words.
 */

import { Ionicons } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiError, NetworkError } from "@/lib/brain";
import { stashRegisterCode, takeRegisterCode, useAuth } from "@/lib/auth";
import { spacing, type } from "@/lib/theme";
import { Button, Card, CodeEntry, Field, InlineNotice, Subtitle, Title } from "@/components/ui";

type Mode = "entry" | "register" | "code-shown";

export default function LoginScreen() {
  const dark = useColorScheme() === "dark";
  const router = useRouter();
  const { status, login, register } = useAuth();

  const [mode, setMode] = useState<Mode>("entry");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shownCode, setShownCode] = useState("");

  if (status === "signedIn") {
    // A guard flip while mounted: ride along to the tabs.
    return <RedirectOnce />;
  }

  async function onSignIn() {
    setError(null);
    if (code.length !== 6) {
      setError("The code is six digits.");
      return;
    }
    setBusy(true);
    try {
      await login(code);
      // Stack.Protected picks up the session and routes to the tabs.
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  }

  async function onRegister() {
    setError(null);
    setBusy(true);
    try {
      const res = await register(name.trim() ? name.trim() : undefined);
      setShownCode(res.code);
      await stashRegisterCode(res.code);
      setMode("code-shown");
    } catch (err) {
      setError(describe(err));
    } finally {
      setBusy(false);
    }
  }

  function describe(err: unknown): string {
    if (err instanceof ApiError) return err.message;
    if (err instanceof NetworkError) return "Cannot reach Nyra right now. Check the connection and try again.";
    return "Something did not go through. Try again in a moment.";
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? "#000000" : "#ffffff" }} edges={["top", "bottom"]}>
      <View style={{ flex: 1, padding: spacing.xl, justifyContent: "center", gap: spacing.xxxl }}>
        <View style={{ alignItems: "center", gap: spacing.m }}>
          <View
            style={{
              width: 76,
              height: 76,
              borderRadius: 38,
              backgroundColor: dark ? "rgba(41,151,255,0.16)" : "rgba(0,113,227,0.10)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="glasses-outline" size={36} color={dark ? "#2997ff" : "#0071e3"} />
          </View>
          <Text style={[type.display, { color: dark ? "#f5f5f7" : "#1d1d1f" }]}>Nyra Companion</Text>
          <Subtitle
            dark={dark}
            text={
              mode === "entry"
                ? "Enter the six-digit household code to look after the glasses."
                : mode === "register"
                  ? "Create the household for this deployment. One household per deployment."
                  : "Write this code down and share it with the family. It is shown once."
            }
          />
        </View>

        {mode === "entry" ? (
          <View style={{ gap: spacing.xl }}>
            <CodeEntry dark={dark} value={code} onChange={setCode} />
            {error ? <InlineNotice dark={dark} message={error} tone="warn" /> : null}
            <Button dark={dark} label="Sign in" onPress={onSignIn} disabled={code.length !== 6} loading={busy} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMode("register");
                setError(null);
              }}
              style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
            >
              <Text style={[type.body, { color: dark ? "#2997ff" : "#0071e3" }]}>First time here? Set up a household</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === "register" ? (
          <View style={{ gap: spacing.xl }}>
            <Card dark={dark}>
              <Field
                dark={dark}
                label="Household name"
                hint="For example, a family surname or the word home."
                value={name}
                onChangeText={setName}
                placeholder="our home"
                autoCapitalize="words"
              />
            </Card>
            {error ? <InlineNotice dark={dark} message={error} tone="warn" /> : null}
            <Button dark={dark} label="Create household" onPress={onRegister} loading={busy} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMode("entry");
                setError(null);
              }}
              style={({ pressed }) => ({ minHeight: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.7 : 1 })}
            >
              <Text style={[type.body, { color: dark ? "#2997ff" : "#0071e3" }]}>I have a code already</Text>
            </Pressable>
          </View>
        ) : null}

        {mode === "code-shown" ? (
          <View style={{ gap: spacing.xl }}>
            <Card dark={dark} style={{ alignItems: "center" }}>
              <Text style={[type.footnote, { color: dark ? "#a1a1a6" : "#6e6e73" }]}>Household code</Text>
              <Text style={[type.stat, { color: dark ? "#f5f5f7" : "#1d1d1f", letterSpacing: 6 }]}>{shownCode}</Text>
              <Subtitle dark={dark} text="Anyone with this code can sign in to this household. Keep it somewhere safe." />
            </Card>
            <Button
              dark={dark}
              label="Continue"
              onPress={async () => {
                await takeRegisterCode();
                router.replace("/(tabs)/home");
              }}
            />
          </View>
        ) : null}

        {busy && mode === "entry" ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

function RedirectOnce() {
  return <Redirect href="/(tabs)/home" />;
}
