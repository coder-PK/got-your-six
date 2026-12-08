import type {
  ChatBlock,
  ChatErrorBody,
  ChatErrorCode,
  ChatRequestBody,
  ChatResponseBody,
  ChatTurn,
} from "../shared/protocol.js";
import type { KeyService } from "../shared/desktop.js";
import { CRISIS_NOTE, RULES, TOOLS } from "../server/prompt.js";
import { buildHistory } from "./chatHistory.js";
import { runTool } from "./chatTools.js";
import { scanText } from "./crisis.js";
import { desktopApp } from "./desktop.js";
import { $, el } from "./dom.js";
import { openCrisis } from "./help.js";
import { currentView, onViewShown } from "./nav.js";
import { logProblem } from "./problemLog.js";
import { Signals } from "./signals.js";
import { fmtTime } from "./time.js";
import { isDoseTaken } from "./medStatus.js";
import { save, state } from "./store.js";
import {
  loadTalkSetup,
  onTalkSetupChange,
  renderTalkSetup,
  talkKeyService,
  talkReady,
} from "./talkSetup.js";
import {
  viewerSample,
  type ViewerSample,
  type ViewerSampleError,
  type ViewerTool,
  type ViewerTurn,
} from "./viewerClaude.js";

const MAX_TOOL_ROUNDS = 4;
/** Shown in Talk's welcome so people discover it can add tasks and medications for them. */
const TALK_EXAMPLES = [
  "Remind me to call the pharmacy today",
  "Add my evening medication at 9 PM",
  "Break doing laundry into small steps",
];
const MAX_MESSAGE_CHARS = 3500;
const MAX_CONTEXT_CHARS = 3800;

type FailureCode = ChatErrorCode | "offline" | "not_granted" | "refused";

class ChatFailure extends Error {
  constructor(readonly code: FailureCode) {
    super(code);
  }
}

let busy = false;
/** The visitor's own Claude when the app runs on claude.ai; null means Talk uses the app's server. */
let viewerClaude: ViewerSample | null = null;

/* ---------- what the chat is told about the app (only if the person allows it) ---------- */

export function buildContext(now: Date = new Date()): string {
  const lines = [
    `Local time: ${now.toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}`,
  ];
  if (!state.settings.shareWithChat) return lines.join("\n");

  const meds =
    state.meds
      .map((m) => {
        const taken = m.times.filter((t) => isDoseTaken(m, t)).length;
        return `- ${m.name}${m.dose ? ` (${m.dose})` : ""} at ${m.times.map(fmtTime).join(", ")} — today: ${taken} of ${m.times.length} taken`;
      })
      .join("\n") || "- none saved";
  const tasks =
    state.tasks
      .filter((t) => !t.done)
      .slice(0, 12)
      .map((t) =>
        t.steps
          ? `- ${t.title} (routine: ${t.steps.filter((s) => s.done).length} of ${t.steps.length} steps done)`
          : `- ${t.title}`,
      )
      .join("\n") || "- none";
  const team =
    state.providers.map((p) => `- ${p.name} (${p.role})`).join("\n") || "- nobody saved yet";
  const recent = state.calllog
    .slice(-3)
    .map(
      (c) =>
        `- ${new Date(c.t).toLocaleDateString(undefined, { month: "short", day: "numeric" })}: ${c.who}${c.reason ? ` about ${c.reason}` : ""}${c.outcome ? ` — ${c.outcome}` : ""}`,
    )
    .join("\n");

  return [
    ...lines,
    state.settings.name ? `They go by: ${state.settings.name}` : "Name not set.",
    `Medications:\n${meds}`,
    `Open tasks:\n${tasks}`,
    `Care team saved in the app:\n${team}`,
    recent ? `Calls they already made:\n${recent}` : "No calls logged.",
    `App's own read on how they're doing right now: ${Signals.band}.`,
  ]
    .join("\n")
    .slice(0, MAX_CONTEXT_CHARS);
}

/* ---------- talking to the server ---------- */

