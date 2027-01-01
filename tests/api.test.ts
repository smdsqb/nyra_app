/**
 * API surface tests — one case per brain route the app consumes: the path,
 * method and body must match the brain's handlers exactly. fetch is
 * stubbed; no network.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authApi, contactsApi, humanizeKey, memoryApi, pairApi, scheduleApi } from "../src/lib/api";
import { BRAIN_URL } from "../src/lib/brain";

function jsonResponse(status: number, body: unknown): Response {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as unknown as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function lastCall(): { url: string; method: string; headers: Record<string, string>; body?: string } {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return {
    url: url as string,
    method: (init.method as string) ?? "GET",
    headers: (init.headers as Record<string, string>) ?? {},
    body: typeof init.body === "string" ? init.body : undefined,
  };
}

describe("household auth routes", () => {
  it("register posts a name and returns code + token", async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { ok: true, household: {}, code: "123456", token: "t" }));
    await authApi.register("the home");
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/auth/register`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ name: "the home" });
  });

  it("login posts the six-digit code (plus device name when given)", async () => {
    await authApi.login("482913", "test phone");
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/auth/login`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({ code: "482913", deviceName: "test phone" });
    await authApi.login("482913");
    expect(JSON.parse(lastCall().body ?? "{}")).toEqual({ code: "482913" });
  });

  it("session verify sends the bearer", async () => {
    await authApi.session("tok-9");
    expect(lastCall()).toMatchObject({ url: `${BRAIN_URL}/api/auth/session`, method: "GET" });
    expect(lastCall().headers.Authorization).toBe("Bearer tok-9");
  });

  it("logout is an authorized POST", async () => {
    await authApi.logout("tok-9");
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/auth/logout`);
    expect(call.method).toBe("POST");
    expect(call.headers.Authorization).toBe("Bearer tok-9");
  });
});

describe("schedule routes", () => {
  it("add posts a well-formed item", async () => {
    await scheduleApi.add("t", {
      drugGeneric: "metformin",
      brandAliases: ["Glycomet"],
      strengthMg: 500,
      form: "tablet",
      times: ["morning"],
      courseEndDate: "2027-03-01",
    });
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/schedule`);
    expect(call.method).toBe("POST");
    expect(JSON.parse(call.body ?? "{}")).toMatchObject({ drugGeneric: "metformin", strengthMg: 500, courseEndDate: "2027-03-01" });
  });

  it("remove deletes with the documented ?id= query", async () => {
    await scheduleApi.remove("t", "med_1");
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/schedule?id=med_1`);
    expect(call.method).toBe("DELETE");
  });
});

describe("contacts routes", () => {
  it("add posts an ARRAY — the brain rejects a bare contact object", async () => {
    await contactsApi.add("t", { name: "a", relation: "daughter", phone: "+919876543210" });
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/contacts`);
    expect(JSON.parse(call.body ?? "{}")).toEqual([{ name: "a", relation: "daughter", phone: "+919876543210" }]);
  });

  it("replaceAll uses the documented replace flag", async () => {
    await contactsApi.replaceAll("t", [{ name: "a", relation: "son", phone: null }]);
    const call = lastCall();
    expect(JSON.parse(call.body ?? "{}")).toEqual({ replace: true, contacts: [{ name: "a", relation: "son", phone: null }] });
  });
});

describe("memory routes", () => {
  it("set posts key and value", async () => {
    await memoryApi.set("t", "tea time", "4pm");
    expect(JSON.parse(lastCall().body ?? "{}")).toEqual({ key: "tea time", value: "4pm" });
  });

  it("forget DELETEs with an encoded ?key= query and the bearer", async () => {
    await memoryApi.forget("t", "morning walk");
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/memory?key=morning%20walk`);
    expect(call.method).toBe("DELETE");
    expect(call.headers.Authorization).toBe("Bearer t");
  });
});

describe("pairing routes", () => {
  it("claim sends action claim with device details and push token", async () => {
    await pairApi.claim("t", { code: "482913", name: "test phone", platform: "android", pushToken: "fcm-1" });
    const call = lastCall();
    expect(call.url).toBe(`${BRAIN_URL}/api/pair`);
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      action: "claim",
      code: "482913",
      name: "test phone",
      platform: "android",
      pushToken: "fcm-1",
    });
  });

  it("remove posts action remove with the app id", async () => {
    await pairApi.remove("t", "app_1");
    expect(JSON.parse(lastCall().body ?? "{}")).toEqual({ action: "remove", id: "app_1" });
  });
});

describe("wording", () => {
  it("humanizeKey turns snake_case keys into plain words", () => {
    expect(humanizeKey("takes_tea_at_4")).toBe("Takes Tea At 4");
    expect(humanizeKey("morning_walk")).toBe("Morning Walk");
    expect(humanizeKey("__x__")).toBe("X");
  });
});
