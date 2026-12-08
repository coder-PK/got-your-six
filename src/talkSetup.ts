/**
 * Talk's key. First choice everywhere is the person's own free Lumen key from the University of
 * Illinois (any NetID). The Windows app keeps it encrypted on the computer and also takes an
 * Anthropic API key; the website keeps a Lumen key in the browser (src/browserKey.ts). Without a
 * key, Talk points to the claude.ai version, where it runs on the person's own Claude account.
 * On claude.ai itself none of this shows: Talk already has the viewer's account there.
 */
import {
  keyService,
  LUMEN_URL,
  pastedMoreThanOnce,
  TALK_ON_CLAUDE_AI_URL,
  type KeyService,
  type SaveKeyProblem,
  type SaveKeyResult,
  type TalkSetup,
} from "../shared/desktop.js";
import {
  browserTalkSetup,
  forgetBrowserKey,
  rememberClaudeAiChoice,
  saveBrowserLumenKey,
} from "./browserKey.js";
import { desktopApp } from "./desktop.js";
import { el } from "./dom.js";
import { show } from "./nav.js";
import { closeSheet } from "./overlay.js";
import { toast } from "./toast.js";
import { insideClaude } from "./viewerClaude.js";

/** Where the key (or the "no key" choice) is kept, and the words that differ between places. */
interface KeyHome {
  /** The browser answers at once; the Windows app's side answers later. */
  load(): TalkSetup | Promise<TalkSetup>;
  save(key: string): Promise<SaveKeyResult>;
  useClaudeAi(): Promise<void>;
  openClaudeAi(): void;
  forget(): Promise<void>;
  /** Setup's heading for the section. */
  heading: string;
  /** How the saved key is kept, for Setup. */
  keptHow: string;
  /** The small print under the key box. */
  privacy: string;
  /** Where the claude.ai version opens. */
  opensIn: string;
}

function windowsHome(): KeyHome | null {
  const desktop = desktopApp();
  if (!desktop) return null;
  return {
    load: () => desktop.talkSetup(),
    save: (key) => desktop.saveApiKey(key),
    useClaudeAi: () => desktop.useClaudeAi(),
    openClaudeAi: () => void desktop.openClaudeAi(),
    forget: () => desktop.forgetTalkSetup(),
    heading: "Talk on this computer",
    keptHow: "stored encrypted on this computer",
    privacy:
      "With a Lumen key, your messages go to the University of Illinois's Lumen service (run by NCSA on campus), using your NetID's free allowance. The university can see how much you use it. An Anthropic API key (starts with sk-ant-) works in the same box and is charged to your Anthropic account. Either way the key is stored encrypted on this computer and only sent to its own service, never to whoever made this app.",
    opensIn: "It opens in your web browser",
  };
}

const browserHome: KeyHome = {
  load: () => browserTalkSetup(),
  save: (key) => saveBrowserLumenKey(key),
  useClaudeAi: async () => rememberClaudeAiChoice(),
  openClaudeAi: () => void window.open(TALK_ON_CLAUDE_AI_URL, "_blank", "noopener"),
  forget: async () => forgetBrowserKey(),
  heading: "Talk in this browser",
  keptHow: "kept in this browser",
  privacy:
    "Your messages go to the University of Illinois's Lumen service (run by NCSA on campus), using your NetID's free allowance. The university can see how much you use it. The key is kept in this browser only, never in backups, and is only sent to Lumen, never to whoever made this app. Anyone who can open this browser could find it, so use your own device; you can delete the key on your Lumen profile at any time.",
  opensIn: "It opens in a new tab",
};

/** The Windows app's store, the browser's, or null on claude.ai, where Talk needs no key. */
function keyHome(): KeyHome | null {
  return windowsHome() ?? (insideClaude() ? null : browserHome);
}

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

/** Find out what's saved. Does nothing on claude.ai. */
export async function loadTalkSetup(): Promise<void> {
  const home = keyHome();
  if (!home) return;
  const loaded = home.load();
  // Shown straight away when the answer is already here, so Talk never flashes "One moment…".
  changed(loaded instanceof Promise ? await loaded.catch(() => NOT_SET_UP) : loaded);
}