/** In the Windows app the desktop side sends the request, adding the person's own API key. */
async function postChatFromDesktop(body: ChatRequestBody): Promise<ChatResponseBody> {
  const desktop = desktopApp();
  if (!desktop) throw new ChatFailure("not_configured");
  if (!navigator.onLine) throw new ChatFailure("offline");
  const reply = await desktop.chat(body).catch(() => {
    throw new ChatFailure("upstream");
  });
  if (reply.status !== 200) {
    throw new ChatFailure((reply.body as Partial<ChatErrorBody>).error ?? "upstream");
  }
  return reply.body as ChatResponseBody;
}

async function postChat(body: ChatRequestBody): Promise<ChatResponseBody> {
  if (desktopApp()) return postChatFromDesktop(body);
  let response: Response;
  try {
    response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ChatFailure("offline");
  }
  if (!response.ok) {
    let code: ChatErrorCode = "upstream";
    try {
      const failure = (await response.json()) as Partial<ChatErrorBody>;
      if (failure.error) code = failure.error;
    } catch {
      // A non-JSON error page (for example a 404 when no server is attached) means "not set up".
      if (response.status === 404) code = "not_configured";
    }
    throw new ChatFailure(code);
  }
  return (await response.json()) as ChatResponseBody;
}

const isText = (b: ChatBlock): b is Extract<ChatBlock, { type: "text" }> => b.type === "text";
const isToolUse = (b: ChatBlock): b is Extract<ChatBlock, { type: "tool_use" }> =>
  b.type === "tool_use";

interface Reply {
  text: string;
  actions: string[];
}

/** Ask Claude, run any app actions it requests, and keep going until it has a final answer. */
async function converse(history: ChatTurn[], crisis: boolean): Promise<Reply> {
  const turns = [...history];
  const context = buildContext();
  const texts: string[] = [];
  const actions: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await postChat({ messages: turns, context, crisis });
    const text = response.content
      .filter(isText)
      .map((b) => b.text)
      .join("")
      .trim();
    if (text) texts.push(text);

    if (response.stopReason === "refusal") {
      texts.push(
        "I can't answer that one. If things are hard right now, the Ground me button is at the bottom.",
      );
      break;
    }
    const toolCalls = response.content.filter(isToolUse);
    if (response.stopReason !== "tool_use" || toolCalls.length === 0) break;

    // Echo the assistant turn back exactly as received (including any thinking blocks).
    turns.push({ role: "assistant", content: response.content });
    const results: ChatBlock[] = toolCalls.map((call) => {
      const outcome = runTool(call.name, call.input);
      if (outcome.summary) actions.push(outcome.summary);
      return {
        type: "tool_result",
        tool_use_id: call.id,
        content: outcome.result,
        ...(outcome.isError ? { is_error: true } : {}),
      };
    });
    turns.push({ role: "user", content: results });
  }
  return { text: texts.join("\n\n"), actions };
}

/* ---------- talking to Claude on the visitor's own account (claude.ai) ---------- */

const VIEWER_FAILURES: Record<string, FailureCode> = {
  not_granted: "not_granted",
  sampling_disabled: "not_granted",
  not_declared: "not_granted",
  capability_disabled: "not_granted",
  session_expired: "not_granted",
  rate_limited: "rate_limited",
  refused: "refused",
};

/**
 * The same conversation as converse(), sent through claude.ai so the visitor's own
 * account pays. There is no system prompt there, so the app's rules and context go
 * in a first turn, and Claude's app actions run as page tools.
 */
