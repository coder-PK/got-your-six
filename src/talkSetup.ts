/**
 * Talk in the Windows app. There's no claude.ai account to borrow there, so Talk uses the
 * person's own Anthropic API key, or, if they say they don't have one, sends them to the
 * claude.ai version in their browser. On the website and on claude.ai none of this shows.
 */
import { looksLikeApiKey, type SaveKeyProblem, type TalkSetup } from "../shared/desktop.js";
import { desktopApp } from "./desktop.js";
import { el } from "./dom.js";
import { show } from "./nav.js";
import { closeSheet } from "./overlay.js";
import { toast } from "./toast.js";

let setup: TalkSetup | null = null;
const listeners: (() => void)[] = [];

const NOT_SET_UP: TalkSetup = { hasKey: false, usesClaudeAi: false };

function changed(next: TalkSetup): void {
  setup = next;
  for (const listener of listeners) listener();
}

export function onTalkSetupChange(listener: () => void): void {
  listeners.push(listener);
}

/** Ask the desktop side what's saved. Does nothing outside the Windows app. */
export async function loadTalkSetup(): Promise<void> {
  const desktop = desktopApp();
  if (!desktop) return;
  changed(await desktop.talkSetup().catch(() => NOT_SET_UP));
}

/** True when Talk can send messages: always on the web, and in the Windows app once a key is saved. */
export function talkReady(): boolean {
  return !desktopApp() || setup?.hasKey === true;
}

const KEY_PROBLEMS: Record<SaveKeyProblem, string> = {
  format: "That doesn't look like an Anthropic API key. Keys start with sk-ant-.",
  rejected: "Anthropic didn't accept that key. Check that you copied all of it, or make a new one.",
  unchecked:
    "Couldn't reach Anthropic to check the key. Check your internet connection and try again.",
  storage: "This computer couldn't store the key safely, so it wasn't saved.",
};

async function chooseClaudeAi(): Promise<void> {
  const desktop = desktopApp();
  if (!desktop) return;
  await desktop.useClaudeAi();
  changed({ hasKey: false, usesClaudeAi: true });
  toast("Opening Talk on claude.ai in your web browser.");
  await desktop.openClaudeAi();
}

async function startOver(): Promise<void> {
  await desktopApp()?.forgetTalkSetup();
  changed(NOT_SET_UP);
}

function keyForm(): HTMLElement {
  const card = el("div", "block talk-setup");
  card.appendChild(el("h3", undefined, "Set up Talk"));
  card.appendChild(
    el(
      "p",
      "sub",
      "On this computer, Talk uses your own Anthropic API key. Replies are charged to your Anthropic account, never to whoever made this app.",
    ),
  );
  const input = el("input", "field");
  input.type = "password";
  input.placeholder = "sk-ant-…";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Your Anthropic API key");
  const problem = el("p", "form-error hide");
  const saveButton = el("button", "btn primary wide", "Save key");
  saveButton.style.marginTop = "10px";

  const showProblem = (which: SaveKeyProblem) => {
    input.classList.add("invalid");
    problem.textContent = KEY_PROBLEMS[which];
    problem.classList.remove("hide");
  };
  input.addEventListener("input", () => {
    input.classList.remove("invalid");
    problem.classList.add("hide");
  });

  const save = async () => {
    const desktop = desktopApp();
    if (!desktop) return;
    const key = input.value.trim();
    if (!looksLikeApiKey(key)) {
      showProblem("format");
      return;
    }
    saveButton.disabled = true;
    saveButton.textContent = "Checking the key…";
    const result = await desktop
      .saveApiKey(key)
      .catch(() => ({ ok: false as const, problem: "unchecked" as const }));
    saveButton.disabled = false;
    saveButton.textContent = "Save key";
    if (!result.ok) {
      showProblem(result.problem);
      return;
    }
    input.value = "";
    toast("Key saved. Talk is ready.");
    changed({ hasKey: true, usesClaudeAi: false });
  };
  saveButton.onclick = () => void save();
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") void save();
  });

  const noKey = el("button", "link-btn", "I don't have an API key");
  noKey.style.marginTop = "12px";
  noKey.onclick = () => void chooseClaudeAi();

  card.append(input, problem, saveButton, noKey);
  card.appendChild(
    el(
      "p",
      "foot",
      "You can make a key at console.anthropic.com. It's stored encrypted on this computer and only ever sent to Anthropic.",
    ),
  );
  return card;
}

function claudeAiCard(): HTMLElement {
  const card = el("div", "block talk-setup");
  card.appendChild(el("h3", undefined, "Talk opens on claude.ai"));
  card.appendChild(
    el(
      "p",
      "sub",
      "Without an API key, Talk runs on your own Claude account in the claude.ai version of Got Your Six. It opens in your web browser and keeps its own data, separate from this app.",
    ),
  );
  const open = el("button", "btn primary wide", "Open Talk on claude.ai");
  open.onclick = () => {
    toast("Opening claude.ai in your web browser.");
    void desktopApp()?.openClaudeAi();
  };
  const haveKey = el("button", "link-btn", "I have an API key now");
  haveKey.style.marginTop = "12px";
  haveKey.onclick = () => void startOver();
  card.append(open, haveKey);
  return card;
}

/** What the Talk tab shows in the Windows app until a key is saved. */
export function renderTalkSetup(into: HTMLElement): void {
  if (!setup) {
    into.appendChild(el("p", "sub", "One moment…"));
    return;
  }
  into.appendChild(setup.usesClaudeAi ? claudeAiCard() : keyForm());
}

function goToTalk(): void {
  closeSheet();
  show("talk");
}

/** Setup's "Talk on this computer" section, or null outside the Windows app. */
export function talkSetupSection(): HTMLElement | null {
  if (!desktopApp()) return null;
  const wrap = el("section");
  const draw = () => {
    wrap.innerHTML = "";
    wrap.appendChild(el("h3", undefined, "Talk on this computer"));
    const current = setup ?? NOT_SET_UP;
    const [text, label] = current.hasKey
      ? [
          "Talk uses your Anthropic API key, stored encrypted on this computer.",
          "Remove my API key",
        ]
      : current.usesClaudeAi
        ? ["Talk opens the claude.ai version in your web browser.", "Use an API key instead"]
        : ["Talk isn't set up yet.", "Set up Talk"];
    wrap.appendChild(el("p", "sub", text));
    const button = el("button", "btn small ghost", label);
    button.style.marginTop = "8px";
    button.onclick = async () => {
      if (current.hasKey) {
        await startOver();
        toast("API key removed. Talk will ask for one again.");
        draw();
        return;
      }
      if (current.usesClaudeAi) await startOver();
      goToTalk();
    };
    wrap.appendChild(button);
  };
  draw();
  return wrap;
}
