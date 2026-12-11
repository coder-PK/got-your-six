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
import { callNotes, grownText, monthWeeks, totalsOf, weekDays } from "./week.js";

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
/** The days with something on them, and what it says. */
const daysWithThings = () =>
  weekDays(NOW)
    .filter(({ things }) => things.length)
    .map(({ day, things }) => [day, ...things.map(({ text }) => text)]);
const plants = () => Array.from(document.querySelectorAll<HTMLButtonElement>(".plant"));
const dayCard = () => document.querySelector(".garden-day")?.textContent ?? "";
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
    expect(totalsOf(weekDays(NOW))).toEqual([
      { kind: "task", count: 3, label: "tasks finished" },
      { kind: "dose", count: 3, label: "doses taken" },
      { kind: "grounded", count: 1, label: "time grounded" },
      { kind: "call", count: 1, label: "call" },
    ]);
    expect(daysWithThings()).toEqual([
      [dayKey(3), "Open the mail"],
      [
        dayKey(1),
        "Text a friend",
        "Called Pharmacy · I need a refill",
        "Grounded yourself",
        "Took Sertraline",
      ],
      [dayKey(0), "Take the bins out", "Took Sertraline"],
    ]);
    // Never mentions what wasn't done.
    expect(JSON.stringify([totalsOf(weekDays(NOW)), weekDays(NOW)])).not.toContain("Still to do");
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
    // Only the tour's example says it isn't the person's own.
    expect(sheetText()).not.toContain("An example garden");
    expect(document.querySelector(".week-tiles")?.textContent).toContain("3tasks finished");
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
    expect(sheetText()).toContain("2calls");
    expect(sheetText()).not.toContain("What you were told");
  });

  it("says whether each call was real, tried or practised", () => {
    const call = { t: at(0), who: "Pharmacy", reason: "I need a refill", spokeTo: "" };
    state.calllog = [
      { ...call, outcome: "" },
      { ...call, outcome: COULD_NOT_GET_THROUGH },
      { ...call, reason: "Practice call: I need a refill", outcome: "" },
    ];
    expect(daysWithThings()[0]?.slice(1)).toEqual([
      "Practised calling Pharmacy · I need a refill",
      "Tried calling Pharmacy · I need a refill",
      "Called Pharmacy · I need a refill",
    ]);
  });

  it("counts doses instead of listing a long row of medications", () => {
    const med = (name: string) => ({
      id: name,
      name,
      dose: "",
      times: ["08:00"],
      log: { [dayKey(0)]: ["08:00"] },
    });
    state.meds = [med("One"), med("Two")];
    expect(daysWithThings()[0]?.slice(1)).toEqual(["Took One and Two"]);
    state.meds.push(med("Three"));
    expect(daysWithThings()[0]?.slice(1)).toEqual(["Took 3 doses of medication"]);
  });

  it("marks notes from practice calls", () => {
    state.calllog = [
      { t: at(0), who: "Pharmacy", reason: "Practice call: Other", spokeTo: "", outcome: "Hi" },
    ];
    expect(callNotes(NOW)).toEqual([{ said: "Hi", by: "Pharmacy · Today · practice call" }]);
  });
});

describe("the garden", () => {
  const openSampleWeek = () => {
    Object.assign(state, buildSampleState(todayKey(NOW), NOW));
    initToday();
    weekButton().click();
  };

  it("grows one thing on a day's plant for each thing done, and only grass on a quiet day", () => {
    state.tasks = [task("Open the mail", 1), task("Text a friend", 1)];
    state.grounded = [at(1)];
    initToday();
    weekButton().click();
    const blooms = plants().map((plant) => plant.querySelectorAll(".bloom").length);
    expect(blooms).toEqual([0, 0, 0, 0, 0, 3, 0]);
    expect(plants()[0]?.querySelector(".grass")).not.toBeNull();
  });

  it("stops at six so a very busy day still fits, but lists everything", () => {
    state.tasks = Array.from({ length: 9 }, (_, i) => task(`Task ${i + 1}`, 0));
    initToday();
    weekButton().click();
    expect(plants()[6]?.querySelectorAll(".bloom")).toHaveLength(6);
    expect(dayCard()).toContain("Task 9");
  });

  it("starts on the latest day with something, and tapping another day shows that one", () => {
    openSampleWeek();
    expect(plants()[6]?.getAttribute("aria-pressed")).toBe("true");
    expect(dayCard()).toContain("Text a friend back");

    plants()[4]!.click();
    expect(plants().map((plant) => plant.getAttribute("aria-pressed"))).toEqual([
      "false",
      "false",
      "false",
      "false",
      "true",
      "false",
      "false",
    ]);
    expect(dayCard()).toContain("Tuesday");
    expect(dayCard()).toContain("Called Sample Pharmacy · I need a refill");
    expect(dayCard()).not.toContain("Text a friend back");
  });

  it("is kind about a quiet day", () => {
    state.grounded = [at(1)];
    initToday();
    weekButton().click();
    plants()[0]!.click();
    expect(dayCard()).toContain("A quiet day. Those are fine too.");
  });

  it("shows what someone typed as plain text, never as part of the page", () => {
    state.tasks = [task("<img src=x onerror=alert(1)>", 0)];
    initToday();
    weekButton().click();
    expect(dayCard()).toContain("<img src=x onerror=alert(1)>");
    expect(document.querySelector("#sheet img")).toBeNull();
  });
});

