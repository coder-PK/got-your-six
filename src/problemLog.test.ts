// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LUMEN_KEY_STORAGE } from "./browserKey.js";
import { initChat } from "./chat.js";
import { initProblemLog, problemLogSection, readProblems } from "./problemLog.js";
import { PROBLEM_LOG_KEY, state } from "./store.js";

const redMessage = () => document.querySelector<HTMLElement>(".problem-banner");

function crash(message: string): void {
  window.dispatchEvent(new ErrorEvent("error", { message }));
}

describe("when something goes wrong in the app", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    localStorage.removeItem(PROBLEM_LOG_KEY);
    localStorage.setItem(LUMEN_KEY_STORAGE, `sk_${"Q7r-t9Z_".repeat(5)}x1y`);
    vi.spyOn(console, "error").mockImplementation(() => {});
    initProblemLog();
  });

  it("shows the person a message and records the problem for the developer", () => {
    crash("Cannot read the medication list");
    expect(redMessage()?.getAttribute("role")).toBe("alert");
    expect(readProblems()[0]?.message).toBe("Cannot read the medication list");
    expect(console.error).toHaveBeenCalled();
  });

  it("also catches failures in background work", () => {
    const event = new Event("unhandledrejection");
    Object.assign(event, { reason: new Error("Saving failed") });
    window.dispatchEvent(event);
    expect(redMessage()).not.toBeNull();
    expect(readProblems()[0]?.message).toBe("Saving failed");
  });

  it("counts a repeat of the same problem instead of adding a new line", () => {
    crash("Same thing");
    crash("Same thing");
    expect(readProblems()).toHaveLength(1);
    expect(readProblems()[0]?.count).toBe(2);
  });

  it("lets the person dismiss the message", () => {
    crash("Something");
    expect(redMessage()).not.toBeNull();
    redMessage()?.querySelector("button")?.click();
    expect(redMessage()).toBeNull();
  });

  it("drops the message on the next launch but keeps the record", () => {
    crash("Happened last time");
    document.body.innerHTML = ""; // a new launch starts from a fresh page
    initProblemLog();
    expect(redMessage()).toBeNull();
    expect(readProblems()[0]?.message).toBe("Happened last time");
  });

  it("lists past problems in Setup with how many times they happened", () => {
    crash("Shown in Setup");
    crash("Shown in Setup");
    const section = problemLogSection();
    expect(section.textContent).toContain("Shown in Setup");
    expect(section.textContent).toContain("2 times");
  });

  it("says so in Setup when nothing has gone wrong", () => {
    expect(problemLogSection().textContent).toContain("Nothing has gone wrong");
  });
});

describe("when Talk fails", () => {
  it("shows the failure in red for now, logs it without the person's words, and doesn't save it to the chat", async () => {
    document.body.innerHTML =
      '<div id="thread"></div><textarea id="chatBox"></textarea><button id="sendBtn"></button>' +
      '<div id="chatFoot"></div><div id="view-talk"></div>';
    localStorage.removeItem(PROBLEM_LOG_KEY);
    state.chat = [];
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "upstream" }), { status: 502 })),
    );

    initChat();
    const box = document.querySelector<HTMLTextAreaElement>("#chatBox")!;
    box.value = "my private words";
    document.querySelector<HTMLButtonElement>("#sendBtn")!.click();

    await vi.waitFor(() => expect(document.querySelector(".msg.failed")).not.toBeNull());
    expect(readProblems()[0]?.message).toContain("upstream");
    expect(JSON.stringify(readProblems())).not.toContain("private");
    expect(state.chat.map((message) => message.role)).toEqual(["user"]);
    vi.unstubAllGlobals();
  });
});
