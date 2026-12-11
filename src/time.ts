export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "YYYY-MM-DD" back to a date, at midnight where the person is. */
export function dayFromKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

/** Today and the six days before it, oldest first, or the same seven days `weeksAgo` weeks back. */
export function lastSevenDays(now: Date = new Date(), weeksAgo = 0): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * weeksAgo - 6 + i)),
  );
}

export function toMins(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  return Number(h) * 60 + Number(m);
}

export function nowMins(d: Date = new Date()): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function fmtTime(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  const hour = Number(h);
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${m} ${suffix}`;
}

/** "8:5" or "08:05" -> "08:05". Returns null for anything that is not a real time of day. */
export function normalizeTime(value: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}
