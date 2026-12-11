/**
 * What happened in the last 7 days and the last 4 weeks, for "Look back on your week"
 * (src/weekView.ts).
 * Nothing is scored, compared or marked as missed, so a hard week never looks like a fail.
 * Each function reads the person's own data unless it's given another `from`, as the tour does.
 */
import { COULD_NOT_GET_THROUGH } from "./care.js";
import { state } from "./store.js";
import { finishedOn } from "./taskStatus.js";
import { dayFromKey, lastSevenDays, todayKey } from "./time.js";
import type { AppState, CallLogEntry, GoodThing } from "./types.js";

/** A day names this many medications; with more, it says how many doses instead. */
const NAMED_MEDS = 2;
/** Four whole weeks, not a calendar month, so the garden never empties on the 1st. */
const WEEKS = 4;

export type ThingKind = "good" | "task" | "dose" | "grounded" | "call";

/** One line about a day. `count` is how many it stands for, such as 2 doses in one line. */
export interface WeekThing {
  kind: ThingKind;
  text: string;
  count: number;
}

export interface WeekDay {
  day: string;
  things: WeekThing[];
}

export interface WeekTotal {
  kind: ThingKind;
  count: number;
  label: string;
}

export interface CallNote {
  said: string;
  by: string;
}

/** "Today", "Yesterday" or "Tuesday" this week, and "Tuesday, Dec 1" before that. */
export function dayName(day: string, now: Date): string {
  const keys = lastSevenDays(now);
  if (day === keys[6]) return "Today";
  if (day === keys[5]) return "Yesterday";
  return dayFromKey(day).toLocaleDateString(
    undefined,
    keys.includes(day) ? { weekday: "long" } : { weekday: "long", month: "short", day: "numeric" },
  );
}

const callDay = (call: CallLogEntry) => todayKey(new Date(call.t));
/** How Care starts the reason it logs for a practice call. */
const PRACTICE = "Practice call: ";
const isPractice = (call: CallLogEntry) => call.reason.startsWith(PRACTICE);

/** One week's calls, newest first. */
function weekCalls(now: Date, weeksAgo: number, from: AppState): CallLogEntry[] {
  const keys = lastSevenDays(now, weeksAgo);
  return from.calllog.filter((call) => keys.includes(callDay(call))).reverse();
}

/** How many of each kind of thing these days hold. Kinds with none are left out. */
export function totalsOf(days: WeekDay[]): WeekTotal[] {
  const things = days.flatMap((entry) => entry.things);
  const total = (kind: ThingKind, one: string, many: string): WeekTotal => {
    const count = things.reduce((sum, thing) => sum + (thing.kind === kind ? thing.count : 0), 0);
    return { kind, count, label: count === 1 ? one : many };
  };
  return [
    total("good", "good thing", "good things"),
    total("task", "task finished", "tasks finished"),
    total("dose", "dose taken", "doses taken"),
    total("grounded", "time grounded", "times grounded"),
    // Practice calls and tries are in the log too, so this doesn't say "made".
    total("call", "call", "calls"),
  ].filter(({ count }) => count > 0);
}

/**
 * "14 flowers and 22 leaves", or "" when nothing grew. Doses are leaves and counted apart, so the
 * number of flowers never depends on how much medication someone takes.
 */
export function grownText(days: WeekDay[]): string {
  const totals = totalsOf(days);
  const sum = (leaf: boolean) =>
    totals.reduce((n, { kind, count }) => n + ((kind === "dose") === leaf ? count : 0), 0);
  const flowers = sum(false);
  const leaves = sum(true);
  const parts: string[] = [];
  if (flowers) parts.push(`${flowers} ${flowers === 1 ? "flower" : "flowers"}`);
  if (leaves) parts.push(`${leaves} ${leaves === 1 ? "leaf" : "leaves"}`);
  return parts.join(" and ");
}

function callText(call: CallLogEntry): string {
  const tried = call.outcome === COULD_NOT_GET_THROUGH;
  const did = isPractice(call) ? "Practised calling" : tried ? "Tried calling" : "Called";
  const about = call.reason.replace(PRACTICE, "");
  return `${did} ${call.who}${about ? ` · ${about}` : ""}`;
}

function dosesOn(day: string, from: AppState): WeekThing[] {
  const taken = from.meds.filter((med) => med.log[day]?.length);
  if (!taken.length) return [];
  const count = taken.reduce((sum, med) => sum + (med.log[day]?.length ?? 0), 0);
  const text =
    taken.length <= NAMED_MEDS
      ? `Took ${taken.map((med) => med.name).join(" and ")}`
      : `Took ${count} doses of medication`;
  return [{ kind: "dose", text, count }];
}

function groundedOn(day: string, from: AppState): WeekThing[] {
  const count = from.grounded.filter((t) => todayKey(new Date(t)) === day).length;
  if (!count) return [];
  const text = count === 1 ? "Grounded yourself" : `Grounded yourself ${count} times`;
  return [{ kind: "grounded", text, count }];
}

/** A week's good things, newest first. */
export function goodThings(
  now: Date = new Date(),
  weeksAgo = 0,
  from: AppState = state,
): GoodThing[] {
  const keys = lastSevenDays(now, weeksAgo);
  return from.good.filter(({ t }) => keys.includes(todayKey(new Date(t)))).reverse();
}

/** Every good thing from the last four weeks, newest first. */
export function monthGoodThings(now: Date = new Date(), from: AppState = state): GoodThing[] {
  return Array.from({ length: WEEKS }, (_, weeksAgo) => goodThings(now, weeksAgo, from)).flat();
}

/** All seven days of a week, oldest first, with what was done on each. */
export function weekDays(now: Date = new Date(), weeksAgo = 0, from: AppState = state): WeekDay[] {
  const calls = weekCalls(now, weeksAgo, from);
  const good = goodThings(now, weeksAgo, from);
  return lastSevenDays(now, weeksAgo).map((day) => ({
    day,
    things: [
      // First, so the sunflower stands at the top of the day's plant.
      ...good
        .filter(({ t }) => todayKey(new Date(t)) === day)
        .map(({ text }): WeekThing => ({ kind: "good", text, count: 1 })),
      ...from.tasks
        .filter((task) => task.done && finishedOn(task) === day)
        .map((task): WeekThing => ({ kind: "task", text: task.title, count: 1 })),
      ...calls
        .filter((call) => callDay(call) === day)
        .map((call): WeekThing => ({ kind: "call", text: callText(call), count: 1 })),
      ...groundedOn(day, from),
      ...dosesOn(day, from),
    ],
  }));
}

/** The last four weeks, oldest first. The last one is the same seven days as `weekDays(now)`. */
export function monthWeeks(now: Date = new Date(), from: AppState = state): WeekDay[][] {
  return Array.from({ length: WEEKS }, (_, i) => weekDays(now, WEEKS - 1 - i, from));
}

/** What was written down after a week's calls, with who said it and when. */
export function callNotes(
  now: Date = new Date(),
  weeksAgo = 0,
  from: AppState = state,
): CallNote[] {
  return weekCalls(now, weeksAgo, from)
    .filter((call) => call.outcome && call.outcome !== COULD_NOT_GET_THROUGH)
    .map((call) => {
      const who = call.spokeTo ? `${call.spokeTo}, ${call.who}` : call.who;
      const practice = isPractice(call) ? " · practice call" : "";
      return { said: call.outcome, by: `${who} · ${dayName(callDay(call), now)}${practice}` };
    });
}
