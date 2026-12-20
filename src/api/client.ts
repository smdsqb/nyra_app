/**
 * NyraClient — thin, typed REST client for the deployed nyra-brain.
 * No invented endpoints: every path here exists in nyra-brain's app/api/*.
 *
 * Allowed:   /api/pair  /api/events  /api/schedule  /api/contacts
 *            /api/notify  /api/verification  /api/memory
 * Forbidden (glasses-side brain): /api/session /api/parse-label /api/directions
 *            /api/transit /api/stt /api/tts /api/agent /api/proactive
 */

import type {
  Contact,
  ContactsResponse,
  EventEntry,
  EventsResponse,
  MemoryResponse,
  NotifyInput,
  NotifyResponse,
  PairClaimResponse,
  PairListResponse,
  PairStartResponse,
  ScheduleResponse,
  ScheduleItem,
  VerificationResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

/** Browser context (react-native-web / Electron renderer). Hermes RN has no window. */
const IS_WEB = typeof window !== "undefined";

export class NyraClient {
  readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = normalizeBaseUrl(baseUrl);
  }

  get ok(): boolean {
    // Empty baseUrl = same-origin mode on web (a local proxy serves /api).
    return this.baseUrl.length > 0 || IS_WEB;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.ok) {
      throw new ApiError("No backend address set — open Settings and add the Nyra brain URL.", 0);
    }
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      });
    } catch {
      throw new ApiError("Can't reach Nyra's brain right now. Check the internet and try again.", 0);
    }
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      // Non-JSON response — surface the raw text briefly.
    }
    if (!res.ok) {
      const msg =
        json && typeof json === "object" && "error" in (json as Record<string, unknown>)
          ? String((json as Record<string, unknown>).error)
          : `Request failed (${res.status})`;
      throw new ApiError(msg, res.status);
    }
    return json as T;
  }

  // ---------- pairing ----------

  pairStart(): Promise<PairStartResponse> {
    return this.request("/api/pair", {
      method: "POST",
      body: JSON.stringify({ action: "start" }),
    });
  }

  pairClaim(input: {
    code: string;
    name: string;
    pushToken: string | null;
    platform: string;
  }): Promise<PairClaimResponse> {
    return this.request("/api/pair", {
      method: "POST",
      body: JSON.stringify({ action: "claim", ...input }),
    });
  }

  pairRemove(id: string): Promise<{ ok: boolean; pairedApps: [] }> {
    return this.request("/api/pair", {
      method: "POST",
      body: JSON.stringify({ action: "remove", id }),
    });
  }

  pairList(): Promise<PairListResponse> {
    return this.request("/api/pair");
  }

  // ---------- events (polling + alert feed + client evidence logging) ----------

  events(limit = 50): Promise<EventsResponse> {
    return this.request(`/api/events?limit=${limit}`);
  }

  /** Log app-side evidence (location shares etc.) to the same event log. */
  postEvent(input: {
    type: string;
    message: string;
    severity?: string;
    source?: string;
    data?: Record<string, unknown>;
  }): Promise<{ ok: boolean; event: EventEntry }> {
    return this.request("/api/events", {
      method: "POST",
      body: JSON.stringify({ source: "api", ...input }),
    });
  }

  // ---------- notify (test notifications, location shares, dose checks) ----------

  notify(input: NotifyInput): Promise<NotifyResponse> {
    return this.request("/api/notify", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  // ---------- schedule ----------

  schedule(): Promise<ScheduleResponse> {
    return this.request("/api/schedule");
  }

  addScheduleItem(item: Omit<ScheduleItem, "id">): Promise<ScheduleResponse> {
    return this.request("/api/schedule", {
      method: "POST",
      body: JSON.stringify(item),
    });
  }

  removeScheduleItem(id: string): Promise<ScheduleResponse> {
    return this.request(`/api/schedule?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  // ---------- contacts ----------

  contacts(): Promise<ContactsResponse> {
    return this.request("/api/contacts");
  }

  /** Save the full list; order of the array IS the SOS fan-out order. */
  replaceContacts(contacts: Array<Omit<Contact, "id"> & { id?: string }>): Promise<ContactsResponse> {
    return this.request("/api/contacts", {
      method: "POST",
      body: JSON.stringify({ replace: true, contacts }),
    });
  }

  // ---------- verification ----------

  verification(): Promise<VerificationResponse> {
    return this.request("/api/verification");
  }

  // ---------- memory ----------

  memory(): Promise<MemoryResponse> {
    return this.request("/api/memory");
  }

  addMemory(key: string, value: string): Promise<MemoryResponse> {
    return this.request("/api/memory", {
      method: "POST",
      body: JSON.stringify({ key, value }),
    });
  }

  /** Settings → "Test connection": cheapest possible ping. */
  async testConnection(): Promise<{ ok: true; ms: number }> {
    const t0 = Date.now();
    await this.request("/api/events?limit=1");
    return { ok: true, ms: Date.now() - t0 };
  }
}

export function makeClient(baseUrl: string): NyraClient {
  return new NyraClient(baseUrl);
}

export type { Contact } from "./types";
