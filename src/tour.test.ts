// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initGround } from "./ground.js";
import { initNav } from "./nav.js";
import { openWelcome } from "./onboarding.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { state } from "./store.js";
import { initToday, renderToday } from "./today.js";
import { endTour, startTour } from "./tour.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";

const card = () => document.querySelector<HTMLElement>(".tour-card");
const cardTitle = () => card()?.querySelector("h3")?.textContent;
const toastText = () => document.querySelector(".toast")?.textContent ?? "";
const button = (within: string, label: string) => {
  const match = Array.from(document.querySelectorAll<HTMLElement>(`${within} button`)).find((b) =>
    b.textContent?.includes(label),
  );
  if (!match) throw new Error(`No button "${label}" in ${within}`);
  return match;
};
const practiceCheck = () =>
  document.querySelector<HTMLButtonElement>('[aria-label="Mark done: Tick this off to try it"]');

/**
 * jsdom lays nothing out, so say an element is on screen unless it's hidden the way the app hides
 * things: a `.hide` class, or a full-only part of the app while Simple mode is on.
 */
function pretendLayout(): void {
  vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
    const hidden =
      this.closest(".hide") !== null ||
      (document.body.classList.contains("simple") && this.closest(".full-only") !== null);
    return (hidden ? [] : [new DOMRect(0, 0, 10, 10)]) as unknown as DOMRectList;
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  document.body.className = "";
  window.matchMedia ??= () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  window.scrollTo = () => {};
  window.scrollBy = () => {};
  Element.prototype.scrollIntoView = () => {};
  state.tasks = [];
  state.meds = [];
  state.sample = false;
  state.settings.celebrations = true;
  state.settings.hideGettingStarted = true;
  pretendLayout();
  initSheets();
  initNav();
  initGround();
  initToday();
  renderToday();
});

afterEach(() => {
  endTour(false, { quiet: true });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the first open", () => {
  it("asks about the tour after the welcome, and skipping says where to find it", () => {
    openWelcome();
    button("#sheet", "Start with my own").click();
    expect(document.querySelector("#sheet")?.textContent).toContain("Want a quick tour?");
    expect(card()).toBeNull();

    button("#sheet", "Skip for now").click();
    expect(card()).toBeNull();
    expect(toastText()).toContain("any time from Setup");
  });

  it('"Show me around" starts the tour', () => {
    openWelcome();
    button("#sheet", "Start with my own").click();
    button("#sheet", "Show me around").click();
    expect(cardTitle()).toBe("Today");
  });
});

describe("going through the tour", () => {
  it("has a practice task, Ground me to try, and ends in a celebration with nothing left behind", () => {
    startTour();
    expect(cardTitle()).toBe("Today");
    expect(practiceCheck()).not.toBeNull();
    expect(card()?.textContent).toContain("Skip this step");

    practiceCheck()!.click();
    expect(toastText()).toContain("That's how you tick things off.");
    expect(card()?.textContent).toContain("Real tasks and doses tick off the same way.");
    // The practice task is only on screen, never in the saved list.
    expect(state.tasks).toEqual([]);

    button(".tour-card", "Next").click();
    expect(cardTitle()).toBe("Ground me");
    expect(practiceCheck()).toBeNull();

    document.getElementById("groundBtn")!.click();
    vi.advanceTimersByTime(300);
    document.getElementById("gClose")!.click();
    vi.advanceTimersByTime(300);
    expect(toastText()).toContain("You know where it is now.");
    expect(card()?.textContent).toContain("always here at the bottom");

    for (const title of ["Talk", "Plan", "Care", "Setup"]) {
      button(".tour-card", "Next").click();
      expect(cardTitle()).toBe(title);
    }
    button(".tour-card", "Finish").click();
    expect(card()).toBeNull();
    expect(document.querySelector(".tour")).toBeNull();
    expect(toastText()).toContain("You're all set.");
  });

  it("can be skipped at any stop, taking the practice task with it", () => {
    startTour();
    button(".tour-card", "Skip tour").click();
    expect(card()).toBeNull();
    expect(practiceCheck()).toBeNull();
    expect(toastText()).toContain("any time from Setup");
  });

  it("leaves out Plan and Care in Simple mode, where they're hidden", () => {
    document.body.classList.add("simple");
    startTour();
    const titles = [cardTitle()];
    button(".tour-card", "Skip this step").click();
    titles.push(cardTitle());
    button(".tour-card", "Skip this step").click();
    while (card()?.textContent?.includes("Next")) {
      titles.push(cardTitle());
      button(".tour-card", "Next").click();
    }
    titles.push(cardTitle());
    expect(titles).toEqual(["Today", "Ground me", "Talk", "Setup"]);
  });
});

describe("Setup", () => {
  it("can start the tour again", () => {
    openSetup();
    button("#sheet", "Show me around").click();
    expect(cardTitle()).toBe("Today");
  });
});
