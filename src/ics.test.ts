import { describe, expect, it } from "vitest";
import { buildMedicationCalendar, countReminders } from "./ics.js";
import type { Medication } from "./types.js";

const med = (over: Partial<Medication> = {}): Medication => ({
  id: "abc123",
  name: "Prazosin",
  dose: "2 mg",
  times: ["21:30"],
  log: {},
  ...over,
});

const now = new Date(2026, 9, 6, 14, 5, 0);

describe("buildMedicationCalendar", () => {
  it("returns nothing when no medication has a time", () => {
    expect(buildMedicationCalendar([], now)).toBe("");
    expect(buildMedicationCalendar([med({ times: [] })], now)).toBe("");
  });

  it("writes a daily repeating event with an alarm at the exact time", () => {
    const ics = buildMedicationCalendar([med()], now);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261006T213000");
    expect(ics).toContain("RRULE:FREQ=DAILY");
    expect(ics).toContain("SUMMARY:Take Prazosin (2 mg)");
    expect(ics).toContain("TRIGGER:PT0M");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("makes one event per time and a stable id so re-importing updates instead of duplicating", () => {
    const a = buildMedicationCalendar([med({ times: ["08:00", "20:00"] })], now);
    const b = buildMedicationCalendar([med({ times: ["08:00", "20:00"] })], new Date(2026, 9, 9));
    expect(a.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(a).toContain("UID:abc123-0800@gotyoursix");
    expect(a).toContain("UID:abc123-2000@gotyoursix");
    expect(b).toContain("UID:abc123-0800@gotyoursix");
  });

  it("escapes characters that have special meaning in calendar files", () => {
    const ics = buildMedicationCalendar([med({ name: "Vitamin D, with food; daily" })], now);
    expect(ics).toContain("SUMMARY:Take Vitamin D\\, with food\\; daily (2 mg)");
  });

  it("uses Windows-style line breaks and keeps every line under 76 characters", () => {
    const ics = buildMedicationCalendar([med({ name: "N".repeat(200) })], now);
    for (const line of ics.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
    expect(ics).not.toMatch(/[^\r]\n/);
  });
});

describe("countReminders", () => {
  it("adds up every time of every medication", () => {
    expect(countReminders([med({ times: ["08:00", "20:00"] }), med({ times: ["12:00"] })])).toBe(3);
  });
});
