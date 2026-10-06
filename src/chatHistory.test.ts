import { describe, expect, it } from "vitest";
import { parseChatRequest } from "../server/chat.js";
import { buildHistory } from "./chatHistory.js";
import type { ChatMessage } from "./types.js";

const user = (content: string): ChatMessage => ({ role: "user", content });
const assistant = (content: string): ChatMessage => ({ role: "assistant", content });

describe("buildHistory", () => {
  it("keeps a normal back-and-forth", () => {
    const chat = [user("a"), assistant("b"), user("c")];
    expect(buildHistory(chat)).toEqual(chat);
  });

  // Regression: after a crisis message the page appends its own reply, which made the request
  // end with an assistant turn and the server answered "bad_request".
  it("drops the page's own crisis note so the request still ends with the person", () => {
    const chat = [
      user("hi"),
      assistant("hello"),
      user("I don't want to be here"),
      assistant("I put the crisis lines on your screen."),
    ];
    const history = buildHistory(chat);
    expect(history[history.length - 1]?.role).toBe("user");
    expect(parseChatRequest({ messages: history })).not.toBeNull();
  });

  it("starts with the person even when the window cuts into the middle of an exchange", () => {
    const chat = Array.from({ length: 20 }, (_, i) =>
      i % 2 === 0 ? user(`u${i}`) : assistant(`a${i}`),
    );
    chat.push(user("latest"));
    const history = buildHistory(chat);
    expect(history[0]?.role).toBe("user");
    expect(history.length).toBeLessThanOrEqual(14);
    expect(history[history.length - 1]).toEqual({ role: "user", content: "latest" });
  });

  it("shortens very long messages so the server accepts them", () => {
    const history = buildHistory([user("x".repeat(9000))]);
    expect(history[0]?.content).toHaveLength(4000);
    expect(parseChatRequest({ messages: history })).not.toBeNull();
  });

  it("returns nothing for an empty conversation", () => {
    expect(buildHistory([])).toEqual([]);
  });
});
