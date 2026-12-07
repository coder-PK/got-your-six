// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initNav, currentView, show } from "./nav.js";
import { initSheets } from "./overlay.js";
import { remindersOnForNewWindowsInstall, startReminders } from "./reminders.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";

/** Records every notification the app shows, like Windows would. */
class FakeNotification {
  static permission = "granted";
  static shown: FakeNotification[] = [];
  onclick: (() => void) | null = null;
  constructor(
    readonly title: string,
    readonly options: { body?: string; icon?: string },
  ) {
    FakeNotification.shown.push(this);
  }
}

function startApp(): void {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  initSheets();
  initNav();
}

beforeEach(() => {
  FakeNotification.shown = [];
  vi.stubGlobal("Notification", FakeNotification);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("medication reminders in the Windows app", () => {
  it("shows a notification when a dose comes due, and clicking it brings the app back on Today", async () => {
    const showWindow = vi.fn(async () => {});
    vi.stubGlobal("desktopApp", { showWindow });
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 6, 14, 1));
    startApp();
    show("plan");
    state.meds = [{ id: "m2", name: "Evening pill", dose: "1 tablet", times: ["14:00"], log: {} }];
    state.settings.notify = true;

    startReminders(() => {});
    await vi.waitFor(() => expect(FakeNotification.shown).toHaveLength(1));
    const [reminder] = FakeNotification.shown;
    expect(reminder?.title).toBe("Time for Evening pill");
    expect(reminder?.options.icon).toMatch(/icon-192\.png$/);

    reminder?.onclick?.();
    expect(showWindow).toHaveBeenCalled();
    expect(currentView()).toBe("today");
  });

  it("are switched on for a new install, before the welcome screen", () => {
    vi.stubGlobal("desktopApp", { showWindow: vi.fn() });
    state.settings.notify = false;
    state.settings.welcomed = false;
    remindersOnForNewWindowsInstall();
    expect(state.settings.notify).toBe(true);
  });

  it("stay off if someone who's already using the app turned them off", () => {
    vi.stubGlobal("desktopApp", { showWindow: vi.fn() });
    state.settings.notify = false;
    state.settings.welcomed = true;
    remindersOnForNewWindowsInstall();
    expect(state.settings.notify).toBe(false);
  });

  it("aren't switched on by themselves on the website", () => {
    state.settings.notify = false;
    state.settings.welcomed = false;
    remindersOnForNewWindowsInstall();
    expect(state.settings.notify).toBe(false);
  });
});

describe("Today for someone new", () => {
  beforeEach(() => {
    startApp();
    state.meds = [];
    state.tasks = [];
    state.notes = [];
    state.providers = [];
    state.sample = false;
    state.settings.hideGettingStarted = false;
    state.settings.triedGround = false;
    initToday();
  });

  it("offers sample data in the getting-started card, not only on the first welcome", async () => {
    const offer = Array.from(
      document.querySelectorAll<HTMLButtonElement>("#noticeSlot button"),
    ).find((b) => b.textContent?.includes("sample data"));
    expect(offer).toBeDefined();
    offer!.click();
    await vi.waitFor(() => expect(state.sample).toBe(true));
  });

  it("explains the check-in, and picking 5 does open Ground me as it says", () => {
    const help = document.querySelector("#checkinHelp")?.textContent ?? "";
    expect(help).toContain("Losing it");
    expect(help).toContain("opens Ground me");
    document.querySelector<HTMLButtonElement>('#scale button[data-v="5"]')!.click();
    expect(document.querySelector("#ground")?.classList.contains("open")).toBe(true);
  });

  it("says that closing the app doesn't lose anything", () => {
    const foot = document.querySelector("#view-today > .foot")?.textContent ?? "";
    expect(foot.replace(/\s+/g, " ")).toContain("closing the app doesn't lose anything");
  });
});
