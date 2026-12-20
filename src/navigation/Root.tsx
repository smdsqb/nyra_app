/**
 * Root navigation — role-driven.
 *   owner     : mandatory glasses link → tabs (Nyra / Share / Family / Settings)
 *   companion : pairing gate → tabs (Home / Alerts / Medicines / Contacts / More)
 * The critical overlay floats above everything on companion phones.
 */

import React, { useState } from "react";
import { Text, View } from "react-native";
import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../store/app";
import { useCritical } from "../polling/CriticalWatcher";
import { useTheme } from "../theme/ui";
import { Onboarding } from "../screens/Onboarding";
import { OwnerLinkScreen } from "../screens/pairing/OwnerLinkScreen";
import { CompanionPairingScreen } from "../screens/pairing/CompanionPairingScreen";
import { HomeScreen } from "../screens/companion/HomeScreen";
import { AlertsScreen } from "../screens/companion/AlertsScreen";
import { MedicinesScreen } from "../screens/companion/MedicinesScreen";
import { ContactsScreen } from "../screens/companion/ContactsScreen";
import { MemoryScreen } from "../screens/companion/MemoryScreen";
import { DevicesScreen } from "../screens/companion/DevicesScreen";
import { SettingsScreen } from "../screens/companion/SettingsScreen";
import { CriticalOverlay } from "../screens/companion/CriticalOverlay";
import { OwnerHomeScreen } from "../screens/owner/OwnerHomeScreen";
import { OwnerShareScreen } from "../screens/owner/OwnerShareScreen";
import { FamilyScreen } from "../screens/owner/FamilyScreen";

const Tab = createBottomTabNavigator();
const MoreStack = createNativeStackNavigator();

function Loading() {
  const p = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: p.textSubtle, fontSize: 16 }}>Nyra…</Text>
    </View>
  );
}

// ---------- companion "More" stack ----------

function MoreListScreen() {
  const nav = useNavigation<any>();
  const p = useTheme();
  const rows: Array<{ icon: string; title: string; sub: string; screen: string }> = [
    { icon: "🧠", title: "What Nyra remembers", sub: "Birthdays, names, the little things", screen: "Memory" },
    { icon: "📱", title: "Devices", sub: "Which phones Nyra talks to", screen: "Devices" },
    { icon: "⚙️", title: "Settings", sub: "Backend, quiet hours, diagnostics", screen: "Settings" },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: 24 }}>
      {rows.map((r) => (
        <TabRow key={r.title} row={r} onPress={() => nav.navigate(r.screen)} />
      ))}
    </View>
  );
}

function TabRow({
  row,
  onPress,
}: {
  row: { icon: string; title: string; sub: string };
  onPress: () => void;
}) {
  const p = useTheme();
  return (
    <Text
      onPress={onPress}
      accessibilityRole="button"
      style={{
        backgroundColor: p.card,
        marginHorizontal: 24,
        marginBottom: 12,
        borderRadius: 20,
        padding: 16,
        minHeight: 72,
        color: p.text,
      }}
    >
      {`${row.icon}  ${row.title}\n${row.sub}`}
    </Text>
  );
}

function MoreNavigator() {
  return (
    <MoreStack.Navigator
      screenOptions={{
        headerBackTitle: "Back",
      }}
    >
      <MoreStack.Screen name="MoreList" component={MoreListScreen} options={{ title: "More" }} />
      <MoreStack.Screen name="Memory" component={MemoryScreen} />
      <MoreStack.Screen name="Devices" component={DevicesScreen} />
      <MoreStack.Screen name="Settings" component={SettingsScreen} />
    </MoreStack.Navigator>
  );
}

// ---------- companion ----------

function HomeTab() {
  const nav = useNavigation<{ navigate: (s: string) => void }>();
  return <HomeScreen onOpenAlerts={() => nav.navigate("Alerts")} />;
}

function CompanionTabs() {
  const p = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.accent,
        tabBarInactiveTintColor: p.textFaint,
        tabBarLabelStyle: { fontSize: 12 },
        tabBarStyle: { backgroundColor: p.card, borderTopColor: p.border, height: 84, paddingTop: 6 },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeTab}
        options={{ title: "Home", tabBarIcon: ({ color, size }) => <Ionicons name="heart-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="notifications-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="Medicines"
        component={MedicinesScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="medkit-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="Contacts"
        component={ContactsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="More"
        component={MoreNavigator}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="ellipsis-horizontal-outline" size={size} color={color} /> }}
      />
    </Tab.Navigator>
  );
}

function CompanionRoot() {
  const { criticalEvent, dismissCritical } = useCritical();
  return (
    <View style={{ flex: 1 }}>
      <CompanionTabs />
      {criticalEvent ? (
        <CriticalOverlay event={criticalEvent} onDismiss={dismissCritical} onOpenApp={dismissCritical} />
      ) : null}
    </View>
  );
}

// ---------- owner ----------

function OwnerTabs() {
  const p = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.accent,
        tabBarInactiveTintColor: p.textFaint,
        tabBarLabelStyle: { fontSize: 12 },
        tabBarStyle: { backgroundColor: p.card, borderTopColor: p.border, height: 84, paddingTop: 6 },
      }}
    >
      <Tab.Screen
        name="Nyra"
        component={OwnerHomeScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="glasses-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="Share"
        component={OwnerShareScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="share-social-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="Family"
        component={FamilyScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} /> }}
      />
    </Tab.Navigator>
  );
}

// ---------- root ----------

export function Root() {
  const app = useApp();

  if (!app.ready) return <Loading />;
  if (!app.onboardingDone || !app.role) return <Onboarding />;

  return (
    <NavigationContainer>
      {app.role === "owner" ? (
        app.ownerLink ? (
          <OwnerTabs />
        ) : (
          <OwnerLinkScreen />
        )
      ) : app.pairedApp ? (
        <CompanionRoot />
      ) : (
        <CompanionPairingScreen />
      )}
    </NavigationContainer>
  );
}
