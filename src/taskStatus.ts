import type { Task } from "./types.js";

/** The tasks on today's list: anything for today, anything undated, and anything still open. */
export function todaysTasks(tasks: Task[], today: string): Task[] {
  return tasks.filter((task) => !task.day || task.day === today || !task.done);
}

export function taskProgress(tasks: Task[], today: string): { done: number; total: number } {
  const list = todaysTasks(tasks, today);
  return { done: list.filter((task) => task.done).length, total: list.length };
}
