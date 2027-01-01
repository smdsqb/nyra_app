/**
 * Root layout: fonts, query cache, auth gate (Stack.Protected), theme.
 * One screen before login; tabs exist only for a signed-in household.
 */

import { DarkTheme, DefaultTheme, ThemeProvider, Stack, useRouter } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { useColorScheme } from "react-native";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from "@expo-google-fonts/inter";

import { AuthProvider, useAuth } from "@/lib/auth";
import { ensureAndroidChannels } from "@/lib/fcmAuth";
import { listenForTaps } from "@/lib/notify";
import { loadPrefs, type Prefs } from "@/lib/prefs";
import { Button, Subtitle, Title } from "@/components/ui";
import { spacing, type } from "@/lib/theme";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

/** Calm launch failure: the token stays on the device, nothing is lost. */
function OfflineScreen({ dark, onRetry }: { dark: boolean; onRetry: () => void }) {
  const accent = dark ? "#2997ff" : "#0071e3";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: dark ? "#000000" : "#ffffff" }} edges={["top", "bottom"]}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xxl, gap: spacing.l }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: dark ? "rgba(41,151,255,0.16)" : "rgba(0,113,227,0.10)", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="wifi-outline" size={32} color={accent} />
        </View>
        <Title text="Cannot reach Nyra right now" dark={dark} />
        <Subtitle dark={dark} text="Check the connection and try again. Your sign-in stays on this phone." />
        <View style={{ minWidth: 220, marginTop: spacing.m }}>
          <Button dark={dark} label="Try again" onPress={onRetry} />
        </View>
      </View>
    </SafeAreaView>
  );
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Prefs are read from a module-global inside the notification handler
// (handlers are registered once, outside React).
function publishPrefs(prefs: Prefs) {
  (globalThis as { __nyraPrefs?: Prefs }).__nyraPrefs = prefs;
}

function Router() {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  const { status, retryVerify } = useAuth();
  const signedIn = status === "signedIn";
  const ready = status === "signedIn" || status === "signedOut";
  const router = useRouter();

  useEffect(() => {
    loadPrefs().then(publishPrefs).catch(() => undefined);
    ensureAndroidChannels().catch(() => undefined);
    const off = listenForTaps(() => {
      try {
        router.navigate("/(tabs)/home");
      } catch {
        // not mounted yet — nothing to route to
      }
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === "offline") {
    return <OfflineScreen dark={dark} onRetry={retryVerify} />;
  }

  if (!ready) {
    return null; // splash still covers the screen
  }

  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      <StatusBar style={dark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: dark ? "#000000" : "#ffffff" },
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="dose" options={{ presentation: "modal" }} />
          <Stack.Screen name="contact" options={{ presentation: "modal" }} />
          <Stack.Screen name="memory-entry" options={{ presentation: "modal" }} />
          <Stack.Screen name="pair" options={{ presentation: "modal" }} />
        </Stack.Protected>
        <Stack.Screen name="login" />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  const [fontsLoaded, fontsError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 15_000,
            refetchOnWindowFocus: true,
          },
        },
      }),
    [],
  );

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded]);

  if (!fontsLoaded && !fontsError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router />
      </AuthProvider>
    </QueryClientProvider>
  );
}
