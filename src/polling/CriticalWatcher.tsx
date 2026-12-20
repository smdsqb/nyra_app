/**
 * CriticalWatcher — the companion app's safety net.
 *
 * Every poll of /api/events is diffed against the last-seen event id:
 *   - new critical event → full-screen overlay (fall / wrong-medicine)
 *   - new non-critical events → quiet in-app banner + optional local notification
 *   - backend "simulated" delivery → honest banner, never disguised as real
 */

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { EventEntry } from "../api/types";
import { batteryFromEvent, isSimulatedDelivery, pickCritical, unseenSince, type SeenMarker } from "../logic/dedup";
import { shouldNotify } from "../logic/severity";
import { useEvents } from "../api/hooks";
import { useApp } from "../store/app";
import { localNotifyForEvent } from "../push/local";
import { storage } from "../store/secure";

interface CriticalContextValue {
  /** Newest unseen critical event (fall / medication warning) — screen mounts an overlay when set. */
  criticalEvent: EventEntry | null;
  dismissCritical: () => void;
  /** Quiet banner text for non-critical unseen events ("" when none). */
  quietBanner: string;
  clearQuietBanner: () => void;
  /** True when the backend told us the last delivery chain was simulated. */
  simulatedDelivery: boolean;
  /** Last battery % seen in low_battery events (null → no battery event yet). */
  battery: number | null;
}

const Ctx = createContext<CriticalContextValue | null>(null);

export function CriticalWatcher({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const { baseUrl, prefs } = useApp();
  const { data } = useEvents(baseUrl, { enabled });
  const [criticalEvent, setCriticalEvent] = useState<EventEntry | null>(null);
  const [quietBanner, setQuietBanner] = useState("");
  const [simulatedDelivery, setSimulatedDelivery] = useState(false);
  const [battery, setBattery] = useState<number | null>(null);
  const marker = useRef<SeenMarker>({ id: null, ts: null });
  const hydrated = useRef(false);

  useEffect(() => {
    Promise.all([storage.getLastSeenEventId(), storage.getLastSeenTs()]).then(([id, ts]) => {
      marker.current = { id, ts };
      hydrated.current = true;
    });
  }, []);

  useEffect(() => {
    if (!enabled || !hydrated.current) return;
    const events: EventEntry[] = data?.events ?? [];
    if (events.length === 0) return;

    const newest = [...events].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts))[0];
    if (!marker.current.ts && !marker.current.id) {
      // First contact with this backend: adopt history silently (no retroactive alarms),
      // but still catch a critical that arrived within the last 2 minutes.
      marker.current = { id: newest.id, ts: Date.parse(newest.ts) };
      storage.setLastSeenEventId(newest.id);
      storage.setLastSeenTs(Date.parse(newest.ts));
      const freshCritical = pickCritical(
        events.filter((e) => Date.now() - Date.parse(e.ts) < 120000),
      );
      if (freshCritical) setCriticalEvent(freshCritical);
      return;
    }

    // Legacy marker migration (id-only, before ts-based markers): if the stored id
    // no longer exists in the polled window, adopt the newest event once and rely
    // on timestamps from here on.
    if (marker.current.ts === null && marker.current.id && !events.some((e) => e.id === marker.current.id)) {
      marker.current = { id: newest.id, ts: Date.parse(newest.ts) };
      storage.setLastSeenEventId(newest.id);
      storage.setLastSeenTs(Date.parse(newest.ts));
      const freshCritical = pickCritical(events.filter((e) => Date.now() - Date.parse(e.ts) < 120000));
      if (freshCritical) setCriticalEvent(freshCritical);
      return;
    }

    const added = unseenSince(events, marker.current);
    if (added.length === 0) return;

    marker.current = { id: newest.id, ts: Date.parse(newest.ts) };
    storage.setLastSeenEventId(newest.id);
    storage.setLastSeenTs(Date.parse(newest.ts));

    // "I'm okay" — a fall_cancelled stands down an open fall overlay immediately;
    // the green resolution card lives on in the feed.
    if (added.some((e) => e.type === "fall_cancelled")) {
      setCriticalEvent((cur) => (cur && cur.type === "fall_alert" ? null : cur));
    }

    const crit = pickCritical(added);
    if (crit) setCriticalEvent(crit);

    const quiet = added.filter((e) => e !== crit && !e.type.startsWith("pairing_"));
    if (quiet.length > 0) {
      setQuietBanner(
        quiet.length === 1
          ? quiet[0].message
          : `${quiet.length} new updates from Nyra — open Alerts to see them.`,
      );
      const sim = quiet.some((e) => isSimulatedDelivery(e));
      setSimulatedDelivery((prev) => prev || sim);
      const lowBatt = quiet.find((e) => e.type === "low_battery");
      if (lowBatt) {
        const pct = batteryFromEvent(lowBatt);
        if (pct !== null) setBattery(pct);
      }
      const notif = shouldNotify(quiet[0].type, quiet[0].severity, prefs);
      if (notif.notify) localNotifyForEvent(quiet[0]).catch(() => undefined);
    }
  }, [data, enabled, prefs]);

  const dismissCritical = useCallback(() => setCriticalEvent(null), []);
  const clearQuietBanner = useCallback(() => setQuietBanner(""), []);

  const value: CriticalContextValue = {
    criticalEvent,
    dismissCritical,
    quietBanner,
    clearQuietBanner,
    simulatedDelivery,
    battery,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCritical(): CriticalContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCritical must be used inside CriticalWatcher");
  return v;
}
