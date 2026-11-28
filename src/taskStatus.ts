import { todayKey } from "./time.js";
import type { Task } from "./types.js";

/** The day a finished task was finished on. Older saved tasks without a time count on their own day. */
export function finishedOn(task: Task): string {
  return task.doneAt !== undefined ? todayKey(new Date(task.doneAt)) : task.day;
}

/** The tasks on today's list: anything for today, anything undated, anything still open, and anything finished today. */
export function todaysTasks(tasks: Task[], today: string): Task[] {
  return tasks.filter(
    (task) =>
      !task.day || task.day === today || !task.done || (task.done && finishedOn(task) === today),
  );
}

/** What was finished today, newest first. */
export function finishedToday(tasks: Task[], today: string): Task[] {
  return todaysTasks(tasks, today)
    .filter((task) => task.done)
    .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
}

export function taskProgress(tasks: Task[], today: string): { done: number; total: number } {
  const list = todaysTasks(tasks, today);
  return { done: list.filter((task) => task.done).length, total: list.length };
}

export interface HistoryDay {
  day: string;
  finished: Task[];
  unfinished: Task[];
}

/**
 * The last `days` days, newest first: what was finished each day (by when it was finished)
 * and what was added that day and is still open. Days with nothing are left out.
 */
export function taskHistory(tasks: Task[], now: Date = new Date(), days = 14): HistoryDay[] {
  const result: HistoryDay[] = [];
  const cursor = new Date(now);
  for (let i = 0; i < days; i++) {
    const day = todayKey(cursor);
    const finished = tasks
      .filter((task) => task.done && finishedOn(task) === day)
      .sort((a, b) => (a.doneAt ?? 0) - (b.doneAt ?? 0));
    const unfinished = tasks.filter((task) => !task.done && task.day === day);
    if (finished.length || unfinished.length) result.push({ day, finished, unfinished });
    cursor.setDate(cursor.getDate() - 1);
  }
  return result;
}
