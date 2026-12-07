/**
 * Simple mode: for days when the full app is too much. Only medications, today's tasks,
 * Ground me, Talk and a way to call for help stay on screen. Nothing is deleted; everything
 * else comes back when it's turned off. What it hides is marked `full-only` in index.html.
 */
import { $, el } from "./dom.js";
import { openCrisis } from "./help.js";
import { currentView, show } from "./nav.js";
import { save, state, subscribe } from "./store.js";
import { toast } from "./toast.js";

/** The top of Today: a way into simple mode, or, once in it, a way out and a way to call for help. */
function renderSimpleSlot(): void {
  const slot = $("#simpleSlot");
  slot.innerHTML = "";
  const bar = el("div", "simple-bar");
  if (!state.settings.simple) {
    const enter = el("button", "btn small ghost", "Switch to simple mode");
    enter.onclick = () => setSimpleMode(true);
    bar.append(el("span", "sub", "Too much on screen?"), enter);
    slot.appendChild(bar);
    return;
  }
  const leave = el("button", "btn small ghost", "Show everything");
  leave.onclick = () => setSimpleMode(false);
  bar.append(el("span", "sub", "Simple mode is on. Everything else is still saved."), leave);

  // Care and its crisis numbers are hidden in simple mode, so help gets its own button.
  const help = el("button", "btn danger wide simple-help", "Call for help now");
  help.onclick = () => openCrisis();
  slot.append(bar, help);
}

export function applySimpleMode(): void {
  document.body.classList.toggle("simple", state.settings.simple);
  // Plan and Care have no tab in simple mode, so don't leave someone stranded on one.
  const view = currentView();
  if (state.settings.simple && (view === "plan" || view === "care")) show("today");
  renderSimpleSlot();
}

export function setSimpleMode(on: boolean): void {
  state.settings.simple = on;
  save();
  applySimpleMode();
  window.scrollTo(0, 0);
  toast(
    on
      ? "Simple mode is on. Just medications, today's tasks, Ground me and Talk."
      : "Everything is back, just as you left it.",
  );
}

/** Keeps the screen in step when the setting changes another way (a restored backup, sample data). */
export function initSimpleMode(): void {
  subscribe(applySimpleMode);
  applySimpleMode();
}
