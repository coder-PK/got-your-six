import { todayKey } from "./time.js";
import type { Medication } from "./types.js";

export function medTakenToday(med: Medication, time: string): boolean {
  return med.log[todayKey()]?.includes(time) ?? false;
}
