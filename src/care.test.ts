// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { initCare, openCall } from "./care.js";
import { state } from "./store.js";

const callText = () => document.querySelector("#cBody")?.textContent ?? "";

function buttonIn(selector: string, label: string): HTMLElement {
  const match = Array.from(document.querySelectorAll<HTMLElement>(`${selector} button`)).find((b) =>
    b.textContent?.includes(label),
  );
  if (!match) throw new Error(`No button "${label}" in ${selector}`);
  return match;
}

describe("the big Call button on a computer", () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="reasonTiles"></div><div id="provList"></div><div id="ladder"></div>' +
      '<div id="ladderNote"></div><div id="callLog"></div><button id="addProvBtn"></button>' +
      '<button id="groundBtn"></button>' +
      '<div id="call"><button id="cBack"></button><button id="cGround"></button><button id="cCrisis"></button>' +
      '<button id="cClose"></button><div id="cBody"></div></div>' +
      '<div id="sheetBg"><div id="sheet"></div></div><div id="ground"></div><div id="lock"></div>';
    state.providers = [
      {
        id: "p1",
        name: "Sample Pharmacy",
        role: "Pharmacy",
        phone: "555-0187",
        ext: "2",
        note: "",
      },
    ];
    initCare();
    openCall("refill");
    buttonIn("#cBody", "Sample Pharmacy").click();
  });

  it("opens a practice call screen with who is being called, instead of doing nothing", () => {
    document.querySelector<HTMLElement>("#cBody a.big-call")!.click();
    expect(callText()).toContain("Practice call");
    expect(callText()).toContain("Sample Pharmacy");
    expect(callText()).toContain("555-0187");
    expect(callText()).toContain("extension 2");
    expect(callText()).toContain("No call is being made");
  });

  it("leads to the after-call notes when the practice call ends", () => {
    document.querySelector<HTMLElement>("#cBody a.big-call")!.click();
    buttonIn("#cBody", "End call").click();
    expect(callText()).toContain("How did it go?");
  });

  it("opens a practice call from the Call button beside a care team contact too", () => {
    document.querySelector<HTMLElement>("#call")!.classList.remove("open");
    document.querySelector<HTMLElement>("#provList a.callnow")!.click();
    expect(document.querySelector("#call")?.classList.contains("open")).toBe(true);
    expect(callText()).toContain("Practice call");
    expect(callText()).toContain("Calling Sample Pharmacy");
  });

  it("tells a computer user to call 911 from a phone, instead of doing nothing, and never pretends", () => {
    const emergency = document.querySelector<HTMLAnchorElement>('#ladder a[href="tel:911"]')!;
    emergency.click();
    const sheet = document.querySelector("#sheet")?.textContent ?? "";
    expect(document.querySelector("#sheetBg")?.classList.contains("open")).toBe(true);
    expect(sheet).toContain("911");
    expect(sheet).toContain("can't make calls");
    expect(sheet).not.toContain("Practice");
    expect(emergency.getAttribute("href")).toBe("tel:911");
  });

  it("has a Ground me button on the call screen that leaves the call and opens Ground me", () => {
    let groundOpened = false;
    document.querySelector<HTMLElement>("#groundBtn")!.onclick = () => (groundOpened = true);
    document.querySelector<HTMLElement>("#cGround")!.click();
    expect(document.querySelector("#call")?.classList.contains("open")).toBe(false);
    expect(groundOpened).toBe(true);
  });

  it("explains a suggested contact instead of just saying Best fit", () => {
    openCall("refill");
    expect(callText()).not.toContain("Best fit");
    expect(callText()).toContain("Usually handles this");
  });

  it("marks a practice call as practice in Recent calls", () => {
    state.calllog = [];
    document.querySelector<HTMLElement>("#cBody a.big-call")!.click();
    buttonIn("#cBody", "End call").click();
    buttonIn("#cBody", "Save and close").click();
    expect(state.calllog[0]?.reason).toMatch(/^Practice call/);
  });

  it("leaves the crisis numbers as real phone links", () => {
    const hrefs = Array.from(document.querySelectorAll("#ladder a")).map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).toContain("tel:911");
  });
});
