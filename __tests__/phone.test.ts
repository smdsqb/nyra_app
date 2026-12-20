import { describe, expect, it } from "vitest";
import { prettyPhone, telUri, toE164 } from "../src/logic/phone";

describe("E.164 phone parsing (India default +91)", () => {
  it("accepts already-E.164", () => {
    expect(toE164("+919876543210")).toBe("+919876543210");
    expect(toE164("+14155551234")).toBe("+14155551234");
  });
  it("assumes +91 for 10-digit local numbers", () => {
    expect(toE164("98765 43210")).toBe("+919876543210");
    expect(toE164("09876543210")).toBe("+919876543210"); // trunk zero dropped
  });
  it("rejects nonsense", () => {
    expect(toE164("call me")).toBeNull();
    expect(toE164("123")).toBeNull();
    expect(toE164("")).toBeNull();
  });
  it("empty stays null (honest 'no number yet')", () => {
    expect(toE164("   ")).toBeNull();
  });
  it("formats for display", () => {
    expect(prettyPhone("+919876543210")).toBe("+91 98765 43210");
    expect(prettyPhone("+14155551234")).toBe("+14155551234");
    expect(prettyPhone(null)).toBe("");
  });
  it("tel: URIs only for valid E.164", () => {
    expect(telUri("+919876543210")).toBe("tel:+919876543210");
    expect(telUri("9876543210")).toBeNull();
    expect(telUri(null)).toBeNull();
  });
});
