import { describe, expect, it } from "vitest";
import { isCriticalType, isInQuietHours, shouldNotify, severityForType, timelineMark, verificationHeadline } from "../src/logic/severity";

describe("severity mapping — all 11 notification types", () => {
  const cases: Array<[string, string]> = [
    ["dose_taken", "good"],
    ["dose_skipped", "warn"],
    ["medication_warning", "critical"],
    ["fall_alert", "critical"],
    ["fall_cancelled", "good"],
    ["low_battery", "warn"],
    ["leave_area", "warn"],
    ["call_placed", "neutral"],
    ["dose_check_started", "neutral"],
    ["verification_aborted", "warn"],
    ["info", "neutral"],
  ];
  it.each(cases)("%s → %s", (type, tone) => {
    expect(severityForType(type).tone).toBe(tone);
  });

  it("never downgrades a critical event severity", () => {
    expect(severityForType("info", "critical").tone).toBe("critical");
    expect(severityForType("fall_alert", "info").severity).toBe("critical");
  });

  it("forward-compatibility: unknown types render neutral, never crash", () => {
    expect(severityForType("new_future_type_from_backend").tone).toBe("neutral");
    expect(isCriticalType("new_future_type_from_backend")).toBe(false);
    expect(timelineMark("new_future_type_from_backend")).toBe("pending");
  });
});

describe("quiet hours", () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 20, h, m);
  it("mutes inside the window", () => {
    expect(isInQuietHours("22:00", "07:00", at(23))).toBe(true);
    expect(isInQuietHours("22:00", "07:00", at(2))).toBe(true);
  });
  it("allows outside the window", () => {
    expect(isInQuietHours("22:00", "07:00", at(12))).toBe(false);
  });
  it("handles same-day windows", () => {
    expect(isInQuietHours("13:00", "14:00", at(13, 30))).toBe(true);
    expect(isInQuietHours("13:00", "14:00", at(15))).toBe(false);
  });
  it("critical alerts are NEVER muted — the hard rule", () => {
    const prefs = { quietHoursEnabled: true, quietFrom: "22:00", quietTo: "07:00", localNotifications: true };
    expect(shouldNotify("fall_alert", "critical", prefs, at(23)).notify).toBe(true);
    expect(shouldNotify("medication_warning", "critical", prefs, at(3)).notify).toBe(true);
    expect(shouldNotify("dose_taken", "info", prefs, at(23)).notify).toBe(false);
    expect(shouldNotify("dose_taken", "info", prefs, at(12)).notify).toBe(true);
  });
});

describe("verification headline (calm language only)", () => {
  it("idle default header", () => {
    expect(verificationHeadline(null)).toBe("Nyra is looking after him.");
    expect(verificationHeadline({ state: "IDLE" })).toBe("Nyra is looking after him.");
  });
  it("live states use calm words, no alarm", () => {
    expect(verificationHeadline({ state: "CONFIRM" })).toContain("confirming");
    expect(verificationHeadline({ state: "WARN_AND_STOP" })).toContain("stopped");
  });
});
