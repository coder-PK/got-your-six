/**
 * The guided tour: a few stops that each highlight one part of the app, with a card that says
 * what it's for, and a hands-on practice the person tries on the real screen. Nothing
 * moves on its own, "Skip tour" is always there, and nothing done in the tour is saved: practice
 * examples live only on the screen. Setup, the dark-mode button and Ground me stay usable
 * throughout, because the tour's dimming lets every tap through. The garden opens in a sheet, so the
 * highlight and the card follow the person into it and back out.
 */
import { CALL_REASONS } from "./care.js";
import { celebrate } from "./celebrate.js";
import { $, CHECK_ICON, el } from "./dom.js";
import { isGroundOpen } from "./ground.js";
import { show, type ViewName } from "./nav.js";
import { closeSheet, isSheetOpen, openSheet } from "./overlay.js";
import { buildSampleState } from "./sampleData.js";
import { toast } from "./toast.js";
import { insideClaude } from "./viewerClaude.js";
import { bloomKey, openWeek } from "./weekView.js";

interface TourStop {
  /** The tab to open first. */
  view?: ViewName;
  /** What to highlight. Stops whose target or tab is hidden (Simple mode hides Plan and Care) are skipped. */
  target: () => HTMLElement | null;
  title: string;
  text: string;
  /** A hands-on example: set it up, call `done` once it's been tried, and return a clean-up. */
  example: (done: () => void) => () => void;
  /** The one thing to press for the example, marked "Tap" until it's done. */
  tap: () => Element | null;
  /** The card's text once the example is done; a function when it depends on where the app runs. */
  doneText?: string | (() => string);
  /** More to show under the card's text until the example is done. */
  extra?: () => HTMLElement;
  /** Shown inside the open example garden, and skipped when it isn't open. */
  inGarden?: boolean;
}

const FINISHED = "You're all set. Ground me is always at the bottom if you need it.";
/** The "Tap" outline is at least this wide and tall. */
const SMALLEST_MARK = 36;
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
 * The garden's practice: an example garden, because someone new has nothing growing yet. Opening it
 * moves straight on to the stops inside. Simple mode hides the real button, so `full-only` hides
 * this too and the stop is skipped.
 */
function practiceGarden(): () => void {
  const block = practiceBlock("#view-today", $("#dueSlot"));
  block.classList.add("full-only");
  block.appendChild(
    button("Look back on your week", "btn wide", () => {
      openWeek(buildSampleState());
      nextStop();
    }),
  );
  return () => block.remove();
}

/** Something inside the open garden, or null once it's closed. */
function inGarden(selector: string): HTMLElement | null {
  return isSheetOpen() ? $("#sheet").querySelector<HTMLElement>(selector) : null;
}

/** Runs `onTap` after each tap in the garden. Closing the garden moves the tour on. */
function gardenPractice(onTap: (tapped: Element) => void): () => void {
  const sheet = $("#sheet");
  const tapped = (event: Event) => onTap(event.target as Element);
  sheet.addEventListener("click", tapped);
  const watch = window.setInterval(() => {
    if (!isSheetOpen() && !isGroundOpen()) nextStop();
  }, 200);
  return () => {
    sheet.removeEventListener("click", tapped);
    window.clearInterval(watch);
  };
}

/** The day with the most growing on it, which says the most when tapped. */
function fullestDay(): HTMLElement | null {
  const plants = Array.from(document.querySelectorAll<HTMLElement>("#sheet .plant"));
  const blooms = (plant: HTMLElement) => plant.querySelectorAll(".bloom").length;
  return plants.reduce<HTMLElement | null>(
    (best, plant) => (best && blooms(best) >= blooms(plant) ? best : plant),
    null,
  );
}

function practiceDay(done: () => void): () => void {
  let tried = false;
  return gardenPractice((tapped) => {
    if (inGarden(".meadow"))
      nextStop(); // went on to 4 weeks by themselves
    else if (!tried && tapped.closest(".plant")) {
      tried = true;
      done();
    }
  });
}

/** 4 weeks, then a flower in the meadow it shows. Any of them will do; this marks one in view. */
function meadowButton(): Element | null {
  if (!inGarden(".meadow")) return inGarden(".week-switch button:last-child");
  return inGarden(".hill:nth-child(2)")?.querySelector(".kind-task") ?? null;
}

/** Done once a week has been visited from the meadow. */
function practiceMeadow(done: () => void): () => void {
  let tried = false;
  return gardenPractice(() => {
    if (tried || !inGarden(".week-back")) return;
    tried = true;
    done();
  });
}

