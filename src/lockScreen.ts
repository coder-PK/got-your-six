import { $, el } from "./dom.js";
import { hasPin, lockoutMs, verifyPin } from "./lock.js";
import { syncScrollLock } from "./overlay.js";
import { eraseAll, state } from "./store.js";

let failures = 0;
let lockedOutUntil = 0;
let hiddenAt: number | null = null;

export function isLocked(): boolean {
  return $("#lock").classList.contains("open");
}

export function lockNow(): void {
  if (!hasPin()) return;
  $("#lock").classList.add("open");
  syncScrollLock();
  draw();
}

function unlock(): void {
  failures = 0;
  lockedOutUntil = 0;
  $("#lock").classList.remove("open");
  $("#lockBody").innerHTML = "";
  syncScrollLock();
}

function draw(): void {
  const body = $("#lockBody");
  body.innerHTML = "";
  body.appendChild(el("div", "gtitle", "Locked"));
  const name = state.settings.name.trim();
  const sub = el("div", "gtext", name ? `Enter your PIN, ${name}.` : "Enter your PIN.");
  sub.style.marginBottom = "22px";
  body.appendChild(sub);

  const input = el("input", "field pin-field");
  input.type = "password";
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.maxLength = 8;
  input.setAttribute("aria-label", "PIN");
  body.appendChild(input);

  const message = el("div", "form-error");
  message.setAttribute("role", "alert");
  body.appendChild(message);

  const button = el("button", "btn primary", "Unlock");
  button.style.marginTop = "16px";
  body.appendChild(button);

  const submit = async () => {
    const wait = lockedOutUntil - Date.now();
    if (wait > 0) {
      message.textContent = `Too many tries. Wait ${Math.ceil(wait / 1000)} seconds.`;
      return;
    }
    if (await verifyPin(input.value)) {
      unlock();
      return;
    }
    failures++;
    input.value = "";
    const delay = lockoutMs(failures);
    lockedOutUntil = Date.now() + delay;
    message.textContent =
      delay > 0
        ? `That's not it. Wait ${Math.ceil(delay / 1000)} seconds before trying again.`
        : "That's not it. Try again.";
    input.focus();
  };
  button.onclick = () => void submit();
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") void submit();
  });

  const links = el("div", "lock-links");
  const help = el("a", "link-btn", "Need help right now? Call 988");
  help.href = "tel:988";
  const text = el("a", "link-btn", "Text 988");
  text.href = "sms:988";
  const forgot = el("button", "link-btn", "Forgot your PIN? Erase everything and start over");
  forgot.onclick = () => {
    if (
      confirm(
        "This erases everything saved in the app on this device, including your PIN. It can't be undone. Continue?",
      )
    ) {
      eraseAll();
    }
  };
  links.append(help, text, forgot);
  body.appendChild(links);
  setTimeout(() => input.focus(), 50);
}

/** Lock on open, and again when the app has been out of sight longer than the chosen time. */
export function initLock(): void {
  lockNow();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
      return;
    }
    if (hiddenAt !== null && Date.now() - hiddenAt >= state.settings.lockMinutes * 60_000)
      lockNow();
    hiddenAt = null;
  });
}
