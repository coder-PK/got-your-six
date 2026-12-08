// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initInstall, installWay, onIphoneOrIpad } from "./install.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { state } from "./store.js";
import { initToday, renderToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

/** Pretend to be a phone: `standalone` is true when opened from the home screen. */
function pretendPhone({ iphone = false, standalone = false } = {}) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("display-mode: standalone") ? standalone : false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
    iphone ? IPHONE : "Mozilla/5.0 (Linux; Android 15) Chrome/140.0 Mobile",
  );
}

const today = () => document.querySelector("#view-today")?.textContent ?? "";
const button = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((b) =>
    b.textContent?.includes(label),
  );

function startToday(): void {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.sample = false;
  state.settings.hideGettingStarted = true;
  state.settings.hideInstallTip = false;
  initSheets();
  initToday();
  renderToday();
}

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("telling phones apart", () => {
  it("knows an iPhone, and an iPad that calls itself a Mac", () => {
    expect(onIphoneOrIpad(IPHONE, 5)).toBe(true);
    expect(onIphoneOrIpad("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari", 5)).toBe(true);
    expect(onIphoneOrIpad("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari", 0)).toBe(false);
    expect(onIphoneOrIpad("Mozilla/5.0 (Linux; Android 15) Chrome/140.0", 5)).toBe(false);
  });
});

describe("on an iPhone in Safari", () => {
  it("Today shows Safari's steps for adding it to the home screen", () => {
    pretendPhone({ iphone: true });
    startToday();
    expect(today()).toContain("Put Got Your Six on your home screen");
    expect(today()).toContain("Add to Home Screen");
    expect(today()).toContain("tap the ⋯ button");
    expect(document.querySelector("#view-today .share-icon")).not.toBeNull();
    expect(today()).toContain("keeps its own data");
  });

  it('"Not now" hides the card for good, and Setup still has the steps', () => {
    pretendPhone({ iphone: true });
    startToday();
    button("Not now")!.click();
    renderToday();
    expect(today()).not.toContain("Put Got Your Six on your home screen");
    expect(state.settings.hideInstallTip).toBe(true);
    openSetup();
    expect(document.querySelector("#sheet")?.textContent).toContain("Add to Home Screen");
  });
});

describe("opened from the home screen", () => {
  it("doesn't offer to install again, and Setup says it's installed", () => {
    pretendPhone({ iphone: true, standalone: true });
    startToday();
    expect(installWay()).toBe("installed");
    expect(today()).not.toContain("Put Got Your Six on your home screen");
    openSetup();
    expect(document.querySelector("#sheet")?.textContent).toContain(
      "You're using Got Your Six from your home screen.",
    );
  });
});

describe("on Android", () => {
  it("offers nothing until the browser says it can install, then a one-tap Install button", async () => {
    pretendPhone();
    startToday();
    expect(today()).not.toContain("Put Got Your Six on your home screen");

    const prompt = vi.fn(async () => {});
    initInstall(renderToday);
    const offer = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" as const }),
    });
    window.dispatchEvent(offer);
    expect(offer.defaultPrevented).toBe(true);
    expect(today()).toContain("Put Got Your Six on your home screen");

    button("Install Got Your Six")!.click();
    await vi.waitFor(() => expect(prompt).toHaveBeenCalled());
    await vi.waitFor(() => expect(today()).not.toContain("Put Got Your Six on your home screen"));
  });
});

describe("where installing doesn't apply", () => {
  it("a computer's browser without an install offer shows nothing", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    startToday();
    expect(installWay()).toBe("none");
    expect(today()).not.toContain("home screen");
  });
});
