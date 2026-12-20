/**
 * Local notifications (expo-notifications) — works with ZERO Firebase setup.
 * Used by the polling engine: when a poll discovers a critical event that
 * FCM did not deliver, we raise a local notification with matching severity.
 *
 * FCM remote push (HTTP v1) is documented in backend-notes.md and wired via
 * ./fcm.ts — it activates automatically once google-services.json is present.
 */

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { EventEntry } from "../api/types";
import { severityForType } from "../logic/severity";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady = false;

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== "android" || channelReady) return;
  await Notifications.setNotificationChannelAsync("nyra-critical", {
    name: "Nyra — urgent",
    importance: Notifications.AndroidImportance.MAX,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true,
    sound: "default",
    vibrationPattern: [0, 300, 200, 300],
  });
  await Notifications.setNotificationChannelAsync("nyra-info", {
    name: "Nyra — everything else",
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  channelReady = true;
}

export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    const req = await Notifications.requestPermissionsAsync();
    return !!req.granted;
  } catch {
    return false;
  }
}

/** Fire a local notification for a polled event. critical → MAX importance channel. */
export async function localNotifyForEvent(e: EventEntry): Promise<void> {
  const spec = severityForType(e.type, e.severity);
  await ensureAndroidChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${spec.icon} ${alertTitle(e)}`,
      body: e.message,
      data: { eventId: e.id, type: e.type, severity: e.severity },
    },
    trigger: null, // now
    ...(Platform.OS === "android"
      ? { channelId: spec.tone === "critical" ? "nyra-critical" : "nyra-info" }
      : {}),
  });
}

export function alertTitle(e: EventEntry): string {
  const spec = severityForType(e.type, e.severity);
  const titles: Record<string, string> = {
    dose_taken: "Medicine taken",
    dose_skipped: "Dose skipped",
    medication_warning: "Wrong medicine — Nyra stopped him",
    fall_alert: "Nyra detected a fall",
    fall_cancelled: "He says he's okay",
    low_battery: "Nyra's battery is low",
    leave_area: "Left his usual area",
    call_placed: "Nyra placed a call",
    dose_check_started: "Checking his medicine…",
    verification_aborted: "Medicine check ended early",
    info: "Nyra update",
  };
  return titles[e.type] ?? `Nyra: ${spec.group}`;
}
