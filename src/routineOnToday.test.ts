// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { normalizeState } from "./normalize.js";
import { PLAYBOOKS, renderPlaybooks } from "./playbooks.js";
import { state } from "./store.js";
import { initToday } from "./today.js";
import { todayKey } from "./time.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const store = PLAYBOOKS[0]!;

function sendStoreRoutine(): void {
  document.querySelector<HTMLElement>("#playbooks summary")!.click();
  Array.from(document.querySelectorAll<HTMLButtonElement>("#playbooks button"))
    .find((b) => b.textContent === "Send steps to today")!
    .click();
}

const routineRow = () => document.querySelector<HTMLElement>("#taskList .routine")!;
const tickNext = () =>
  document
    .querySelector<HTMLButtonElement>("#taskList .routine-steps li.next button.check")!
    .click();
const stepButtons = () =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("#taskList .routine-steps button.check"));

beforeEach(() => {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.tasks = [];
  state.meds = [];
  state.notes = [];
  state.sample = false;
  state.settings.hideGettingStarted = true;
  Element.prototype.scrollIntoView = () => {};
  initToday();
  renderPlaybooks();
});

describe("sending a routine to Today", () => {
  it("adds it as one item holding its steps in order, not one task per step", () => {
    sendStoreRoutine();
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0]?.title).toBe(store.title);
    expect(state.tasks[0]?.steps?.map((s) => s.text)).toEqual(store.steps);
  });

  it("doesn't add the same routine twice while it's still unfinished", () => {
    sendStoreRoutine();
    sendStoreRoutine();
    expect(state.tasks).toHaveLength(1);
  });
});

describe("a routine on Today", () => {
  beforeEach(sendStoreRoutine);

  it("shows its name and progress", () => {
    expect(routineRow().textContent).toContain(store.title);
    expect(routineRow().textContent).toContain(`0 of ${store.steps.length}`);
  });

  it("opens to show the steps in order, with only the next one ready to tick", () => {
    routineRow().querySelector<HTMLElement>(".routine-toggle")!.click();
    const steps = document.querySelectorAll("#taskList .routine-steps li");
    expect(steps).toHaveLength(store.steps.length);
    expect(steps[0]?.classList.contains("next")).toBe(true);
    expect(stepButtons()).toHaveLength(1);
  });

  it("moves on to the next step when one is ticked", () => {
    routineRow().querySelector<HTMLElement>(".routine-toggle")!.click();
    stepButtons()[0]!.click();
    expect(state.tasks[0]?.steps?.[0]?.done).toBe(true);
    expect(routineRow().textContent).toContain(`1 of ${store.steps.length}`);
    const steps = document.querySelectorAll("#taskList .routine-steps li");
    expect(steps[1]?.classList.contains("next")).toBe(true);
  });

  it("is finished, with the big celebration, when the last step is ticked", () => {
    routineRow().querySelector<HTMLElement>(".routine-toggle")!.click();
    for (let i = 0; i < store.steps.length; i++) {
      const next = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          "#taskList .routine-steps li.next button.check",
        ),
      )[0];
      next?.click();
    }
    expect(state.tasks[0]?.done).toBe(true);
    expect(routineRow().textContent).toContain(`All ${store.steps.length} steps done`);
  });

  it("walks through from where they left off, ticking steps on the way", () => {
    routineRow().querySelector<HTMLElement>(".routine-toggle")!.click();
    tickNext();
    tickNext();
    Array.from(document.querySelectorAll<HTMLButtonElement>("#taskList button"))
      .find((b) => b.textContent === "Walk me through it")!
      .click();
    expect(document.querySelector("#gBody")?.textContent).toContain(store.steps[2]);
    expect(document.querySelector("#gBody")?.textContent).toContain(
      `Step 3 of ${store.steps.length}`,
    );
    Array.from(document.querySelectorAll<HTMLButtonElement>("#gBody button"))
      .find((b) => b.textContent?.includes("next"))!
      .click();
    expect(state.tasks[0]?.steps?.[2]?.done).toBe(true);
  });
});

describe("saved routines on Today", () => {
  it("keep their steps through saving and loading, and plain tasks are unchanged", () => {
    const loaded = normalizeState({
      tasks: [
        {
          id: "r",
          title: "Laundry",
          done: false,
          day: todayKey(),
          steps: [
            { text: "Gather", done: true },
            { text: "Wash", done: false },
            { text: "", done: false },
          ],
        },
        { id: "t", title: "Call the bank", done: false, day: todayKey() },
      ],
    });
    expect(loaded.tasks[0]?.steps).toEqual([
      { text: "Gather", done: true },
      { text: "Wash", done: false },
    ]);
    expect(loaded.tasks[1]?.steps).toBeUndefined();
  });
});