/** True when Talk can send messages: on claude.ai always, elsewhere once a key is saved. */
export function talkReady(): boolean {
  return !keyHome() || setup?.hasKey === true;
}

/** Which service the saved key is for, or null when none is saved (or on claude.ai). */
export function talkKeyService(): KeyService | null {
  return setup?.hasKey ? (setup.keyFrom ?? "anthropic") : null;
}

const KEY_PROBLEMS: Record<SaveKeyProblem, string> = {
  format:
    "That doesn't look like a key. Lumen keys start with sk_. Copy it again from your Lumen profile.",
  twice:
    "It looks like the key was pasted more than once. Clear the box, then paste it a single time.",
  lumenOnly:
    "That's an Anthropic key. On the website Talk takes a Lumen key (starts with sk_); Anthropic keys work in the Windows app.",
  rejected:
    "That key wasn't accepted. Check that you copied all of it, or make a new one on your profile.",
  unchecked:
    "Couldn't reach the service to check the key. Check your internet connection and try again.",
  storage: "This device couldn't store the key, so it wasn't saved.",
};

const SERVICE_NAMES: Record<KeyService, string> = {
  lumen: "Lumen (University of Illinois)",
  anthropic: "Anthropic",
};

/** A link that opens in a new tab (the Windows app sends https links to the web browser). */
function outsideLink(text: string, href: string): HTMLAnchorElement {
  const link = el("a", undefined, text);
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener";
  return link;
}

async function chooseClaudeAi(home: KeyHome): Promise<void> {
  await home.useClaudeAi();
  changed({ hasKey: false, usesClaudeAi: true });
  toast("Opening Talk on claude.ai.");
  home.openClaudeAi();
}

async function startOver(): Promise<void> {
  await keyHome()?.forget();
  changed(NOT_SET_UP);
}

function keyForm(home: KeyHome): HTMLElement {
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
    const result = await home
      .save(key)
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
  noKey.onclick = () => void chooseClaudeAi(home);

  card.append(input, problem, saveButton, noKey, el("p", "foot", home.privacy));
  return card;
}

function claudeAiCard(home: KeyHome): HTMLElement {
  const card = el("div", "block talk-setup");
  card.appendChild(el("h3", undefined, "Talk opens on claude.ai"));
  card.appendChild(
    el(
      "p",
      "sub",
      `Without a key, Talk runs on your own Claude account in the claude.ai version of Got Your Six. ${home.opensIn} and keeps its own data, separate from this one.`,
    ),
  );
  const open = el("button", "btn primary wide", "Open Talk on claude.ai");
  open.onclick = () => {
    toast("Opening Talk on claude.ai.");
    home.openClaudeAi();
  };
  const haveKey = el("button", "link-btn", "I have a key now");
  haveKey.style.marginTop = "12px";
  haveKey.onclick = () => void startOver();
  card.append(open, haveKey);
  return card;
}

/** What the Talk tab shows until a key is saved. */
export function renderTalkSetup(into: HTMLElement): void {
  const home = keyHome();
  if (!home) return;
  if (!setup) {
    into.appendChild(el("p", "sub", "One moment…"));
    return;
  }
  into.appendChild(setup.usesClaudeAi ? claudeAiCard(home) : keyForm(home));
}

function goToTalk(): void {
  closeSheet();
  show("talk");
}

/** Setup's section about Talk's key, or null on claude.ai. */
export function talkSetupSection(): HTMLElement | null {
  const home = keyHome();
  if (!home) return null;
  const wrap = el("section");
  const draw = () => {
    wrap.innerHTML = "";
    wrap.appendChild(el("h3", undefined, home.heading));
    const current = setup ?? NOT_SET_UP;
    const [text, label] = current.hasKey
      ? [
          `Talk uses your ${SERVICE_NAMES[current.keyFrom ?? "anthropic"]} key, ${home.keptHow}.`,
          "Remove my key",
        ]
      : current.usesClaudeAi
        ? ["Talk opens the claude.ai version.", "Use a key instead"]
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
