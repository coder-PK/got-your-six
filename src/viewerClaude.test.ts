// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { RULES } from "../server/prompt.js";
import { initChat } from "./chat.js";
import { state } from "./store.js";
import type { ViewerTool, ViewerTurn } from "./viewerClaude.js";

describe("Talk inside claude.ai", () => {
  it("asks the visitor's own Claude, never the app's server, and runs its app actions", async () => {
    document.body.innerHTML =
      '<div id="thread"></div><textarea id="chatBox"></textarea><button id="sendBtn"></button>' +
      '<div id="chatFoot"></div><div id="view-talk"></div>';
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    let sentTurns: ViewerTurn[] = [];
    const sample = Object.assign(
      async (turns: ViewerTurn[], options: { tools?: ViewerTool[] }) => {
        sentTurns = turns;
        // Claude decides to use one of the app's actions, then answers.
        options.tools
          ?.find((tool) => tool.name === "add_task")
          ?.execute({ title: "Call the bank" });
        return { text: "Added it. One thing at a time.", truncated: false };
      },
      { limits: async () => ({ tools: { maxCount: 8 } }) },
    );
    vi.stubGlobal("claude", { use: async () => sample });

    initChat();
    await vi.waitFor(() =>
      expect(document.querySelector("#chatFoot")?.textContent).toContain("your own Claude account"),
    );

    const box = document.querySelector<HTMLTextAreaElement>("#chatBox")!;
    box.value = "Can you remind me to call the bank";
    document.querySelector<HTMLButtonElement>("#sendBtn")!.click();

    await vi.waitFor(() =>
      expect(document.querySelector("#thread")?.textContent).toContain("One thing at a time."),
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(sentTurns[0]?.content).toContain(RULES);
    expect(sentTurns.at(-1)).toEqual({
      role: "user",
      content: "Can you remind me to call the bank",
    });
    expect(state.tasks.map((task) => task.title)).toContain("Call the bank");
    expect(document.querySelector("#thread")?.textContent).toContain(
      "Added to today: Call the bank",
    );
    vi.unstubAllGlobals();
  });
});
