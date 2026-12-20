import { describe, expect, it } from "vitest";
import { challengeExpired, extractCodeFromText, isSixDigits, normalizeCode } from "../src/logic/code";
import { courseActive, courseDaysLeft, doseTimesLabel, medicineLine, parseMedicineForm } from "../src/logic/scheduleForm";
import { normalizeBaseUrl } from "../src/api/client";

describe("pairing codes", () => {
  it("exactly six digits — backend copy: 'the code is six digits'", () => {
    expect(isSixDigits("482913")).toBe(true);
    expect(isSixDigits("48291")).toBe(false);
    expect(isSixDigits("4829133")).toBe(false);
    expect(isSixDigits("48a913")).toBe(false);
  });
  it("normalizes pasted text", () => {
    expect(normalizeCode("Your code: 48 29 13")).toBe("482913");
    expect(normalizeCode("1234567890")).toBe("123456");
  });
  it("finds a 6-digit code in clipboard noise", () => {
    expect(extractCodeFromText("Nyra says: enter 482913 — thanks")).toBe("482913");
    expect(extractCodeFromText("no code here")).toBeNull();
  });
  it("10-minute expiry is enforced client-side too", () => {
    const now = Date.now();
    expect(challengeExpired(new Date(now - 1000).toISOString(), now)).toBe(true);
    expect(challengeExpired(new Date(now + 60000).toISOString(), now)).toBe(false);
  });
});

describe("medicine form parsing (backend contract)", () => {
  const good = {
    brandName: "Glycomet",
    genericName: "Metformin",
    strengthText: "500",
    form: "tablet",
    times: ["morning"] as ("morning" | "evening")[],
    courseEndDate: "2027-03-01",
  };
  it("lowercases drugGeneric, keeps brand alias", () => {
    const r = parseMedicineForm(good);
    expect(r.ok).toBe(true);
    expect(r.item?.drugGeneric).toBe("metformin");
    expect(r.item?.brandAliases).toEqual(["Glycomet"]);
    expect(r.item?.times).toEqual(["morning"]);
  });
  it("DoseTime is ONLY morning|evening — anything else dropped", () => {
    const r = parseMedicineForm({ ...good, times: ["morning", "afternoon" as never] });
    expect(r.item?.times).toEqual(["morning"]);
  });
  it("requires a dose time, strength > 0, YYYY-MM-DD end date", () => {
    expect(parseMedicineForm({ ...good, times: [] }).ok).toBe(false);
    expect(parseMedicineForm({ ...good, strengthText: "0" }).ok).toBe(false);
    expect(parseMedicineForm({ ...good, courseEndDate: "March 2027" }).ok).toBe(false);
  });
  it("display line matches push copy style", () => {
    expect(medicineLine({ brandAliases: ["Glycomet"], drugGeneric: "metformin", strengthMg: 500, form: "tablet" })).toBe(
      "Glycomet 500 mg \u00B7 tablet",
    );
    expect(doseTimesLabel(["morning", "evening"])).toBe("morning & evening");
  });
  it("course activity is inclusive of the end date", () => {
    const now = new Date(2026, 11, 20);
    expect(courseActive("2026-12-20", now)).toBe(true);
    expect(courseActive("2026-12-19", now)).toBe(false);
    expect(courseDaysLeft("2026-12-24", now)).toBe(5); // 20..24 inclusive
  });
});

describe("base URL normalization", () => {
  it("adds https and strips trailing slashes", () => {
    expect(normalizeBaseUrl("nyra-brain.vercel.app")).toBe("https://nyra-brain.vercel.app");
    expect(normalizeBaseUrl("https://nyra-brain.vercel.app/")).toBe("https://nyra-brain.vercel.app");
    expect(normalizeBaseUrl("")).toBe("");
  });
});
