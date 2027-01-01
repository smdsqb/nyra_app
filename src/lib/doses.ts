/**
 * Pure dose logic, mirroring the brain's own helpers (lib/verification.ts):
 *   dateKeyOf  -> "YYYY-MM-DD"
 *   doseWindowOfHour -> hour < 12 ? "morning" : "evening"
 *   doseKeyOf  -> "generic:strength:window:date"
 *
 * The app computes taken / missed / upcoming states from the schedule plus
 * the brain's doseTakenKeys — no new state is invented client-side.
 */

import type { DoseTime, ScheduleItem } from "./types";

export function dateKeyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function doseWindowOfHour(hour: number): DoseTime {
  return hour < 12 ? "morning" : "evening";
}

export function doseKeyOf(generic: string, strengthMg: number, window: DoseTime, today: string): string {
  return `${generic}:${strengthMg}:${window}:${today}`;
}

export interface DoseSlot {
  item: ScheduleItem;
  time: DoseTime;
  dateKey: string;
  key: string;
  /** Clock time the window starts (04:00 morning, 16:00 evening). */
  startsAt: { hour: number; minute: number };
}

const WINDOW_START: Record<DoseTime, { hour: number; minute: number }> = {
  morning: { hour: 8, minute: 0 },
  evening: { hour: 18, minute: 0 },
};

/** Course still active on a given date? (courseEndDate inclusive) */
export function courseActive(item: ScheduleItem, dateKey: string): boolean {
  return item.courseEndDate >= dateKey;
}

/** Every scheduled slot for one day, oldest first. */
export function slotsForDate(schedule: ScheduleItem[], dateKey: string): DoseSlot[] {
  const slots: DoseSlot[] = [];
  for (const item of schedule) {
    if (!courseActive(item, dateKey)) continue;
    for (const time of item.times) {
      slots.push({
        item,
        time,
        dateKey,
        key: doseKeyOf(item.drugGeneric, item.strengthMg, time, dateKey),
        startsAt: WINDOW_START[time],
      });
    }
  }
  return slots.sort((a, b) =>
    a.time === b.time ? a.item.drugGeneric.localeCompare(b.item.drugGeneric) : a.time === "morning" ? -1 : 1,
  );
}

export type DoseState = "taken" | "missed" | "due" | "upcoming";

export function doseState(slot: DoseSlot, takenKeys: string[], now: Date): DoseState {
  if (takenKeys.includes(slot.key)) return "taken";
  const slotStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), slot.startsAt.hour, slot.startsAt.minute);
  if (slot.dateKey !== dateKeyOf(now)) return now.getTime() > slotStart.getTime() ? "missed" : "upcoming";
  if (now.getTime() >= slotStart.getTime()) {
    // Grace window: the first two hours a dose is late it is "due", only
    // after that it reads as missed — calm, never jump-scare.
    const hoursLate = (now.getTime() - slotStart.getTime()) / 3_600_000;
    return hoursLate < 2 ? "due" : "missed";
  }
  return "upcoming";
}

export interface NextDose {
  slot: DoseSlot;
  state: DoseState;
}

/** The next thing that matters: the earliest slot that is due or upcoming,
 * today first, then tomorrow. Returns null when nothing is scheduled. */
export function nextDose(schedule: ScheduleItem[], takenKeys: string[], now: Date): NextDose | null {
  const today = dateKeyOf(now);
  const todaySlots = slotsForDate(schedule, today);
  for (const slot of todaySlots) {
    const state = doseState(slot, takenKeys, now);
    if (state === "taken" || state === "missed") continue;
    return { slot, state };
  }
  const tomorrow = new Date(now.getTime() + 24 * 3_600_000);
  const tomorrowKey = dateKeyOf(tomorrow);
  for (const slot of slotsForDate(schedule, tomorrowKey)) {
    return { slot, state: "upcoming" };
  }
  return null;
}

/** Today's list for the Medications screen: one row per (item, time). */
export interface TodayDoseRow {
  slot: DoseSlot;
  state: DoseState;
}

export function todayRows(schedule: ScheduleItem[], takenKeys: string[], now: Date): TodayDoseRow[] {
  return slotsForDate(schedule, dateKeyOf(now)).map((slot) => ({
    slot,
    state: doseState(slot, takenKeys, now),
  }));
}

/** Latest battery reading from the event log, if the glasses reported one. */
export function latestBattery(events: { type: string; message: string; data?: Record<string, unknown> }[]): {
  percent: number | null;
  ts: string | null;
} {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const e = events[i];
    const dataPercent = e.data && typeof e.data.battery === "number" ? e.data.battery : null;
    const percent =
      dataPercent ??
      (e.type === "low_battery" ? (Number(e.message.match(/(\d+)\s*(?:%|percent)/i)?.[1]) || null) : null);
    if (percent !== null && Number.isFinite(percent)) {
      return { percent, ts: null };
    }
  }
  return { percent: null, ts: null };
}
