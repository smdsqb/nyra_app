/**
 * lib/fcmAuth.ts — the app-side twin of the brain's FCM HTTP v1 path.
 *
 * The brain (nyra-brain/lib/fcmAuth.ts) exchanges a Firebase service account
 * for an OAuth token and sends HTTP v1 messages to the FCM *device token*
 * stored on each paired app. This file is where that device token comes
 * from: Expo Notifications asks the OS for the native FCM registration token
 * (Android) or APNs token (iOS), and the pairing flow carries it to the
 * brain inside POST /api/pair {action:"claim", pushToken}.
 *
 * Honest degradation, stated on screen:
 *   - Expo Go: remote push was removed from Expo Go (SDK 53+) -> unavailable.
 *   - No google-services.json / APNs setup in a dev build -> FCM refuses the
 *     token; the app pairs anyway with push "pending" (the brain logs that
 *     honestly too: "push token pending").
 *   - With `google-services.json` in place (Android), the token arrives and
 *     every paired app gets real pushes.
 */

import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export interface PushTokenResult {
  token: string | null;
  /** "device" = native FCM/APNs token, "expo" = Expo push token, null = unavailable. */
  kind: "device" | "expo" | null;
  reason?: string;
}

const ANDROID_ALERTS_CHANNEL = "nyra.alerts";
const ANDROID_UPDATES_CHANNEL = "nyra.updates";

/** Channels must exist before Android 13 shows the permission prompt. */
export async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(ANDROID_ALERTS_CHANNEL, {
    name: "Alerts about the glasses",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 220, 140, 220],
    lightColor: "#0071e3",
  }).catch(() => undefined);
  await Notifications.setNotificationChannelAsync(ANDROID_UPDATES_CHANNEL, {
    name: "Everyday updates",
    importance: Notifications.AndroidImportance.DEFAULT,
    lightColor: "#0071e3",
  }).catch(() => undefined);
}

/** Ask for permission, then return the raw device push token if possible. */
export async function acquirePushToken(): Promise<PushTokenResult> {
  if (!Device.isDevice) {
    return { token: null, kind: null, reason: "Push needs a real phone or tablet — emulators cannot register." };
  }
  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== "granted") {
    const asked = await Notifications.requestPermissionsAsync();
    status = asked.status;
  }
  if (status !== "granted") {
    return { token: null, kind: null, reason: "Notifications are turned off for this app." };
  }
  try {
    if (Platform.OS === "android") {
      await ensureAndroidChannels();
      // Raw FCM token — exactly what the brain's HTTP v1 sender targets.
      const device = await Notifications.getDevicePushTokenAsync();
      return { token: String(device.data), kind: "device" };
    }
    // iOS: APNs token; the brain's FCM v1 path speaks to Android devices,
    // so iOS push is documented honestly as pending.
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    if (projectId) {
      const expo = await Notifications.getExpoPushTokenAsync({ projectId });
      return { token: expo.data, kind: "expo" };
    }
    return { token: null, kind: null, reason: "iOS push needs an EAS project id — pairing still works." };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      token: null,
      kind: null,
      reason: /firebase|google-services/i.test(message)
        ? "Firebase is not configured in this build yet — alerts still arrive in the app."
        : message,
    };
  }
}

/** A short, calm status line for Settings. */
export function pushStatusLine(result: PushTokenResult | null): string {
  if (!result) return "Push status unknown — open Pairing to register.";
  if (result.token) {
    return result.kind === "device"
      ? "Push is on: this phone is registered with Firebase."
      : "Push is on via Expo (iOS).";
  }
  return result.reason ?? "Push is not available on this device.";
}
