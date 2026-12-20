/**
 * Types mirroring nyra-brain's REST contract (lib/types.ts).
 * Source of truth: https://github.com/smdsqb/nyra-brain — DO NOT invent shapes.
 */

export type Severity = "info" | "warning" | "critical";

export type DoseTime = "morning" | "evening";

export interface ScheduleItem {
  id: string;
  /** Generic (chemical) name, lowercase-normalized, e.g. "metformin". */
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

export interface Contact {
  id: string;
  name: string;
  relation: string;
  /** E.164 or null when no number is on file. */
  phone: string | null;
  telegramChatId?: string | null;
}

export interface PairedApp {
  id: string;
  /** Human label, e.g. "Maya's phone". */
  name: string;
  pairedAt: string;
  /** FCM / web-push registration token; null until the app registers it. */
  pushToken: string | null;
  platform: string;
}

export interface PairingChallenge {
  /** Six-digit code Nyra speaks aloud. */
  code: string;
  pairingId: string;
  createdAt: string;
  expiresAt: string;
  claimed: boolean;
}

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
  /** Which subsystem produced this entry. */
  source:
    | "tool"
    | "api"
    | "system"
    | "transcript"
    | "language"
    | "verification"
    | "sos"
    | "twilio"
    | "maps"
    | "transit"
    | "push"
    | "pair"
    | "vision"
    | string;
  type: string;
  message: string;
  severity: Severity;
  data?: Record<string, unknown>;
}

export interface AlertCard {
  id: string;
  ts: string;
  type: NotificationType | string;
  title: string;
  body: string;
  severity: Severity;
  simulated: boolean;
  fanout?: FanoutResult[];
}

export interface FanoutResult {
  contact: string;
  channel: "sms" | "voice";
  simulated: boolean;
  ok: boolean;
  detail: string;
}

/** VerificationSession (lib/verification.ts). */
export interface VerificationSession {
  state: string;
  retriesLeft: number;
  startedAt: string;
  doseWindow: DoseTime | null;
  lastMatchedItem: ScheduleItem | null;
  lastDecision: string | null;
  lastError: string | null;
}

// ---------- route response shapes ----------

export interface EventsResponse {
  events: EventEntry[];
  alerts: AlertCard[];
  memory: Record<string, unknown>;
  doseTakenKeys: string[];
  verification: VerificationSession;
}

export interface PairStartResponse {
  challenge: PairingChallenge;
  spoken: string;
}

export interface PairClaimResponse {
  ok: true;
  app: PairedApp;
  spoken: string;
  pairedApps: PairedApp[];
}

export interface PairListResponse {
  pairedApps: PairedApp[];
  openChallenges: PairingChallenge[];
}

export interface NotifyResponse {
  ok: true;
  alert: AlertCard;
  events: EventEntry[];
}

export interface NotifyInput {
  type: NotificationType;
  message: string;
  title?: string;
  severity?: Severity;
  fanout?: boolean;
  voice?: boolean;
  fanoutContactId?: string;
  data?: Record<string, unknown>;
}

export interface ScheduleResponse {
  schedule: ScheduleItem[];
}

export interface ContactsResponse {
  contacts: Contact[];
}

export interface MemoryResponse {
  memory: Record<string, unknown>;
}

export interface VerificationResponse {
  session: VerificationSession;
  effects?: unknown[];
}
