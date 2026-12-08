import { describe, expect, it, vi } from "vitest";
import { keyService, pastedMoreThanOnce } from "../shared/desktop.js";
import type { ChatTurn } from "../shared/protocol.js";
import { handleChat } from "./chat.js";
import { askLumen, checkLumenKey, fromLumenReply, LUMEN_MODELS, toLumenMessages } from "./lumen.js";

const LUMEN_KEY = `sk_${"Q7r-t9Z_".repeat(5)}x1y`;

/** A stand-in for Lumen that answers each request with the next of `replies`. */
function pretendLumen(...replies: { status?: number; body?: unknown }[]) {
  const queue = [...replies];
  return vi.fn<typeof fetch>(async () => {
    const next = queue.shift() ?? { status: 500 };
    return new Response(JSON.stringify(next.body ?? {}), { status: next.status ?? 200 });
  });
}

const textReply = (text: string) => ({
  body: { choices: [{ message: { role: "assistant", content: text }, finish_reason: "stop" }] },
});

const sentBody = (fetchLumen: ReturnType<typeof pretendLumen>, call = 0) =>
  JSON.parse(String(fetchLumen.mock.calls[call]?.[1]?.body)) as {
    model: string;
    messages: { role: string; content: string; tool_calls?: unknown[]; tool_call_id?: string }[];
    tools: { function: { name: string } }[];
  };

describe("telling keys apart", () => {
  it("knows a Lumen key from an Anthropic key", () => {
    expect(keyService(LUMEN_KEY)).toBe("lumen");
    expect(keyService(`sk-ant-api03-${"a".repeat(40)}`)).toBe("anthropic");
    expect(keyService("hello")).toBeNull();
    expect(keyService("sk_short")).toBeNull();
  });

  it("notices a key pasted more than once", () => {
    expect(pastedMoreThanOnce(LUMEN_KEY)).toBe(false);
    expect(pastedMoreThanOnce(LUMEN_KEY + LUMEN_KEY)).toBe(true);
    expect(pastedMoreThanOnce(LUMEN_KEY + LUMEN_KEY.slice(0, 4))).toBe(true);
  });
});

describe("turning Talk's conversation into Lumen's format", () => {
  it("keeps a tool call and its result together, in order", () => {
    const turns: ChatTurn[] = [
      { role: "user", content: "Add a task to call the pharmacy" },
      {
        role: "assistant",
        content: [
          { type: "thinking", thinking: "…", signature: "s" },
          { type: "tool_use", id: "call-1", name: "add_task", input: { title: "Call pharmacy" } },
        ],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "call-1", content: "Added." }],
      },
    ];
    expect(toLumenMessages("RULES", turns)).toEqual([
      { role: "system", content: "RULES" },
      { role: "user", content: "Add a task to call the pharmacy" },
      {
        role: "assistant",
        content: "",
        tool_calls: [
          {
            id: "call-1",
            type: "function",
            function: { name: "add_task", arguments: '{"title":"Call pharmacy"}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call-1", content: "Added." },
    ]);
  });

  it("marks a refused tool as an error so the model asks the person", () => {
    const [, result] = toLumenMessages("RULES", [
      {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "c",
            content: "Not saved: looks like random typing",
            is_error: true,
          },
        ],
      },
    ]);
    expect(result).toEqual({
      role: "tool",
      tool_call_id: "c",
      content: "Error: Not saved: looks like random typing",
    });
  });
});

describe("reading Lumen's reply", () => {
  it("turns a tool call into an action the app runs", () => {
    const reply = fromLumenReply({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              {
                id: "t1",
                function: {
                  name: "add_medication",
                  arguments: '{"name":"Lamotrigine","dose":"25 mg","times":["09:00","21:00"]}',
                },
              },
            ],
          },
          finish_reason: "tool_calls",
        },
      ],
    });
    expect(reply).toEqual({
      content: [
        {
          type: "tool_use",
          id: "t1",
          name: "add_medication",
          input: { name: "Lamotrigine", dose: "25 mg", times: ["09:00", "21:00"] },
        },
      ],
      stopReason: "tool_use",
    });
  });

  it("still runs a tool when the model says it simply stopped", () => {
    const reply = fromLumenReply({
      choices: [
        {
          message: {
            content: "",
            tool_calls: [{ id: "g", function: { name: "open_grounding", arguments: "" } }],
          },
          finish_reason: "stop",
        },
      ],
    });
    expect(reply?.stopReason).toBe("tool_use");
    expect(reply?.content).toEqual([
      { type: "tool_use", id: "g", name: "open_grounding", input: {} },
    ]);
  });

  it("drops tools the app doesn't have and arguments that aren't JSON", () => {
    const reply = fromLumenReply({
      choices: [
        {
          message: {
            content: "Done.",
            tool_calls: [
              { id: "a", function: { name: "delete_everything", arguments: "{}" } },
              { id: "b", function: { name: "add_task", arguments: "{not json" } },
            ],
          },
          finish_reason: "tool_calls",
        },
      ],
    });
    expect(reply).toEqual({ content: [{ type: "text", text: "Done." }], stopReason: "end_turn" });
  });

  it("refuses a reply that isn't the expected shape", () => {
    expect(fromLumenReply({ error: "oops" })).toBeNull();
    expect(fromLumenReply(null)).toBeNull();
  });
});

