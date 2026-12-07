// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { runTool } from "./chatTools.js";
import { initSheets } from "./overlay.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";

const sheet = () => document.querySelector("#sheet")!;
const field = (label: string) =>
  sheet().querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
const sheetButton = (label: string) =>
  Array.from(sheet().querySelectorAll<HTMLButtonElement>("button")).find((b) =>
    b.textContent?.includes(label),
  );
const type = (label: string, value: string) => {
  const input = field(label);
  input.value = value;
  input.dispatchEvent(new Event("input"));
};
const save = () =>
  (sheetButton("Save anyway") ??
    sheetButton("Save medication") ??
    sheetButton("Save changes"))!.click();
const sheetOpen = () => document.querySelector("#sheetWrap")?.classList.contains("open") ?? false;

beforeEach(() => {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.meds = [
    {
      id: "m1",
      name: "Prazosin",
      dose: "2 mg",
      times: ["21:00"],
      log: { "2026-12-05": ["21:00"] },
    },
  ];
  state.tasks = [];
  state.sample = false;
  state.settings.hideGettingStarted = true;
  initSheets();
  initToday();
});

describe("adding a medication", () => {
  const openAdd = () => document.querySelector<HTMLButtonElement>("#addMedBtn")!.click();

  it("refuses random typing and says why", () => {
    openAdd();
    type("Medication name", "werty");
    save();
    expect(sheet().querySelector(".form-error")?.textContent).toMatch(/random typing/);
    expect(state.meds).toHaveLength(1);
  });

  it("refuses a dose with no amount and unit", () => {
    openAdd();
    type("Medication name", "Sertraline");
    type("Dose", "werterf");
    save();
    expect(sheet().querySelector(".form-error")?.textContent).toMatch(/amount and a unit/);
    expect(state.meds).toHaveLength(1);
  });

  it("saves a known medicine straight away", () => {
    openAdd();
    type("Medication name", "Sertraline");
    type("Dose", "50 mg");
    save();
    expect(state.meds.map((m) => m.name)).toEqual(["Prazosin", "Sertraline"]);
    expect(sheetOpen()).toBe(false);
  });

  it("warns about an unknown name and offers the likely one", () => {
    openAdd();
    type("Medication name", "sertralin");
    save();
    const warning = sheet().querySelector(".form-warning");
    expect(warning?.classList.contains("hide")).toBe(false);
    expect(warning?.textContent).toContain("doesn't match any medicine");
    expect(state.meds).toHaveLength(1);

    sheetButton("Use Sertraline")!.click();
    expect(field("Medication name").value).toBe("Sertraline");
    save();
    expect(state.meds.at(-1)?.name).toBe("Sertraline");
  });

  it("still saves an unknown name if the person presses Save anyway", () => {
    openAdd();
    type("Medication name", "Blue pill");
    save();
    expect(sheetButton("Save anyway")).toBeDefined();
    save();
    expect(state.meds.at(-1)?.name).toBe("Blue pill");
  });
});

describe("editing a medication", () => {
  const openEdit = () =>
    document.querySelector<HTMLButtonElement>('#medList [aria-label="Edit Prazosin"]')!.click();

  it("opens when its name is tapped, with its details filled in", () => {
    openEdit();
    expect(sheet().querySelector("h2")?.textContent).toBe("Edit medication");
    expect(field("Medication name").value).toBe("Prazosin");
    expect(field("Dose").value).toBe("2 mg");
    expect(sheet().querySelector<HTMLInputElement>('input[type="time"]')?.value).toBe("21:00");
  });

  it("saves changes in place and keeps the doses already taken", () => {
    openEdit();
    type("Dose", "3 mg");
    sheet().querySelector<HTMLInputElement>('input[type="time"]')!.value = "22:00";
    save();
    expect(state.meds).toHaveLength(1);
    expect(state.meds[0]).toMatchObject({
      id: "m1",
      name: "Prazosin",
      dose: "3 mg",
      times: ["22:00"],
    });
    expect(state.meds[0]?.log).toEqual({ "2026-12-05": ["21:00"] });
    expect(document.querySelector("#medList")?.textContent).toContain("3 mg");
  });

  it("checks the edited values with the same rules", () => {
    openEdit();
    type("Medication name", "qwerty");
    save();
    expect(sheet().querySelector(".form-error")?.textContent).toMatch(/random typing/);
    expect(state.meds[0]?.name).toBe("Prazosin");
  });
});

describe("Talk adding a medication", () => {
  it("is refused for random typing, so Claude asks the person", () => {
    const outcome = runTool("add_medication", { name: "werty", dose: "werterf", times: ["08:00"] });
    expect(outcome.isError).toBe(true);
    expect(state.meds).toHaveLength(1);
  });

  it("adds an unknown name but says to check the spelling", () => {
    const outcome = runTool("add_medication", { name: "Sertralin", times: ["08:00"] });
    expect(outcome.isError).toBeFalsy();
    expect(outcome.summary).toContain("maybe Sertraline?");
  });
});
