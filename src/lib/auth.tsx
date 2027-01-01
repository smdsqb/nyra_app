/**
 * Household session context. Owns:
 *   - the bearer token lifecycle (expo-secure-store via lib/tokens.ts),
 *   - verification against GET /api/auth/session at launch,
 *   - register / login / logout.
 * The Stack.Protected guards in src/app/_layout.tsx read `status` from here.
 *
 * A network failure at launch is never treated as a sign-out: the app shows
 * a calm "cannot reach" state with a retry, and the stored token stays put.
 * Only a 401 (unknown or expired session) actually signs the device out.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { authApi } from "./api";
import { ApiError, NetworkError } from "./brain";
import { clearSession, readSessionToken, saveSession } from "./tokens";
import type { HouseholdPublic } from "./types";

export type AuthStatus = "loading" | "signedOut" | "offline" | "signedIn";

interface AuthState {
  status: AuthStatus;
  household: HouseholdPublic | null;
  token: string | null;
  retryVerify: () => void;
  signIn: (token: string, household: HouseholdPublic) => Promise<void>;
  register: (name: string | undefined) => Promise<{ code: string }>;
  login: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Key under AsyncStorage where the registration hand-off lives for a
 * moment (the shown-once code), so login and register screens can pass it
 * without ever touching secure store with non-token data. */
const REGISTER_CODE_KEY = "nyra.register.code.once";

export async function stashRegisterCode(code: string): Promise<void> {
  await AsyncStorage.setItem(REGISTER_CODE_KEY, code).catch(() => undefined);
}

export async function takeRegisterCode(): Promise<string | null> {
  const code = await AsyncStorage.getItem(REGISTER_CODE_KEY).catch(() => null);
  if (code) await AsyncStorage.removeItem(REGISTER_CODE_KEY).catch(() => undefined);
  return code;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [household, setHousehold] = useState<HouseholdPublic | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [verifyTick, setVerifyTick] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    setStatus("loading");
    (async () => {
      const stored = await readSessionToken();
      if (!stored) {
        if (mounted.current) setStatus("signedOut");
        return;
      }
      try {
        const res = await authApi.session(stored);
        if (!mounted.current) return;
        setToken(stored);
        setHousehold(res.household);
        setStatus("signedIn");
      } catch (err) {
        if (!mounted.current) return;
        if (err instanceof ApiError && err.status === 401) {
          // The session really is gone — sign out quietly.
          await clearSession();
          setToken(null);
          setHousehold(null);
          setStatus("signedOut");
        } else {
          // Network trouble: keep the token, show the calm offline screen.
          setStatus("offline");
        }
      }
    })();
    return () => {
      mounted.current = false;
    };
  }, [verifyTick]);

  const retryVerify = useCallback(() => setVerifyTick((t) => t + 1), []);

  const signIn = useCallback(async (nextToken: string, nextHousehold: HouseholdPublic) => {
    await saveSession(nextToken, nextHousehold.name);
    setToken(nextToken);
    setHousehold(nextHousehold);
    setStatus("signedIn");
  }, []);

  const register = useCallback(
    async (name: string | undefined) => {
      const res = await authApi.register(name);
      await signIn(res.token, res.household);
      return { code: res.code };
    },
    [signIn],
  );

  const login = useCallback(
    async (code: string) => {
      const res = await authApi.login(code);
      await signIn(res.token, res.household);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    if (token) {
      try {
        await authApi.logout(token);
      } catch (err) {
        // 401 (already expired) is fine; network hiccups must not trap the
        // user inside the app.
        if (err instanceof ApiError && err.status !== 401) throw err;
        if (err instanceof NetworkError) throw err;
      }
    }
    await clearSession();
    setToken(null);
    setHousehold(null);
    setStatus("signedOut");
  }, [token]);

  const value = useMemo<AuthState>(
    () => ({ status, household, token, retryVerify, signIn, register, login, signOut }),
    [status, household, token, retryVerify, signIn, register, login, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