async function converseWithViewer(
  sample: ViewerSample,
  history: ChatTurn[],
  crisis: boolean,
  onText: (text: string) => void,
): Promise<Reply> {
  const actions: string[] = [];
  const instructions = [
    RULES,
    "",
    "What the app knows right now:",
    buildContext(),
    ...(crisis ? ["", CRISIS_NOTE] : []),
  ].join("\n");
  const turns: ViewerTurn[] = [
    { role: "user", content: instructions },
    ...history.map((turn) => ({
      role: turn.role,
      content: typeof turn.content === "string" ? turn.content : "",
    })),
  ];

  const limits = await sample.limits().catch(() => null);
  const tools: ViewerTool[] | undefined = limits?.tools
    ? TOOLS.map((tool) => ({
        name: tool.name,
        description: tool.description ?? "",
        inputSchema: tool.input_schema,
        execute: (input) => {
          const outcome = runTool(tool.name, input);
          if (outcome.summary) actions.push(outcome.summary);
          if (outcome.isError) throw new Error(outcome.result);
          return outcome.result;
        },
      }))
    : undefined;

  try {
    // Every chat turn must get a fresh answer, so nothing is replayed from cache.
    const { text } = await sample(turns, {
      cache: false,
      onText: ({ text: soFar }) => onText(soFar),
      ...(tools ? { tools } : {}),
    });
    return { text: text.trim(), actions };
  } catch (error) {
    const code = (error as Partial<ViewerSampleError>).code ?? "";
    throw new ChatFailure(VIEWER_FAILURES[code] ?? "upstream");
  }
}

/* ---------- replies when the server can't be reached ---------- */

/** A canned pointer to the right tab when the chat service is unavailable, or null if nothing fits. */
export function fallbackReply(text: string): string | null {
  if (scanText(text).strong.length) {
    return "Sounds like it's ramping up. I'd stop typing and hit Ground me at the bottom of the screen — breathing first, then five senses. It's all offline, it starts instantly.\n\nI'm here when you're back.";
  }
  if (
    /\b(refill|out of|ran out|side effect|dose|doctor|clinician|psychiatrist|prescriber|pharmacy|nurse|appointment)\b/i.test(
      text,
    )
  ) {
    return "That's one for a person, not me. The Care tab has it: pick what you need, and it writes the opening line and puts your name, date of birth, patient number and medication list on screen before you dial.";
  }
  if (/\b(remind|reminder|medication|med|pill)\b/i.test(text)) {
    return "Add it under Medication on the Today tab and it'll show up every day with a nudge when it's due. Hit Add next to the heading.";
  }
  if (/\b(store|shop|grocery|call|phone|sleep|crowd|out the door|leave the house)\b/i.test(text)) {
    return "The Plan tab has step-by-step walkthroughs for exactly that — the store, appointments, phone calls, sleep, getting out the door, and loud crowded places. You can send the steps straight to today's list.";
  }
  return null;
}

const FAILURE_NOTES: Record<FailureCode, string> = {
  not_configured:
    "Talk isn't switched on for this copy of the app, so I can only point you to the other tabs.",
  bad_request: "Something about that message didn't go through. Try shorter, or try again.",
  rate_limited:
    "That's as much as I can answer for the moment. Give it a few minutes. Everything else in the app still works.",
  upstream:
    "The conversation service had a problem. Try again in a moment. Everything else in the app still works.",
  offline:
    "You seem to be offline, so I can't answer. Ground me, Plan and your medications all work without a connection.",
  not_granted:
    "Talk uses your own Claude account here, and it hasn't been allowed. If you want Talk, allow it when claude.ai asks (or in this page's Permissions menu). Everything else in the app works without it.",
  refused:
    "I can't answer that one. If things are hard right now, the Ground me button is at the bottom.",
};

/** In the Windows app, "not configured" means the service stopped accepting the saved key. */
const DESKTOP_KEY_FAILED: Record<KeyService, string> = {
  anthropic:
    "Anthropic didn't accept your API key. You can change it in Setup, under Talk on this computer, or use Talk on claude.ai instead. Everything else in the app still works.",
  lumen:
    "Lumen didn't accept your key. It may have been deleted on your Lumen profile: make a new one there and paste it in Setup, under Talk on this computer. Everything else in the app still works.",
};

/** On Lumen, "too many" usually means the hour's free coins ran out; they refill within the hour. */
const LUMEN_RATE_LIMITED =
  "That's as much as Lumen allows for now; its free allowance refills every hour. Everything else in the app still works.";

function failureNote(code: FailureCode): string {
  const service = talkKeyService();
  if (code === "not_configured" && desktopApp()) return DESKTOP_KEY_FAILED[service ?? "anthropic"];
  if (code === "rate_limited" && service === "lumen") return LUMEN_RATE_LIMITED;
  return FAILURE_NOTES[code];
}

