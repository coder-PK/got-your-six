// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COULD_NOT_GET_THROUGH } from "./care.js";
import { defaultState } from "./normalize.js";
import { initSheets } from "./overlay.js";
import { buildSampleState } from "./sampleData.js";
import { state } from "./store.js";
import { lastSevenDays, todayKey } from "./time.js";
import { initToday } from "./today.js";
import { callNotes, weekLines } from "./week.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const NOW = new Date(2026, 11, 10, 14, 0);
/** A time `daysAgo` days back, at `hour`. */
const at = (daysAgo: number, hour = 12) => new Date(2026, 11, 10 - daysAgo, hour).getTime();
const dayKey = (daysAgo: number) => todayKey(new Date(at(daysAgo)));
const task = (title: string, daysAgo: number, done = true) => ({
  id: title,
  title,
  note: "",
  done,
  day: dayKey(daysAgo),
  ...(done ? { doneAt: at(daysAgo) } : {}),
});
const sheetText = () => document.querySelector("#sheet")?.textContent ?? "";
const weekButton = () => document.querySelector<HTMLButtonElement>("#weekBtn")!;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  window.matchMedia ??= () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  Object.assign(state, defaultState());
  initSheets();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the week's summary", () => {
  it("covers today and the six days before it, even across a clock change", () => {
    expect(lastSevenDays(NOW)).toEqual([
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
    ]);
    expect(new Set(lastSevenDays(new Date(2026, 10, 3, 0, 30))).size).toBe(7);
  });

  it("says what was done this week, and leaves out older and unfinished things", () => {
    state.tasks = [
      task("Old one", 8),
      task("Open the mail", 3),
      task("Text a friend", 1),
      task("Take the bins out", 0),
      task("Still to do", 1, false),
    ];
    state.meds = [
      {
        id: "m",
        name: "Sertraline",
        dose: "",
        times: ["08:00", "20:00"],
        log: {
          [dayKey(9)]: ["08:00"],
          [dayKey(1)]: ["08:00", "20:00"],
          [dayKey(0)]: ["08:00"],
        },
      },
    ];
    state.grounded = [at(8), at(1)];
    state.calllog = [
      { t: at(1), who: "Pharmacy", reason: "I need a refill", spokeTo: "", outcome: "" },
    ];
    expect(weekLines(NOW)).toEqual([
      { text: "Finished 3 tasks", detail: "Take the bins out, Text a friend and 1 more" },
      { text: "Took 3 doses of medication" },
      { text: "Grounded yourself 1 time" },
      { text: "1 call", detail: "I need a refill" },
    ]);
    // Never mentions what wasn't done.
    expect(JSON.stringify(weekLines(NOW))).not.toContain("Still to do");
  });
});

describe("looking back from Today", () => {
  it("has no button until there's something to look back on", () => {
    initToday();
    expect(weekButton().classList.contains("hide")).toBe(true);
    state.grounded = [at(0)];
    initToday();
    expect(weekButton().classList.contains("hide")).toBe(false);
  });

  it("shows what was written down after a call, with who said it and the day", () => {
    Object.assign(state, buildSampleState(todayKey(NOW), NOW));
    initToday();
    weekButton().click();
    expect(sheetText()).toContain("Your last 7 days");
    expect(sheetText()).toContain("Finished 3 tasks");
    expect(sheetText()).toContain("The refill is ready. Bring your ID when you pick it up.");
    expect(sheetText()).toContain("Dana, Sample Pharmacy · Tuesday");
  });

  it("leaves that part out when no call this week has a note", () => {
    const call = { who: "Pharmacy", reason: "I need a refill", spokeTo: "" };
    state.calllog = [
      { ...call, t: at(8), outcome: "Too long ago to show" },
      { ...call, t: at(2), outcome: "" },
      { ...call, t: at(1), outcome: COULD_NOT_GET_THROUGH },
    ];
    initToday();
    weekButton().click();
    expect(sheetText()).toContain("2 calls");
    expect(sheetText()).not.toContain("What you were told");
  });

  it("names a repeated reason for calling once", () => {
    const call = { who: "Pharmacy", reason: "I need a refill", spokeTo: "", outcome: "" };
    state.calllog = [
      { ...call, t: at(2) },
      { ...call, t: at(1) },
    ];
    expect(weekLines(NOW)).toEqual([{ text: "2 calls", detail: "I need a refill" }]);
  });

  it("marks notes from practice calls", () => {
    state.calllog = [
      { t: at(0), who: "Pharmacy", reason: "Practice call: Other", spokeTo: "", outcome: "Hi" },
    ];
    expect(callNotes(NOW)).toEqual([{ text: "Hi", detail: "Pharmacy · Thursday · practice call" }]);
  });
});
