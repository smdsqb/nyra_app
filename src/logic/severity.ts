/**
 * Severity mapping + human copy for all 11 notification types.
 * Pure logic — no React Native imports (unit-tested).
 *
 * Rules:
 *  - info    → neutral/quiet (green only for explicit good news: dose_taken, fall_cancelled)
 *  - warning → amber
 *  - critical→ red + full-screen + sound + vibration (bypass DND channel at push layer)
 *  - severity is never communicated by color alone: every card carries an icon + words.
 */

import type { EventEntry, NotificationType, Severity } from "../api/types";

export type VisualTone = "neutral" | "good" | "warn" | "critical";

export interface TypeSpec {
  tone: VisualTone;
  icon: string;
  /** Short label for filter chips / screen readers. */
  group: "medicine" | "safety" | "device" | "family";
}

const SPECS: Record<NotificationType, TypeSpec> = {
  dose_taken: { tone: "good", icon: "✅", group: "medicine" }, // ✅
  dose_skipped: { tone: "warn", icon: "⏳", group: "medicine" }, // ⏳
  medication_warning: { tone: "critical", icon: "⛔", group: "medicine" }, // ⛔
  fall_alert: { tone: "critical", icon: "🚨", group: "safety" }, // 🚨
  fall_cancelled: { tone: "good", icon: "👍", group: "safety" }, // 👍
  low_battery: { tone: "warn", icon: "🔋", group: "device" }, // 🔋
  leave_area: { tone: "warn", icon: "📍", group: "safety" }, // 📍
  call_placed: { tone: "neutral", icon: "📞", group: "family" }, // 📞
  dose_check_started: { tone: "neutral", icon: "👀", group: "medicine" }, // 👀
  verification_aborted: { tone: "warn", icon: "❌", group: "medicine" }, // ❌
  info: { tone: "neutral", icon: "🔔", group: "family" }, // 🔔
};

const CRITICAL_TYPES: NotificationType[] = ["medication_warning", "fall_alert"];

/** Severity used for rendering — event's own severity wins if it maps to critical. */
export function severityForType(type: string, eventSeverity?: Severity): {
  tone: VisualTone;
  icon: string;
  group: TypeSpec["group"];
  severity: Severity;
} {
  const known = SPECS[type as NotificationType];
  const spec: TypeSpec = known ?? SPECS.info; // unknown types → generic neutral card (forward-compatible)
  const crit = CRITICAL_TYPES.includes(type as NotificationType) || eventSeverity === "critical";
  return {
    tone: crit ? "critical" : spec.tone,
    icon: spec.icon,
    group: spec.group,
    severity: crit ? "critical" : (eventSeverity ?? "info"),
  };
}

export function isCriticalType(type: string): boolean {
  return CRITICAL_TYPES.includes(type as NotificationType);
}

export function groupForType(type: string): TypeSpec["group"] {
  return (SPECS[type as NotificationType] ?? SPECS.info).group;
}

/** Home timeline dot state for a medicine event. */
export function timelineMark(type: string): "done" | "pending" | "warn" {
  if (type === "dose_taken") return "done";
  if (type === "dose_skipped" || type === "verification_aborted") return "warn";
  if (type === "medication_warning") return "warn";
  return "pending";
}

/** Quiet hours mute info/warning — critical NEVER muted (hard rule). */
export function shouldNotify(
  type: string,
  severity: Severity,
  prefs: { quietHoursEnabled: boolean; quietFrom: string; quietTo: string; localNotifications: boolean },
  now: Date = new Date(),
): { notify: boolean; reason: string } {
  if (!prefs.localNotifications) return { notify: false, reason: "local notifications are off" };
  if (isCriticalType(type) || severity === "critical") {
    return { notify: true, reason: "critical alerts are never muted" };
  }
  if (prefs.quietHoursEnabled && isInQuietHours(prefs.quietFrom, prefs.quietTo, now)) {
    return { notify: false, reason: "quiet hours" };
  }
  return { notify: true, reason: "" };
}

export function isInQuietHours(from: string, to: string, now: Date = new Date()): boolean {
  const [fh, fm] = from.split(":").map((x) => parseInt(x, 10));
  const [th, tm] = to.split(":").map((x) => parseInt(x, 10));
  const mins = now.getHours() * 60 + now.getMinutes();
  const fromM = (isNaN(fh) ? 22 : fh) * 60 + (isNaN(fm) ? 0 : fm);
  const toM = (isNaN(th) ? 7 : th) * 60 + (isNaN(tm) ? 0 : tm);
  if (fromM <= toM) return mins >= fromM && mins < toM;
  // wraps midnight
  return mins >= fromM || mins < toM;
}

/** Home header line: calm, no alarm language. */
export function verificationHeadline(session: { state: string } | null): string {
  if (!session || session.state === "IDLE" || session.state === "idle") return "Nyra is looking after him.";
  if (session.state === "NEED_BETTER_PHOTO") return "Checking his medicine — asking for a steadier look.";
  if (session.state === "CONFIRM") return "Medicine looks right — Nyra is confirming.";
  if (session.state === "WARN_AND_STOP") return "Nyra stopped a medicine that didn't look right.";
  if (session.state === "WAIT_FOR_BOTTLE") return "Waiting for the right strip — Nyra is guiding him.";
  return "Checking his medicine…";
}

export type { EventEntry };
