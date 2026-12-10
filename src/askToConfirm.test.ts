// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askToConfirm } from "./askToConfirm.js";
import { initCare } from "./care.js";
import { leaveSampleData, loadSampleData } from "./onboarding.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const browserConfirm = vi.fn(() => true);

const sheet = () => document.querySelector("#sheet")?.textContent ?? "";
const sheetOpen = () => document.querySelector("#sheetBg")?.classList.contains("open") ?? false;
const sheetButton = (label: string) => {
  const button = Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button")).find(
    (b) => b.textContent?.trim() === label,
  );
  if (!button) throw new Error(`No button "${label}" in: ${sheet()}`);
  return button;
};

beforeEach(() => {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  vi.stubGlobal("confirm", browserConfirm);
  browserConfirm.mockClear();
  state.meds = [{ id: "m1", name: "Morning pill", dose: "", times: ["08:00"], log: {} }];
  state.providers = [
    { id: "p1", name: "Dr. Rivera", role: "Prescriber", phone: "217-555-0142", ext: "", note: "" },
  ];
  state.tasks = [];
  state.notes = [];
  state.sample = false;
  state.settings.hideGettingStarted = true;
  initSheets();
  initToday();
  initCare();
});

afterEach(() => {
  vi.unstubAllGlobals();
  expect(browserConfirm).not.toHaveBeenCalled();
});

describe("the in-app question", () => {
  it("answers yes when the action button is pressed", async () => {
    const answer = askToConfirm({
      title: "Remove it?",
      detail: "Gone for good.",
      confirmLabel: "Remove",
    });
    expect(sheet()).toContain("Remove it?");
    sheetButton("Remove").click();
    await expect(answer).resolves.toBe(true);
    expect(sheetOpen()).toBe(false);
  });

  it("answers no on Keep, and on Close", async () => {
    const keep = askToConfirm({ title: "Remove it?", confirmLabel: "Remove" });
    sheetButton("Keep").click();
    await expect(keep).resolves.toBe(false);

    const closed = askToConfirm({ title: "Remove it?", confirmLabel: "Remove" });
    sheetButton("Close").click();
    await expect(closed).resolves.toBe(false);
  });
});

describe("removing a medication", () => {
  const removeMed = () =>
    document
      .querySelector<HTMLButtonElement>('#medList [aria-label="Remove Morning pill"]')!
      .click();

  it("asks inside the app, and Keep leaves it", async () => {
    removeMed();
    expect(sheet()).toContain("Remove Morning pill?");
    // Removing it here can't stop an alert already added to the phone's calendar.
    expect(sheet()).toContain("delete its alerts there as well");
    sheetButton("Keep").click();
    await Promise.resolve();
    expect(state.meds).toHaveLength(1);
  });

  it("removes it once confirmed", async () => {
    removeMed();
    sheetButton("Remove").click();
    await vi.waitFor(() => expect(state.meds).toHaveLength(0));
  });
});

describe("removing someone from the care team", () => {
  it("asks inside the app and removes them once confirmed", async () => {
    document
      .querySelector<HTMLButtonElement>('#provList [aria-label="Remove Dr. Rivera"]')!
      .click();
    expect(sheet()).toContain("Remove Dr. Rivera?");
    sheetButton("Remove").click();
    await vi.waitFor(() => expect(state.providers).toHaveLength(0));
  });
});

describe("sample data", () => {
  it("asks before replacing your own data with sample data", async () => {
    loadSampleData();
    expect(sheet()).toContain("Replace your own data with sample data?");
    sheetButton("Keep my data").click();
    await Promise.resolve();
    expect(state.sample).toBe(false);
    expect(state.meds[0]?.name).toBe("Morning pill");
  });

  it("asks before clearing sample data, and clears it once confirmed", async () => {
    state.sample = true;
    leaveSampleData();
    expect(sheet()).toContain("Clear the sample data?");
    sheetButton("Clear sample data").click();
    await vi.waitFor(() => expect(state.sample).toBe(false));
    expect(state.meds).toHaveLength(0);
  });
});

describe("Setup", () => {
  it("asks before erasing everything, and Keep erases nothing", async () => {
    openSetup();
    sheetButton("Erase everything").click();
    expect(sheet()).toContain("Erase everything on this device?");
    sheetButton("Keep my data").click();
    await Promise.resolve();
    expect(state.meds).toHaveLength(1);
  });
});
