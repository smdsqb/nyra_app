/**
 * The typed HTTP boundary to nyra-brain. Every request mirrors a real route
 * in the brain's app/api directory — nothing is invented here.
 *
 * Base URL: EXPO_PUBLIC_BRAIN_URL (baked at build time), defaulting to the
 * production deployment https://nyra-brain.vercel.app.
 */

import type { BrainErrorBody } from "./types";

export const DEFAULT_BRAIN_URL = "https://nyra-brain.vercel.app";

export function resolveBrainUrl(raw?: string): string {
  const value = raw?.trim();
  if (!value) return DEFAULT_BRAIN_URL;
  // Tolerate copy/paste mistakes: no trailing slash, keep scheme as given.
  return value.replace(/\/+$/, "");
}

export const BRAIN_URL = resolveBrainUrl(process.env.EXPO_PUBLIC_BRAIN_URL);

/** The brain's own words, plus the HTTP status, surfaced to the UI verbatim. */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export class NetworkError extends Error {
  constructor(message = "Cannot reach Nyra right now") {
    super(message);
    this.name = "NetworkError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "DELETE";
  body?: unknown;
  token?: string | null;
  /** Abort timeout in ms (serverless cold starts can be slow). */
  timeoutMs?: number;
}

function authHeaders(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function brainFetch<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, token, timeoutMs = 20_000 } = opts;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${BRAIN_URL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...authHeaders(token),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text().catch(() => "");
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null; // non-JSON (proxy pages, HTML 404s) — handled below
    }
  }

  if (!res.ok) {
    const message =
      parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as BrainErrorBody).error)
        : `Nyra answered with ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return parsed as T;
}

/** Relative-time wording, calm and honest. */
export function relativeTime(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const diff = Math.round((now.getTime() - t) / 1000);
  if (diff < 45) return "just now";
  if (diff < 90) return "a minute ago";
  if (diff < 45 * 60) return `${Math.round(diff / 60)} minutes ago`;
  if (diff < 90 * 60) return "an hour ago";
  if (diff < 24 * 3600) return `${Math.round(diff / 3600)} hours ago`;
  const days = Math.round(diff / (24 * 3600));
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** "14:05" in the device's locale-free 24h form. */
export function clockOf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
