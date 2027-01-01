/**
 * Pure dose-logic tests — the app must mirror the brain's own helpers
 * (dateKeyOf / doseWindowOfHour / doseKeyOf) exactly, or taken/missed state
 * diverges from what Nyra records.
 */

import { describe, expect, it } from "vitest";

import {
  courseActive,
  dateKeyOf,
  doseKeyOf,
  doseState,
  doseWindowOfHour,
  latestBattery,
  nextDose,
  slotsForDate,
  todayRows,
} from "../src/lib/doses";
import type { ScheduleItem } from "../src/lib/types";

function item(overrides: Partial<ScheduleItem> = {}): ScheduleItem {
  return {
    id: "med_test",
    drugGeneric: "metformin",
    brandAliases: [],
    strengthMg: 500,
    form: "tablet",
    times: ["morning"],
    courseEndDate: "2027-03-01",
    ...overrides,
  };
}

function at(hour: number, minute = 0, dayOffset = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

describe("brain-mirrored helpers", () => {
  it("formats date keys as YYYY-MM-DD", () => {
    expect(dateKeyOf(new Date(2027, 0, 5))).toBe("2027-01-05");
    expect(dateKeyOf(new Date(2027, 10, 22))).toBe("2027-11-22");
  });

  it("mirrors the brain's window rule: before 12:00 is morning", () => {
    expect(doseWindowOfHour(0)).toBe("morning");
    expect(doseWindowOfHour(11)).toBe("morning");
    expect(doseWindowOfHour(12)).toBe("evening");
    expect(doseWindowOfHour(23)).toBe("evening");
  });

  it("builds dose keys exactly like the brain", () => {
    expect(doseKeyOf("metformin", 500, "morning", "2027-01-01")).toBe("metformin:500:morning:2027-01-01");
  });
});

describe("slots and courses", () => {
  it("excludes items whose course has ended (end date inclusive)", () => {
    const end = "2027-01-10";
    const med = item({ courseEndDate: end });
    expect(courseActive(med, "2027-01-10")).toBe(true);
    expect(courseActive(med, "2027-01-11")).toBe(false);
  });

  it("produces one slot per time, morning before evening", () => {
    const slots = slotsForDate(
      [item({ times: ["evening", "morning"] }), item({ drugGeneric: "telmisartan", strengthMg: 40, times: ["morning"] })],
      "2027-01-05",
    );
    expect(slots).toHaveLength(3);
    expect(slots[0]?.time).toBe("morning");
    expect(slots[0]?.item.drugGeneric).toBe("metformin");
    expect(slots[2]?.time).toBe("evening");
  });
});

describe("dose state", () => {
  const med = item();

  it("reads taken from the brain's doseTakenKeys", () => {
    const key = doseKeyOf("metformin", 500, "morning", dateKeyOf(at(10)));
    const slot = slotsForDate([med], dateKeyOf(at(10)))[0];
    expect(doseState(slot, [key], at(10))).toBe("taken");
  });

  it("is due within the grace window after the window opens", () => {
    const slot = slotsForDate([med], dateKeyOf(at(9, 30)))[0];
    expect(doseState(slot, [], at(9, 30))).toBe("due");
    expect(doseState(slot, [], at(9, 59))).toBe("due");
  });

  it("becomes missed two hours after the window opens — calm, not instant", () => {
    const slot = slotsForDate([med], dateKeyOf(at(10, 0)))[0];
    expect(doseState(slot, [], at(10, 0))).toBe("missed");
  });

  it("is upcoming before the window opens", () => {
    const slot = slotsForDate([med], dateKeyOf(at(7)))[0];
    expect(doseState(slot, [], at(7))).toBe("upcoming");
  });
});

describe("next dose", () => {
  it("picks the morning slot while the day is young", () => {
    const schedule = [item(), item({ drugGeneric: "telmisartan", strengthMg: 40, times: ["evening"] })];
    const next = nextDose(schedule, [], at(7));
    expect(next?.slot.time).toBe("morning");
    expect(next?.slot.item.drugGeneric).toBe("metformin");
  });

  it("skips taken and missed slots and rolls to evening, then tomorrow", () => {
    const schedule = [item(), item({ drugGeneric: "telmisartan", strengthMg: 40, times: ["evening"] })];
    const takenKey = doseKeyOf("metformin", 500, "morning", dateKeyOf(at(14)));
    const next = nextDose(schedule, [takenKey], at(14));
    expect(next?.slot.item.drugGeneric).toBe("telmisartan");

    const eveningKey = doseKeyOf("telmisartan", 40, "evening", dateKeyOf(at(23, 59)));
    const tomorrow = nextDose(schedule, [takenKey, eveningKey], at(23, 59));
    expect(tomorrow?.slot.dateKey).toBe(dateKeyOf(at(9, 0, 1)));
    expect(tomorrow?.state).toBe("upcoming");
  });

  it("answers null when nothing is scheduled", () => {
    expect(nextDose([], [], at(10))).toBeNull();
  });
});

describe("today rows", () => {
  it("rows follow schedule order with a state per time", () => {
    const rows = todayRows([item({ times: ["morning", "evening"] })], [], at(7));
    expect(rows).toHaveLength(2);
    expect(rows[0]?.slot.time).toBe("morning");
    expect(rows[0]?.state).toBe("upcoming");
  });
});

describe("battery from the event log", () => {
  it("reads the last low_battery percentage honestly or says nothing", () => {
    expect(latestBattery([]).percent).toBeNull();
    expect(
      latestBattery([
        { type: "info", message: "hello" },
        { type: "low_battery", message: "battery at 12 percent — 12%" },
      ]).percent,
    ).toBe(12);
  });
});
