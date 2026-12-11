// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildContext } from "./chat.js";
import { defaultState, MAX_GOOD, normalizeState } from "./normalize.js";
import { loadSampleData } from "./onboarding.js";
import { initSheets } from "./overlay.js";
import { flushSave, load, state } from "./store.js";
import { initToday } from "./today.js";
import { openWeek } from "./weekView.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const NOW = new Date(2026, 11, 10, 14, 0);
const at = (daysAgo: number) => new Date(2026, 11, 10 - daysAgo, 12).getTime();

const box = () => document.querySelector<HTMLInputElement>("#goodBox")!;
const listed = () => document.querySelector("#goodList")?.textContent ?? "";
const sheet = () => document.querySelector<HTMLElement>("#sheet")!;
const cards = () => Array.from(sheet().querySelectorAll(".good-cards p"), (p) => p.textContent);
const press = (within: ParentNode, words: string) =>
  Array.from(within.querySelectorAll("button"))
    .find(
      (b) => b.textContent?.trim() === words || b.getAttribute("aria-label")?.startsWith(words),
    )!
    .click();
const plant = (text: string) => {
  box().value = text;
  document.querySelector<HTMLFormElement>("#goodForm")!.requestSubmit();
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  localStorage.clear();
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  window.matchMedia ??= () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  Object.assign(state, defaultState());
  initSheets();
  initToday();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("one good thing", () => {
  it("is listed on Today, grows a sunflower, and shows its words when tapped", () => {
    plant("  The coffee was good ");
    expect(listed()).toContain("The coffee was good");
    expect(box().value).toBe("");

    press(document.querySelector(".toast")!, "See it");
    const today = Array.from(sheet().querySelectorAll<HTMLElement>(".plant")).at(-1)!;
    expect(today.querySelectorAll(".bloom.kind-good")).toHaveLength(1);
    expect(sheet().querySelector(".garden-day")?.textContent).toContain("The coffee was good");
  });

  it("is still there after the app is closed and opened again", () => {
    plant("The coffee was good");
    flushSave();
    Object.assign(state, defaultState());
    load();
    expect(state.good).toEqual([{ t: NOW.getTime(), text: "The coffee was good" }]);
  });

  it("asks for a word or two instead of planting nothing", () => {
    plant("   ");
    expect(state.good).toEqual([]);
    expect(document.querySelector("#goodError")?.classList.contains("hide")).toBe(false);
    box().value = "Sun";
    box().dispatchEvent(new Event("input"));
    expect(document.querySelector("#goodError")?.classList.contains("hide")).toBe(true);
  });

  it("shows only today's on Today, and keeps what's half-typed when the screen redraws", () => {
    state.good = [{ t: at(1), text: "Slept well" }];
    plant("Sunshine");
    box().value = "half a thou";
    plant("A second one");
    expect(listed()).not.toContain("Slept well");
    expect(listed()).toContain("Sunshine");
    box().value = "half a thou";
    press(document.querySelector("#goodList")!, "Remove: Sunshine");
    expect(box().value).toBe("half a thou");
  });

  it("can be taken back, and put back with Undo", () => {
    plant("The coffee was good");
    press(document.querySelector("#goodList")!, "Remove");
    expect(state.good).toEqual([]);
    press(document.querySelector(".toast")!, "Undo");
    expect(listed()).toContain("The coffee was good");
  });

  it("can be read again in the garden, newest first, for the week and for the month", () => {
    state.good = [
      { t: at(40), text: "Long ago" },
      { t: at(20), text: "My sister called" },
      { t: at(3), text: "Slept well" },
      { t: at(1), text: "A friendly dog" },
    ];
    openWeek();
    expect(cards()).toEqual(["A friendly dog", "Slept well"]);
    press(sheet(), "4 weeks");
    expect(cards()).toEqual(["A friendly dog", "Slept well", "My sister called"]);
    expect(sheet().textContent).toContain("You grew 3 flowers.");
  });

  it("can be removed from the garden later on, which takes the sunflower with it", () => {
    state.good = [{ t: at(20), text: "Someone I don't want to think about" }];
    openWeek();
    press(sheet(), "4 weeks");
    press(sheet(), "Remove");
    expect(cards()).toEqual([]);
    expect(sheet().querySelector(".bloom.kind-good")).toBeNull();
    press(document.querySelector(".toast")!, "Undo");
    expect(cards()).toHaveLength(1);
    expect(sheet().querySelectorAll(".hill .bloom.kind-good")).toHaveLength(1);
  });

  it("stays on the week being visited from the meadow when one is removed", () => {
    state.good = [
      { t: at(8), text: "One" },
      { t: at(9), text: "Two" },
    ];
    openWeek();
    press(sheet(), "4 weeks");
    sheet().querySelectorAll<HTMLElement>(".hill")[2]!.click();
    press(sheet(), "Remove: Two");
    expect(cards()).toEqual(["One"]);
    expect(sheet().textContent).toContain("Back to all 4 weeks");
  });

  it("is shown as plain text, never as part of the page", () => {
    plant("<img src=x onerror=alert(1)>");
    openWeek();
    expect(document.querySelector("#goodList img, #sheet img")).toBeNull();
    expect(cards()).toEqual(["<img src=x onerror=alert(1)>"]);
  });

  it("is never sent to Talk", () => {
    plant("A private good thing");
    expect(buildContext()).not.toContain("A private good thing");
  });

  it("asks before sample data replaces it", () => {
    plant("The coffee was good");
    void loadSampleData();
    expect(document.body.textContent).toContain("Replace your own data with sample data?");
    expect(state.good).toHaveLength(1);
  });

  it("keeps the newest from a backup, and drops anything that isn't one", () => {
    const many = Array.from({ length: MAX_GOOD + 5 }, (_, i) => ({ t: i, text: `Thing ${i}` }));
    const { good } = normalizeState({ good: many });
    expect(good).toHaveLength(MAX_GOOD);
    expect(good.at(-1)?.text).toBe(`Thing ${MAX_GOOD + 4}`);
    expect(
      normalizeState({ good: ["x", null, { t: 1 }, { t: 1, text: " " }, { t: 2, text: "Yes" }] })
        .good,
    ).toEqual([{ t: 2, text: "Yes" }]);
  });
});
