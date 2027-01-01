/**
 * lib/notify.ts — foreground presentation + response routing for the
 * notifications the brain pushes (FCM HTTP v1 -> this device). Severity
 * drives the tone: critical alerts are allowed to be prominent, everything
 * else stays quiet. Honors the local prefs (lib/prefs.ts).
 */

import * as Notifications from "expo-notifications";
import type { Prefs } from "./prefs";
import { shouldShow } from "./prefs";
import type { AlertCard, Severity } from "./types";

/** Severity -> which pref bucket gates it. */
export function categoryOf(type: string): "dose" | "alert" {
  if (type.startsWith("dose_") || type === "info") return "dose";
  return "alert";
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const prefs = (globalThis as { __nyraPrefs?: Prefs }).__nyraPrefs;
    const type = String(notification.request.content.data?.type ?? "info");
    const severity = String(notification.request.content.data?.severity ?? "info") as Severity;
    const category = categoryOf(type);
    const gated = prefs ? shouldShow(prefs, category) : true;
    return {
      shouldShowBanner: gated,
      shouldShowAlert: gated,
      shouldShowList: gated,
      shouldPlaySound: gated && severity !== "info",
      shouldSetBadge: gated,
      // iOS 16+ live-activity semantics; harmless elsewhere.
      shouldShowCriticalAlert: severity === "critical" && gated,
    };
  },
});

/** Wire the response listener once; returns an unsubscribe handle. */
export function listenForTaps(onOpen: () => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener(() => onOpen());
  return () => sub.remove();
}

/** Map a brain AlertCard to the calm home-screen wording. */
export function alertTitle(card: Pick<AlertCard, "type" | "title">): string {
  const known = card.title && card.title !== card.type.replaceAll("_", " ");
  return known ? card.title : card.type.replaceAll("_", " ");
}
