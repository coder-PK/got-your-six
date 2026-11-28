import { nowMins, todayKey, toMins } from "./time.js";
import type { Medication } from "./types.js";

/** How far either side of the scheduled time still counts as on time. */
export const ON_TIME_WINDOW_MINUTES = 60;

export type DoseTiming = "early" | "on-time" | "late";

/** Doses at or after this time can be taken just after midnight and still count for that evening. */
const EVENING_FROM = 18 * 60;
/** Doses before this time can be taken just before midnight and count for the next morning. */
const EARLY_MORNING_UNTIL = 6 * 60;
const DAY_MINUTES = 24 * 60;

export interface DoseOccurrence {
  /** The day ("YYYY-MM-DD") this dose belongs to, and is logged under. */
  day: string;
  /** Minutes after the scheduled time; negative before it. */
  minutesLate: number;
}

function shiftDays(now: Date, days: number): string {
  const day = new Date(now);
  day.setDate(day.getDate() + days);
  return todayKey(day);
}

/**
 * Which day's dose `time` means right now. Usually today's, but around midnight the
 * nearest one is on the other side: an 11:30 PM dose ticked at 12:10 AM is last night's,
 * 40 minutes late, and a 12:30 AM dose ticked at 11:50 PM is tomorrow's, 40 minutes early.
 */
export function doseOccurrence(time: string, now: Date = new Date()): DoseOccurrence {
  const scheduled = toMins(time);
  const current = nowMins(now);
  if (scheduled >= EVENING_FROM && current < EARLY_MORNING_UNTIL) {
    return { day: shiftDays(now, -1), minutesLate: current + DAY_MINUTES - scheduled };
  }
  if (scheduled < EARLY_MORNING_UNTIL && current >= EVENING_FROM) {
    return { day: shiftDays(now, 1), minutesLate: current - DAY_MINUTES - scheduled };
  }
  return { day: todayKey(now), minutesLate: current - scheduled };
}

/** Whether the dose `time` means right now has been marked taken. */
export function isDoseTaken(med: Medication, time: string, now: Date = new Date()): boolean {
  return med.log[doseOccurrence(time, now).day]?.includes(time) ?? false;
}

/** Where `now` falls against the dose `time` ("HH:MM") means right now. */
export function doseTiming(time: string, now: Date = new Date()): DoseTiming {
  const { minutesLate } = doseOccurrence(time, now);
  if (minutesLate < -ON_TIME_WINDOW_MINUTES) return "early";
  if (minutesLate > ON_TIME_WINDOW_MINUTES) return "late";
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
