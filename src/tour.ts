/**
 * The guided tour: a few stops that each highlight one part of the app, with a card that says
 * what it's for, and a hands-on practice the person tries on the real screen. Nothing
 * moves on its own, "Skip tour" is always there, and nothing done in the tour is saved: practice
 * examples live only on the screen. Setup, the dark-mode button and Ground me stay usable
 * throughout, because the tour's dimming lets every tap through.
 */
import { CALL_REASONS } from "./care.js";
import { celebrate } from "./celebrate.js";
import { $, CHECK_ICON, el } from "./dom.js";
import { isGroundOpen } from "./ground.js";
import { show, type ViewName } from "./nav.js";
import { closeSheet, isSheetOpen, openSheet } from "./overlay.js";
import { toast } from "./toast.js";
import { insideClaude } from "./viewerClaude.js";

interface TourStop {
  /** The tab to open first. */
  view?: ViewName;
  /** What to highlight. Stops whose target or tab is hidden (Simple mode hides Plan and Care) are skipped. */
  target: () => HTMLElement | null;
  title: string;
  text: string;
  /** A hands-on example: set it up, call `done` once it's been tried, and return a clean-up. */
  example?: (done: () => void) => () => void;
  /** The card's text once the example is done; a function when it depends on where the app runs. */
  doneText?: string | (() => string);
}

const FINISHED = "You're all set. Ground me is always at the bottom if you need it.";
const SKIPPED = "You can take the tour any time from Setup.";

/** A "Practice" block placed on a screen for one stop. It's only on screen, never saved. */
function practiceBlock(viewId: string, before: Element | null): HTMLElement {
  const block = el("div", "block tour-practice");
  block.id = "tourPractice";
  block.appendChild(el("h2", undefined, "Practice"));
  $(viewId).insertBefore(block, before);
  return block;
}

/** Today's practice task: on screen only, never in the saved list. */
function practiceTask(done: () => void): () => void {
  const block = practiceBlock("#view-today", $("#dueSlot"));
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
  return () => block.remove();
}

/** Talk's practice: a pretend request and reply. Nothing is sent and nothing is added. */
function practiceTalk(done: () => void): () => void {
  const block = practiceBlock("#view-talk", $("#thread"));
  block.appendChild(
    el("p", "sub", "Practice only: nothing is sent anywhere and nothing is added to your list."),
  );
  const request = "Add a task: call the pharmacy";
  const example = el("button", "talk-example", request);
  example.onclick = () => {
    example.remove();
    block.append(
      el("div", "msg you", request),
      el(
        "div",
        "msg six",
        "Done. It's on today's list, so you won't have to hold it in your head.",
      ),
    );
    block.lastElementChild?.appendChild(
      el("div", "did", "✓ Added task: Call the pharmacy (practice)"),
    );
    celebrate("That's how you ask Talk to do something for you.", "calm");
    done();
  };
  block.appendChild(el("div", "talk-examples")).appendChild(example);
  return () => block.remove();
}

/** Care's practice: one tap shows the opening line, the way a real call screen does. */
function practiceCare(done: () => void): () => void {
  const block = practiceBlock("#view-care", $("#view-care .block"));
  const refill = CALL_REASONS[0]!;
  const tile = el("button", "tile");
  tile.append(el("b", undefined, refill.label), el("small", undefined, "Practice: tap to try it"));
  tile.onclick = () => {
    tile.remove();
    const script = el("div", "script");
    script.append(
      el("div", "lbl", "Say this first — read it straight off the screen"),
      el("div", "say", refill.open),
    );
    block.appendChild(script);
    celebrate("The hardest sentence is written before you dial.", "calm");
    done();
  };
  block.appendChild(tile);
  return () => block.remove();
}

