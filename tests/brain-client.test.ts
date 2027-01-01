/**
 * Brain client tests: URL resolution, bearer propagation, verbatim error
 * surfacing, and the calm network-failure path. fetch is stubbed; no
 * network here.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, BRAIN_URL, NetworkError, brainFetch, clockOf, relativeTime, resolveBrainUrl } from "../src/lib/brain";

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe("resolveBrainUrl", () => {
  it("defaults to the production deployment", () => {
    expect(resolveBrainUrl(undefined)).toBe("https://nyra-brain.vercel.app");
  });

  it("trims trailing slashes and whitespace", () => {
    expect(resolveBrainUrl("  https://brain.local/  ")).toBe("https://brain.local");
    expect(resolveBrainUrl("https://brain.local///")).toBe("https://brain.local");
  });

  it("BRAIN_URL honors the env var at module load", () => {
    expect(BRAIN_URL.startsWith("http")).toBe(true);
  });
});

describe("brainFetch", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubResponse(status: number, body: unknown): ReturnType<typeof vi.fn> {
    const mock = vi.fn().mockResolvedValue(jsonResponse(status, body));
    vi.stubGlobal("fetch", mock);
    return mock;
  }

  it("sends the bearer token when there is one", async () => {
    const fetchMock = stubResponse(200, { schedule: [] });
    await brainFetch("/api/schedule", { token: "tok-1" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BRAIN_URL}/api/schedule`);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-1");
  });

  it("omits the header when signed out", async () => {
    const fetchMock = stubResponse(200, { schedule: [] });
    await brainFetch("/api/schedule");
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it("POSTs JSON bodies with the right content type", async () => {
    const fetchMock = stubResponse(200, { ok: true });
    await brainFetch("/api/memory", { method: "POST", body: { key: "tea", value: "4pm" } });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(init.body).toBe(JSON.stringify({ key: "tea", value: "4pm" }));
  });

  it("surfaces the brain's error strings verbatim with the status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(400, { error: "the code is six digits" })));
    const err = await brainFetch("/api/auth/login", { method: "POST", body: { code: "12" } }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(400);
    expect((err as ApiError).message).toBe("the code is six digits");
  });

  it("answers non-JSON bodies with an honest generic message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        text: async () => "<html>Bad Gateway</html>",
      }),
    );
    const err = await brainFetch("/api/schedule").catch((e) => e);
    expect((err as ApiError).message).toBe("Nyra answered with 502");
  });

  it("maps network failure to a calm NetworkError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));
    const err = await brainFetch("/api/schedule").catch((e) => e);
    expect(err).toBeInstanceOf(NetworkError);
    expect((err as NetworkError).message).toBe("Cannot reach Nyra right now");
  });

  it("times out so the UI never hangs on a cold serverless start", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const pending = brainFetch("/api/schedule", { timeoutMs: 20 });
    vi.advanceTimersByTime(30);
    const err = await pending.catch((e) => e);
    expect(err).toBeInstanceOf(NetworkError);
    vi.useRealTimers();
  });
});

describe("wording helpers", () => {
  it("relativeTime stays calm and human", () => {
    const now = new Date("2027-01-01T10:00:00");
    expect(relativeTime(new Date(now.getTime() - 10_000).toISOString(), now)).toBe("just now");
    expect(relativeTime(new Date(now.getTime() - 5 * 60_000).toISOString(), now)).toBe("5 minutes ago");
    expect(relativeTime(new Date(now.getTime() - 3 * 3600_000).toISOString(), now)).toBe("3 hours ago");
    expect(relativeTime(null, now)).toBe("");
  });

  it("clockOf renders local 24h time", () => {
    expect(clockOf("2027-01-01T08:05:00")).toBe("08:05");
    expect(clockOf("not-a-date")).toBe("");
  });
});
