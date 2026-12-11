/**
 * What happened in the last 7 days, for the "Look back on your week" screen (src/weekView.ts).
 * Nothing is scored, compared or marked as missed, so a hard week never looks like a fail.
 */
import { calmTally } from "./calm.js";
import { COULD_NOT_GET_THROUGH } from "./care.js";
import { state } from "./store.js";
import { finishedOn } from "./taskStatus.js";
import { dayFromKey, lastSevenDays, todayKey } from "./time.js";
import type { CallLogEntry } from "./types.js";

/** A day names this many medications; with more, it says how many doses instead. */
const NAMED_MEDS = 2;

export type ThingKind = "task" | "dose" | "grounded" | "call";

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

/** "Today", "Yesterday" or "Tuesday": within a week, the weekday is enough. */
export function dayName(day: string, now: Date): string {
  const keys = lastSevenDays(now);
  if (day === keys[6]) return "Today";
  if (day === keys[5]) return "Yesterday";
  return dayFromKey(day).toLocaleDateString(undefined, { weekday: "long" });
}

const callDay = (call: CallLogEntry) => todayKey(new Date(call.t));
/** How Care starts the reason it logs for a practice call. */
const PRACTICE = "Practice call: ";
const isPractice = (call: CallLogEntry) => call.reason.startsWith(PRACTICE);

/** This week's calls, newest first. */
function weekCalls(now: Date): CallLogEntry[] {
  const keys = lastSevenDays(now);
  return state.calllog.filter((call) => keys.includes(callDay(call))).reverse();
}

/** The week's totals, or nothing at all for an empty week. */
export function weekTotals(now: Date = new Date()): WeekTotal[] {
  const keys = lastSevenDays(now);
  const total = (kind: ThingKind, count: number, one: string, many: string): WeekTotal => ({
    kind,
    count,
    label: count === 1 ? one : many,
  });
  const tasks = state.tasks.filter((task) => task.done && keys.includes(finishedOn(task))).length;
  const doses = state.meds.reduce(
    (sum, med) => sum + keys.reduce((taken, day) => taken + (med.log[day]?.length ?? 0), 0),
    0,
  );
  return [
    total("task", tasks, "task finished", "tasks finished"),
    total("dose", doses, "dose taken", "doses taken"),
    total("grounded", calmTally(now.getTime()).grounded, "time grounded", "times grounded"),
    // Practice calls and tries are in the log too, so this doesn't say "made".
    total("call", weekCalls(now).length, "call", "calls"),
  ].filter(({ count }) => count > 0);
}

function callText(call: CallLogEntry): string {
  const tried = call.outcome === COULD_NOT_GET_THROUGH;
  const did = isPractice(call) ? "Practised calling" : tried ? "Tried calling" : "Called";
  const about = call.reason.replace(PRACTICE, "");
  return `${did} ${call.who}${about ? ` · ${about}` : ""}`;
}

function dosesOn(day: string): WeekThing[] {
  const taken = state.meds.filter((med) => med.log[day]?.length);
  if (!taken.length) return [];
  const count = taken.reduce((sum, med) => sum + (med.log[day]?.length ?? 0), 0);
  const text =
    taken.length <= NAMED_MEDS
      ? `Took ${taken.map((med) => med.name).join(" and ")}`
      : `Took ${count} doses of medication`;
  return [{ kind: "dose", text, count }];
}

function groundedOn(day: string): WeekThing[] {
  const count = state.grounded.filter((t) => todayKey(new Date(t)) === day).length;
  if (!count) return [];
  const text = count === 1 ? "Grounded yourself" : `Grounded yourself ${count} times`;
  return [{ kind: "grounded", text, count }];
}

/** All seven days, oldest first, with what was done on each. */
export function weekDays(now: Date = new Date()): WeekDay[] {
  const calls = weekCalls(now);
  return lastSevenDays(now).map((day) => ({
    day,
    things: [
      ...state.tasks
        .filter((task) => task.done && finishedOn(task) === day)
        .map((task): WeekThing => ({ kind: "task", text: task.title, count: 1 })),
      ...calls
        .filter((call) => callDay(call) === day)
        .map((call): WeekThing => ({ kind: "call", text: callText(call), count: 1 })),
      ...groundedOn(day),
      ...dosesOn(day),
    ],
  }));
}

/** What was written down after this week's calls, with who said it and when. */
export function callNotes(now: Date = new Date()): CallNote[] {
  return weekCalls(now)
    .filter((call) => call.outcome && call.outcome !== COULD_NOT_GET_THROUGH)
    .map((call) => {
      const who = call.spokeTo ? `${call.spokeTo}, ${call.who}` : call.who;
      const practice = isPractice(call) ? " · practice call" : "";
      return { said: call.outcome, by: `${who} · ${dayName(callDay(call), now)}${practice}` };
    });
}
