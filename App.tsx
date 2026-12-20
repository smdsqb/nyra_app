/**
 * Nyra — companion & link app.
 * Providers: React Query (polling), secure app state, theme, critical watcher.
 */

import React, { useMemo } from "react";
import { StatusBar, useColorScheme } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider, useApp } from "./src/store/app";
import { ThemeProvider } from "./src/theme/ui";
import { CriticalWatcher } from "./src/polling/CriticalWatcher";
import { clientUsable } from "./src/api/hooks";
import { Root } from "./src/navigation/Root";

function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: "always",
        staleTime: 0,
      },
      mutations: { retry: 0 },
    },
  });
}

function Shell() {
  const scheme = useColorScheme();
  const dark = scheme === "dark";
  const app = useApp();
  return (
    <ThemeProvider dark={dark}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <CriticalWatcher enabled={app.role === "companion" && !!app.pairedApp && clientUsable(app.baseUrl)}>
        <Root />
      </CriticalWatcher>
    </ThemeProvider>
  );
}

export default function App() {
  const qc = useMemo(() => makeQueryClient(), []);
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={qc}>
        <AppProvider>
          <Shell />
        </AppProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
