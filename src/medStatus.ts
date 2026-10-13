import { nowMins, todayKey, toMins } from "./time.js";
import type { Medication } from "./types.js";

/** How far either side of the scheduled time still counts as on time. */
export const ON_TIME_WINDOW_MINUTES = 60;

export type DoseTiming = "early" | "on-time" | "late";

export function medTakenToday(med: Medication, time: string): boolean {
  return med.log[todayKey()]?.includes(time) ?? false;
}

/** Where `now` falls against a dose scheduled for `time` ("HH:MM") today. */
export function doseTiming(time: string, now: Date = new Date()): DoseTiming {
  const difference = nowMins(now) - toMins(time);
  if (difference < -ON_TIME_WINDOW_MINUTES) return "early";
  if (difference > ON_TIME_WINDOW_MINUTES) return "late";
  return "on-time";
}

/** True when there is at least one dose scheduled and every one was marked taken on `day`. */
export function allDosesTaken(meds: Medication[], day: string): boolean {
  const scheduled = meds.flatMap((med) => med.times.map((time) => ({ med, time })));
  return scheduled.length > 0 && scheduled.every(({ med, time }) => med.log[day]?.includes(time));
}

/**
 * Days in a row with every dose taken, counting back from today. If today isn't
 * finished yet, the count starts from yesterday, so an unfinished morning never
 * looks like a broken streak.
 */
export function medStreak(meds: Medication[], now: Date = new Date()): number {
  const day = new Date(now);
  if (!allDosesTaken(meds, todayKey(day))) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (streak < 366 && allDosesTaken(meds, todayKey(day))) {
    streak++;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}
