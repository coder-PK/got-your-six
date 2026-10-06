import { $, $$ } from "./dom.js";
import { Signals } from "./signals.js";

export type ViewName = "today" | "talk" | "plan" | "care";

const VIEWS: ViewName[] = ["today", "talk", "plan", "care"];
const shownListeners: Partial<Record<ViewName, Array<() => void>>> = {};
let navTimes: number[] = [];
let current: ViewName = "today";

export function currentView(): ViewName {
  return current;
}

/** Run `listener` each time `view` is opened. */
export function onViewShown(view: ViewName, listener: () => void): void {
  (shownListeners[view] ??= []).push(listener);
}

export function show(view: ViewName): void {
  current = view;
  for (const name of VIEWS) $(`#view-${name}`).classList.toggle("hide", name !== view);
  for (const tab of $$(".tab")) {
    if (tab.dataset.view === view) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);

  // Flicking between tabs quickly is one of the signals the app watches for.
  const now = Date.now();
  navTimes = [...navTimes, now].filter((t) => now - t < 20_000);
  if (navTimes.length >= 6) Signals.add("thrash", "Moving around the app quickly", 10);

  shownListeners[view]?.forEach((listener) => listener());
}

export function initNav(): void {
  for (const tab of $$(".tab")) {
    tab.onclick = () => show(tab.dataset.view as ViewName);
  }
}
