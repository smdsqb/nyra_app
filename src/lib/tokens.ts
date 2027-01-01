/**
 * Session token storage. HARD RULE: the bearer token lives in
 * expo-secure-store (hardware-backed Keystore / Keychain), never in
 * AsyncStorage or plain state. Everything non-secret goes elsewhere.
 */

import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "nyra.household.token";
const HOUSEHOLD_NAME_KEY = "nyra.household.name";

export async function saveSession(token: string, householdName: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(HOUSEHOLD_NAME_KEY, householdName);
}

export async function readSessionToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    // SecureStore unavailable (some web contexts) — behave as signed out.
    return null;
  }
}

export async function readHouseholdName(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(HOUSEHOLD_NAME_KEY);
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => undefined);
  await SecureStore.deleteItemAsync(HOUSEHOLD_NAME_KEY).catch(() => undefined);
}
