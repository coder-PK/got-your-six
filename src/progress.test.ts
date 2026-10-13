import { describe, expect, it } from "vitest";
import { MESSAGES, pickMessage } from "./celebrate.js";
import { allDosesTaken, doseTiming, medStreak } from "./medStatus.js";
import { taskProgress } from "./taskStatus.js";
import type { Medication, Task } from "./types.js";

const at = (hhmm: string, day = "2026-10-13") => new Date(`${day}T${hhmm}:00`);

function med(times: string[], log: Record<string, string[]> = {}): Medication {
  return { id: "m", name: "Test", dose: "", times, log };
}

describe("doseTiming", () => {
  it("counts up to an hour either side of the scheduled time as on time", () => {
    expect(doseTiming("08:00", at("08:00"))).toBe("on-time");
    expect(doseTiming("08:00", at("07:00"))).toBe("on-time");
    expect(doseTiming("08:00", at("09:00"))).toBe("on-time");
  });

  it("calls anything further away early or late", () => {
    expect(doseTiming("08:00", at("06:59"))).toBe("early");
    expect(doseTiming("08:00", at("09:01"))).toBe("late");
    expect(doseTiming("20:00", at("08:00"))).toBe("early");
  });
});

describe("allDosesTaken", () => {
  it("needs every scheduled dose that day", () => {
    const meds = [med(["08:00", "20:00"], { "2026-10-13": ["08:00"] })];
    expect(allDosesTaken(meds, "2026-10-13")).toBe(false);
    meds[0]?.log["2026-10-13"]?.push("20:00");
    expect(allDosesTaken(meds, "2026-10-13")).toBe(true);
  });

  it("is never true with nothing scheduled, so an empty list doesn't celebrate", () => {
    expect(allDosesTaken([], "2026-10-13")).toBe(false);
  });
});

describe("medStreak", () => {
  const full = ["08:00"];

  it("counts back through complete days", () => {
    const meds = [med(full, { "2026-10-11": full, "2026-10-12": full, "2026-10-13": full })];
    expect(medStreak(meds, at("09:00"))).toBe(3);
  });

  it("doesn't break the streak just because today isn't finished yet", () => {
    const meds = [med(full, { "2026-10-11": full, "2026-10-12": full })];
    expect(medStreak(meds, at("07:00"))).toBe(2);
  });

  it("stops at a missed day", () => {
    const meds = [med(full, { "2026-10-10": full, "2026-10-12": full, "2026-10-13": full })];
    expect(medStreak(meds, at("09:00"))).toBe(2);
  });

  it("counts back across the start of a month", () => {
    const meds = [med(full, { "2026-09-30": full, "2026-10-01": full })];
    expect(medStreak(meds, at("09:00", "2026-10-01"))).toBe(2);
  });
});

describe("taskProgress", () => {
  const task = (done: boolean, day: string): Task => ({ id: "t", title: "x", note: "", done, day });

  it("counts today's list, including unfinished tasks from earlier days", () => {
    const tasks = [task(true, "2026-10-13"), task(false, "2026-10-12"), task(true, "2026-10-12")];
    expect(taskProgress(tasks, "2026-10-13")).toEqual({ done: 1, total: 2 });
  });
});

describe("pickMessage", () => {
  it("never repeats the same line twice in a row", () => {
    let previous = pickMessage(MESSAGES.taskDone);
    for (let i = 0; i < 50; i++) {
      const next = pickMessage(MESSAGES.taskDone);
      expect(next).not.toBe(previous);
      previous = next;
    }
  });
});
