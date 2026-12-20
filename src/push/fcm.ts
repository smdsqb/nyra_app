/**
 * FCM remote push — OPTIONAL, activated only when Firebase is configured.
 *
 * Zero-config rule: without google-services.json this module reports
 * `null` everywhere and the app runs purely on polling (which is always on).
 *
 * How to activate (Android):
 *  1. Firebase console → create project → add Android app `com.nyra.app`.
 *  2. Download google-services.json → put it in the repo root.
 *  3. npm i @react-native-firebase/app @react-native-firebase/messaging
 *  4. Re-run the CI build (expo prebuild picks up the file via app.config.js
 *     conditional plugin — see getConfigPlugins below).
 *
 * The backend must send HTTP v1 pushes — see backend-notes.md for the exact
 * upgrade of lib/channels.ts → sendPushToPairedApps().
 *
 * iOS: same Firebase project → upload APNs key (.p8) in Firebase console →
 * add GoogleService-Info.plist to the Xcode project.
 */

import { Platform } from "react-native";

let firebaseMessaging: {
  getToken: () => Promise<string>;
  onMessage: (cb: (msg: RemoteMessage) => void) => () => void;
  setBackgroundMessageHandler: (cb: (msg: RemoteMessage) => Promise<void>) => void;
} | null = null;

export interface RemoteMessage {
  data?: Record<string, unknown>;
  notification?: { title?: string; body?: string };
}

/** Only true when the native module AND google-services config are present. */
export function firebaseAvailable(): boolean {
  if (Platform.OS === "web") return false;
  try {
    // Lazy, guarded require — the package may legitimately be absent.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const app = require("@react-native-firebase/app");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const messaging = require("@react-native-firebase/messaging");
    if (!app.default || typeof app.default.initializeApp !== "function") return false;
    firebaseMessaging = {
      getToken: () => messaging.default().getToken(),
      onMessage: (cb: (msg: RemoteMessage) => void) => messaging.default().onMessage(cb),
      setBackgroundMessageHandler: (cb: (msg: RemoteMessage) => Promise<void>) =>
        messaging.default().setBackgroundMessageHandler(cb),
    };
    return true;
  } catch {
    firebaseMessaging = null;
    return false;
  }
}

/** Returns the FCM token or null (polling keeps working either way). */
export async function getFcmToken(): Promise<string | null> {
  if (!firebaseAvailable()) return null;
  try {
    return await firebaseMessaging!.getToken();
  } catch {
    return null;
  }
}

export function onForegroundMessage(cb: (msg: RemoteMessage) => void): () => void {
  if (!firebaseAvailable()) return () => undefined;
  return firebaseMessaging!.onMessage(cb);
}

/** Expo config plugins for app.config.js — empty unless google-services.json exists. */
export function getConfigPlugins(base: unknown[]): unknown[] {
  let fs: { existsSync: (p: string) => boolean } | null = null;
  try {
    fs = require("fs") as { existsSync: (p: string) => boolean };
  } catch {
    return base;
  }
  if (Platform.OS !== "web" && fs && fs.existsSync("./google-services.json")) {
    return [...base, "@react-native-firebase/app", "@react-native-firebase/messaging"];
  }
  return base;
}