function closeGarden(): void {
  if (inGarden(".week-example")) closeSheet();
}

function walkButton(playbook: HTMLElement): HTMLElement | null {
  const buttons = Array.from(playbook.querySelectorAll("button"));
  return buttons.find((b) => b.textContent === "Walk me through it") ?? null;
}

/**
 * Plan's practice: open a playbook and walk through it. Opening it pushes its buttons down behind
 * the tour card, so scroll "Walk me through it" up to just above the card.
 */
function practicePlan(done: () => void): () => void {
  const playbook = document.querySelector<HTMLDetailsElement>("#playbooks .pb");
  const showWalkButton = () => {
    if (!playbook?.open || !running) return;
    const walk = walkButton(playbook);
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

/** The one button in the current practice block. */
const practiceButton = () => document.querySelector<HTMLElement>("#tourPractice button");

/** How long someone gets with Ground me before "Tap" shows on Close: one breath in, and a bit. */
const BEFORE_CLOSE_MS = 5000;
let groundSeenAt: number | null = null;

/** Ground me, then its Close button, but only after a moment to breathe along. */
function groundButton(): HTMLElement | null {
  if (!isGroundOpen()) {
    groundSeenAt = null;
    return $("#groundBtn");
  }
  groundSeenAt ??= Date.now();
  return Date.now() - groundSeenAt >= BEFORE_CLOSE_MS ? $("#gClose") : null;
}

/** Setup, then its Close button. */
function setupButton(): HTMLElement | null {
  return isSheetOpen() ? document.querySelector("#sheet > .close") : $("#setupBtn");
}

/** The first playbook's next press: open it, "Walk me through it", then Close. */
function playbookButton(): HTMLElement | null {
  if (isGroundOpen()) return $("#gClose");
  const playbook = document.querySelector<HTMLDetailsElement>("#playbooks .pb");
  if (!playbook?.open) return playbook?.querySelector("summary") ?? null;
  return walkButton(playbook);
}

export const STOPS: TourStop[] = [
  {
    view: "today",
    target: () => document.getElementById("tourPractice"),
    title: "Today",
    text: "Your medications and tasks for the day live here, and anything due sits at the top. Try it: tick off the practice task.",
    example: practiceTask,
    tap: practiceButton,
    doneText: "That's it. Real tasks and doses tick off the same way.",
  },
  {
    target: () => document.getElementById("groundBtn"),
    title: "Ground me",
    text: "When things feel like too much, tap Ground me. It works even with no connection. Try it: tap it, breathe along for a moment, then tap Close.",
    example: openAndClose(isGroundOpen, "You know where it is now."),
    tap: groundButton,
    doneText: "It's always here at the bottom, on every screen.",
  },
  {
    view: "talk",
    target: () => document.getElementById("tourPractice"),
    title: "Talk",
    text: "A chat that can add tasks and medications for you when you ask. Try it: tap the practice request.",
    example: practiceTalk,
    tap: practiceButton,
    doneText: () =>
      `For real, Talk runs on ${insideClaude() ? "your own Claude account" : "your own free Lumen key from the University of Illinois"}, and what it adds shows up on Today.`,
  },
  {
    view: "plan",
    target: () => document.querySelector<HTMLElement>("#playbooks .pb"),
    title: "Plan",
    text: "Playbooks cut hard things into small steps. Try it: open this one, tap Walk me through it, then Close.",
    example: practicePlan,
    tap: playbookButton,
    doneText: "You can also send the steps to Today, or make your own playbook.",
  },
  {
    view: "care",
    target: () => document.getElementById("tourPractice"),
    title: "Care",
    text: "Gets you ready to call a clinician or pharmacy. Try it: tap the practice tile.",
    example: practiceCare,
    tap: practiceButton,
    doneText: "The real tiles below do the same, with your care team's numbers and your details.",
  },
  {
    view: "today",
    target: () => document.getElementById("tourPractice"),
    title: "Your garden",
    text: "Everything you do here grows something. Try it: open this example garden.",
    example: practiceGarden,
    tap: practiceButton,
  },
  {
    inGarden: true,
    target: () => inGarden(".garden-plot"),
    title: "What grows",
    text: "Each plant is a day, and each thing you do adds to it. Try it: tap another day.",
    extra: bloomKey,
    example: practiceDay,
    tap: fullestDay,
    doneText:
      "That's what got done that day. A day with only grass is fine too. Nothing here counts what you missed.",
  },
  {
    inGarden: true,
    // The button to tap, then the meadow it shows, or the week they visit from there.
    target: () =>
      inGarden(".meadow-plot") ?? inGarden(".week-back ~ .garden-plot") ?? inGarden(".week-switch"),
    title: "The meadow",
    text: "See how much has grown in a month. Try it: tap 4 weeks, then any flower.",
    example: practiceMeadow,
    tap: meadowButton,
    doneText:
      "This is the day your flower grew, in its own week. Once you've done one thing, your own garden opens from a button under the date on Today.",
  },
  {
    view: "today",
    target: () => document.getElementById("setupBtn"),
    title: "Setup",
    text: "Phone reminders, backups, the privacy lock and this tour live in Setup. Try it: open Setup, then close it.",
    example: openAndClose(isSheetOpen, "Now you know where the settings are."),
    tap: setupButton,
    doneText: "That's everything. You can take this tour again from Setup.",
  },
];

/** The tour while it's running: its screen layer, where it is, and what to clean up. */
interface Running {
  layer: HTMLElement;
  ring: HTMLElement;
  /** Marks the one thing to press, until the example is done. */
  tapMark: HTMLElement;
  exampleDone: boolean;
  card: HTMLElement;
  index: number;
  cleanUp: (() => void) | null;
  timer: number;
  /** Whether the card sits under the header (for targets low on the screen) or above the tabs. */
  cardAtTop: boolean;
}

let running: Running | null = null;

function visible<T extends Element>(node: T | null): node is T {
  return node !== null && node.getClientRects().length > 0;
}

/** A stop can be shown if its target is on screen and its tab isn't hidden (as in Simple mode). */
function reachable(stop: TourStop): boolean {
  const tab = stop.view
    ? document.querySelector<HTMLElement>(`.tab[data-view="${stop.view}"]`)
    : null;
  return visible(stop.target()) && (tab === null || visible(tab));
}

/**
 * Where the highlight lives for this target, and what to add to a place on the screen to get a place
 * there. It sits inside whatever the target is in (the page, a sheet or Ground me), so the browser
 * scrolls it along and it shows above that; the header and tab bar never scroll.
 */
function originFor(target: Element) {
  // Setup's Close stays put while its sheet scrolls, so its mark goes on the still layer behind.
  const surface = target.matches(".close-stays")
    ? $("#sheetBg")
    : target.closest<HTMLElement>("#sheet, #ground");
  if (surface) {
    const box = surface.getBoundingClientRect();
    return {
      host: surface,
      position: "absolute",
      top: surface.scrollTop - box.top - surface.clientTop,
      left: surface.scrollLeft - box.left - surface.clientLeft,
    };
  }
  const fixed = pinned(target);
  return {
    host: document.body,
    position: fixed ? "fixed" : "absolute",
    top: fixed ? 0 : window.scrollY,
    left: fixed ? 0 : window.scrollX,
  };
}

/** Put `frame` around the target with `pad` to spare, in whatever scrolls the target. */
function surround(frame: HTMLElement, target: Element, pad: number): void {
  const box = target.getBoundingClientRect();
  const { host, position, top, left } = originFor(target);
  if (frame.parentElement !== host) host.appendChild(frame);
  Object.assign(frame.style, {
    position,
    top: `${box.top + top - pad}px`,
    left: `${box.left + left - pad}px`,
    width: `${box.width + pad * 2}px`,
    height: `${box.height + pad * 2}px`,
  });
}

/** Keep the highlight on its target and the card out of the way of it. */
function reposition(): void {
  if (!running) return;
  const target = STOPS[running.index]?.target() ?? null;
  if (!visible(target)) return;
  surround(running.ring, target, 6);
  const tap = running.exampleDone ? null : (STOPS[running.index]?.tap() ?? null);
  running.tapMark.hidden = !visible(tap);
  if (visible(tap)) {
    // Small things, like a flower, get a bigger outline so it can be seen.
    const { width, height } = tap.getBoundingClientRect();
    surround(running.tapMark, tap, Math.max(1, (SMALLEST_MARK - Math.min(width, height)) / 2));
    // The label sits on the top edge, or on the bottom one for things at the top of the screen.
    running.tapMark.classList.toggle(
      "tour-tap-below",
      tap.closest("header, .gtop, .close") !== null,
    );
  }
  running.card.classList.toggle("tour-card-top", running.cardAtTop);
  running.card.style.top = running.cardAtTop ? `${headerBottom() + 10}px` : "";
}

/** The header and the tab bar never scroll, so a target inside them is always on screen. */
function pinned(target: Element): boolean {
  return target.closest("header, .rail") !== null;
}

/**
 * Let the page scroll only as far as the highlighted part allows, so it never leaves the space
 * between the header (or the card, when the card is at the top) and the card (or the tab bar).
 * A part taller than that space can be scrolled through, but not past its ends.
 */
function keepOnScreen(): void {
  if (!running) return;
  const target = STOPS[running.index]?.target() ?? null;
  if (!visible(target) || pinned(target)) return;
  const sheet = target.closest("#sheet");
  // Ground me or another sheet is open over the page.
  if (!sheet && document.body.style.overflow === "hidden") return;
  const box = target.getBoundingClientRect();
  const card = running.card.getBoundingClientRect();
  const railTop =
    document.querySelector(".rail")?.getBoundingClientRect().top ?? window.innerHeight;
  const margin = 8; // room for the highlight's outline
  const ceiling = sheet ? sheet.getBoundingClientRect().top : headerBottom();
  const top = (running.cardAtTop ? card.bottom : ceiling) + margin;
  const bottom = (running.cardAtTop ? railTop : card.top) - margin;
  let shift = 0;
  if (box.height <= bottom - top) {
    if (box.top < top) shift = box.top - top;
    else if (box.bottom > bottom) shift = box.bottom - bottom;
  } else if (box.top > top) shift = box.top - top;
  else if (box.bottom < bottom) shift = box.bottom - bottom;
  if (Math.abs(shift) >= 1) (sheet ?? window).scrollBy(0, shift);
}

/** After any scroll, resize or change on screen: move the highlight, then hold it on screen. */
function follow(): void {
  // Over the garden only while it's open, so the card never covers Ground me.
  running?.layer.classList.toggle(
    "tour-over",
    isSheetOpen() && STOPS[running.index]?.inGarden === true,
  );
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
  const sheet = target.closest("#sheet");
  if (sheet) {
    sheet.scrollTop += target.getBoundingClientRect().top - sheet.getBoundingClientRect().top - 14;
    return false;
  }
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
  running.exampleDone = exampleDone;
  const last = index === STOPS.length - 1;
  card.innerHTML = "";
  const head = el("div", "tour-head");
  head.append(
    el("h3", undefined, stop.title),
    el("span", "tour-count", `${index + 1} of ${STOPS.length}`),
  );
  const doneText = typeof stop.doneText === "function" ? stop.doneText() : stop.doneText;
  card.append(head, el("p", undefined, exampleDone && doneText ? doneText : stop.text));
  if (stop.extra && !exampleDone) card.appendChild(stop.extra());

  const actions = el("div", "tour-actions");
  // At the very end there's nothing left to skip.
  if (!last || !exampleDone)
    actions.appendChild(button("Skip tour", "btn small ghost", () => endTour(false)));
  if (!exampleDone) {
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
    if (!stop.inGarden) closeGarden();
    if (stop.view) show(stop.view);
    running.index = stopIndex;
    running.cleanUp = stop.example(() => {
      if (!running || STOPS[running.index] !== stop) return;
      drawCard(stop, true);
      follow();
    });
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
  follow();
}

/**
 * Let the highlight slide to the next stop, then go back to following scrolls instantly. Moving
 * between the page and the fixed header or tab bar changes how its position is measured, so first
 * restate where it is now in the new way, or it would jump before sliding.
 */
function glide(ring: HTMLElement, next: HTMLElement): void {
  const { host, position } = originFor(next);
  if (ring.parentElement !== host) return; // into or out of the garden: just appear there
  const fixed = position === "fixed";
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
  const tapMark = el("div", "tour-tap");
  tapMark.setAttribute("aria-hidden", "true"); // the card says the same in words
  tapMark.appendChild(el("span", undefined, "Tap"));
  const card = el("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Tour of the app");
  card.setAttribute("aria-live", "polite");
  layer.appendChild(card);
  document.body.append(ring, tapMark, layer);
  running = {
    layer,
    ring,
    tapMark,
    exampleDone: false,
    card,
    index: 0,
    cleanUp: null,
    timer: window.setInterval(follow, 250),
    cardAtTop: false,
  };
  window.addEventListener("resize", follow);
  window.addEventListener("scroll", follow, true);
  window.addEventListener("click", follow);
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
  window.removeEventListener("click", follow);
  running.layer.remove();
  running.ring.remove();
  running.tapMark.remove();
  running = null;
  closeGarden();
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
        "A minute or two. It shows you each main part of the app with a quick practice at each one. You can stop it at any point.",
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
      "A short walk through Today, Ground me, Talk, Plan, Care, your garden and Setup, with practice examples.",
    ),
    button("Show me around", "btn", () => {
      closeSheet();
      startTour();
    }),
  );
  return wrap;
}