/* ---------- the Talk tab ---------- */

/**
 * Bring the latest message into view. Scrolling the whole page to its bottom overshot inside
 * the Claude iPhone app, where the page can be taller than the screen, and showed empty space.
 */
function scrollThread(): void {
  if (currentView() !== "talk") return;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  $("#thread").lastElementChild?.scrollIntoView({
    block: "nearest",
    behavior: reduced ? "auto" : "smooth",
  });
}

function addMessage(role: "user" | "assistant", text: string, actions: string[] = []): HTMLElement {
  const bubble = el("div", `msg ${role === "user" ? "you" : "six"}`);
  bubble.textContent = text;
  if (actions.length) bubble.appendChild(el("div", "did", actions.join("\n")));
  $("#thread").appendChild(bubble);
  scrollThread();
  return bubble;
}

function renderChatHistory(): void {
  const thread = $("#thread");
  thread.innerHTML = "";
  // In the Windows app, Talk asks for an API key (or offers claude.ai) before it can reply.
  const ready = talkReady();
  document.querySelector("#view-talk .composer")?.classList.toggle("hide", !ready);
  document.querySelector("#chatFoot")?.classList.toggle("hide", !ready);
  if (!ready) {
    renderTalkSetup(thread);
    return;
  }
  if (!state.chat.length) {
    const intro = el("div", "msg six");
    intro.textContent =
      "I can help you get through the day — medications, appointments, the stuff that's easy to put off, or just talking it out.\n\nI can also add things to the app for you: tasks for today and medication reminders. Tap one to try it.";
    // Examples show what Talk can do; tapping one puts it in the message box, ready to send.
    const examples = el("div", "talk-examples");
    for (const text of TALK_EXAMPLES) {
      const example = el("button", "talk-example", text);
      example.onclick = () => {
        const box = $<HTMLTextAreaElement>("#chatBox");
        box.value = text;
        box.dispatchEvent(new Event("input"));
        box.focus();
      };
      examples.appendChild(example);
    }
    intro.append(
      examples,
      el(
        "div",
        "talk-intro-foot",
        "If you'd rather not type, the Ground me button at the bottom works without saying a word.",
      ),
    );
    thread.appendChild(intro);
    return;
  }
  for (const message of state.chat) addMessage(message.role, message.content);
}

function setChatFoot(): void {
  const lumen = talkKeyService() === "lumen";
  const route = viewerClaude
    ? "What you type here is sent to Claude, an AI made by Anthropic, using your own Claude account, to write a reply. It isn't sent to whoever made this app. "
    : lumen
      ? "What you type here is sent to Lumen, the University of Illinois's AI service, using your own key, to write a reply. It isn't sent to whoever made this app. "
      : desktopApp()
        ? "What you type here is sent to Claude, an AI made by Anthropic, using your own API key, to write a reply. It isn't sent to whoever made this app. "
        : "What you type here is sent to Claude, an AI made by Anthropic, through this app's server to write a reply. This app's server doesn't store it. ";
  $("#chatFoot").textContent =
    route +
    (state.settings.shareWithChat
      ? "A short summary of your medications, tasks and care team goes along so replies can be specific; you can turn that off in Setup. "
      : "Your medications and tasks are not shared (Setup). ") +
    `${lumen ? "It" : "Claude"} can be wrong and can't give medical advice. Ground me and everything else here work without a connection.`;
}

function noteTypingBehavior(box: HTMLTextAreaElement): void {
  const keyTimes: number[] = [];
  let backspaces = 0;
  let characters = 0;
  box.addEventListener("keydown", (event) => {
    const now = Date.now();
    keyTimes.push(now);
    if (keyTimes.length > 50) keyTimes.shift();
    if (event.key === "Backspace") backspaces++;
    else if (event.key.length === 1) characters++;

    if (keyTimes.length >= 14) {
      const span = now - (keyTimes[keyTimes.length - 14] ?? now);
      if (span < 1700) Signals.add("fast", "Typing fast", 13);
    }
    if (characters + backspaces > 45) {
      if (backspaces / (characters + backspaces) > 0.34)
        Signals.add("erase", "Starting and deleting", 12);
      characters = 0;
      backspaces = 0;
    }
  });
}

