/**
 * Talk in the Windows app. There's no claude.ai account to borrow there, so Talk uses the
 * person's own key: first choice a free Lumen key from the University of Illinois (any NetID),
 * or an Anthropic API key in the same box. Without either, it sends them to the claude.ai
 * version in their browser. On the website and on claude.ai none of this shows.
 */
import {
  keyService,
  LUMEN_URL,
  pastedMoreThanOnce,
  type KeyService,
  type SaveKeyProblem,
  type TalkSetup,
} from "../shared/desktop.js";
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

/** Which service the saved key is for, or null when none is saved (or outside the Windows app). */
export function talkKeyService(): KeyService | null {
  return setup?.hasKey ? (setup.keyFrom ?? "anthropic") : null;
}

const KEY_PROBLEMS: Record<SaveKeyProblem, string> = {
  format:
    "That doesn't look like a key. Lumen keys start with sk_ (Anthropic keys with sk-ant-). Copy it again from your Lumen profile.",
  twice:
    "It looks like the key was pasted more than once. Clear the box, then paste it a single time.",
  rejected:
    "That key wasn't accepted. Check that you copied all of it, or make a new one on your profile.",
  unchecked:
    "Couldn't reach the service to check the key. Check your internet connection and try again.",
  storage: "This computer couldn't store the key safely, so it wasn't saved.",
};

const SERVICE_NAMES: Record<KeyService, string> = {
  lumen: "Lumen (University of Illinois)",
  anthropic: "Anthropic",
};

/** A link that opens in the person's web browser (the Windows app sends https links there). */
function outsideLink(text: string, href: string): HTMLAnchorElement {
  const link = el("a", undefined, text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener";
  return link;
}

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
      "Talk needs a key to write replies. At the University of Illinois you can get one free with your NetID, from the university's AI service, Lumen.",
    ),
  );
  const steps = el("ol", "talk-steps");
  const signIn = el("li");
  signIn.append(
    "Sign in at ",
    outsideLink("lumen.ncsa.illinois.edu", LUMEN_URL),
    " with your NetID.",
  );
  steps.append(
    signIn,
    el("li", undefined, "Open your profile and create an API key."),
    el("li", undefined, "Copy it and paste it below, once."),
  );
  card.appendChild(steps);
  const input = el("input", "field");
  input.type = "password";
  input.placeholder = "sk_…";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Your Lumen API key");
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
    if (pastedMoreThanOnce(key)) {
      showProblem("twice");
      return;
    }
    const service = keyService(key);
    if (!service) {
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
    toast(`${service === "lumen" ? "Lumen key" : "Key"} saved. Talk is ready.`);
    changed({ hasKey: true, keyFrom: service, usesClaudeAi: false });
  };
  saveButton.onclick = () => void save();
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") void save();
  });

  const noKey = el("button", "link-btn", "I'm not at Illinois and don't have a key");
  noKey.style.marginTop = "12px";
  noKey.onclick = () => void chooseClaudeAi();

  card.append(input, problem, saveButton, noKey);
  card.appendChild(
    el(
      "p",
      "foot",
      "With a Lumen key, your messages go to the University of Illinois's Lumen service (run by NCSA on campus), using your NetID's free allowance. The university can see how much you use it. An Anthropic API key (starts with sk-ant-) works in the same box and is charged to your Anthropic account. Either way the key is stored encrypted on this computer and only sent to its own service, never to whoever made this app.",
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
      "Without a key, Talk runs on your own Claude account in the claude.ai version of Got Your Six. It opens in your web browser and keeps its own data, separate from this app.",
    ),
  );
  const open = el("button", "btn primary wide", "Open Talk on claude.ai");
  open.onclick = () => {
    toast("Opening claude.ai in your web browser.");
    void desktopApp()?.openClaudeAi();
  };
  const haveKey = el("button", "link-btn", "I have a key now");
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
          `Talk uses your ${SERVICE_NAMES[current.keyFrom ?? "anthropic"]} key, stored encrypted on this computer.`,
          "Remove my key",
        ]
      : current.usesClaudeAi
        ? ["Talk opens the claude.ai version in your web browser.", "Use a key instead"]
        : ["Talk isn't set up yet.", "Set up Talk"];
    wrap.appendChild(el("p", "sub", text));
    const button = el("button", "btn small ghost", label);
    button.style.marginTop = "8px";
    button.onclick = async () => {
      if (current.hasKey) {
        await startOver();
        toast("Key removed. Talk will ask for one again.");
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
