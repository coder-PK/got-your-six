// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "./backup.js";
import { defaultState, MAX_ROUTINE_STEPS, normalizeState } from "./normalize.js";
import { initSheets } from "./overlay.js";
import { initRoutines, openRoutineForm } from "./routines.js";
import { state } from "./store.js";

describe("saved routines", () => {
  it("keep their name, steps and reason, without blank steps", () => {
    const loaded = normalizeState({
      routines: [
        { id: "r1", title: " School run ", why: "Less thinking", steps: ["Shoes", " ", "Bags"] },
      ],
    });
    expect(loaded.routines).toEqual([
      { id: "r1", title: "School run", why: "Less thinking", steps: ["Shoes", "Bags"] },
    ]);
  });

  it("drop routines with no name or no steps, and cap the number of steps", () => {
    const tooMany = Array.from({ length: 40 }, (_, i) => `Step ${i}`);
    const loaded = normalizeState({
      routines: [
        { title: "", steps: ["a"] },
        { title: "Empty", steps: ["", "  "] },
        { title: "Long", steps: tooMany },
        "garbage",
      ],
    });
    expect(loaded.routines.map((r) => r.title)).toEqual(["Long"]);
    expect(loaded.routines[0]?.steps).toHaveLength(MAX_ROUTINE_STEPS);
  });

  it("survive a backup and restore", () => {
    const original = defaultState();
    original.routines.push({ id: "r1", title: "Laundry", why: "", steps: ["Gather", "Wash"] });
    const restored = parseBackup(createBackup(original).text);
    expect(restored.ok && restored.state.routines).toEqual(original.routines);
  });
});

describe("making a routine in Plan", () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="routines"></div><div id="sheetBg"><div id="sheet"></div></div>' +
      '<div id="ground"></div><div id="call"></div><div id="lock"></div>';
    state.routines = [];
    // jsdom doesn't lay pages out, so it has no scrolling; every real browser does.
    Element.prototype.scrollIntoView = () => {};
    initSheets();
    initRoutines();
  });

  const sheetButton = (label: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button")).find(
      (b) => b.textContent === label,
    );

  it("starts with an empty state that offers to make one", () => {
    expect(document.querySelector("#routines")?.textContent).toContain("Make your own routine");
  });

  it("refuses to save without a name and says why", () => {
    openRoutineForm();
    sheetButton("Save routine")?.click();
    expect(state.routines).toHaveLength(0);
    expect(document.querySelector("#sheet .form-error")?.textContent).toBe(
      "Give the routine a name.",
    );
  });

  it("saves a named routine with its steps and shows it in Plan", () => {
    openRoutineForm();
    const inputs = document.querySelectorAll<HTMLInputElement>("#sheet input");
    inputs[0]!.value = "Getting groceries";
    inputs[1]!.value = "Write the list";
    inputs[2]!.value = "Pick the hour";
    sheetButton("Save routine")?.click();

    expect(state.routines).toHaveLength(1);
    expect(state.routines[0]).toMatchObject({
      title: "Getting groceries",
      steps: ["Write the list", "Pick the hour"],
    });
    const card = document.querySelector("#routines details");
    expect(card?.textContent).toContain("Getting groceries");
    expect(card?.textContent).toContain("2 steps");
    expect(card?.textContent).toContain("Walk me through it");
  });
});
