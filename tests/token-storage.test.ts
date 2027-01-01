/**
 * Token storage tests — the HARD RULE: session tokens live in
 * expo-secure-store and nowhere else. expo-secure-store is mocked; the test
 * asserts every read/write/clear goes through it with the right keys.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const secureStore = vi.hoisted(() => ({
  setItemAsync: vi.fn<(key: string, value: string) => Promise<void>>(),
  getItemAsync: vi.fn<(key: string) => Promise<string | null>>(),
  deleteItemAsync: vi.fn<(key: string) => Promise<void>>(),
}));

vi.mock("expo-secure-store", () => secureStore);

import { clearSession, readSessionToken, saveSession } from "../src/lib/tokens";

beforeEach(() => {
  secureStore.setItemAsync.mockResolvedValue(undefined);
  secureStore.getItemAsync.mockResolvedValue(null);
  secureStore.deleteItemAsync.mockResolvedValue(undefined);
  secureStore.setItemAsync.mockClear();
  secureStore.getItemAsync.mockClear();
  secureStore.deleteItemAsync.mockClear();
});

describe("token storage", () => {
  it("saves the token and household name through SecureStore only", async () => {
    await saveSession("tok-1", "the home");
    expect(secureStore.setItemAsync).toHaveBeenCalledWith("nyra.household.token", "tok-1");
    expect(secureStore.setItemAsync).toHaveBeenCalledWith("nyra.household.name", "the home");
    expect(secureStore.setItemAsync).toHaveBeenCalledTimes(2);
  });

  it("reads the token from SecureStore", async () => {
    secureStore.getItemAsync.mockResolvedValue("tok-2");
    await expect(readSessionToken()).resolves.toBe("tok-2");
    expect(secureStore.getItemAsync).toHaveBeenCalledWith("nyra.household.token");
  });

  it("clears both keys on sign out", async () => {
    await clearSession();
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith("nyra.household.token");
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith("nyra.household.name");
  });

  it("degrades to signed-out when SecureStore is unavailable (web)", async () => {
    secureStore.getItemAsync.mockRejectedValue(new Error("SecureStore unavailable"));
    await expect(readSessionToken()).resolves.toBeNull();
  });

  it("never imports AsyncStorage", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync(new URL("../src/lib/tokens.ts", import.meta.url), "utf8");
    expect(/import\s+.*AsyncStorage/.test(source)).toBe(false);
    expect(/require\(.*AsyncStorage/.test(source)).toBe(false);
    expect(source.includes("expo-secure-store")).toBe(true);
  });
});
