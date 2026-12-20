/**
 * Event merge / dedup / unseen logic for the polling fallback.
 * Pure logic — no React Native imports (unit-tested).
 *
 * The backend keeps an append-only event log; we poll GET /api/events?limit=50
 * every 20 s (and on every foregrounding). Merge by event id, never double-count.
 */

import type { EventEntry } from "../api/types";
import { isCriticalType, severityForType } from "./severity";

/** Merge freshly-polled events into the local list, deduped by id, newest first. */
export function mergeEvents(current: EventEntry[], incoming: EventEntry[]): {
  events: EventEntry[];
  added: EventEntry[];
} {
  const byId = new Map<string, EventEntry>();
  for (const e of current) byId.set(e.id, e);
  const added: EventEntry[] = [];
  for (const e of incoming) {
    if (!byId.has(e.id)) {
      byId.set(e.id, e);
      added.push(e);
    }
  }
  const events = [...byId.values()].sort(byTsDesc);
  return { events, added };
}

export function byTsDesc(a: EventEntry, b: EventEntry): number {
  return tsOf(b) - tsOf(a);
}

function tsOf(e: EventEntry): number {
  const t = Date.parse(e.ts);
  return Number.isNaN(t) ? 0 : t;
}

export interface SeenMarker {
  id: string | null;
  ts: number | null;
}

/**
 * Which polled events the user has not seen yet, compared to the last-seen marker.
 * Timestamp-based (robust against ephemeral backends whose event ids vanish on
 * instance rotation), with the id as a tiebreak for equal timestamps.
 */
export function unseenSince(events: EventEntry[], marker: SeenMarker): EventEntry[] {
  if (!marker.ts && !marker.id) {
    // First poll after fresh install: don't blast history — only surface criticals.
    return events.filter((e) => isCriticalType(e.type) || e.severity === "critical");
  }
  if (marker.ts) {
    return events.filter((e) => {
      const t = tsOf(e);
      if (t > marker.ts!) return true;
      if (t === marker.ts! && marker.id && e.id !== marker.id) {
        // same-second batch — only events strictly "after" the marker id matter;
        // safest is to treat everything at the same ts as seen.
        return false;
      }
      return false;
    });
  }
  const lastSeen = events.find((e) => e.id === marker.id);
  if (!lastSeen) return events.slice(0, 0); // marker vanished → stay quiet
  const lastTs = tsOf(lastSeen);
  return events.filter((e) => tsOf(e) > lastTs);
}

/** True when the backend delivered this alert only "simulated" (no FIREBASE_SERVER_KEY). */
export function isSimulatedDelivery(
  entry: EventEntry | { data?: Record<string, unknown> | null; simulated?: boolean },
): boolean {
  const anyEntry = entry as { simulated?: boolean; data?: Record<string, unknown> | null };
  if (anyEntry.simulated === true) return true;
  const d = anyEntry.data;
  if (d && typeof d === "object" && (d as Record<string, unknown>).simulated === true) return true;
  const f = (d as { fanout?: Array<{ simulated?: boolean }> } | undefined)?.fanout;
  if (Array.isArray(f) && f.length > 0 && f.every((x) => x.simulated)) return true;
  return false;
}

/** The single worst new event, for the critical overlay decision. */
export function pickCritical(added: EventEntry[]): EventEntry | null {
  const crits = added.filter((e) => severityForType(e.type, e.severity).tone === "critical");
  if (crits.length === 0) return null;
  return crits.sort(byTsDesc)[0];
}

/** Battery percent from a low_battery event's data, when present. */
export function batteryFromEvent(e: EventEntry | undefined | null): number | null {
  if (!e) return null;
  const d = e.data as { battery?: unknown; percent?: unknown; level?: unknown } | undefined;
  if (!d) return null;
  for (const k of ["battery", "percent", "level"] as const) {
    const v = d[k];
    if (typeof v === "number" && v >= 0 && v <= 100) return Math.round(v);
    if (typeof v === "string" && /^\d{1,3}%?$/.test(v)) {
      const n = parseInt(v.replace("%", ""), 10);
      if (n >= 0 && n <= 100) return n;
    }
  }
  return null;
}

/** Live location from an event's data (owner app location shares). */
export function locationFromEvent(
  e: EventEntry | undefined | null,
): { lat: number; lng: number; label?: string } | null {
  if (!e) return null;
  const d = e.data as { lat?: unknown; lng?: unknown; lon?: unknown; latitude?: unknown; longitude?: unknown; label?: unknown } | undefined;
  if (!d) return null;
  const lat = firstNumber(d.lat, d.latitude);
  const lng = firstNumber(d.lng, d.lon, d.longitude);
  if (lat === null || lng === null) return null;
  const label = typeof d.label === "string" ? d.label : undefined;
  return { lat, lng, label };
}

function firstNumber(...vals: unknown[]): number | null {
  for (const v of vals) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

/** Human local-time formatting ("10:42 AM, 20 Dec"). */
export function formatEventTime(ts: string, now: Date = new Date()): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const sameDay = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return time;
  return `${time}, ${d.toLocaleDateString([], { day: "numeric", month: "short" })}`;
}
