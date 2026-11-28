// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openCrisis } from "./help.js";
import { initSheets, openSheet } from "./overlay.js";
import { buildSampleState } from "./sampleData.js";
import { state } from "./store.js";
import { doseTiming } from "./medStatus.js";
import { sampleTips } from "./today.js";

const sheetText = () => document.querySelector("#sheet")?.textContent ?? "";
const sheetOpen = () => document.querySelector("#sheetBg")?.classList.contains("open") ?? false;

function clickLink(label: string): void {
  const link = Array.from(document.querySelectorAll<HTMLAnchorElement>("#sheet a")).find((a) =>
    a.textContent?.includes(label),
  );
  if (!link) throw new Error(`No link "${label}"`);
  link.click();
}

beforeEach(() => {
  document.body.innerHTML =
    '<button id="groundBtn"></button><div id="sheetBg"><div id="sheet"></div></div>' +
    '<div id="ground"></div><div id="call"></div><div id="lock"></div>';
  state.contacts = [{ name: "Alex", phone: "217-555-0123" }];
  initSheets();
});

describe("crisis lines on a computer", () => {
  it("Call 988 says to use a phone, shows the number, and offers the online chat", () => {
    openCrisis();
    clickLink("Call 988");
    expect(sheetText()).toContain("988");
    expect(sheetText()).toContain("can't make calls");
    expect(document.querySelector('#sheet a[href^="https://988lifeline.org"]')).not.toBeNull();
    expect(sheetText()).not.toContain("Practice");
  });

  it("Text 988 says to text from a phone", () => {
    openCrisis();
    clickLink("Text 988");
    expect(sheetText()).toContain("Text 988 from your phone");
  });

  it("calling one of your people shows their number", () => {
    openCrisis();
    clickLink("Alex");
    expect(sheetText()).toContain("can't make calls");
    expect(sheetText()).toContain("217-555-0123");
  });

  it("has a way back to all the crisis lines", () => {
    openCrisis();
    clickLink("Call 988");
    expect(sheetText()).not.toContain("Getting help right now");
    const back = Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button")).find(
      (b) => b.textContent?.includes("All crisis lines"),
    );
    back?.click();
    expect(sheetText()).toContain("Getting help right now");
  });

  it("keeps the real phone links for phones", () => {
    openCrisis();
    const hrefs = Array.from(document.querySelectorAll("#sheet a")).map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).toContain("tel:988");
    expect(hrefs).toContain("sms:988");
  });
});

describe("Ground me from inside a form", () => {
  it("every form has a Ground me button that closes it and opens Ground me in one tap", () => {
    const groundButton = document.querySelector<HTMLButtonElement>("#groundBtn")!;
    const opened = vi.fn();
    groundButton.onclick = opened;
    openSheet((sheet) => sheet.appendChild(document.createElement("input")));
    const quick = Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button")).find(
      (b) => b.textContent === "Ground me",
    );
    expect(quick).toBeDefined();
    quick?.click();
    expect(sheetOpen()).toBe(false);
    expect(opened).toHaveBeenCalled();
  });
});

describe("sample data", () => {
  it("schedules a dose just before now, so ticking it is on time", () => {
    const now = new Date("2026-11-27T15:42:00");
    const sample = buildSampleState("2026-11-27", now);
    const first = sample.meds[0];
    expect(first?.times[0] && doseTiming(first.times[0], now)).toBe("on-time");
    expect(first?.times[0] && first.times[0] <= "15:42").toBe(true);
  });
});

describe("things to try with sample data", () => {
  it("suggests Talk only where Talk works", () => {
    expect(sampleTips(true).join(" ")).toMatch(/Talk/);
    expect(sampleTips(false).join(" ")).not.toMatch(/Talk/);
  });
});
