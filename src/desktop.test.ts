// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { looksLikeApiKey, type DesktopBridge, type TalkSetup } from "../shared/desktop.js";
import { initCare } from "./care.js";
import { initChat } from "./chat.js";
import { initNav, show } from "./nav.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { state } from "./store.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const GOOD_KEY = `sk-ant-api03-${"a1B2_c3-".repeat(6)}`;
const LUMEN_KEY = `sk_${"Q7r-t9Z_".repeat(5)}x1y`;

const talk = () => document.querySelector("#view-talk")?.textContent ?? "";
const composerHidden = () =>
  document.querySelector("#view-talk .composer")?.classList.contains("hide") ?? false;
const button = (scope: string, label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(`${scope} button`)).find((b) =>
    b.textContent?.includes(label),
  );

/** A stand-in for the Windows app's bridge (electron/preload.ts). */
function pretendDesktop(saved: TalkSetup) {
  const bridge = {
    talkSetup: vi.fn(async () => saved),
    saveApiKey: vi.fn<DesktopBridge["saveApiKey"]>(async () => ({ ok: true })),
    useClaudeAi: vi.fn(async () => {}),
    forgetTalkSetup: vi.fn(async () => {}),
    openClaudeAi: vi.fn(async () => {}),
    chat: vi.fn<DesktopBridge["chat"]>(async () => ({
      status: 200,
      body: {
        content: [{ type: "text", text: "One small step at a time." }],
        stopReason: "end_turn",
      },
    })),
    startWithWindows: vi.fn<DesktopBridge["startWithWindows"]>(async () => ({
      available: true,
      on: true,
    })),
    setStartWithWindows: vi.fn<DesktopBridge["setStartWithWindows"]>(async (on) => ({
      available: true,
      on,
    })),
  };
  vi.stubGlobal("desktopApp", bridge);
  return bridge;
}

function startApp({ touchscreen = false } = {}): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("coarse") ? touchscreen : false,
    addEventListener() {},
    removeEventListener() {},
  }));
  Element.prototype.scrollIntoView = () => {};
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.providers = [
    { id: "p1", name: "Dr. Rivera", role: "Prescriber", phone: "217-555-0142", ext: "", note: "" },
  ];
  state.chat = [];
  state.settings.hideGettingStarted = true;
  initSheets();
  initNav();
  initCare();
  initChat();
  show("talk");
}

