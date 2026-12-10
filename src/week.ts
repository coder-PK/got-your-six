/**
 * "Your last 7 days": one quiet screen with what got done this week, and the notes from its calls,
 * which are easy to forget. Nothing is scored, compared or marked as missed, so a hard week never
 * looks like a fail.
 */
import { calmTally } from "./calm.js";
import { COULD_NOT_GET_THROUGH } from "./care.js";
import { el } from "./dom.js";
import { openSheet } from "./overlay.js";
import { state } from "./store.js";
import { finishedOn } from "./taskStatus.js";
import { lastSevenDays, todayKey } from "./time.js";
import type { CallLogEntry } from "./types.js";

/** How many finished tasks are named before "and 2 more". */
const NAMED_TASKS = 2;

export interface WeekLine {
  text: string;
  detail?: string;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function nameSome(names: string[]): string {
  const more = names.length - NAMED_TASKS;
  const named = names.slice(0, NAMED_TASKS).join(", ");
  return more > 0 ? `${named} and ${more} more` : named;
}

/** This week's calls, newest first. */
function weekCalls(now: Date): CallLogEntry[] {
  const keys = lastSevenDays(now);
  return state.calllog.filter((call) => keys.includes(todayKey(new Date(call.t)))).reverse();
}

/** What got done today and in the six days before it, or nothing at all for an empty week. */
export function weekLines(now: Date = new Date()): WeekLine[] {
  const keys = lastSevenDays(now);
  const inWeek = (day: string) => keys.includes(day);

  const lines: WeekLine[] = [];
  const finished = state.tasks
    .filter((task) => task.done && inWeek(finishedOn(task)))
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  if (finished.length) {
    lines.push({
      text: `Finished ${count(finished.length, "task", "tasks")}`,
      detail: nameSome(finished.map((task) => task.title)),
    });
  }

  const doses = state.meds.reduce(
    (sum, med) => sum + keys.reduce((taken, day) => taken + (med.log[day]?.length ?? 0), 0),
    0,
  );
  if (doses) lines.push({ text: `Took ${count(doses, "dose", "doses")} of medication` });

  const { grounded } = calmTally(now.getTime());
  if (grounded) lines.push({ text: `Grounded yourself ${count(grounded, "time", "times")}` });

  // Practice calls and tries are in the log too, so the reason is shown rather than "made".
  const calls = weekCalls(now);
  if (calls.length) {
    lines.push({
      text: count(calls.length, "call", "calls"),
      detail: nameSome([...new Set(calls.map((call) => call.reason || call.who))]),
    });
  }

  return lines;
}

/** What was written down after this week's calls, with who said it and when. */
export function callNotes(now: Date = new Date()): WeekLine[] {
  return weekCalls(now)
    .filter((call) => call.outcome && call.outcome !== COULD_NOT_GET_THROUGH)
    .map((call) => {
      const day = new Date(call.t).toLocaleDateString(undefined, { weekday: "long" });
      const who = call.spokeTo ? `${call.spokeTo}, ${call.who}` : call.who;
      const practice = call.reason.startsWith("Practice call") ? " · practice call" : "";
      return { text: call.outcome, detail: `${who} · ${day}${practice}` };
    });
}

function weekList(lines: WeekLine[]): HTMLElement {
  const list = el("ul", "week-lines");
  for (const { text, detail } of lines) {
    const item = el("li", undefined, text);
    if (detail) item.appendChild(el("small", undefined, detail));
    list.appendChild(item);
  }
  return list;
}

export function openWeek(): void {
  const lines = weekLines();
  const notes = callNotes();
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Your last 7 days"));
    if (!lines.length) {
      sheet.appendChild(
        el(
          "p",
          "empty",
          "Nothing here yet. Tick something off or try Ground me, and it will show up here.",
        ),
      );
      return;
    }

    sheet.append(el("h3", "week-heading", "What you did"), weekList(lines));
    if (notes.length)
      sheet.append(el("h3", "week-heading", "What you were told on calls"), weekList(notes));
    sheet.appendChild(el("p", "foot", "This only counts what you did, never what you didn't."));
  });
}