/** Done once something (Ground me, a walk-through, Setup) has been opened and closed again. */
function openAndClose(isOpen: () => boolean, message: string) {
  return (done: () => void): (() => void) => {
    let opened = false;
    const watch = window.setInterval(() => {
      if (isOpen()) opened = true;
      else if (opened) {
        window.clearInterval(watch);
        celebrate(message, "calm");
        done();
      }
    }, 200);
    return () => window.clearInterval(watch);
  };
}

/**
 * Plan's practice: open a playbook and walk through it. Opening it pushes its buttons down behind
 * the tour card, so scroll "Walk me through it" up to just above the card.
 */
function practicePlan(done: () => void): () => void {
  const playbook = document.querySelector<HTMLDetailsElement>("#playbooks .pb");
  const showWalkButton = () => {
    if (!playbook?.open || !running) return;
    const walk = Array.from(playbook.querySelectorAll("button")).find(
      (b) => b.textContent === "Walk me through it",
    );
    if (!walk) return;
    const hidden =
      walk.getBoundingClientRect().bottom - (running.card.getBoundingClientRect().top - 12);
    if (hidden > 0) window.scrollBy(0, hidden);
  };
  playbook?.addEventListener("toggle", showWalkButton);
  const stopWatching = openAndClose(
    isGroundOpen,
    "One step at a time. That's all a playbook asks.",
  )(done);
  return () => {
    playbook?.removeEventListener("toggle", showWalkButton);
    stopWatching();
  };
}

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
    example: openAndClose(isGroundOpen, "You know where it is now."),
    doneText: "It's always here at the bottom, on every screen.",
  },
  {
    view: "talk",
    target: () => document.getElementById("tourPractice"),
    title: "Talk",
    text: "A chat that can add tasks and medications for you when you ask. Try it: tap the practice request.",
    example: practiceTalk,
    doneText: () =>
      `For real, Talk runs on ${insideClaude() ? "your own Claude account" : "your own free Lumen key from the University of Illinois"}, and what it adds shows up on Today.`,
  },
  {
    view: "plan",
    target: () => document.querySelector<HTMLElement>("#playbooks .pb"),
    title: "Plan",
    text: "Playbooks cut hard things into small steps. Try it: open this one, tap Walk me through it, then Close.",
    example: practicePlan,
    doneText: "You can also send the steps to Today, or make your own playbook.",
  },
  {
    view: "care",
    target: () => document.getElementById("tourPractice"),
    title: "Care",
    text: "Gets you ready to call a clinician or pharmacy. Try it: tap the practice tile.",
    example: practiceCare,
    doneText: "The real tiles below do the same, with your care team's numbers and your details.",
  },
  {
    view: "today",
    target: () => document.getElementById("setupBtn"),
    title: "Setup",
    text: "Phone reminders, backups, the privacy lock and this tour live in Setup. Try it: open Setup, then close it.",
    example: openAndClose(isSheetOpen, "Now you know where the settings are."),
    doneText: "That's everything. You can take this tour again from Setup.",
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

/** A stop can be shown if its target is on screen and its tab isn't hidden (as in Simple mode). */
function reachable(stop: TourStop): boolean {
  const tab = stop.view
    ? document.querySelector<HTMLElement>(`.tab[data-view="${stop.view}"]`)
    : null;
  return visible(stop.target()) && (tab === null || visible(tab));
}

/** Keep the highlight on its target and the card out of the way of it. */
function reposition(): void {
  if (!running) return;
  const target = STOPS[running.index]?.target() ?? null;
  if (!visible(target)) return;
  const box = target.getBoundingClientRect();
  const pad = 6;
  // In the page, the highlight is placed in page coordinates so the browser scrolls it along.
  const fixed = pinned(target);
  const scrollTop = fixed ? 0 : window.scrollY;
  const scrollLeft = fixed ? 0 : window.scrollX;
  Object.assign(running.ring.style, {
    position: fixed ? "fixed" : "absolute",
    top: `${box.top + scrollTop - pad}px`,
    left: `${box.left + scrollLeft - pad}px`,
    width: `${box.width + pad * 2}px`,
    height: `${box.height + pad * 2}px`,
  });
  running.card.classList.toggle("tour-card-top", running.cardAtTop);
  running.card.style.top = running.cardAtTop ? `${headerBottom() + 10}px` : "";
}

/** The header and the tab bar never scroll, so a target inside them is always on screen. */
function pinned(target: HTMLElement): boolean {
  return target.closest("header, .rail") !== null;
}

/**
 * Let the page scroll only as far as the highlighted part allows, so it never leaves the space
 * between the header (or the card, when the card is at the top) and the card (or the tab bar).
 * A part taller than that space can be scrolled through, but not past its ends.
 */
function keepOnScreen(): void {
  if (!running || document.body.style.overflow === "hidden") return; // Ground me or a sheet is open
  const target = STOPS[running.index]?.target() ?? null;
  if (!visible(target) || pinned(target)) return;
  const box = target.getBoundingClientRect();
  const card = running.card.getBoundingClientRect();
  const railTop =
    document.querySelector(".rail")?.getBoundingClientRect().top ?? window.innerHeight;
  const margin = 8; // room for the highlight's outline
  const top = (running.cardAtTop ? card.bottom : headerBottom()) + margin;
  const bottom = (running.cardAtTop ? railTop : card.top) - margin;
  let shift = 0;
  if (box.height <= bottom - top) {
    if (box.top < top) shift = box.top - top;
    else if (box.bottom > bottom) shift = box.bottom - bottom;
  } else if (box.top > top) shift = box.top - top;
  else if (box.bottom < bottom) shift = box.bottom - bottom;
  if (Math.abs(shift) >= 1) window.scrollBy(0, shift);
}

/** After any scroll, resize or change on screen: move the highlight, then hold it on screen. */
function follow(): void {
  reposition();
  keepOnScreen();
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
  if (!pinned(target)) {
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
  const doneText = typeof stop.doneText === "function" ? stop.doneText() : stop.doneText;
  card.append(head, el("p", undefined, exampleDone && doneText ? doneText : stop.text));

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
    if (reachable(stop)) break;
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
  glide(running.ring, stop.target()!);
  reposition();
}

/**
 * Let the highlight slide to the next stop, then go back to following scrolls instantly. Moving
 * between the page and the fixed header or tab bar changes how its position is measured, so first
 * restate where it is now in the new way, or it would jump before sliding.
 */
function glide(ring: HTMLElement, next: HTMLElement): void {
  const fixed = pinned(next);
  if ((ring.style.position === "fixed") !== fixed) {
    const now = ring.getBoundingClientRect();
    Object.assign(ring.style, {
      position: fixed ? "fixed" : "absolute",
      top: `${now.top + (fixed ? 0 : window.scrollY)}px`,
      left: `${now.left + (fixed ? 0 : window.scrollX)}px`,
    });
    void ring.offsetWidth; // apply that before the slide starts
  }
  ring.classList.add("glide");
  window.setTimeout(() => ring.classList.remove("glide"), 300);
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
  layer.appendChild(card);
  document.body.append(ring, layer);
  running = {
    layer,
    ring,
    card,
    index: 0,
    cleanUp: null,
    timer: window.setInterval(follow, 250),
    cardAtTop: false,
  };
  window.addEventListener("resize", follow);
  window.addEventListener("scroll", follow, true);
  goTo(0);
}

/** Stop the tour and remove everything it put on screen. */
export function endTour(finished: boolean, { quiet = false } = {}): void {
  if (!running) return;
  const from = running.card.querySelector(".primary")?.getBoundingClientRect() ?? null;
  running.cleanUp?.();
  window.clearInterval(running.timer);
  window.removeEventListener("resize", follow);
  window.removeEventListener("scroll", follow, true);
  running.layer.remove();
  running.ring.remove();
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
        "About a minute. It shows you each main part of the app with a quick practice at each one. You can stop it at any point.",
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
