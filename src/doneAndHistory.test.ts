// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initSheets } from "./overlay.js";
import { PLAYBOOKS, renderPlaybooks } from "./playbooks.js";
import { state } from "./store.js";
import { taskHistory } from "./taskStatus.js";
import { todayKey } from "./time.js";
import { initToday } from "./today.js";
import type { Task } from "./types.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const listText = () => document.querySelector("#taskList")?.textContent ?? "";
const buttonIn = (selector: string, label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(`${selector} button`)).find((b) =>
    b.textContent?.includes(label),
  );

function task(title: string, extra: Partial<Task> = {}): Task {
  return { id: title, title, note: "", done: false, day: todayKey(), ...extra };
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.meds = [];
  state.notes = [];
  state.sample = false;
  state.settings.hideGettingStarted = true;
  state.tasks = [task("Open the mail"), task("Text a friend back")];
  Element.prototype.scrollIntoView = () => {};
  initSheets();
  initToday();
});

afterEach(() => {
  vi.useRealTimers();
});

function tick(title: string): void {
  document
    .querySelector<HTMLButtonElement>(`#taskList [aria-label="Mark done: ${title}"]`)!
    .click();
}

describe("finishing a task", () => {
  it("shows the tick for a moment, then takes the task off Today's list", () => {
    tick("Open the mail");
    expect(listText()).toContain("Open the mail");
    vi.advanceTimersByTime(3000);
    const open = Array.from(document.querySelectorAll("#taskList > .item .t")).map(
      (t) => t.textContent,
    );
    expect(open).toEqual(["Text a friend back"]);
  });

  it("records when it was finished", () => {
    tick("Open the mail");
    expect(typeof state.tasks[0]?.doneAt).toBe("number");
  });

  it("keeps it under Done today, where a mistake can be unticked", () => {
    tick("Open the mail");
    vi.advanceTimersByTime(3000);
    const doneToday = buttonIn("#taskList", "Done today");
    expect(doneToday?.textContent).toContain("1");
    doneToday!.click();
    document
      .querySelector<HTMLButtonElement>('#taskList [aria-label="Mark not done: Open the mail"]')!
      .click();
    expect(state.tasks[0]?.done).toBe(false);
    expect(state.tasks[0]?.doneAt).toBeUndefined();
    vi.advanceTimersByTime(3000);
    expect(buttonIn("#taskList", "Done today")).toBeUndefined();
  });

  it("still counts today's finished tasks in the progress count", () => {
    tick("Open the mail");
    vi.advanceTimersByTime(3000);
    expect(document.querySelector("#taskCount")?.textContent).toBe("1 of 2");
  });
});

describe("the task history", () => {
  it("shows what was finished, with the time, and what wasn't", () => {
    tick("Open the mail");
    vi.advanceTimersByTime(3000);
    // Done today remembers being open, so only open it if it's closed.
    const doneToday = buttonIn("#taskList", "Done today")!;
    if (doneToday.getAttribute("aria-expanded") !== "true") doneToday.click();
    buttonIn("#taskList", "See history")!.click();
    const sheet = document.querySelector("#sheet")?.textContent ?? "";
    expect(sheet).toContain("Finished");
    expect(sheet).toContain("Open the mail");
    expect(sheet).toContain("Not finished");
    expect(sheet).toContain("Text a friend back");
  });

  it("groups by day, using the time a task was finished", () => {
    const now = new Date("2026-11-27T18:00:00");
    const history = taskHistory(
      [
        task("Old open", { day: "2026-11-25" }),
        task("Done yesterday", {
          day: "2026-11-25",
          done: true,
          doneAt: new Date("2026-11-26T09:30:00").getTime(),
        }),
        task("Done today", { day: "2026-11-27", done: true, doneAt: now.getTime() }),
      ],
      now,
    );
    const day = (key: string) => history.find((d) => d.day === key);
    expect(day("2026-11-27")?.finished.map((t) => t.title)).toEqual(["Done today"]);
    expect(day("2026-11-26")?.finished.map((t) => t.title)).toEqual(["Done yesterday"]);
    expect(day("2026-11-25")?.unfinished.map((t) => t.title)).toEqual(["Old open"]);
  });
});

describe("a routine's steps", () => {
  beforeEach(() => {
    state.tasks = [];
    renderPlaybooks();
    document.querySelector<HTMLElement>("#playbooks summary")!.click();
    buttonIn("#playbooks", "Send steps to today")!.click();
    document.querySelector<HTMLElement>("#taskList .routine-toggle")!.click();
  });

  const tickNext = () =>
    document
      .querySelector<HTMLButtonElement>("#taskList .routine-steps li.next button.check")!
      .click();

  it("lets the last ticked step be unticked, in case it was a misclick", () => {
    tickNext();
    tickNext();
    document
      .querySelector<HTMLButtonElement>(
        '#taskList .routine-steps button.check[aria-pressed="true"]',
      )!
      .click();
    expect(state.tasks[0]?.steps?.map((s) => s.done).slice(0, 3)).toEqual([true, false, false]);
  });

  it("ticks the square beside the routine's name once every step is done", () => {
    for (let i = 0; i < PLAYBOOKS[0]!.steps.length; i++) tickNext();
    expect(document.querySelector("#taskList .routine .routine-box.complete")).not.toBeNull();
    expect(typeof state.tasks[0]?.doneAt).toBe("number");
  });
});
