/**
 * Tab navigator — five calm destinations, no badges, no noise.
 */

import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useColorScheme } from "react-native";
import { palette as pal } from "@/lib/theme";

const TABS = [
  { name: "home", title: "Home", icon: "home-outline", active: "home" },
  { name: "medications", title: "Medications", icon: "medkit-outline", active: "medkit" },
  { name: "family", title: "Family", icon: "people-outline", active: "people" },
  { name: "memory", title: "Memory", icon: "reader-outline", active: "reader" },
  { name: "settings", title: "Settings", icon: "settings-outline", active: "settings" },
] as const;

export default function TabsLayout() {
  const dark = useColorScheme() === "dark";
  const p = dark ? pal.dark : pal.light;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.blue,
        tabBarInactiveTintColor: p.muted,
        tabBarStyle: {
          backgroundColor: dark ? "rgba(12,12,14,0.94)" : "rgba(251,251,253,0.94)",
          borderTopColor: p.borderSoft,
        },
        tabBarLabelStyle: { fontSize: 12.5 },
        sceneStyle: { backgroundColor: p.bg },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ focused }) => (
              <Ionicons name={focused ? (tab.active as keyof typeof Ionicons.glyphMap) : (tab.icon as keyof typeof Ionicons.glyphMap)} size={23} color={focused ? p.blue : p.muted} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