describe("asking Lumen", () => {
  it("sends Talk's rules, tools and the person's key to the first model", async () => {
    const fetchLumen = pretendLumen(textReply("One small step."));
    const result = await askLumen(
      LUMEN_KEY,
      "RULES",
      [{ role: "user", content: "hi" }],
      fetchLumen,
    );
    expect(result).toEqual({
      ok: true,
      body: { content: [{ type: "text", text: "One small step." }], stopReason: "end_turn" },
    });
    const [url, init] = fetchLumen.mock.calls[0]!;
    expect(url).toBe("https://lumen.ncsa.illinois.edu/v1/chat/completions");
    expect(new Headers(init?.headers).get("Authorization")).toBe(`Bearer ${LUMEN_KEY}`);
    const body = sentBody(fetchLumen);
    expect(body.model).toBe(LUMEN_MODELS[0]);
    expect(body.messages[0]).toEqual({ role: "system", content: "RULES" });
    expect(body.tools.map((t) => t.function.name)).toContain("start_call");
  });

  it("tries the backup model when the first is unavailable", async () => {
    const fetchLumen = pretendLumen({ status: 404 }, textReply("Here."));
    const result = await askLumen(
      LUMEN_KEY,
      "RULES",
      [{ role: "user", content: "hi" }],
      fetchLumen,
    );
    expect(result.ok).toBe(true);
    expect(sentBody(fetchLumen, 1).model).toBe(LUMEN_MODELS[1]);
  });

  it("reports a rejected key without trying another model", async () => {
    const fetchLumen = pretendLumen({ status: 401 });
    const result = await askLumen(
      LUMEN_KEY,
      "RULES",
      [{ role: "user", content: "hi" }],
      fetchLumen,
    );
    expect(result).toEqual({ ok: false, error: "not_configured" });
    expect(fetchLumen).toHaveBeenCalledTimes(1);
  });

  it("reports an empty allowance as too many messages", async () => {
    const fetchLumen = pretendLumen({ status: 429 });
    const result = await askLumen(
      LUMEN_KEY,
      "RULES",
      [{ role: "user", content: "hi" }],
      fetchLumen,
    );
    expect(result).toEqual({ ok: false, error: "rate_limited" });
  });

  it("gives up with a plain failure when every model is down", async () => {
    const fetchLumen = pretendLumen({ status: 503 }, { status: 503 });
    const result = await askLumen(
      LUMEN_KEY,
      "RULES",
      [{ role: "user", content: "hi" }],
      fetchLumen,
    );
    expect(result).toEqual({ ok: false, error: "upstream" });
    expect(fetchLumen).toHaveBeenCalledTimes(LUMEN_MODELS.length);
  });
});

describe("checking a Lumen key", () => {
  it("tells a working key from a rejected one and from no connection", async () => {
    expect(await checkLumenKey(LUMEN_KEY, pretendLumen({ body: { data: [] } }))).toBe("ok");
    expect(await checkLumenKey(LUMEN_KEY, pretendLumen({ status: 401 }))).toBe("rejected");
    const offline = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await checkLumenKey(LUMEN_KEY, offline)).toBe("unchecked");
  });
});

describe("Talk's request handler with a Lumen key", () => {
  it("adds the app's state and the crisis note to Lumen's instructions", async () => {
    const fetchLumen = pretendLumen(textReply("The line is on your screen."));
    const result = await handleChat(
      {
        messages: [{ role: "user", content: "rough night" }],
        context: "Medications: Prazosin",
        crisis: true,
      },
      "lumen-test-1",
      { lumenKey: LUMEN_KEY, fetchLumen },
    );
    expect(result.status).toBe(200);
    const system = sentBody(fetchLumen).messages[0]!.content;
    expect(system).toContain("Got Your Six");
    expect(system).toContain("Medications: Prazosin");
    expect(system).toContain("crisis lines");
  });

  it("still refuses a malformed request before anything is sent", async () => {
    const fetchLumen = pretendLumen();
    const result = await handleChat({ messages: [] }, "lumen-test-2", {
      lumenKey: LUMEN_KEY,
      fetchLumen,
    });
    expect(result.status).toBe(400);
    expect(fetchLumen).not.toHaveBeenCalled();
  });
});
