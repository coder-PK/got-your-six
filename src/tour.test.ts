// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initGround } from "./ground.js";
import { initNav } from "./nav.js";
import { openWelcome } from "./onboarding.js";
import { closeSheet, initSheets } from "./overlay.js";
import { renderPlaybooks } from "./playbooks.js";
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
const practice = () => document.getElementById("tourPractice");

/** Press whichever way forward the card offers. */
function advance(): void {
  const forward = Array.from(document.querySelectorAll<HTMLElement>(".tour-card button")).find(
    (b) => /Next|Finish|Skip this step/.test(b.textContent ?? ""),
  );
  forward!.click();
}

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
  renderPlaybooks();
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
  it("has a practice at every stop, and ends in a celebration with nothing left behind", () => {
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

    button(".tour-card", "Next").click();
    expect(cardTitle()).toBe("Talk");
    button("#tourPractice", "Add a task: call the pharmacy").click();
    expect(practice()?.textContent).toContain("Added task: Call the pharmacy (practice)");
    expect(toastText()).toContain("That's how you ask Talk");
    expect(state.tasks).toEqual([]);
    expect(state.chat).toEqual([]);

    button(".tour-card", "Next").click();
    expect(cardTitle()).toBe("Plan");
    button("#playbooks", "Walk me through it").click();
    vi.advanceTimersByTime(300);
    document.getElementById("gClose")!.click();
    vi.advanceTimersByTime(300);
    expect(toastText()).toContain("One step at a time.");

    button(".tour-card", "Next").click();
    expect(cardTitle()).toBe("Care");
    button("#tourPractice", "I need a refill").click();
    expect(practice()?.textContent).toContain("I'd like to request a refill");
    expect(toastText()).toContain("The hardest sentence is written");

    button(".tour-card", "Next").click();
    expect(cardTitle()).toBe("Setup");
    openSetup();
    vi.advanceTimersByTime(300);
    closeSheet();
    vi.advanceTimersByTime(1000);
    expect(toastText()).toContain("where the settings are");

    button(".tour-card", "Finish").click();
    expect(card()).toBeNull();
    expect(document.querySelector(".tour")).toBeNull();
    expect(document.querySelector(".tour-ring")).toBeNull();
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
    const titles: (string | null | undefined)[] = [];
    while (card()) {
      titles.push(cardTitle());
      advance();
    }
    expect(titles).toEqual(["Today", "Ground me", "Talk", "Setup"]);
  });
});

describe("what Talk runs on", () => {
  const finishTalkPractice = () => {
    startTour();
    advance();
    advance();
    button("#tourPractice", "Add a task: call the pharmacy").click();
    return card()?.textContent;
  };
  const host = window as unknown as { claude?: unknown };
  afterEach(() => {
    delete host.claude;
  });

  it("names the person's Lumen key on the website", () => {
    expect(finishTalkPractice()).toContain("your own free Lumen key");
  });

  it("names the person's Claude account on claude.ai, where there's no key", () => {
    host.claude = { use: () => Promise.resolve(null) };
    const text = finishTalkPractice();
    expect(text).toContain("your own Claude account");
    expect(text).not.toContain("Lumen");
  });
});

describe("scrolling during the tour", () => {
  it("only scrolls as far as keeps the practice between the header and the card", () => {
    // Pretend layout: the practice moves with the page; the header, card and tab bar don't.
    let scrollY = 0;
    window.scrollBy = ((_x: number, y: number) => {
      scrollY += y;
    }) as typeof window.scrollBy;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      if (this.id === "tourPractice") return new DOMRect(0, 100 - scrollY, 300, 120);
      if (this.matches("header")) return new DOMRect(0, 0, 300, 55);
      if (this.classList.contains("tour-card")) return new DOMRect(0, 480, 300, 180);
      if (this.classList.contains("rail")) return new DOMRect(0, 740, 300, 72);
      return new DOMRect(0, 0, 0, 0);
    });
    const practiceTop = () => 100 - scrollY;
    startTour();

    scrollY = 2000; // scrolled far down
    window.dispatchEvent(new Event("scroll"));
    expect(practiceTop()).toBe(55 + 8); // held just under the header

    scrollY = -2000; // scrolled far up
    window.dispatchEvent(new Event("scroll"));
    expect(practiceTop() + 120).toBe(480 - 8); // held just above the card
  });
});

describe("Setup", () => {
  it("can start the tour again", () => {
    openSetup();
    button("#sheet", "Show me around").click();
    expect(cardTitle()).toBe("Today");
  });
});
