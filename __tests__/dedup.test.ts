import { describe, expect, it } from "vitest";
import { batteryFromEvent, formatEventTime, isSimulatedDelivery, locationFromEvent, mergeEvents, pickCritical, unseenSince } from "../src/logic/dedup";
import type { EventEntry } from "../src/api/types";

const e = (id: string, ts: string, type = "info", severity: EventEntry["severity"] = "info", data?: Record<string, unknown>): EventEntry => ({
  id,
  ts,
  source: "tool",
  type,
  message: `msg ${id}`,
  severity,
  ...(data ? { data } : {}),
});

describe("polling dedup (event id)", () => {
  it("merges without duplicates, newest first", () => {
    const current = [e("1", "2026-12-20T10:00:00Z"), e("2", "2026-12-20T10:05:00Z")];
    const incoming = [e("3", "2026-12-20T10:10:00Z"), e("2", "2026-12-20T10:05:00Z")];
    const { events, added } = mergeEvents(current, incoming);
    expect(events.map((x) => x.id)).toEqual(["3", "2", "1"]);
    expect(added.map((x) => x.id)).toEqual(["3"]);
  });
});

describe("unseen detection", () => {
  const events = [e("old", "2026-12-20T09:00:00Z"), e("seen", "2026-12-20T10:00:00Z"), e("new1", "2026-12-20T10:05:00Z"), e("new2", "2026-12-20T10:06:00Z")];
  it("returns everything after the last-seen id", () => {
    expect(unseenSince(events, { id: "seen", ts: Date.parse("2026-12-20T10:00:00Z") }).map((x) => x.id)).toEqual(["new1", "new2"]);
  });
  it("first poll: only criticals are surfaced (no retroactive alarm storm)", () => {
    const history = [e("a", "2026-12-20T09:00:00Z"), e("b", "2026-12-20T09:01:00Z", "fall_alert", "critical")];
    expect(unseenSince(history, { id: null, ts: null }).map((x) => x.id)).toEqual(["b"]);
  });
  it("vanished marker (session cleared) stays quiet", () => {
    expect(unseenSince(events, { id: "ghost-id", ts: null })).toEqual([]);
  });
});

describe("critical picker", () => {
  it("returns the worst new event", () => {
    const added = [e("a", "2026-12-20T10:05:00Z"), e("b", "2026-12-20T10:06:00Z", "fall_alert", "critical"), e("c", "2026-12-20T10:07:00Z", "medication_warning", "critical")];
    expect(pickCritical(added)?.id).toBe("c"); // newest critical wins
  });
  it("returns null when nothing critical", () => {
    expect(pickCritical([e("a", "2026-12-20T10:05:00Z")])).toBeNull();
  });
});

describe("simulated delivery honesty", () => {
  it("detects meta.simulated on event data", () => {
    expect(isSimulatedDelivery(e("1", "2026-12-20T10:00:00Z", "info", "info", { simulated: true }))).toBe(true);
  });
  it("detects all-simulated fan-out results", () => {
    expect(isSimulatedDelivery(e("1", "2026-12-20T10:00:00Z", "info", "info", { fanout: [{ simulated: true }, { simulated: true }] }))).toBe(true);
  });
  it("real deliveries are not flagged", () => {
    expect(isSimulatedDelivery(e("1", "2026-12-20T10:00:00Z"))).toBe(false);
    expect(isSimulatedDelivery(e("1", "2026-12-20T10:00:00Z", "info", "info", { fanout: [{ simulated: false }] }))).toBe(false);
  });
});

describe("event payload parsing", () => {
  it("extracts battery percent from several shapes", () => {
    expect(batteryFromEvent(e("1", "2026-12-20T10:00:00Z", "low_battery", "warning", { battery: 18 }))).toBe(18);
    expect(batteryFromEvent(e("1", "2026-12-20T10:00:00Z", "low_battery", "warning", { percent: "35%" }))).toBe(35);
    expect(batteryFromEvent(e("1", "2026-12-20T10:00:00Z", "low_battery"))).toBeNull();
  });
  it("extracts location from fall alerts / location shares", () => {
    const loc = locationFromEvent(e("1", "2026-12-20T10:00:00Z", "fall_alert", "critical", { lat: 12.9716, lng: 77.5946, label: "home" }));
    expect(loc).toEqual({ lat: 12.9716, lng: 77.5946, label: "home" });
    expect(locationFromEvent(e("1", "2026-12-20T10:00:00Z"))).toBeNull();
  });
  it("formats local times", () => {
    const now = new Date(2026, 11, 20, 18, 30);
    const t = new Date(2026, 11, 20, 10, 5);
    expect(formatEventTime(t.toISOString(), now)).toMatch(/10:05/);
  });
});
