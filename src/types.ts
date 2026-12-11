import type { PROVIDER_ROLES } from "../shared/protocol.js";

export type ProviderRole = (typeof PROVIDER_ROLES)[number];

export interface Medication {
  id: string;
  name: string;
  dose: string;
  /** 24-hour "HH:MM" times of day. */
  times: string[];
  /** Day ("YYYY-MM-DD") -> the times marked taken that day. */
  log: Record<string, string[]>;
}

/** One step of a routine sent to Today, done in order. */
export interface RoutineStep {
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  note: string;
  done: boolean;
  day: string;
  /** Set when the task is a routine from Plan: its steps in order. Done once every step is. */
  steps?: RoutineStep[];
  /** When it was finished (milliseconds), for the task history. Older saved tasks have none. */
  doneAt?: number;
}

/** A step-by-step plan the person wrote themselves, shown in Plan like the built-in ones. */
export interface Routine {
  id: string;
  title: string;
  why: string;
  steps: string[];
}

export interface Contact {
  name: string;
  phone: string;
}

export interface Provider {
  id: string;
  name: string;
  role: ProviderRole;
  phone: string;
  ext: string;
  note: string;
}

export interface CallLogEntry {
  t: number;
  who: string;
  reason: string;
  spokeTo: string;
  outcome: string;
}

export interface Checkin {
  t: number;
  v: number;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type ThemeSetting = "system" | "light" | "dark";
export type BreathPattern = "exhale" | "box";

export interface Settings {
  theme: ThemeSetting;
  detect: boolean;
  autoGround: boolean;
  notify: boolean;
  breathPattern: BreathPattern;
  name: string;
  dob: string;
  patientId: string;
  /** Shows VA / veterans resources in the Care tab. The crisis sheet always shows them. */
  veteran: boolean;
  /** Lets the Talk tab send a short summary of meds, tasks and care team along with messages. */
  shareWithChat: boolean;
  /** Minutes in the background before the PIN screen comes back. */
  lockMinutes: number;
  welcomed: boolean;
  hideGettingStarted: boolean;
  /** "Not now" on Today's card about putting the app on the home screen (Setup still has it). */
  hideInstallTip: boolean;
  triedGround: boolean;
  /** Confetti and a kind message when a dose is taken or a task is finished. */
  celebrations: boolean;
  /** A soft chime with celebrations. Off by default so nothing makes a sudden sound. */
  chime: boolean;
  /** Shows only medications, Ground me and Talk, for days when the full app is too much. */
  simple: boolean;
}

/** Something good, however small, that the person wrote down. It grows as a sunflower. */
export interface GoodThing {
  /** When it was written (milliseconds). */
  t: number;
  text: string;
}

export interface AppState {
  meds: Medication[];
  tasks: Task[];
  notes: string[];
  routines: Routine[];
  contacts: Contact[];
  providers: Provider[];
  calllog: CallLogEntry[];
  /** Grounding technique id -> how much it has helped. */
  helped: Record<string, number>;
  /** When a Ground me exercise was finished (milliseconds), for the calm tally on Today. */
  grounded: number[];
  good: GoodThing[];
  checkins: Checkin[];
  settings: Settings;
  chat: ChatMessage[];
  /** True while the app is showing the built-in sample data. */
  sample: boolean;
}
