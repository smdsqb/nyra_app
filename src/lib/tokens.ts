/**
 * Session token storage. HARD RULE: on native, the bearer token lives in
 * expo-secure-store (hardware-backed Keystore / Keychain), never in
 * AsyncStorage or plain state.
 *
 * Web preview: expo-secure-store ships an empty module on web (no storage),
 * so the exported web bundle falls back to localStorage. The web export is
 * a development preview surface; the shipped app is native and always uses
 * SecureStore. Everything non-secret goes elsewhere.
 */

import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "nyra.household.token";
const HOUSEHOLD_NAME_KEY = "nyra.household.name";

/** Web detection without importing react-native (keeps this module loadable
 * in node tests). React Native has no `document` global. */
const isWeb = typeof document !== "undefined";

const webStore = {
  set: (key: string, value: string) => {
    window.localStorage.setItem(key, value);
  },
  get: (key: string): string | null => window.localStorage.getItem(key),
  del: (key: string) => {
    window.localStorage.removeItem(key);
  },
};

export async function saveSession(token: string, householdName: string): Promise<void> {
  if (isWeb) {
    webStore.set(TOKEN_KEY, token);
    webStore.set(HOUSEHOLD_NAME_KEY, householdName);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(HOUSEHOLD_NAME_KEY, householdName);
}

export async function readSessionToken(): Promise<string | null> {
  try {
    if (isWeb) return webStore.get(TOKEN_KEY);
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    // SecureStore unavailable (or blocked) — behave as signed out.
    return null;
  }
}

export async function readHouseholdName(): Promise<string | null> {
  try {
    if (isWeb) return webStore.get(HOUSEHOLD_NAME_KEY);
    return await SecureStore.getItemAsync(HOUSEHOLD_NAME_KEY);
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  if (isWeb) {
    webStore.del(TOKEN_KEY);
    webStore.del(HOUSEHOLD_NAME_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
  await SecureStore.deleteItemAsync(HOUSEHOLD_NAME_KEY).catch(() => undefined);
}