/** Let the app finish asking the desktop side what's saved. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function typeKey(key: string): void {
  const input = document.querySelector<HTMLInputElement>("#view-talk input[type=password]")!;
  input.value = key;
  input.dispatchEvent(new Event("input"));
  button("#view-talk", "Save key")!.click();
}

afterEach(() => vi.unstubAllGlobals());

describe("telling an API key apart from other text", () => {
  it("accepts an Anthropic key, even with spaces around it from copying", () => {
    expect(looksLikeApiKey(GOOD_KEY)).toBe(true);
    expect(looksLikeApiKey(`  ${GOOD_KEY}\n`)).toBe(true);
  });

  it("rejects things that aren't keys", () => {
    expect(looksLikeApiKey("hello")).toBe(false);
    expect(looksLikeApiKey("sk-ant-short")).toBe(false);
    expect(looksLikeApiKey(`sk-ant-api03 ${"a".repeat(40)}`)).toBe(false);
    expect(looksLikeApiKey(`sk-proj-${"a".repeat(40)}`)).toBe(false);
  });
});

describe("Talk in the Windows app with nothing set up", () => {
  it("asks for an API key, offers the claude.ai way, and hides the message box", async () => {
    pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    expect(button("#view-talk", "I'm not at Illinois and don't have a key")).toBeDefined();
    expect(composerHidden()).toBe(true);
  });

  it("points out a mistyped key without sending it anywhere", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    typeKey("my password");
    expect(talk()).toContain("doesn't look like a key");
    expect(bridge.saveApiKey).not.toHaveBeenCalled();
  });

  it("saves a good key, then shows the normal Talk with the message box", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    typeKey(` ${GOOD_KEY} `);
    await vi.waitFor(() => expect(talk()).toContain("Tap one to try it"));
    expect(bridge.saveApiKey).toHaveBeenCalledWith(GOOD_KEY);
    expect(composerHidden()).toBe(false);
  });

  it("says so when Anthropic turns the key down", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    bridge.saveApiKey.mockResolvedValue({ ok: false, problem: "rejected" });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    typeKey(GOOD_KEY);
    await vi.waitFor(() => expect(talk()).toContain("That key wasn't accepted"));
    expect(composerHidden()).toBe(true);
  });

  it("\"I'm not at Illinois and don't have a key\" opens claude.ai and remembers the choice", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    button("#view-talk", "I'm not at Illinois and don't have a key")!.click();
    await vi.waitFor(() => expect(talk()).toContain("Talk opens on claude.ai"));
    expect(bridge.useClaudeAi).toHaveBeenCalled();
    expect(bridge.openClaudeAi).toHaveBeenCalledTimes(1);

    button("#view-talk", "Open Talk on claude.ai")!.click();
    expect(bridge.openClaudeAi).toHaveBeenCalledTimes(2);

    button("#view-talk", "I have a key now")!.click();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    expect(bridge.forgetTalkSetup).toHaveBeenCalled();
  });

  it("opens straight to the claude.ai card next time", async () => {
    pretendDesktop({ hasKey: false, usesClaudeAi: true });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Talk opens on claude.ai"));
    expect(composerHidden()).toBe(true);
  });
});

describe("Talk in the Windows app with a Lumen key", () => {
  it("offers Lumen first, with a link to get a key", async () => {
    pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    expect(talk()).toContain("free with your NetID");
    const link = document.querySelector<HTMLAnchorElement>("#view-talk .talk-steps a");
    expect(link?.href).toBe("https://lumen.ncsa.illinois.edu/");
    expect(link?.target).toBe("_blank");
  });

  it("saves a Lumen key and says Talk now goes to Lumen", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    typeKey(LUMEN_KEY);
    await vi.waitFor(() => expect(talk()).toContain("Tap one to try it"));
    expect(bridge.saveApiKey).toHaveBeenCalledWith(LUMEN_KEY);
    expect(document.querySelector("#chatFoot")?.textContent).toContain("sent to Lumen");
  });

  it("catches a key pasted twice before sending it anywhere", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    await vi.waitFor(() => expect(talk()).toContain("Set up Talk"));
    typeKey(LUMEN_KEY + LUMEN_KEY);
    expect(talk()).toContain("pasted more than once");
    expect(bridge.saveApiKey).not.toHaveBeenCalled();
  });

  it("points to the Lumen profile when the saved key stops working", async () => {
    const bridge = pretendDesktop({ hasKey: true, keyFrom: "lumen", usesClaudeAi: false });
    bridge.chat.mockResolvedValue({ status: 503, body: { error: "not_configured" } });
    startApp();
    await settle();
    document.querySelector<HTMLTextAreaElement>("#chatBox")!.value = "hello";
    document.querySelector<HTMLButtonElement>("#sendBtn")!.click();
    await vi.waitFor(() => expect(talk()).toContain("Lumen didn't accept your key"));
  });

  it("explains that the free allowance refills when it runs out", async () => {
    const bridge = pretendDesktop({ hasKey: true, keyFrom: "lumen", usesClaudeAi: false });
    bridge.chat.mockResolvedValue({ status: 429, body: { error: "rate_limited" } });
    startApp();
    await settle();
    document.querySelector<HTMLTextAreaElement>("#chatBox")!.value = "hello";
    document.querySelector<HTMLButtonElement>("#sendBtn")!.click();
    await vi.waitFor(() => expect(talk()).toContain("refills every hour"));
  });

  it("Setup names Lumen as the key in use", async () => {
    pretendDesktop({ hasKey: true, keyFrom: "lumen", usesClaudeAi: false });
    startApp();
    await settle();
    openSetup();
    expect(document.querySelector("#sheet")?.textContent).toContain(
      "Talk uses your Lumen (University of Illinois) key",
    );
  });
});

describe("Talk in the Windows app with a key saved", () => {
  it("sends the message through the app, not the website's server", async () => {
    const bridge = pretendDesktop({ hasKey: true, usesClaudeAi: false });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    startApp();
    await settle();
    expect(composerHidden()).toBe(false);
    document.querySelector<HTMLTextAreaElement>("#chatBox")!.value = "I can't get started today";
    document.querySelector<HTMLButtonElement>("#sendBtn")!.click();
    await vi.waitFor(() => expect(talk()).toContain("One small step at a time."));
    expect(bridge.chat.mock.calls[0]?.[0].messages.at(-1)).toEqual({
      role: "user",
      content: "I can't get started today",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("explains what to do when the saved key stops working", async () => {
    const bridge = pretendDesktop({ hasKey: true, usesClaudeAi: false });
    bridge.chat.mockResolvedValue({ status: 503, body: { error: "not_configured" } });
    startApp();
    await settle();
    expect(composerHidden()).toBe(false);
    document.querySelector<HTMLTextAreaElement>("#chatBox")!.value = "hello";
    document.querySelector<HTMLButtonElement>("#sendBtn")!.click();
    await vi.waitFor(() => expect(talk()).toContain("Anthropic didn't accept your API key"));
  });

  it("Setup can remove the key", async () => {
    const bridge = pretendDesktop({ hasKey: true, usesClaudeAi: false });
    startApp();
    await settle();
    expect(composerHidden()).toBe(false);
    openSetup();
    button("#sheet", "Remove my key")!.click();
    await vi.waitFor(() => expect(button("#sheet", "Set up Talk")).toBeDefined());
    expect(bridge.forgetTalkSetup).toHaveBeenCalled();
    expect(composerHidden()).toBe(true);
  });
});

describe("the rest of the Windows app", () => {
  it("a touchscreen PC still gets the practice call, since it can't make calls", () => {
    pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp({ touchscreen: true });
    show("care");
    const link = document.querySelector<HTMLAnchorElement>("#provList a.callnow")!;
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(document.querySelector("#call")?.textContent).toContain("Practice call");
  });
});

const startSwitch = () =>
  Array.from(document.querySelectorAll<HTMLLabelElement>("#sheet label.sw"))
    .find((row) => row.textContent?.includes("Start when Windows starts"))
    ?.querySelector("input");

describe("starting with Windows", () => {
  it("Setup shows the switch, on, and turning it off tells the app", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    startApp();
    openSetup();
    await vi.waitFor(() => expect(startSwitch()?.checked).toBe(true));
    startSwitch()!.click();
    await vi.waitFor(() => expect(document.body.textContent).toContain("won't start on its own"));
    expect(bridge.setStartWithWindows).toHaveBeenCalledWith(false);
    expect(startSwitch()?.checked).toBe(false);
  });

  it("puts the switch back if the change didn't go through", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    bridge.setStartWithWindows.mockRejectedValue(new Error("no answer"));
    startApp();
    openSetup();
    await vi.waitFor(() => expect(startSwitch()).toBeDefined());
    startSwitch()!.click();
    await vi.waitFor(() => expect(document.body.textContent).toContain("Couldn't change that"));
    expect(startSwitch()?.checked).toBe(true);
  });

  it("a copy run from the project folder never offers it", async () => {
    const bridge = pretendDesktop({ hasKey: false, usesClaudeAi: false });
    bridge.startWithWindows.mockResolvedValue({ available: false, on: false });
    startApp();
    openSetup();
    await settle();
    expect(bridge.startWithWindows).toHaveBeenCalled();
    expect(startSwitch()).toBeUndefined();
  });

  it("the website never offers it", () => {
    startApp();
    openSetup();
    expect(document.querySelector("#sheet")?.textContent).toContain("Medication notifications");
    expect(startSwitch()).toBeUndefined();
  });
});

describe("Talk on the website is unchanged", () => {
  it("shows the welcome and the message box, with no API key form", () => {
    startApp();
    expect(talk()).toContain("Tap one to try it");
    expect(talk()).not.toContain("Set up Talk");
    expect(composerHidden()).toBe(false);
  });
});
