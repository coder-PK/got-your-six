// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initCare } from "./care.js";
import { LUMEN_KEY_STORAGE } from "./browserKey.js";
import { initChat } from "./chat.js";
import { openCrisis } from "./help.js";
import { initNav, show } from "./nav.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const sheet = () => document.querySelector("#sheet")?.textContent ?? "";
const sheetButton = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button")).find((b) =>
    b.textContent?.includes(label),
  );

const save = vi.fn(async () => ({ status: "saved" as const }));
const writeText = vi.fn(async () => {});

/** Pretend to be a phone (finger) or a laptop, optionally inside claude.ai. */
function pretend({ phone, insideClaude }: { phone: boolean; insideClaude: boolean }): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("coarse") ? phone : false,
    addEventListener() {},
    removeEventListener() {},
  }));
  if (insideClaude) {
    vi.stubGlobal("claude", {
      use: async (name: string) => (name === "downloads" ? { save } : null),
    });
  }
}

function startApp(): void {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  state.meds = [{ id: "m1", name: "Sertraline", dose: "50 mg", times: ["08:00"], log: {} }];
  state.providers = [
    { id: "p1", name: "Dr. Rivera", role: "Prescriber", phone: "217-555-0142", ext: "", note: "" },
  ];
  state.contacts = [];
  state.tasks = [];
  state.chat = [];
  state.sample = false;
  state.settings.hideGettingStarted = true;
  initSheets();
  initNav();
  initToday();
  initCare();
  initChat();
}

beforeEach(() => {
  save.mockClear();
  writeText.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("calls on a phone inside claude.ai", () => {
  beforeEach(() => {
    pretend({ phone: true, insideClaude: true });
    startApp();
  });

  it("a care team Call button shows the number to copy, instead of doing nothing", () => {
    document.querySelector<HTMLAnchorElement>("#provList a.callnow")!.click();
    expect(sheet()).toContain("217-555-0142");
    expect(sheet()).toContain("inside claude.ai");
    expect(sheetButton("Copy number")).toBeDefined();
    expect(document.querySelector("#call")?.classList.contains("open")).toBe(false);
  });

  it("still offers to try calling, in case the phone allows it", () => {
    document.querySelector<HTMLAnchorElement>("#provList a.callnow")!.click();
    const tryCall = document.querySelector<HTMLAnchorElement>('#sheet a[href^="tel:"]');
    expect(tryCall?.getAttribute("href")).toBe("tel:2175550142");
  });

  it("Copy number puts the number on the clipboard", async () => {
    document.querySelector<HTMLAnchorElement>("#provList a.callnow")!.click();
    sheetButton("Copy number")!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("217-555-0142"));
  });

  it("the crisis lines say the same, never that this is a computer", () => {
    openCrisis();
    Array.from(document.querySelectorAll<HTMLAnchorElement>("#sheet a"))
      .find((a) => a.textContent?.includes("Call 988"))!
      .click();
    expect(sheet()).toContain("inside claude.ai");
    expect(sheet()).not.toContain("This computer");
  });

  it("the calendar button lists the reminders to add by hand, since claude.ai can't save calendar files", () => {
    const createUrl = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", { ...URL, createObjectURL: createUrl, revokeObjectURL() {} });
    Array.from(document.querySelectorAll<HTMLButtonElement>("#medActions button"))
      .find((b) => b.textContent?.includes("calendar"))!
      .click();
    expect(sheet()).toContain("Sertraline");
    expect(sheet()).toContain("8:00 AM");
    expect(sheetButton("Copy reminders")).toBeDefined();
    expect(createUrl).not.toHaveBeenCalled();
  });

  it("a backup is saved through claude.ai's own save prompt", async () => {
    openSetup();
    sheetButton("Download a backup")!.click();
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    const [request] = save.mock.calls[0] as unknown as [{ filename: string; data: string }];
    expect(request.filename).toMatch(/\.json$/);
    expect(request.data).toContain("got-your-six");
  });
});

describe("calls on a phone on the app's own website", () => {
  it("dial for real: the Call link is left alone", () => {
    pretend({ phone: true, insideClaude: false });
    startApp();
    const link = document.querySelector<HTMLAnchorElement>("#provList a.callnow")!;
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });
});

describe("opening Talk", () => {
  beforeEach(() => {
    pretend({ phone: true, insideClaude: false });
    // On the website Talk shows the conversation once a Lumen key is saved.
    localStorage.setItem(LUMEN_KEY_STORAGE, `sk_${"Q7r-t9Z_".repeat(5)}x1y`);
  });

  it("stays at the top when there's only the welcome, instead of jumping to the bottom", () => {
    vi.useFakeTimers();
    startApp();
    const scrollTo = vi.fn();
    vi.stubGlobal("scrollTo", scrollTo);
    show("talk");
    vi.advanceTimersByTime(500);
    // Opening a tab resets to the top with scrollTo(0, 0); a jump to the bottom is the
    // object form scrollTo({ top: pageHeight }). The page has no height in tests, so look
    // for the jump itself rather than where it lands.
    const jumpedDown = scrollTo.mock.calls.some((call) => {
      const [arg] = call as unknown[];
      return typeof arg === "object" && arg !== null && "top" in arg;
    });
    expect(jumpedDown).toBe(false);
    vi.useRealTimers();
  });

  it("brings the latest message into view when there's a conversation", () => {
    vi.useFakeTimers();
    // jsdom has no scrollIntoView; every real browser does. Record what gets scrolled to.
    const seen: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push(this.textContent ?? "");
    };
    startApp();
    state.chat = [
      { role: "user", content: "hello" },
      { role: "assistant", content: "Hi. What's going on?" },
    ];
    initChat();
    show("talk");
    vi.advanceTimersByTime(500);
    expect(seen.at(-1)).toContain("What's going on?");
    vi.useRealTimers();
  });
});
