// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { calmTally, calmTallyText, recordGrounded } from "./calm.js";
import { initCare, openCall } from "./care.js";
import { initGround, openGround } from "./ground.js";
import { normalizeState } from "./normalize.js";
import { initSheets } from "./overlay.js";
import { buildSampleState } from "./sampleData.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 6, 20, 0).getTime();

const buttonIn = (selector: string, label: string) => {
  const match = Array.from(document.querySelectorAll<HTMLElement>(`${selector} button`)).find((b) =>
    b.textContent?.includes(label),
  );
  if (!match) throw new Error(`No button "${label}" in ${selector}`);
  return match;
};
const toastNode = () => document.querySelector<HTMLElement>(".toast");
const call = (t: number) => ({
  t,
  who: "Sample Pharmacy",
  reason: "Refill",
  spokeTo: "",
  outcome: "",
});

beforeEach(() => {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  window.matchMedia ??= () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  state.grounded = [];
  state.calllog = [];
  state.meds = [];
  state.tasks = [];
  state.contacts = [];
  state.settings.celebrations = true;
  state.settings.hideGettingStarted = true;
  state.providers = [
    { id: "p1", name: "Sample Pharmacy", role: "Pharmacy", phone: "555-0187", ext: "", note: "" },
  ];
  initSheets();
  initGround();
  initCare();
  initToday();
});

describe("the calm tally", () => {
  it("counts Ground me sessions and calls from the last 7 days only", () => {
    state.grounded = [NOW - 8 * DAY, NOW - 2 * DAY, NOW - 60_000];
    state.calllog = [call(NOW - 10 * DAY), call(NOW - DAY)];
    expect(calmTally(NOW)).toEqual({ grounded: 2, calls: 1 });
  });

  it("reads naturally, and says nothing when there's nothing to count", () => {
    expect(calmTallyText({ grounded: 3, calls: 1 })).toBe(
      "Last 7 days: grounded yourself 3 times · 1 call",
    );
    expect(calmTallyText({ grounded: 1, calls: 0 })).toBe("Last 7 days: grounded yourself 1 time");
    expect(calmTallyText({ grounded: 0, calls: 2 })).toBe("Last 7 days: 2 calls");
    expect(calmTallyText({ grounded: 0, calls: 0 })).toBe("");
  });

  it("shows under the date on Today, and stays hidden while empty", () => {
    expect(document.querySelector("#calmTally")?.classList.contains("hide")).toBe(true);
    recordGrounded();
    initToday();
    const tally = document.querySelector("#calmTally");
    expect(tally?.classList.contains("hide")).toBe(false);
    expect(tally?.textContent).toBe("Last 7 days: grounded yourself 1 time");
  });

  it("survives saving and loading, keeping the newest sessions and dropping junk", () => {
    const many = Array.from({ length: 250 }, (_, i) => i + 1);
    const loaded = normalizeState({
      grounded: ["x", null, ...many],
    });
    expect(loaded.grounded).toHaveLength(200);
    expect(loaded.grounded[0]).toBe(51);
    expect(loaded.grounded.at(-1)).toBe(250);
    expect(normalizeState({ grounded: ["x", null, 5] }).grounded).toEqual([5]);
  });

  it("is already showing in the sample data, so a classmate sees it count up", () => {
    const sample = buildSampleState("2026-12-06", new Date(NOW));
    state.grounded = sample.grounded;
    expect(calmTally(NOW).grounded).toBe(2);
  });
});

describe("feeling better after Ground me", () => {
  const finishBreathing = () => {
    openGround("breathe");
    buttonIn("#gBody", "That's enough").click();
  };

  it("counts the session and says so quietly, with no confetti", () => {
    finishBreathing();
    expect(state.grounded).toHaveLength(1);
    buttonIn("#gBody", "Better. I'm alright.").click();
    expect(document.querySelector("#ground")?.classList.contains("open")).toBe(false);
    expect(toastNode()?.classList.contains("calm")).toBe(true);
    expect(document.querySelector(".confetti-layer")).toBeNull();
    expect(document.querySelector("#calmTally")?.textContent).toContain("grounded yourself 1 time");
  });

  it("still counts when it didn't help, and says trying counts", () => {
    finishBreathing();
    buttonIn("#gBody", "No change.").click();
    expect(state.grounded).toHaveLength(1);
    expect(document.querySelector("#gBody")?.textContent).toContain("You tried, and that counts.");
  });
});

describe("making a call from Care", () => {
  const practiceCall = () => {
    openCall("refill");
    buttonIn("#cBody", "Sample Pharmacy").click();
    document.querySelector<HTMLElement>("#cBody a.big-call")!.click();
    buttonIn("#cBody", "End call").click();
  };

  it("acknowledges a saved practice call quietly and adds it to the tally", () => {
    practiceCall();
    buttonIn("#cBody", "Save and close").click();
    expect(toastNode()?.classList.contains("calm")).toBe(true);
    expect(toastNode()?.textContent).toMatch(/practice/i);
    expect(document.querySelector("#calmTally")?.textContent).toContain("1 call");
  });

  it("says trying counts when they couldn't get through", () => {
    practiceCall();
    buttonIn("#cBody", "Couldn't get through").click();
    expect(toastNode()?.textContent).toContain("Trying counts");
    expect(calmTally().calls).toBe(1);
  });
});