async function sendChat(): Promise<void> {
  const box = $<HTMLTextAreaElement>("#chatBox");
  const text = box.value.trim().slice(0, MAX_MESSAGE_CHARS);
  if (busy) return;
  if (!text) {
    // A small shake and the cursor in the box, so the button never seems dead.
    box.classList.remove("nudge");
    void box.offsetWidth;
    box.classList.add("nudge");
    box.focus();
    return;
  }

  const scan = scanText(text);
  if (scan.strong.length) Signals.add("words", "Words in your message: things escalating", 30);
  else if (scan.mild.length >= 2) Signals.add("words", "A few hard things mentioned", 15);
  else if (scan.mild.length === 1) Signals.add("words", "Something hard mentioned", 8);

  box.value = "";
  box.style.height = "auto";
  if ($("#thread").children.length === 1 && !state.chat.length) $("#thread").innerHTML = "";
  addMessage("user", text);
  state.chat.push({ role: "user", content: text });
  if (state.chat.length > 40) state.chat = state.chat.slice(-40);
  save();

  // Crisis language is handled by the page itself, deterministically. It never waits on a model.
  if (scan.crisis) {
    openCrisis();
    const note =
      "I put the crisis lines on your screen. Call or text 988 (veterans press 1) — someone is there right now, any hour.\n\nI'm not going anywhere either.";
    addMessage("assistant", note);
    state.chat.push({ role: "assistant", content: note });
    save();
  }

  busy = true;
  $<HTMLButtonElement>("#sendBtn").disabled = true;
  const bubble = addMessage("assistant", "Thinking…");
  bubble.classList.add("typing");

  try {
    const history = buildHistory(state.chat);
    const reply = viewerClaude
      ? await converseWithViewer(viewerClaude, history, scan.crisis, (soFar) => {
          bubble.classList.remove("typing");
          bubble.textContent = soFar;
          scrollThread();
        })
      : await converse(history, scan.crisis);
    const finalText = reply.text || "—";
    bubble.classList.remove("typing");
    bubble.textContent = finalText;
    if (reply.actions.length) bubble.appendChild(el("div", "did", reply.actions.join("\n")));
    state.chat.push({ role: "assistant", content: finalText });
  } catch (error) {
    const code = error instanceof ChatFailure ? error.code : "upstream";
    const pointer = code === "not_configured" || code === "offline" ? fallbackReply(text) : null;
    const fallback = pointer ? `${pointer}\n\n` : "";
    bubble.classList.remove("typing");
    bubble.classList.add("failed");
    bubble.textContent = fallback + failureNote(code);
    // The note is for right now, so it isn't saved to the chat and is gone on the next launch.
    // The log gets only the failure code, never what the person wrote.
    logProblem("Talk", `Talk couldn't reply: ${code}`);
  } finally {
    busy = false;
    $<HTMLButtonElement>("#sendBtn").disabled = false;
    save();
    scrollThread();
  }
}

export function initChat(): void {
  const box = $<HTMLTextAreaElement>("#chatBox");
  box.maxLength = MAX_MESSAGE_CHARS;
  $("#sendBtn").onclick = () => void sendChat();
  box.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendChat();
    }
  });
  box.addEventListener("input", () => {
    box.style.height = "auto";
    box.style.height = `${Math.min(140, box.scrollHeight)}px`;
  });
  noteTypingBehavior(box);
  renderChatHistory();
  setChatFoot();
  void viewerSample().then((sample) => {
    viewerClaude = sample;
    setChatFoot();
  });
  onTalkSetupChange(() => {
    renderChatHistory();
    setChatFoot();
  });
  void loadTalkSetup();
  onViewShown("talk", () => {
    setChatFoot();
    // With only the welcome there's nothing to scroll to; the tab opens at the top.
    if (state.chat.length) setTimeout(scrollThread, 30);
  });
}
