/**
 * App-level state: backend URL, role (owner/companion), pairing, prefs.
 * Single source of truth, persisted in secure storage; screens use useApp().
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_API_BASE_URL } from "../api/clientConfig";
import type { PairedApp } from "../api/types";
import { storage, type OwnerLink, type Prefs, type Role, type SharedContact, type WifiAllowance } from "./secure";

type PairedAppLike = PairedApp;

interface AppState {
  ready: boolean;
  baseUrl: string;
  role: Role | null;
  onboardingDone: boolean;
  pairedApp: PairedAppLike | null;
  ownerLink: OwnerLink | null;
  prefs: Prefs;
  setBaseUrl: (url: string) => Promise<void>;
  setRole: (role: Role, keepRoleState?: boolean) => Promise<void>;
  setOnboardingDone: () => Promise<void>;
  setPairedApp: (app: PairedAppLike | null) => Promise<void>;
  setOwnerLink: (link: OwnerLink | null) => Promise<void>;
  setPrefs: (p: Prefs) => Promise<void>;
  getSharedContacts: () => Promise<SharedContact[] | null>;
  setSharedContacts: (c: SharedContact[]) => Promise<void>;
  getWifi: () => Promise<WifiAllowance | null>;
  setWifi: (w: WifiAllowance | null) => Promise<void>;
  signOutPairing: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [baseUrl, setBaseUrlState] = useState<string>(DEFAULT_API_BASE_URL);
  const [role, setRoleState] = useState<Role | null>(null);
  const [onboardingDone, setOnboardingDoneState] = useState(false);
  const [pairedApp, setPairedAppState] = useState<PairedAppLike | null>(null);
  const [ownerLink, setOwnerLinkState] = useState<OwnerLink | null>(null);
  const [prefs, setPrefsState] = useState<Prefs>({ quietHoursEnabled: false, quietFrom: "22:00", quietTo: "07:00", localNotifications: true });

  useEffect(() => {
    (async () => {
      const [url, r, done, pa, ol, pr] = await Promise.all([
        storage.getBaseUrl(),
        storage.getRole(),
        storage.getOnboardingDone(),
        storage.getPairedApp(),
        storage.getOwnerLink(),
        storage.getPrefs(),
      ]);
      if (url) setBaseUrlState(url);
      setRoleState(r);
      setOnboardingDoneState(done);
      setPairedAppState(pa);
      setOwnerLinkState(ol);
      setPrefsState(pr);
      setReady(true);
    })();
  }, []);

  const setBaseUrl = useCallback(async (url: string) => {
    setBaseUrlState(url);
    await storage.setBaseUrl(url);
  }, []);

  const setRole = useCallback(async (r: Role, keepRoleState = false) => {
    if (!keepRoleState) await storage.resetRoleSpecific();
    setRoleState(r);
    await storage.setRole(r);
  }, []);

  const setOnboardingDone = useCallback(async () => {
    setOnboardingDoneState(true);
    await storage.setOnboardingDone();
  }, []);

  const setPairedApp = useCallback(async (app: PairedAppLike | null) => {
    setPairedAppState(app);
    await storage.setPairedApp(app);
  }, []);

  const setOwnerLink = useCallback(async (link: OwnerLink | null) => {
    setOwnerLinkState(link);
    await storage.setOwnerLink(link);
  }, []);

  const setPrefs = useCallback(async (p: Prefs) => {
    setPrefsState(p);
    await storage.setPrefs(p);
  }, []);

  const signOutPairing = useCallback(async () => {
    await storage.resetRoleSpecific();
    setPairedAppState(null);
    setOwnerLinkState(null);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      ready,
      baseUrl,
      role,
      onboardingDone,
      pairedApp,
      ownerLink,
      prefs,
      setBaseUrl,
      setRole,
      setOnboardingDone,
      setPairedApp,
      setOwnerLink,
      setPrefs,
      getSharedContacts: storage.getSharedContacts,
      setSharedContacts: storage.setSharedContacts,
      getWifi: storage.getWifiAllowance,
      setWifi: storage.setWifiAllowance,
      signOutPairing,
    }),
    [ready, baseUrl, role, onboardingDone, pairedApp, ownerLink, prefs, setBaseUrl, setRole, setOnboardingDone, setPairedApp, setOwnerLink, setPrefs, signOutPairing],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}
