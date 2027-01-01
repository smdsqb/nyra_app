/**
 * Notification preferences — a plain local store (AsyncStorage is fine for
 * non-secrets; tokens never come near this). Calm by default: everything on,
 * quiet hours respected by the OS only when the user asks for it later.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

export interface Prefs {
  /** Push dose confirmations and gentle updates. */
  doseUpdates: boolean;
  /** Push attention + urgent alerts (missed doses, warnings, falls). */
  alerts: boolean;
}

export const DEFAULT_PREFS: Prefs = { doseUpdates: true, alerts: true };

const PREFS_KEY = "nyra.prefs.v1";

export async function loadPrefs(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      doseUpdates: parsed.doseUpdates ?? DEFAULT_PREFS.doseUpdates,
      alerts: parsed.alerts ?? DEFAULT_PREFS.alerts,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs)).catch(() => undefined);
}

/** Should a notification of this category show, given the prefs? */
export function shouldShow(
  prefs: Prefs,
  category: "dose" | "alert",
): boolean {
  return category === "dose" ? prefs.doseUpdates : prefs.alerts;
}