describe("the last four weeks", () => {
  const choice = (name: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>(".week-switch button")).find(
      (button) => button.textContent === name,
    )!;
  const hills = () => Array.from(document.querySelectorAll<HTMLButtonElement>(".hill"));
  const open = () => {
    initToday();
    weekButton().click();
  };

  it("covers 28 days, each exactly once, ending today", () => {
    const days = monthWeeks(NOW)
      .flat()
      .map(({ day }) => day);
    expect(days).toHaveLength(28);
    expect(new Set(days).size).toBe(28);
    expect([days[0], days.at(-1)]).toEqual([dayKey(27), dayKey(0)]);
  });

  it("counts flowers and leaves apart, so more medication never means more flowers", () => {
    state.tasks = [task("Too long ago", 28), task("Open the curtains", 27), task("Dishes", 0)];
    state.grounded = [at(10)];
    state.meds = [
      { id: "m", name: "Sertraline", dose: "", times: ["08:00"], log: { [dayKey(14)]: ["08:00"] } },
    ];
    expect(grownText(monthWeeks(NOW).flat())).toBe("3 flowers and 1 leaf");
    state.meds = [];
    expect(grownText(monthWeeks(NOW).flat())).toBe("3 flowers");
    expect(grownText([])).toBe("");
  });

  it("draws a hill for each week, with that week's blooms on it", () => {
    state.tasks = [task("Open the curtains", 27), task("Laundry", 8), task("Dishes", 8)];
    open();
    choice("4 weeks").click();
    expect(sheetText()).toContain("Your last 4 weeks");
    expect(sheetText()).toContain("You grew 3 flowers.");
    expect(hills().map((hill) => hill.querySelectorAll(".bloom").length)).toEqual([1, 0, 2, 0]);
    expect(hills()[1]?.getAttribute("aria-label")).toContain("a quiet week");
  });

  it("opens a week's garden from its hill, with its dates and call notes, and comes back", () => {
    Object.assign(state, buildSampleState(todayKey(NOW), NOW));
    open();
    choice("4 weeks").click();
    hills()[2]!.click();
    expect(document.querySelector("#sheet h2")?.textContent).toMatch(/Nov 27.*Dec 3/);
    expect(plants()).toHaveLength(7);
    expect(sheetText()).toContain("Booked for the 18th.");
    expect(sheetText()).not.toContain("The refill is ready.");
    plants()[4]!.click();
    expect(dayCard()).toContain("Tuesday, Dec 1");

    const back = Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button")).find(
      (button) => button.textContent === "Back to all 4 weeks",
    )!;
    expect(document.activeElement).toBe(back);
    back.click();
    expect(hills()).toHaveLength(4);
    expect(document.activeElement).toBe(hills()[2]);
  });

  it("opens the day a tapped flower grew on, or the week's latest from the hill itself", () => {
    state.tasks = [task("Laundry", 12), task("Dishes", 8)];
    open();
    choice("4 weeks").click();
    const flower = hills()[2]!.querySelector(".bloom")!;
    flower.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(dayCard()).toContain("Laundry");

    choice("4 weeks").click();
    hills()[2]!.click();
    expect(dayCard()).toContain("Dishes");
  });

  it("still offers to look back after a quiet week, and is kind about it", () => {
    state.grounded = [at(10)];
    open();
    expect(weekButton().classList.contains("hide")).toBe(false);
    expect(sheetText()).toContain("A quiet week. Those are fine too.");
    choice("4 weeks").click();
    expect(sheetText()).toContain("You grew 1 flower.");
  });
});
