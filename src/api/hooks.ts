/**
 * React Query hooks over NyraClient.
 *
 * Polling is the guaranteed delivery path: every 20 s while the app is in
 * the foreground, plus a refresh on every foregrounding / screen focus.
 * Zero Firebase configuration is needed for the whole app to work.
 */

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { AppState as RNAppState, Platform } from "react-native";
import { NyraClient } from "./client";

/** Browser context (react-native-web / Electron renderer). Hermes RN has no window. */
const IS_WEB = typeof window !== "undefined";
/** Empty baseUrl is valid on web: same-origin proxy mode (see scripts/preview-server.mjs). */
export function clientUsable(baseUrl: string): boolean {
  return baseUrl.length > 0 || IS_WEB;
}
import type {
  AlertCard,
  Contact,
  EventEntry,
  EventsResponse,
  NotifyInput,
  NotifyResponse,
  ScheduleItem,
  ScheduleResponse,
} from "./types";

export function makeClient(baseUrl: string): NyraClient {
  return new NyraClient(baseUrl);
}

/** Stable "now" tick every 20 s so focus-polling re-arms. */
let appStateSubscribed = false;
const listeners = new Set<() => void>();
function subscribeAppState(cb: () => void): () => void {
  listeners.add(cb);
  if (!appStateSubscribed && Platform.OS !== "web") {
    appStateSubscribed = true;
    RNAppState.addEventListener("change", (state) => {
      if (state === "active") listeners.forEach((l) => l());
    });
  }
  return () => listeners.delete(cb);
}

export function useEvents(baseUrl: string, opts: { limit?: number; pollMs?: number; enabled?: boolean } = {}) {
  const { limit = 50, pollMs = 20000, enabled = true } = opts;
  return useQuery<EventsResponse>({
    queryKey: ["events", baseUrl, limit],
    queryFn: async () => {
      const c = makeClient(baseUrl);
      return c.events(limit);
    },
    enabled: enabled && clientUsable(baseUrl),
    refetchInterval: pollMs,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: "always",
    staleTime: 0,
    gcTime: 0,
  });
}

export function useSchedule(baseUrl: string) {
  return useQuery<ScheduleResponse>({
    queryKey: ["schedule", baseUrl],
    queryFn: () => makeClient(baseUrl).schedule(),
    enabled: clientUsable(baseUrl),
    refetchInterval: 60000,
  });
}

export function useContacts(baseUrl: string) {
  return useQuery<{ contacts: Contact[] }>({
    queryKey: ["contacts", baseUrl],
    queryFn: () => makeClient(baseUrl).contacts(),
    enabled: clientUsable(baseUrl),
  });
}

export function useVerification(baseUrl: string) {
  return useQuery({
    queryKey: ["verification", baseUrl],
    queryFn: () => makeClient(baseUrl).verification(),
    enabled: clientUsable(baseUrl),
    refetchInterval: 15000,
  });
}

export function useMemory(baseUrl: string) {
  return useQuery({
    queryKey: ["memory", baseUrl],
    queryFn: () => makeClient(baseUrl).memory(),
    enabled: clientUsable(baseUrl),
  });
}

export function usePairedApps(baseUrl: string) {
  return useQuery({
    queryKey: ["pairList", baseUrl],
    queryFn: () => makeClient(baseUrl).pairList(),
    enabled: clientUsable(baseUrl),
    refetchInterval: 30000,
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

// ---------- mutations ----------

export function useAddMedicine(baseUrl: string): UseMutationResult<ScheduleResponse, Error, Omit<ScheduleItem, "id">> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (item) => makeClient(baseUrl).addScheduleItem(item),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedule", baseUrl] }),
  });
}

export function useRemoveMedicine(baseUrl: string): UseMutationResult<ScheduleResponse, Error, string> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => makeClient(baseUrl).removeScheduleItem(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["schedule", baseUrl] }),
  });
}

/** Optimistic contact reorder — the UI never blocks; server list is reconciled after. */
export function useSaveContacts(baseUrl: string): UseMutationResult<{ contacts: Contact[] }, Error, Contact[]> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (contacts) => makeClient(baseUrl).replaceContacts(contacts),
    onMutate: async (contacts) => {
      qc.setQueryData(["contacts", baseUrl], { contacts });
      return { prev: qc.getQueryData(["contacts", baseUrl]) };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["contacts", baseUrl], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["contacts", baseUrl] }),
  });
}

export function useNotify(baseUrl: string): UseMutationResult<NotifyResponse, Error, NotifyInput> {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => makeClient(baseUrl).notify(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events", baseUrl] }),
  });
}

export function useAddMemory(baseUrl: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { key: string; value: string }) => makeClient(baseUrl).addMemory(input.key, input.value),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["memory", baseUrl] }),
  });
}

/** Post app-side evidence (location shares, link events) to the same event log. */
export function usePostEvent(baseUrl: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { type: string; message: string; severity?: string; data?: Record<string, unknown> }) =>
      makeClient(baseUrl).postEvent(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events", baseUrl] }),
  });
}

// ---------- selection helpers ----------

export function newestFirst(events: EventEntry[] | undefined): EventEntry[] {
  return [...(events ?? [])].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
}

export function alertCards(events: EventsResponse | undefined): AlertCard[] {
  return [...(events?.alerts ?? [])].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
}
