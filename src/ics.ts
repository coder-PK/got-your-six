import type { Medication } from "./types.js";

/**
 * A calendar file (.ics) with one daily-repeating alarm per medication time.
 * A phone's calendar fires these even when this app is closed, which a web page cannot do on its own.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** Escape text for an iCalendar field. */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Lines may be at most 75 characters; longer ones continue on the next line after a space. */
function fold(line: string): string[] {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts;
}

const stamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

export function countReminders(meds: Medication[]): number {
  return meds.reduce((sum, m) => sum + m.times.length, 0);
}

/** Returns "" when there is nothing to remind about. */
export function buildMedicationCalendar(meds: Medication[], now: Date = new Date()): string {
  if (countReminders(meds) === 0) return "";

  const day = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Got Your Six//Medication reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const med of meds) {
    for (const time of med.times) {
      const [hh = "00", mm = "00"] = time.split(":");
      const label = `Take ${med.name}${med.dose ? ` (${med.dose})` : ""}`;
      lines.push(
        "BEGIN:VEVENT",
        // A stable id means importing the file again updates these events instead of duplicating them.
        `UID:${med.id.replace(/[^A-Za-z0-9-]/g, "")}-${hh}${mm}@gotyoursix`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART:${day}T${pad(Number(hh))}${pad(Number(mm))}00`,
        "DURATION:PT10M",
        "RRULE:FREQ=DAILY",
        `SUMMARY:${escapeText(label)}`,
        "DESCRIPTION:Reminder from Got Your Six.",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(label)}`,
        "TRIGGER:PT0M",
        "END:VALARM",
        "END:VEVENT",
      );
    }
  }
  lines.push("END:VCALENDAR");
  return lines.flatMap(fold).join("\r\n") + "\r\n";
}
