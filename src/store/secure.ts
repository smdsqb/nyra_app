/**
 * Persistent app state on top of expo-secure-store (Keychain / Keystore).
 * Web (Electron EXE) falls back to localStorage — fine for non-secret prefs,
 * honest note shown in Settings.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { PairedApp } from "../api/types";

const KEYS = {
  baseUrl: "nyra.baseUrl",
  role: "nyra.role",
  pairedApp: "nyra.pairedApp",
  ownerLink: "nyra.ownerLink",
  lastSeenEventId: "nyra.lastSeenEventId",
  lastSeenTs: "nyra.lastSeenTs",
  ownerContacts: "nyra.ownerContacts",
  wifi: "nyra.wifi",
  prefs: "nyra.prefs",
  onboardingDone: "nyra.onboardingDone",
} as const;

async function set(key: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return;
    }
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Secure store unavailable (e.g. some emulators) — degrade to AsyncStorage.
    if (value === null) await AsyncStorage.removeItem(`fallback.${key}`);
    else await AsyncStorage.setItem(`fallback.${key}`, value);
  }
}

async function get(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") return localStorage.getItem(key);
    const v = await SecureStore.getItemAsync(key);
    if (v !== null) return v;
    return await AsyncStorage.getItem(`fallback.${key}`);
  } catch {
    try {
      return await AsyncStorage.getItem(`fallback.${key}`);
    } catch {
      return null;
    }
  }
}

async function setJSON(key: string, value: unknown): Promise<void> {
  await set(key, value === null ? null : JSON.stringify(value));
}

async function getJSON<T>(key: string): Promise<T | null> {
  const raw = await get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

// ---------- role & pairing ----------

export type Role = "owner" | "companion";

export const storage = {
  async getBaseUrl(): Promise<string | null> {
    return get(KEYS.baseUrl);
  },
  async setBaseUrl(url: string): Promise<void> {
    await set(KEYS.baseUrl, url || null);
  },

  async getRole(): Promise<Role | null> {
    const v = await get(KEYS.role);
    return v === "owner" || v === "companion" ? v : null;
  },
  async setRole(role: Role): Promise<void> {
    await set(KEYS.role, role);
  },

  /** Companion: the PairedApp record returned by POST /api/pair claim. */
  async getPairedApp(): Promise<PairedApp | null> {
    return getJSON<PairedApp>(KEYS.pairedApp);
  },
  async setPairedApp(app: PairedApp | null): Promise<void> {
    await setJSON(KEYS.pairedApp, app);
  },

  /** Owner: the direct link to the glasses (established BEFORE anything else). */
  async getOwnerLink(): Promise<OwnerLink | null> {
    return getJSON<OwnerLink>(KEYS.ownerLink);
  },
  async setOwnerLink(link: OwnerLink | null): Promise<void> {
    await setJSON(KEYS.ownerLink, link);
  },

  /** Companion polling: last event id we have surfaced to the user. */
  async getLastSeenEventId(): Promise<string | null> {
    return get(KEYS.lastSeenEventId);
  },
  async setLastSeenEventId(id: string): Promise<void> {
    await set(KEYS.lastSeenEventId, id);
  },
  async getLastSeenTs(): Promise<number | null> {
    const v = await get(KEYS.lastSeenTs);
    return v ? Number(v) : null;
  },
  async setLastSeenTs(ts: number): Promise<void> {
    await set(KEYS.lastSeenTs, String(ts));
  },

  /** Owner: contacts chosen for sharing with Nyra + family (mirrored to backend). */
  async getSharedContacts(): Promise<SharedContact[] | null> {
    return getJSON<SharedContact[]>(KEYS.ownerContacts);
  },
  async setSharedContacts(contacts: SharedContact[]): Promise<void> {
    await setJSON(KEYS.ownerContacts, contacts);
  },

  /** Owner: WiFi allowance for the glasses. Password kept in secure storage only. */
  async getWifiAllowance(): Promise<WifiAllowance | null> {
    return getJSON<WifiAllowance>(KEYS.wifi);
  },
  async setWifiAllowance(w: WifiAllowance | null): Promise<void> {
    await setJSON(KEYS.wifi, w);
  },

  /** Notification prefs + quiet hours. critical NEVER muted (enforced in code). */
  async getPrefs(): Promise<Prefs> {
    const v = await getJSON<Prefs>(KEYS.prefs);
    return v ?? { quietHoursEnabled: false, quietFrom: "22:00", quietTo: "07:00", localNotifications: true };
  },
  async setPrefs(p: Prefs): Promise<void> {
    await setJSON(KEYS.prefs, p);
  },

  async getOnboardingDone(): Promise<boolean> {
    return (await get(KEYS.onboardingDone)) === "1";
  },
  async setOnboardingDone(): Promise<void> {
    await set(KEYS.onboardingDone, "1");
  },

  /** Role switch wipes role-specific state so owner data never leaks to a companion phone. */
  async resetRoleSpecific(): Promise<void> {
    await Promise.all([
      set(KEYS.pairedApp, null),
      set(KEYS.ownerLink, null),
      set(KEYS.ownerContacts, null),
      set(KEYS.wifi, null),
      set(KEYS.lastSeenEventId, null),
      set(KEYS.lastSeenTs, null),
    ]);
  },
};

export interface OwnerLink {
  linkedAt: string;
  deviceLabel: string; // e.g. "Nyra glasses"
  channel: "direct-link";
  /** Demo handshake code used at link time (never leaves this phone). */
  linkCode: string;
}

export interface SharedContact {
  id: string;
  name: string;
  relation: string;
  phone: string | null;
  fromPhone: boolean;
}

export interface WifiAllowance {
  ssid: string;
  /** Kept in secure storage; never mirrored to the backend. */
  password: string;
  allow: boolean;
  metered: boolean;
  savedAt: string;
}

export interface Prefs {
  quietHoursEnabled: boolean;
  quietFrom: string;
  quietTo: string;
  localNotifications: boolean;
}
