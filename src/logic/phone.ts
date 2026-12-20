/**
 * Phone number handling — E.164, default country +91 (India), country-code aware.
 * Pure logic — no React Native imports (unit-tested).
 *
 * The backend stores phone as E.164 string or null (null = fan-out simulated only).
 */

const DEFAULT_CC = "+91"; // India — Nyra's home region

export interface PhoneParts {
  countryCode: string; // e.g. "+91"
  national: string; // digits only, no leading zero
}

const CC_DIGITS: Record<string, number> = {
  "+1": 10, "+44": 10, "+61": 9, "+971": 9, "+880": 10, "+94": 10,
  "+92": 10, "+977": 10, "+65": 8, "+60": 9, "+66": 9, "+63": 10,
};

function digitsOnly(s: string): string {
  return s.replace(/[^\d]/g, "");
}

/** Split "+CC national" from raw user input; returns null when no plausible CC. */
export function splitCountryCode(raw: string): PhoneParts | null {
  const t = raw.trim();
  if (!t) return null;
  if (t.startsWith("+")) {
    for (const cc of Object.keys(CC_DIGITS).sort((a, b) => b.length - a.length).concat(["+91"])) {
      if (t.startsWith(cc)) {
        return { countryCode: cc, national: digitsOnly(t.slice(cc.length)) };
      }
    }
    return null;
  }
  return null;
}

/**
 * Normalize to E.164. Accepts:
 *  - already-E.164 "+919876543210"
 *  - local format "98765 43210" with defaultCc applied
 *  - "0"-prefixed trunk numbers ("098765 43210" → drop the 0 for India)
 */
export function toE164(raw: string, defaultCc: string = DEFAULT_CC): string | null {
  const t = raw.trim();
  if (!t) return null;
  if (t.startsWith("+")) {
    const nat = digitsOnly(t.slice(1));
    if (nat.length < 7 || nat.length > 15) return null;
    return `+${nat}`;
  }
  let nat = digitsOnly(t);
  if (defaultCc === "+91" && nat.length === 11 && nat.startsWith("0")) nat = nat.slice(1);
  if (nat.length < 7 || nat.length > 13) return null;
  return `${defaultCc}${nat}`;
}

/** Pretty display: "+91 98765 43210". */
export function prettyPhone(e164: string | null): string {
  if (!e164) return "";
  if (e164.startsWith("+91") && e164.length === 13) {
    const nat = e164.slice(3);
    return `+91 ${nat.slice(0, 5)} ${nat.slice(5)}`;
  }
  return e164;
}

/** The exact `tel:` URI the critical screens dial. */
export function telUri(e164: string | null): string | null {
  return e164 && /^\+\d{7,15}$/.test(e164) ? `tel:${e164}` : null;
}

export const DEFAULT_COUNTRY_CODE = DEFAULT_CC;
