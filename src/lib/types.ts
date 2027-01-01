/**
 * Types mirrored from nyra-brain (lib/types.ts + route responses).
 * These ARE the contract — shapes here must match the brain exactly;
 * nothing is invented beyond what a route returns.
 */

// ---------- Schedule / medication ----------

export type DoseTime = "morning" | "evening";

export interface ScheduleItem {
  id: string;
  /** Generic (chemical) name, lowercase-normalized at input, e.g. "metformin". */
  drugGeneric: string;
  /** Brand aliases, e.g. ["Glycomet", "Glucophage"]. */
  brandAliases: string[];
  strengthMg: number;
  /** tablet / capsule / syrup ... */
  form: string;
  times: DoseTime[];
  /** ISO date (YYYY-MM-DD). After this date the course is over. */
  courseEndDate: string;
}

export interface ScheduleResponse {
  schedule: ScheduleItem[];
}

export interface ScheduleMutationResponse {
  ok: boolean;
  schedule: ScheduleItem[];
  added?: ScheduleItem[];
  errors?: string[];
}

// ---------- Contacts ----------

export interface Contact {
  id: string;
  name: string;
  relation: string;
  /** E.164 or null when no number is on file. */
  phone: string | null;
  telegramChatId?: string | null;
}

export interface ContactsResponse {
  contacts: Contact[];
}

export interface ContactsMutationResponse {
  ok?: boolean;
  contacts: Contact[];
  added?: Contact[];
  errors?: string[];
}

// ---------- Memory ----------

/** Memory is a plain key -> value record (50 keys max, brain-enforced). */
export type MemoryMap = Record<string, string>;

export interface MemoryResponse {
  memory: MemoryMap;
}

// ---------- Events / alerts ----------

export type Severity = "info" | "warning" | "critical";

export type NotificationType =
  | "dose_taken"
  | "dose_skipped"
  | "medication_warning"
  | "fall_alert"
  | "fall_cancelled"
  | "low_battery"
  | "leave_area"
  | "call_placed"
  | "dose_check_started"
  | "verification_aborted"
  | "info";

export interface EventEntry {
  id: string;
  ts: string;
  source: string;
  type: string;
  message: string;
  severity: Severity;
  data?: Record<string, unknown>;
}

export interface AlertCard {
  id: string;
  ts: string;
  type: NotificationType;
  title: string;
  body: string;
  severity: Severity;
  simulated: boolean;
  fanout?: { contact: string; channel: string; simulated: boolean; ok: boolean; detail: string }[];
}

export interface EventsResponse {
  events: EventEntry[];
  alerts: AlertCard[];
  memory: MemoryMap;
  doseTakenKeys: string[];
  verification: {
    state: string;
    retriesLeft: number;
    startedAt: string;
    doseWindow: DoseTime;
    lastMatchedItem: ScheduleItem | null;
    lastDecision: string | null;
    lastError: string | null;
  };
}

// ---------- Pairing ----------

export interface PairedApp {
  id: string;
  name: string;
  pairedAt: string;
  pushToken: string | null;
  platform: string;
  role: "owner" | "companion";
}

export interface PairingChallenge {
  code: string;
  pairingId: string;
  createdAt: string;
  expiresAt: string;
  claimed: boolean;
}

export interface PairResponse {
  pairedApps: PairedApp[];
  openChallenges: PairingChallenge[];
}

export interface PairStartResponse {
  challenge: PairingChallenge;
  spoken: string;
}

export interface PairClaimResponse {
  ok: boolean;
  app: PairedApp;
  spoken: string;
  pairedApps: PairedApp[];
}

export interface PairRemoveResponse {
  ok: boolean;
  pairedApps: PairedApp[];
}

// ---------- Household auth (added to the brain for this app) ----------

export interface HouseholdPublic {
  id: string;
  name: string;
  createdAt: string;
}

export interface AuthSuccessResponse {
  ok: true;
  household: HouseholdPublic;
  token: string;
}

export interface RegisterResponse extends AuthSuccessResponse {
  code: string;
}

export interface SessionVerifyResponse {
  ok: true;
  household: HouseholdPublic;
  session: {
    createdAt: string;
    expiresAt: string;
    deviceName: string | null;
  };
}

export interface LogoutResponse {
  ok: true;
  revoked: true;
}

// ---------- Errors ----------

/** Every brain error body is { error: string } — surfaced verbatim. */
export interface BrainErrorBody {
  error: string;
}
