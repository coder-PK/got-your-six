/**
 * The guided tour: a few stops that each highlight one part of the app, with a card that says
 * what it's for. Some stops have a hands-on example the person tries on the real screen. Nothing
 * moves on its own, "Skip tour" is always there, and nothing done in the tour is saved: the
 * practice task lives only on the screen. Setup, the dark-mode button and Ground me stay usable
 * throughout, because the tour's dimming lets every tap through.
 */
import { celebrate } from "./celebrate.js";
import { $, CHECK_ICON, el } from "./dom.js";
import { isGroundOpen } from "./ground.js";
import { show, type ViewName } from "./nav.js";
import { closeSheet, openSheet } from "./overlay.js";
import { toast } from "./toast.js";

interface TourStop {
  /** The tab to open first. */
  view?: ViewName;
  /** What to highlight. Stops whose target is hidden (Simple mode hides Plan and Care) are skipped. */
  target: () => HTMLElement | null;
  title: string;
  text: string;
  /** A hands-on example: set it up, call `done` once it's been tried, and return a clean-up. */
  example?: (done: () => void) => () => void;
  /** The card's text once the example is done. */
  doneText?: string;
}

const FINISHED = "You're all set. Ground me is always at the bottom if you need it.";
const SKIPPED = "You can take the tour any time from Setup.";

/** Today's practice task: on screen only, never in the saved list. */
function practiceTask(done: () => void): () => void {
  const block = el("div", "block tour-practice");
  block.id = "tourPractice";
  block.appendChild(el("h2", undefined, "Practice"));
  const item = el("div", "item");
  const check = el("button", "check");
  check.setAttribute("aria-pressed", "false");
  check.setAttribute("aria-label", "Mark done: Tick this off to try it");
  check.innerHTML = CHECK_ICON;
  check.onclick = () => {
    if (check.getAttribute("aria-pressed") === "true") return;
    check.setAttribute("aria-pressed", "true");
    check.classList.add("pop");
    item.classList.add("done");
    celebrate("That's how you tick things off. Nice.", "calm");
    done();
  };
  const body = el("div", "body");
  body.append(
    el("div", "t", "Tick this off to try it"),
    el("div", "m", "A practice task. It disappears when the tour ends."),
  );
  item.append(check, body);
  block.appendChild(item);
  $("#view-today").insertBefore(block, $("#dueSlot"));
  return () => block.remove();
}

/** Done once Ground me has been opened and closed again. */
function tryGroundMe(done: () => void): () => void {
  let opened = false;
  const watch = window.setInterval(() => {
    if (isGroundOpen()) opened = true;
    else if (opened) {
      window.clearInterval(watch);
      celebrate("You know where it is now.", "calm");
      done();
    }
  }, 200);
  return () => window.clearInterval(watch);
}

const tab = (view: ViewName) => document.querySelector<HTMLElement>(`.tab[data-view="${view}"]`);

export const STOPS: TourStop[] = [
  {
    view: "today",
    target: () => document.getElementById("tourPractice"),
    title: "Today",
    text: "Your medications and tasks for the day live here, and anything due sits at the top. Try it: tick off the practice task.",
    example: practiceTask,
    doneText: "That's it. Real tasks and doses tick off the same way.",
  },
  {
    target: () => document.getElementById("groundBtn"),
    title: "Ground me",
    text: "When things feel like too much, tap Ground me. It works even with no connection. Try it: tap it, breathe along for a moment, then tap Close.",
    example: tryGroundMe,
    doneText: "It's always here at the bottom, on every screen.",
  },
  {
    view: "talk",
    target: () => tab("talk"),
    title: "Talk",
    text: "A chat that can add tasks and medications for you when you ask. It runs on your own free Lumen key from the University of Illinois.",
  },
  {
    view: "plan",
    target: () => tab("plan"),
    title: "Plan",
    text: "Playbooks for things that are hard to start, like the store, a phone call or sleep, cut into small steps.",
  },
  {
    view: "care",
    target: () => tab("care"),
    title: "Care",
    text: "Gets you ready to call a clinician or pharmacy, with the opening line written for you.",
  },
  {
    view: "today",
    target: () => document.getElementById("setupBtn"),
    title: "Setup",
    text: "Phone reminders, backups, the privacy lock and this tour live in Setup.",
  },
];

/** The tour while it's running: its screen layer, where it is, and what to clean up. */
interface Running {
  layer: HTMLElement;
  ring: HTMLElement;
  card: HTMLElement;
  index: number;
  cleanUp: (() => void) | null;
  timer: number;
  /** Whether the card sits under the header (for targets low on the screen) or above the tabs. */
  cardAtTop: boolean;
}

let running: Running | null = null;

function visible(node: HTMLElement | null): node is HTMLElement {
  return node !== null && node.getClientRects().length > 0;
}

/** Keep the highlight on its target and the card out of the way of it. */
function reposition(): void {
  if (!running) return;
  const target = STOPS[running.index]?.target() ?? null;
  if (!visible(target)) return;
  const box = target.getBoundingClientRect();
  const pad = 6;
  Object.assign(running.ring.style, {
    top: `${box.top - pad}px`,
    left: `${box.left - pad}px`,
    width: `${box.width + pad * 2}px`,
    height: `${box.height + pad * 2}px`,
  });
  running.card.classList.toggle("tour-card-top", running.cardAtTop);
  running.card.style.top = running.cardAtTop ? `${headerBottom() + 10}px` : "";
}

