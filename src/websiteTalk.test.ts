// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBackup } from "./backup.js";
import { CLAUDE_AI_CHOICE_STORAGE, LUMEN_KEY_STORAGE } from "./browserKey.js";
import { initChat } from "./chat.js";
import { initNav, show } from "./nav.js";
import { initSheets } from "./overlay.js";
import { openSetup } from "./setup.js";
import { eraseAll, state } from "./store.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const LUMEN_KEY = `sk_${"Q7r-t9Z_".repeat(5)}x1y`;

const talk = () => document.querySelector("#view-talk")?.textContent ?? "";
const composerHidden = () =>
  document.querySelector("#view-talk .composer")?.classList.contains("hide") ?? false;
const button = (scope: string, label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(`${scope} button`)).find((b) =>
    b.textContent?.includes(label),
  );

/** A stand-in for Lumen: lists models for a key check, and answers chats with `reply`. */
function pretendLumen(reply: unknown = { content: "One small step at a time." }) {
  const fetchLumen = vi.fn<typeof fetch>(async (url) =>
    String(url).endsWith("/models")
      ? new Response(JSON.stringify({ data: [{ id: "ornith-1.0-35b" }] }))
      : new Response(JSON.stringify({ choices: [{ message: reply, finish_reason: "stop" }] })),
  );
  vi.stubGlobal("fetch", fetchLumen);
  return fetchLumen;
}

function startApp(): void {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  Element.prototype.scrollIntoView = () => {};
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  state.chat = [];
  state.settings.hideGettingStarted = true;
  initSheets();
  initNav();
  initChat();
  show("talk");
}

function typeKey(key: string): void {
  const input = document.querySelector<HTMLInputElement>("#view-talk input[type=password]")!;
  input.value = key;
  input.dispatchEvent(new Event("input"));
  button("#view-talk", "Save key")!.click();
}

function send(text: string): void {
  document.querySelector<HTMLTextAreaElement>("#chatBox")!.value = text;
  document.querySelector<HTMLButtonElement>("#sendBtn")!.click();
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("Talk on the website without a key", () => {
  it("asks for a Lumen key, with the way to get one, and hides the message box", () => {
    startApp();
    expect(talk()).toContain("Set up Talk");
    expect(talk()).toContain("free with your NetID");
    expect(talk()).toContain("kept in this browser only, never in backups");
    expect(composerHidden()).toBe(true);
  });

  it("checks the key with Lumen, keeps it in this browser, then shows Talk", async () => {
    const fetchLumen = pretendLumen();
    startApp();
    typeKey(` ${LUMEN_KEY} `);
    await vi.waitFor(() => expect(talk()).toContain("Tap one to try it"));
    expect(String(fetchLumen.mock.calls[0]?.[0])).toBe("https://lumen.ncsa.illinois.edu/v1/models");
    expect(localStorage.getItem(LUMEN_KEY_STORAGE)).toBe(LUMEN_KEY);
    expect(composerHidden()).toBe(false);
    expect(document.querySelector("#chatFoot")?.textContent).toContain("sent to Lumen");
  });

  it("doesn't keep a key Lumen turns down", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => new Response("{}", { status: 401 })),
    );
    startApp();
    typeKey(LUMEN_KEY);
    await vi.waitFor(() => expect(talk()).toContain("That key wasn't accepted"));
    expect(localStorage.getItem(LUMEN_KEY_STORAGE)).toBeNull();
  });

  it("explains that an Anthropic key belongs in the Windows app", async () => {
    const fetchLumen = pretendLumen();
    startApp();
    typeKey(`sk-ant-api03-${"a1B2_c3-".repeat(6)}`);
    await vi.waitFor(() => expect(talk()).toContain("Anthropic keys work in the Windows app"));
    expect(fetchLumen).not.toHaveBeenCalled();
  });

  it('"I\'m not at Illinois" opens claude.ai in a new tab and remembers it', async () => {
    const open = vi.fn();
    vi.stubGlobal("open", open);
    startApp();
    button("#view-talk", "I'm not at Illinois and don't have a key")!.click();
    await vi.waitFor(() => expect(talk()).toContain("Talk opens on claude.ai"));
    expect(open).toHaveBeenCalledWith(
      "https://claude.ai/artifact/JBVgUhkHV7tomtb8SnwhXR",
      "_blank",
      "noopener",
    );
    expect(localStorage.getItem(CLAUDE_AI_CHOICE_STORAGE)).toBe("yes");
  });
});

describe("Talk on the website with a Lumen key", () => {
  beforeEach(() => localStorage.setItem(LUMEN_KEY_STORAGE, LUMEN_KEY));

  it("sends the message from the browser straight to Lumen with the person's key", async () => {
    const fetchLumen = pretendLumen();
    startApp();
    send("I can't get started today");
    await vi.waitFor(() => expect(talk()).toContain("One small step at a time."));
    const [url, init] = fetchLumen.mock.calls[0]!;
    expect(url).toBe("https://lumen.ncsa.illinois.edu/v1/chat/completions");
    expect(new Headers(init?.headers).get("Authorization")).toBe(`Bearer ${LUMEN_KEY}`);
    const sent = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
    expect(sent.messages.at(-1)?.content).toBe("I can't get started today");
  });

  it("runs a tool Lumen asks for", async () => {
    const replies = [
      {
        content: null,
        tool_calls: [
          {
            id: "t1",
            function: { name: "add_task", arguments: '{"title":"Call the pharmacy"}' },
          },
        ],
      },
      { content: "Added." },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(
        async () =>
          new Response(
            JSON.stringify({ choices: [{ message: replies.shift(), finish_reason: "stop" }] }),
          ),
      ),
    );
    state.tasks = [];
    startApp();
    send("Add a task to call the pharmacy");
    await vi.waitFor(() => expect(talk()).toContain("Added."));
    expect(state.tasks.map((task) => task.title)).toContain("Call the pharmacy");
  });

  it("Setup says where the key is kept and can remove it", () => {
    startApp();
    openSetup();
    expect(document.querySelector("#sheet")?.textContent).toContain(
      "Talk uses your Lumen (University of Illinois) key, kept in this browser.",
    );
    button("#sheet", "Remove my key")!.click();
    return vi.waitFor(() => {
      expect(localStorage.getItem(LUMEN_KEY_STORAGE)).toBeNull();
      expect(composerHidden()).toBe(true);
    });
  });

  it("never puts the key in a backup", () => {
    startApp();
    expect(JSON.stringify(createBackup(state))).not.toContain(LUMEN_KEY);
  });

  it("Erase everything removes the key too", () => {
    vi.stubGlobal("location", { ...location, reload() {} });
    eraseAll();
    expect(localStorage.getItem(LUMEN_KEY_STORAGE)).toBeNull();
  });
});
