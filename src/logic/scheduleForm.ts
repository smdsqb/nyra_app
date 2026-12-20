/**
 * Medicine form → backend payload parsing. Pure logic (unit-tested).
 *
 * Backend rules (app/api/schedule/route.ts):
 *  - drugGeneric required, lowercased
 *  - strengthMg positive number
 *  - times must include at least one of "morning" | "evening" (DoseTime is ONLY these two)
 *  - courseEndDate must be YYYY-MM-DD
 */

import type { DoseTime, ScheduleItem } from "../api/types";

export interface MedicineFormState {
  brandName: string;
  genericName: string;
  strengthText: string;
  form: string;
  times: DoseTime[];
  courseEndDate: string; // YYYY-MM-DD
}

export interface ParseResult {
  ok: boolean;
  errors: string[];
  item: Omit<ScheduleItem, "id"> | null;
}

export const MEDICINE_FORMS = ["tablet", "capsule", "syrup", "injection", "drops"] as const;

export function parseMedicineForm(form: MedicineFormState): ParseResult {
  const errors: string[] = [];
  const brand = form.brandName.trim();
  const generic = form.genericName.trim().toLowerCase();
  const strengthMg = Number(form.strengthText.replace(/[^\d.]/g, ""));

  if (!brand && !generic) errors.push("Give the medicine a name — the one on the strip is fine.");
  if (!form.strengthText.trim() || !Number.isFinite(strengthMg) || strengthMg <= 0) {
    errors.push("Add the strength in mg (a number above 0).");
  }
  if (form.times.length === 0) errors.push("Pick at least one dose time (morning or evening).");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.courseEndDate)) errors.push("Pick the date the course ends.");

  if (errors.length > 0) return { ok: false, errors, item: null };

  return {
    ok: true,
    errors,
    item: {
      drugGeneric: generic || brand.toLowerCase(),
      brandAliases: brand ? [brand] : [],
      strengthMg,
      form: form.form || "tablet",
      times: form.times.filter((t) => t === "morning" || t === "evening"),
      courseEndDate: form.courseEndDate,
    },
  };
}

export function emptyMedicineForm(): MedicineFormState {
  return {
    brandName: "",
    genericName: "",
    strengthText: "",
    form: "tablet",
    times: [],
    courseEndDate: "",
  };
}

export function formFromItem(item: ScheduleItem): MedicineFormState {
  return {
    brandName: item.brandAliases[0] ?? "",
    genericName: item.drugGeneric,
    strengthText: String(item.strengthMg),
    form: item.form,
    times: [...item.times],
    courseEndDate: item.courseEndDate,
  };
}

/** Display line exactly like the push copy: "Glycomet 500 mg · tablet". */
export function medicineLine(item: Pick<ScheduleItem, "brandAliases" | "drugGeneric" | "strengthMg" | "form">): string {
  const name = item.brandAliases[0] ?? item.drugGeneric;
  return `${name} ${item.strengthMg} mg · ${item.form}`;
}

export function doseTimesLabel(times: DoseTime[]): string {
  if (times.length === 0) return "";
  if (times.includes("morning") && times.includes("evening")) return "morning & evening";
  return times[0];
}

/** Is this course still active today? (courseEndDate is inclusive) */
export function courseActive(courseEndDate: string, now: Date = new Date()): boolean {
  const end = new Date(`${courseEndDate}T23:59:59`);
  if (Number.isNaN(end.getTime())) return true;
  return end.getTime() >= now.getTime();
}

export function courseDaysLeft(courseEndDate: string, now: Date = new Date()): number | null {
  const end = new Date(`${courseEndDate}T23:59:59`);
  if (Number.isNaN(end.getTime())) return null;
  const ms = end.getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / 86400000));
}
