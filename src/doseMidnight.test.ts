// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doseOccurrence, doseTiming, isDoseTaken, medStreak } from "./medStatus.js";
import { state } from "./store.js";
import { initToday } from "./today.js";
import type { Medication } from "./types.js";

const at = (iso: string) => new Date(iso);
const med = (times: string[], log: Record<string, string[]> = {}): Medication => ({
  id: "m",
  name: "Night pill",
  dose: "",
  times,
  log,
});

describe("which day a dose belongs to", () => {
  it("a late-night dose ticked just after midnight is yesterday's dose, taken 40 minutes late", () => {
    expect(doseOccurrence("23:30", at("2026-11-28T00:10:00"))).toEqual({
      day: "2026-11-27",
      minutesLate: 40,
    });
  });

  it("so it counts as on time, not as more than an hour early", () => {
    expect(doseTiming("23:30", at("2026-11-28T00:10:00"))).toBe("on-time");
  });

  it("an early-morning dose ticked just before midnight is tomorrow's dose", () => {
    expect(doseOccurrence("00:30", at("2026-11-27T23:50:00"))).toEqual({
      day: "2026-11-28",
      minutesLate: -40,
    });
    expect(doseTiming("00:30", at("2026-11-27T23:50:00"))).toBe("on-time");
  });

  it("leaves ordinary doses on the same day", () => {
    expect(doseOccurrence("08:00", at("2026-11-27T21:00:00"))).toEqual({
      day: "2026-11-27",
      minutesLate: 780,
    });
    expect(doseOccurrence("23:30", at("2026-11-27T22:00:00"))).toEqual({
      day: "2026-11-27",
      minutesLate: -90,
    });
    expect(doseTiming("08:00", at("2026-11-27T08:20:00"))).toBe("on-time");
  });

  it("draws the lines exactly at 6 PM and 6 AM", () => {
    // An evening dose ticked before 6 AM is last night's; at 6 AM it's today's again.
    expect(doseOccurrence("18:00", at("2026-11-28T05:59:00")).day).toBe("2026-11-27");
    expect(doseOccurrence("18:00", at("2026-11-28T06:00:00")).day).toBe("2026-11-28");
    // A 5:59 PM dose is not an evening dose, so it never moves.
    expect(doseOccurrence("17:59", at("2026-11-28T00:10:00")).day).toBe("2026-11-28");
    // A morning dose at 6 AM or later never moves to tomorrow.
    expect(doseOccurrence("06:00", at("2026-11-27T23:59:00")).day).toBe("2026-11-27");
    expect(doseOccurrence("05:59", at("2026-11-27T18:00:00")).day).toBe("2026-11-28");
  });

  it("works across the end of a month and a year", () => {
    expect(doseOccurrence("23:30", at("2026-12-01T00:10:00")).day).toBe("2026-11-30");
    expect(doseOccurrence("23:30", at("2027-01-01T00:10:00")).day).toBe("2026-12-31");
    expect(doseOccurrence("00:30", at("2026-12-31T23:50:00")).day).toBe("2027-01-01");
  });

  it("reads 'taken' from the day the dose belongs to", () => {
    const pill = med(["23:30"], { "2026-11-27": ["23:30"] });
    expect(isDoseTaken(pill, "23:30", at("2026-11-28T00:10:00"))).toBe(true);
    // Later that day, tonight's 11:30 PM dose is a new one, not yet taken.
    expect(isDoseTaken(pill, "23:30", at("2026-11-28T21:00:00"))).toBe(false);
  });

  it("keeps a streak when the late-night dose was taken just after midnight", () => {
    const pill = med(["23:30"], {
      "2026-11-26": ["23:30"],
      "2026-11-27": ["23:30"],
    });
    expect(medStreak([pill], at("2026-11-28T00:20:00"))).toBe(2);
  });
});

describe("ticking a late-night dose just after midnight, on Today", () => {
  const page = readFileSync("index.html", "utf8");
  const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(at("2026-11-28T00:10:00"));
    document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
    state.meds = [med(["23:30"])];
    state.tasks = [];
    state.sample = false;
    state.settings.hideGettingStarted = true;
    initToday();
  });

  afterEach(() => vi.useRealTimers());

  it("shows last night's dose as due now", () => {
    expect(document.querySelector("#dueSlot")?.textContent).toContain("Night pill");
  });

  it("logs it for last night, celebrates it as on time, and leaves tonight's dose untaken", () => {
    document
      .querySelector<HTMLButtonElement>('#medList [aria-label^="Mark taken: Night pill"]')!
      .click();
    expect(state.meds[0]?.log["2026-11-27"]).toEqual(["23:30"]);
    expect(state.meds[0]?.log["2026-11-28"] ?? []).toEqual([]);
    expect(document.querySelector(".toast")?.textContent).not.toMatch(/isn't due/);
    expect(document.querySelector('#medList [aria-pressed="true"]')).not.toBeNull();
  });
});