function headerBottom(): number {
  return document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
}

/**
 * Bring the target into view and decide, once per stop, where the card goes. Things in the page
 * are scrolled up under the header, so the card fits below them; the header and the tab bar are
 * always on screen, and the card goes at the other end from them.
 */
function placeFor(target: HTMLElement): boolean {
  const fixed = target.closest("header, .rail") !== null;
  if (!fixed) {
    target.scrollIntoView?.({ block: "start" });
    window.scrollBy(0, -(headerBottom() + 16));
  }
  const box = target.getBoundingClientRect();
  return box.top + box.height / 2 > window.innerHeight / 2;
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = el("button", className, label);
  node.onclick = onClick;
  return node;
}

function drawCard(stop: TourStop, exampleDone: boolean): void {
  if (!running) return;
  const { card, index } = running;
  const last = index === STOPS.length - 1;
  card.innerHTML = "";
  const head = el("div", "tour-head");
  head.append(
    el("h3", undefined, stop.title),
    el("span", "tour-count", `${index + 1} of ${STOPS.length}`),
  );
  card.append(head, el("p", undefined, exampleDone && stop.doneText ? stop.doneText : stop.text));

  const actions = el("div", "tour-actions");
  actions.appendChild(button("Skip tour", "btn small ghost", () => endTour(false)));
  if (stop.example && !exampleDone) {
    actions.appendChild(button("Skip this step", "btn small", nextStop));
  } else {
    const next = button(last ? "Finish" : "Next →", "btn small primary", nextStop);
    actions.appendChild(next);
    next.focus({ preventScroll: true });
  }
  card.appendChild(actions);
}

function goTo(index: number): void {
  if (!running) return;
  running.cleanUp?.();
  running.cleanUp = null;
  // Skip stops that can't be shown here, such as Plan and Care in Simple mode.
  let stopIndex = index;
  for (; stopIndex < STOPS.length; stopIndex++) {
    const stop = STOPS[stopIndex]!;
    if (stop.view) show(stop.view);
    running.index = stopIndex;
    if (stop.example) {
      running.cleanUp = stop.example(() => {
        if (running && STOPS[running.index] === stop) drawCard(stop, true);
      });
    }
    if (visible(stop.target())) break;
    running.cleanUp?.();
    running.cleanUp = null;
  }
  if (stopIndex >= STOPS.length) {
    endTour(true);
    return;
  }
  const stop = STOPS[stopIndex]!;
  running.cardAtTop = placeFor(stop.target()!);
  drawCard(stop, false);
  reposition();
}

function nextStop(): void {
  if (!running) return;
  if (running.index >= STOPS.length - 1) endTour(true);
  else goTo(running.index + 1);
}

export function startTour(): void {
  if (running) endTour(false, { quiet: true });
  const layer = el("div", "tour");
  const ring = el("div", "tour-ring");
  const card = el("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Tour of the app");
  card.setAttribute("aria-live", "polite");
  layer.append(ring, card);
  document.body.appendChild(layer);
  running = {
    layer,
    ring,
    card,
    index: 0,
    cleanUp: null,
    timer: window.setInterval(reposition, 250),
    cardAtTop: false,
  };
  window.addEventListener("resize", reposition);
  window.addEventListener("scroll", reposition, true);
  goTo(0);
}

/** Stop the tour and remove everything it put on screen. */
export function endTour(finished: boolean, { quiet = false } = {}): void {
  if (!running) return;
  const from = running.card.querySelector(".primary")?.getBoundingClientRect() ?? null;
  running.cleanUp?.();
  window.clearInterval(running.timer);
  window.removeEventListener("resize", reposition);
  window.removeEventListener("scroll", reposition, true);
  running.layer.remove();
  running = null;
  if (quiet) return;
  if (finished) {
    show("today");
    celebrate(FINISHED, "big", from);
  } else {
    toast(SKIPPED);
  }
}

/** Asked once, after the welcome: take the tour now, or skip it. */
export function offerTour(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", undefined, "Want a quick tour?"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "About a minute. It shows you each main part of the app and lets you try a couple of them with practice examples. You can stop it at any point.",
      ),
    );
    const go = button("Show me around", "btn primary wide", () => {
      closeSheet();
      startTour();
    });
    const skip = button("Skip for now", "btn wide", () => {
      closeSheet();
      toast(SKIPPED);
    });
    skip.style.marginTop = "8px";
    sheet.append(go, skip);
  });
}

/** Setup's way back into the tour. */
export function tourSection(): HTMLElement {
  const wrap = el("section");
  wrap.append(
    el("h3", undefined, "Tour of the app"),
    el(
      "p",
      "sub",
      "A one-minute walk through Today, Ground me, Talk, Plan, Care and Setup, with practice examples.",
    ),
    button("Show me around", "btn", () => {
      closeSheet();
      startTour();
    }),
  );
  return wrap;
}
