// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { normalizeState } from "./normalize.js";
import { currentView, initNav, show } from "./nav.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { initSimpleMode } from "./simpleMode.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";

/** What the person can see: simple mode hides everything marked full-only (styles.css). */
function onScreen(selector: string): boolean {
  const element = document.querySelector(selector);
  if (!element) return false;
  return !(document.body.classList.contains("simple") && element.closest(".full-only"));
}
const button = (scope: string, label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(`${scope} button`)).find((b) =>
    b.textContent?.includes(label),
  );

function startApp(simple: boolean): void {
  vi.stubGlobal("scrollTo", () => {});
  document.body.className = "";
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.meds = [{ id: "m1", name: "Sertraline", dose: "50 mg", times: ["08:00"], log: {} }];
  state.tasks = [{ id: "t1", title: "Open the mail", note: "", done: false, day: "" }];
  state.settings.simple = simple;
  initSheets();
  initNav();
  initToday();
  initSimpleMode();
}

describe("simple mode", () => {
  beforeEach(() => startApp(false));

  it("is off at first, and offered at the top of Today, above everything due", () => {
    expect(onScreen('.tab[data-view="plan"]')).toBe(true);
    expect(button("#simpleSlot", "Switch to simple mode")).toBeDefined();
    const slot = document.querySelector("#simpleSlot")!;
    const due = document.querySelector("#dueSlot")!;
    expect(slot.compareDocumentPosition(due) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(button("#simpleSlot", "Call for help")).toBeUndefined();
  });

  it("keeps only medications, Ground me and Talk on screen", () => {
    button("#simpleSlot", "Switch to simple mode")!.click();
    expect(state.settings.simple).toBe(true);
    // Kept
    expect(onScreen("#medList")).toBe(true);
    expect(document.querySelector("#medList")?.textContent).toContain("Sertraline");
    expect(onScreen("#dueSlot")).toBe(true);
    expect(onScreen("#taskBlock")).toBe(true);
    expect(document.querySelector("#taskList")?.textContent).toContain("Open the mail");
    expect(onScreen('.tab[data-view="today"]')).toBe(true);
    expect(onScreen('.tab[data-view="talk"]')).toBe(true);
    expect(onScreen("#groundBtn")).toBe(true);
    // Hidden
    expect(onScreen('.tab[data-view="plan"]')).toBe(false);
    expect(onScreen('.tab[data-view="care"]')).toBe(false);
    expect(onScreen("#notesBlock")).toBe(false);
    expect(onScreen("#checkinBlock")).toBe(false);
    expect(onScreen("#noticeSlot")).toBe(false);
  });

  it("has a button to call for help, since Care's crisis numbers are hidden", () => {
    button("#simpleSlot", "Switch to simple mode")!.click();
    button("#simpleSlot", "Call for help now")!.click();
    const sheet = document.querySelector("#sheet")?.textContent ?? "";
    expect(sheet).toContain("Getting help right now");
    expect(sheet).toContain("988");
    expect(sheet).toContain("911");
  });

  it("deletes nothing, and Show everything brings it all back", () => {
    button("#simpleSlot", "Switch to simple mode")!.click();
    button("#simpleSlot", "Show everything")!.click();
    expect(state.settings.simple).toBe(false);
    expect(onScreen("#notesBlock")).toBe(true);
    expect(onScreen('.tab[data-view="care"]')).toBe(true);
    expect(document.querySelector("#taskList")?.textContent).toContain("Open the mail");
  });

  it("moves someone on Plan or Care back to Today, since those tabs disappear", () => {
    show("care");
    button("#simpleSlot", "Switch to simple mode")!.click();
    expect(currentView()).toBe("today");
  });

  it("can be switched on from Setup", () => {
    openSetup();
    const toggle = Array.from(document.querySelectorAll<HTMLLabelElement>("#sheet label.sw"))
      .find((label) => label.textContent?.includes("Simple mode"))!
      .querySelector("input")!;
    toggle.checked = true;
    toggle.dispatchEvent(new Event("change"));
    expect(state.settings.simple).toBe(true);
    expect(document.body.classList.contains("simple")).toBe(true);
  });

  it("is remembered the next time the app opens, and in backups", () => {
    const saved = normalizeState(
      JSON.parse(JSON.stringify({ ...state, settings: { simple: true } })),
    );
    expect(saved.settings.simple).toBe(true);
    expect(normalizeState({}).settings.simple).toBe(false);
  });
});

describe("opening the app with simple mode already on", () => {
  it("starts simple, with the way back on Today", () => {
    startApp(true);
    expect(onScreen('.tab[data-view="plan"]')).toBe(false);
    expect(button("#simpleSlot", "Show everything")).toBeDefined();
  });
});
