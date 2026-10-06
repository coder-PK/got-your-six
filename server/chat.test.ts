import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatResponseBody } from "../shared/protocol.js";
import { DEFAULT_MODEL, handleChat, isRateLimited, parseChatRequest } from "./chat.js";
import { CRISIS_NOTE, RULES } from "./prompt.js";

const oneMessage = { messages: [{ role: "user", content: "I need to call my pharmacy" }] };

function fakeMessage(content: Anthropic.ContentBlock[], stop = "end_turn"): Anthropic.Message {
  return { content, stop_reason: stop } as unknown as Anthropic.Message;
}

let clientCounter = 0;
const freshClient = () => `client-${++clientCounter}`;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("parseChatRequest", () => {
  it("accepts a plain user message and defaults context and crisis", () => {
    expect(parseChatRequest(oneMessage)).toEqual({
      messages: oneMessage.messages,
      context: "",
      crisis: false,
    });
  });

  it("rejects things that are not a chat request", () => {
    expect(parseChatRequest(null)).toBeNull();
    expect(parseChatRequest({})).toBeNull();
    expect(parseChatRequest({ messages: [] })).toBeNull();
    expect(parseChatRequest({ messages: [{ role: "system", content: "x" }] })).toBeNull();
  });

  it("requires the conversation to start and end with the user", () => {
    const reply = { role: "assistant", content: "hi" };
    const ask = { role: "user", content: "hello" };
    expect(parseChatRequest({ messages: [reply, ask] })).toBeNull();
    expect(parseChatRequest({ messages: [ask, reply] })).toBeNull();
    expect(parseChatRequest({ messages: [ask, reply, ask] })).not.toBeNull();
  });

  it("rejects oversized text and context", () => {
    expect(
      parseChatRequest({ messages: [{ role: "user", content: "x".repeat(4_001) }] }),
    ).toBeNull();
    expect(parseChatRequest({ ...oneMessage, context: "x".repeat(4_001) })).toBeNull();
  });

  it("rejects tool calls the app does not define", () => {
    const messages = [
      { role: "user", content: "hi" },
      {
        role: "assistant",
        content: [{ type: "tool_use", id: "t1", name: "delete_all", input: {} }],
      },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "ok" }] },
    ];
    expect(parseChatRequest({ messages })).toBeNull();
  });

  it("accepts a tool round trip with thinking blocks echoed back", () => {
    const messages = [
      { role: "user", content: "add a task" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "", signature: "sig" },
          { type: "tool_use", id: "t1", name: "add_task", input: { title: "Call pharmacy" } },
        ],
      },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "{}" }] },
    ];
    expect(parseChatRequest({ messages })?.messages).toHaveLength(3);
  });
});

describe("isRateLimited", () => {
  it("allows 60 requests in ten minutes per client, then blocks, then recovers", () => {
    const id = freshClient();
    for (let i = 0; i < 60; i++) expect(isRateLimited(id, 1_000)).toBe(false);
    expect(isRateLimited(id, 1_000)).toBe(true);
    expect(isRateLimited(freshClient(), 1_000)).toBe(false);
    expect(isRateLimited(id, 1_000 + 10 * 60 * 1000 + 1)).toBe(false);
  });
});

describe("handleChat", () => {
  it("answers bad_request for malformed input", async () => {
    const result = await handleChat({ nope: true }, freshClient(), { apiKey: "k" });
    expect(result).toEqual({ status: 400, body: { error: "bad_request" } });
  });

  it("answers not_configured when there is no API key", async () => {
    const result = await handleChat(oneMessage, freshClient(), {});
    expect(result).toEqual({ status: 503, body: { error: "not_configured" } });
  });

  it("sends the rules, context, tools and default model to Claude and returns clean blocks", async () => {
    const createMessage = vi.fn().mockResolvedValue(
      fakeMessage(
        [
          { type: "thinking", thinking: "", signature: "sig" },
          { type: "text", text: "Opening the call screen." },
          { type: "tool_use", id: "t1", name: "start_call", input: { reason: "refill" } },
          { type: "server_tool_use", id: "x", name: "web_search", input: {} },
        ] as unknown as Anthropic.ContentBlock[],
        "tool_use",
      ),
    );
    const result = await handleChat(
      { ...oneMessage, context: "Medications: sertraline" },
      freshClient(),
      { createMessage },
    );

    const params = createMessage.mock.calls[0]?.[0] as Anthropic.MessageCreateParamsNonStreaming;
    expect(params.model).toBe(DEFAULT_MODEL);
    expect(params.output_config).toEqual({ effort: "low" });
    expect(params.tools?.map((t) => ("name" in t ? t.name : ""))).toContain("start_call");
    const system = params.system as Anthropic.TextBlockParam[];
    expect(system[0]?.text).toBe(RULES);
    expect(system[1]?.text).toContain("Medications: sertraline");
    expect(system[1]?.text).not.toContain(CRISIS_NOTE);

    const body = result.body as ChatResponseBody;
    expect(result.status).toBe(200);
    expect(body.stopReason).toBe("tool_use");
    expect(body.content.map((b) => b.type)).toEqual(["thinking", "text", "tool_use"]);
  });

  it("adds the crisis note when the page flagged crisis language", async () => {
    const createMessage = vi.fn().mockResolvedValue(fakeMessage([]));
    await handleChat({ ...oneMessage, crisis: true }, freshClient(), { createMessage });
    const params = createMessage.mock.calls[0]?.[0] as Anthropic.MessageCreateParamsNonStreaming;
    const system = params.system as Anthropic.TextBlockParam[];
    expect(system[1]?.text).toContain(CRISIS_NOTE);
  });

  it("does not send effort to models that reject it", async () => {
    const createMessage = vi.fn().mockResolvedValue(fakeMessage([]));
    await handleChat(oneMessage, freshClient(), { createMessage, model: "claude-haiku-4-5" });
    const params = createMessage.mock.calls[0]?.[0] as Anthropic.MessageCreateParamsNonStreaming;
    expect(params.model).toBe("claude-haiku-4-5");
    expect(params.output_config).toBeUndefined();
  });

  it("answers rate_limited once a client sends too many requests", async () => {
    const createMessage = vi.fn().mockResolvedValue(fakeMessage([]));
    const id = freshClient();
    for (let i = 0; i < 60; i++) await handleChat(oneMessage, id, { createMessage, now: () => 5 });
    const result = await handleChat(oneMessage, id, { createMessage, now: () => 5 });
    expect(result).toEqual({ status: 429, body: { error: "rate_limited" } });
    expect(createMessage).toHaveBeenCalledTimes(60);
  });

  it("maps Claude API failures to app error codes without leaking details", async () => {
    const generate = (status: number) =>
      Anthropic.APIError.generate(
        status,
        { error: { message: "secret" } },
        "secret",
        new Headers(),
      );
    const run = (error: unknown) =>
      handleChat(oneMessage, freshClient(), { createMessage: vi.fn().mockRejectedValue(error) });

    expect((await run(generate(429))).body).toEqual({ error: "rate_limited" });
    expect((await run(generate(401))).body).toEqual({ error: "not_configured" });
    expect((await run(generate(500))).body).toEqual({ error: "upstream" });
    expect((await run(new Error("socket hang up"))).body).toEqual({ error: "upstream" });
  });
});
