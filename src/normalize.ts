import { PROVIDER_ROLES } from "../shared/protocol.js";
import { normalizeTime } from "./time.js";
import type {
  AppState,
  BreathPattern,
  CallLogEntry,
  ChatMessage,
  Checkin,
  Contact,
  GoodThing,
  Medication,
  Provider,
  ProviderRole,
  Routine,
  Settings,
  Task,
  ThemeSetting,
} from "./types.js";

export function defaultSettings(): Settings {
  return {
    theme: "system",
    detect: true,
    autoGround: false,
    notify: false,
    breathPattern: "exhale",
    name: "",
    dob: "",
    patientId: "",
    veteran: false,
    shareWithChat: true,
    lockMinutes: 5,
    welcomed: false,
    hideGettingStarted: false,
    hideInstallTip: false,
    triedGround: false,
    celebrations: true,
    chime: false,
    simple: false,
  };
}

export function defaultState(): AppState {
  return {
    meds: [],
    tasks: [],
    notes: [],
    routines: [],
    contacts: [],
    providers: [],
    calllog: [],
    helped: {},
    grounded: [],
    good: [],
    checkins: [],
    settings: defaultSettings(),
    chat: [],
    sample: false,
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const text = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const finite = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const isDayKey = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

function list<T>(raw: unknown, max: number, parse: (item: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw.slice(0, max)) {
    const parsed = parse(item);
    if (parsed !== null) out.push(parsed);
  }
  return out;
}

function newId(): string {
  return Math.random().toString(36).slice(2, 9);
}

function parseMed(raw: unknown): Medication | null {
  if (!isRecord(raw)) return null;
  const name = text(raw.name, 80).trim();
  if (!name) return null;
  const times = list(raw.times, 12, (t) =>
    typeof t === "string" ? normalizeTime(t) : null,
  ).sort();
  const log: Record<string, string[]> = {};
  if (isRecord(raw.log)) {
    for (const [day, taken] of Object.entries(raw.log).slice(-400)) {
      if (!isDayKey(day)) continue;
      log[day] = list(taken, 12, (t) => (typeof t === "string" ? normalizeTime(t) : null));
    }
  }
  return { id: text(raw.id, 20) || newId(), name, dose: text(raw.dose, 40), times, log };
}

function parseTask(raw: unknown): Task | null {
  if (!isRecord(raw)) return null;
  const title = text(raw.title, 140).trim();
  if (!title) return null;
  const task: Task = {
    id: text(raw.id, 20) || newId(),
    title,
    note: text(raw.note, 140),
    done: raw.done === true,
    day: text(raw.day, 10),
  };
  if (Array.isArray(raw.steps)) {
    const steps = list(raw.steps, MAX_ROUTINE_STEPS, (step) => {
      if (!isRecord(step)) return null;
      const value = text(step.text, 200).trim();
      return value ? { text: value, done: step.done === true } : null;
    });
    if (steps.length) task.steps = steps;
  }
  const doneAt = finite(raw.doneAt);
  if (task.done && doneAt !== null) task.doneAt = doneAt;
  return task;
}

export const MAX_ROUTINE_STEPS = 20;
/** How many finished Ground me exercises are remembered. */
export const MAX_GROUNDED = 200;
/** How many good things are remembered, and how long each can be. */
export const MAX_GOOD = 500;
export const MAX_GOOD_LENGTH = 200;

function parseRoutine(raw: unknown): Routine | null {
  if (!isRecord(raw)) return null;
  const title = text(raw.title, 80).trim();
  const steps = list(raw.steps, MAX_ROUTINE_STEPS, (step) => {
    const value = text(step, 200).trim();
    return value || null;
  });
  if (!title || steps.length === 0) return null;
  return { id: text(raw.id, 20) || newId(), title, why: text(raw.why, 300).trim(), steps };
}

function parseContact(raw: unknown): Contact | null {
  if (!isRecord(raw)) return null;
  const name = text(raw.name, 80).trim();
  const phone = text(raw.phone, 30).trim();
  return name && phone ? { name, phone } : null;
}

function parseProvider(raw: unknown): Provider | null {
  if (!isRecord(raw)) return null;
  const name = text(raw.name, 80).trim();
  const phone = text(raw.phone, 30).trim();
  if (!name || !phone) return null;
  const role = (PROVIDER_ROLES as readonly string[]).includes(raw.role as string)
    ? (raw.role as ProviderRole)
    : "Other";
  return {
    id: text(raw.id, 20) || newId(),
    name,
    role,
    phone,
    ext: text(raw.ext, 20),
    note: text(raw.note, 80),
  };
}

function parseCall(raw: unknown): CallLogEntry | null {
  if (!isRecord(raw)) return null;
  const t = finite(raw.t);
  if (t === null) return null;
  return {
    t,
    who: text(raw.who, 80),
    reason: text(raw.reason, 80),
    spokeTo: text(raw.spokeTo, 80),
    outcome: text(raw.outcome, 1000),
  };
}

function parseCheckin(raw: unknown): Checkin | null {
  if (!isRecord(raw)) return null;
  const t = finite(raw.t);
  const v = finite(raw.v);
  return t !== null && v !== null && v >= 1 && v <= 5 ? { t, v } : null;
}

function parseGood(raw: unknown): GoodThing | null {
  if (!isRecord(raw)) return null;
  const t = finite(raw.t);
  const words = text(raw.text, MAX_GOOD_LENGTH).trim();
  return t !== null && words ? { t, text: words } : null;
}

function parseChatMessage(raw: unknown): ChatMessage | null {
  if (!isRecord(raw) || (raw.role !== "user" && raw.role !== "assistant")) return null;
  const content = text(raw.content, 4000);
  return content ? { role: raw.role, content } : null;
}

function parseSettings(raw: unknown): Settings {
  const out = defaultSettings();
  if (!isRecord(raw)) return out;
  const flags = [
    "detect",
    "autoGround",
    "notify",
    "veteran",
    "shareWithChat",
    "welcomed",
    "hideGettingStarted",
    "hideInstallTip",
    "triedGround",
    "celebrations",
    "chime",
    "simple",
  ] as const;
  for (const key of flags) {
    const value = raw[key];
    if (typeof value === "boolean") out[key] = value;
  }
  if (["system", "light", "dark"].includes(raw.theme as string))
    out.theme = raw.theme as ThemeSetting;
  if (["exhale", "box"].includes(raw.breathPattern as string))
    out.breathPattern = raw.breathPattern as BreathPattern;
  out.name = text(raw.name, 80);
  out.dob = text(raw.dob, 40);
  out.patientId = text(raw.patientId, 40);
  const minutes = finite(raw.lockMinutes);
  if (minutes !== null && minutes >= 0 && minutes <= 240) out.lockMinutes = Math.round(minutes);
  return out;
}

/** Turn anything (old saved data, a backup file, garbage) into a complete, valid AppState. */
export function normalizeState(raw: unknown): AppState {
  const state = defaultState();
  if (!isRecord(raw)) return state;

  state.meds = list(raw.meds, 100, parseMed);
  state.tasks = list(raw.tasks, 500, parseTask);
  state.notes = list(raw.notes, 100, (n) =>
    typeof n === "string" && n.trim() ? n.slice(0, 600) : null,
  );
  state.routines = list(raw.routines, 50, parseRoutine);
  state.contacts = list(raw.contacts, 30, parseContact);
  state.providers = list(raw.providers, 60, parseProvider);
  state.calllog = list(raw.calllog, 50, parseCall);
  state.checkins = list(raw.checkins, 200, parseCheckin);
  // The newest are the ones the tally needs, so keep the end of the list.
  state.grounded = list(
    Array.isArray(raw.grounded) ? raw.grounded.slice(-MAX_GROUNDED) : [],
    MAX_GROUNDED,
    finite,
  );
  state.good = list(Array.isArray(raw.good) ? raw.good.slice(-MAX_GOOD) : [], MAX_GOOD, parseGood);
  state.chat = list(raw.chat, 40, parseChatMessage);
  state.settings = parseSettings(raw.settings);
  state.sample = raw.sample === true;

  if (isRecord(raw.helped)) {
    for (const [id, count] of Object.entries(raw.helped).slice(0, 20)) {
      const n = finite(count);
      if (n !== null && n > 0) state.helped[id.slice(0, 20)] = n;
    }
  }
  return state;
}
