/**
 * Putting Got Your Six on a phone's home screen, so it opens like an app: its own icon, full
 * screen with no browser bars, and working with no connection. Android browsers offer a real
 * install prompt; iPhones have no prompt, so the app shows Safari's steps. Nothing shows in the
 * Windows app, on claude.ai (which can't be installed), or once it's already installed.
 */
import { desktopApp } from "./desktop.js";
import { el } from "./dom.js";
import { save, state } from "./store.js";
import { toast } from "./toast.js";
import { insideClaude } from "./viewerClaude.js";

/** Chrome's install prompt, which it hands the page instead of showing on its own. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallWay = "installed" | "prompt" | "iphone" | "none";

let installPrompt: InstallPromptEvent | null = null;
const listeners: (() => void)[] = [];

/** Opened from the home screen rather than in a browser tab. */
export function runningInstalled(): boolean {
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches ?? false;
  return standalone || (navigator as { standalone?: boolean }).standalone === true;
}

/** iPhones and iPads (an iPad's Safari says it's a Mac, but a Mac has no touchscreen). */
export function onIphoneOrIpad(
  userAgent = navigator.userAgent,
  touchPoints = navigator.maxTouchPoints,
): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
}

export function installWay(): InstallWay {
  if (desktopApp() || insideClaude()) return "none";
  if (runningInstalled()) return "installed";
  if (installPrompt) return "prompt";
  if (onIphoneOrIpad()) return "iphone";
  return "none";
}

/** Listen for the browser's install prompt; `onChange` redraws whatever offers installing. */
export function initInstall(onChange: () => void): void {
  listeners.push(onChange);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event as InstallPromptEvent;
    for (const listener of listeners) listener();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    toast("Got Your Six is on your home screen.");
    for (const listener of listeners) listener();
  });
}

async function askToInstall(): Promise<void> {
  const prompt = installPrompt;
  if (!prompt) return;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  if (outcome === "accepted") installPrompt = null;
  for (const listener of listeners) listener();
}

/** Safari's Share button, drawn so the step can show exactly what to look for. */
const SHARE_ICON =
  '<svg class="share-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const KEEPS_OWN_DATA =
  "The home-screen app keeps its own data, separate from this browser, so it starts empty. To bring things across, use Setup's backup here and restore it in the app.";

function iphoneSteps(): HTMLElement {
  const steps = el("ol", "install-steps");
  const share = el("li");
  share.append("In Safari, tap the ⋯ button beside the address bar, then Share ");
  share.insertAdjacentHTML("beforeend", SHARE_ICON);
  share.append(". (On older iPhones, Share is right in the toolbar.)");
  steps.append(
    share,
    el("li", undefined, "Scroll down and tap Add to Home Screen (it may be under More)."),
    el("li", undefined, "Tap Add, then open Got Your Six from its new icon."),
  );
  return steps;
}

/** The how-to for this phone, or null when there's nothing to do here. */
function installHelp(): HTMLElement | null {
  const way = installWay();
  if (way === "iphone") return iphoneSteps();
  if (way === "prompt") {
    const button = el("button", "btn primary", "Install Got Your Six");
    button.onclick = () => void askToInstall();
    return button;
  }
  return null;
}

const INSTALL_WHY =
  "It gets its own icon, opens full screen like any app, and Ground me works with no connection.";

/** Today's card offering to install, until it's installed or they say "Not now". */
export function installCard(): HTMLElement | null {
  if (state.settings.hideInstallTip) return null;
  const help = installHelp();
  if (!help) return null;
  const card = el("div", "banner install-card");
  card.append(
    el("h3", undefined, "Put Got Your Six on your home screen"),
    el("p", undefined, INSTALL_WHY),
    help,
    el("p", "sub", KEEPS_OWN_DATA),
  );
  const later = el("button", "btn small ghost", "Not now");
  later.onclick = () => {
    state.settings.hideInstallTip = true;
    save();
    toast("You can still find this in Setup.");
  };
  card.appendChild(later);
  return card;
}

/** Setup's section, so the steps are still there after "Not now". Null where it can't apply. */
export function installSection(): HTMLElement | null {
  const way = installWay();
  if (way === "none") return null;
  const wrap = el("section");
  wrap.appendChild(el("h3", undefined, "On your home screen"));
  if (way === "installed") {
    wrap.appendChild(el("p", "sub", "You're using Got Your Six from your home screen."));
    return wrap;
  }
  wrap.append(
    el("p", "sub", INSTALL_WHY),
    installHelp() ?? el("span"),
    el("p", "sub", KEEPS_OWN_DATA),
  );
  return wrap;
}
