/**
 * Pairing-code validation. Pure logic (unit-tested).
 *
 * Backend truth (lib/pairing.ts):
 *  - exactly six digits ("the code is six digits")
 *  - 10-minute TTL, single claim
 *  - max 8 paired apps
 */

export const CODE_LENGTH = 6;
export const CHALLENGE_TTL_MS = 10 * 60 * 1000;

export function isSixDigits(s: string): boolean {
  return /^\d{6}$/.test(s);
}

export function normalizeCode(s: string): string {
  return s.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

/** 0..1 progress of a challenge's 10-minute life. */
export function challengeProgress(expiresAt: string, now: number = Date.now()): number {
  const exp = Date.parse(expiresAt);
  if (Number.isNaN(exp)) return 1;
  const left = exp - now;
  return Math.max(0, Math.min(1, left / CHALLENGE_TTL_MS));
}

export function challengeExpired(expiresAt: string, now: number = Date.now()): boolean {
  const exp = Date.parse(expiresAt);
  if (Number.isNaN(exp)) return true;
  return exp - now <= 0;
}

export function challengeMinutesLeft(expiresAt: string, now: number = Date.now()): number {
  const exp = Date.parse(expiresAt);
  if (Number.isNaN(exp)) return 0;
  return Math.max(0, Math.ceil((exp - now) / 60000));
}

/** Find a 6-digit code inside clipboard text ("Your Nyra code is 482913"). */
export function extractCodeFromText(text: string): string | null {
  const m = text.match(/\d{6}/);
  return m ? m[0] : null;
}

export const MAX_PAIRED_APPS = 8;
