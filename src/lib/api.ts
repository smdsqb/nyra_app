/**
 * Typed client for every nyra-brain route this app consumes.
 * One function per route, shaped exactly like the brain's app/api handlers.
 */

import { brainFetch } from "./brain";
import type {
  AuthSuccessResponse,
  ContactsMutationResponse,
  ContactsResponse,
  DoseTime,
  EventsResponse,
  LogoutResponse,
  MemoryMap,
  MemoryResponse,
  PairClaimResponse,
  PairRemoveResponse,
  PairResponse,
  PairStartResponse,
  RegisterResponse,
  ScheduleItem,
  ScheduleMutationResponse,
  ScheduleResponse,
  SessionVerifyResponse,
} from "./types";

export interface ScheduleItemInput {
  drugGeneric: string;
  brandAliases?: string[];
  strengthMg: number;
  form?: string;
  times: DoseTime[];
  /** YYYY-MM-DD — required by the brain. */
  courseEndDate: string;
}

export interface ContactInput {
  name: string;
  relation?: string;
  phone?: string | null;
}

// ---------- household auth ----------

export const authApi = {
  register: (name?: string) =>
    brainFetch<RegisterResponse>("/api/auth/register", {
      method: "POST",
      body: name ? { name } : {},
    }),
  login: (code: string, deviceName?: string) =>
    brainFetch<AuthSuccessResponse>("/api/auth/login", {
      method: "POST",
      body: deviceName ? { code, deviceName } : { code },
    }),
  session: (token: string) =>
    brainFetch<SessionVerifyResponse>("/api/auth/session", { token }),
  logout: (token: string) =>
    brainFetch<LogoutResponse>("/api/auth/logout", { method: "POST", token }),
};

// ---------- schedule ----------

export const scheduleApi = {
  list: (token: string) => brainFetch<ScheduleResponse>("/api/schedule", { token }),
  add: (token: string, item: ScheduleItemInput) =>
    brainFetch<ScheduleMutationResponse>("/api/schedule", {
      method: "POST",
      body: item,
      token,
    }),
  remove: (token: string, id: string) =>
    brainFetch<ScheduleMutationResponse>(`/api/schedule?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      token,
    }),
};

// ---------- contacts ----------

export const contactsApi = {
  list: (token: string) => brainFetch<ContactsResponse>("/api/contacts", { token }),
  /** The brain's handler validates an ARRAY of contacts (a bare object is
   * rejected with 400), so a single add is an array of one. */
  add: (token: string, contact: ContactInput) =>
    brainFetch<ContactsMutationResponse>("/api/contacts", {
      method: "POST",
      body: [contact],
      token,
    }),
  /** Rewrites the whole list (documented replace flag). Edit + delete compose
   * through this — the brain has no per-contact DELETE. */
  replaceAll: (token: string, contacts: ContactInput[]) =>
    brainFetch<ContactsMutationResponse>("/api/contacts", {
      method: "POST",
      body: { replace: true, contacts },
      token,
    }),
};

// ---------- memory ----------

export const memoryApi = {
  get: (token: string) => brainFetch<MemoryResponse>("/api/memory", { token }),
  set: (token: string, key: string, value: string) =>
    brainFetch<MemoryResponse>("/api/memory", { method: "POST", body: { key, value }, token }),
  /** The trust-product forget endpoint (DELETE ?key=). */
  forget: (token: string, key: string) =>
    brainFetch<MemoryResponse>(`/api/memory?key=${encodeURIComponent(key)}`, {
      method: "DELETE",
      token,
    }),
};

// ---------- events / alerts ----------

export const eventsApi = {
  recent: (token: string, limit = 60) =>
    brainFetch<EventsResponse>(`/api/events?limit=${limit}`, { token }),
};

// ---------- pairing ----------

export const pairApi = {
  list: (token: string) => brainFetch<PairResponse>("/api/pair", { token }),
  /** Usually the GLASSES call this and Nyra speaks the code; the app can
   * start a challenge too (honest test-mode pairing). */
  start: (token: string) =>
    brainFetch<PairStartResponse>("/api/pair", { method: "POST", body: { action: "start" }, token }),
  claim: (
    token: string,
    input: { code: string; name?: string; pushToken?: string; platform?: string },
  ) =>
    brainFetch<PairClaimResponse>("/api/pair", {
      method: "POST",
      body: { action: "claim", ...input },
      token,
    }),
  remove: (token: string, id: string) =>
    brainFetch<PairRemoveResponse>("/api/pair", {
      method: "POST",
      body: { action: "remove", id },
      token,
    }),
};

// ---------- pure helpers shared with tests ----------

/** Human label for a memory key ("takes_tea_at_4" -> "Takes tea at 4"). */
export function humanizeKey(key: string): string {
  return key
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .trim();
}
