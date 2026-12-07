import { recordGrounded } from "./calm.js";
import { celebrate, MESSAGES, pickMessage } from "./celebrate.js";
import { $, el } from "./dom.js";
import { canDial, openCrisis, openPhoneOnly, telDigits } from "./help.js";
import { closeSheet, isSheetOpen, syncScrollLock } from "./overlay.js";
import { Signals } from "./signals.js";
import { save, state } from "./store.js";

/** The calm full-screen surface. Everything here works offline, without an account or a model. */

export type TechniqueId = "breathe" | "senses" | "orient" | "release" | "move";

const TECHNIQUES: Array<{ id: TechniqueId; name: string; blurb: string }> = [
  { id: "breathe", name: "Breathe", blurb: "Slow it down with a pacer to follow" },
  { id: "senses", name: "Five senses", blurb: "Name what's actually in the room" },
  { id: "orient", name: "Where and when", blurb: "Put yourself back in the present" },
  { id: "release", name: "Let the muscles go", blurb: "Jaw, shoulders, hands, feet" },
  { id: "move", name: "Move and change the room", blurb: "Stand up, light, water, air" },
];

let animationFrame: number | null = null;
let startTimer: ReturnType<typeof setTimeout> | null = null;

const body = () => $("#gBody");

export function isGroundOpen(): boolean {
  return $("#ground").classList.contains("open");
}

export function openGround(technique?: TechniqueId | null): void {
  $("#ground").classList.add("open");
  syncScrollLock();
  $("#gBack").classList.add("hide");
  if (!state.settings.triedGround) {
    state.settings.triedGround = true;
    save();
  }
  if (technique) startTechnique(technique);
  else groundMenu();
}

/** Opens the surface for a caller that draws its own content (the step-by-step walkthroughs). */
export function openGroundSurface(): void {
  $("#ground").classList.add("open");
  syncScrollLock();
  $("#gBack").classList.add("hide");
}

export function closeGround(): void {
  stopLoops();
  $("#ground").classList.remove("open");
  syncScrollLock();
}

function stopLoops(): void {
  if (animationFrame !== null) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  if (startTimer !== null) clearTimeout(startTimer);
  startTimer = null;
}

function bestTechnique(): TechniqueId | null {
  let best: TechniqueId | null = null;
  let most = 0;
  for (const tech of TECHNIQUES) {
    const count = state.helped[tech.id] ?? 0;
    if (count > most) {
      most = count;
      best = tech.id;
    }
  }
  return best;
}

export function groundMenu(): void {
  stopLoops();
  $("#gBack").classList.add("hide");
  const b = body();
  b.innerHTML = "";
  const rough = Signals.band === "rough";
  b.appendChild(
    el("div", "gtitle", rough ? "You're here. Start with one." : "Pick one. Any of them counts."),
  );
  const sub = el(
    "div",
    "gtext",
    "Sixty seconds is enough to change the direction. You can stop at any point.",
  );
  sub.style.marginBottom = "26px";
  b.appendChild(sub);

  const menu = el("div", "gmenu");
  const best = bestTechnique();
  const ordered = [...TECHNIQUES].sort(
    (a, c) => (state.helped[c.id] ?? 0) - (state.helped[a.id] ?? 0),
  );
  ordered.forEach((tech, index) => {
    const button = el("button");
    button.appendChild(el("span", "num", String(index + 1)));
    const text = el("span");
    text.appendChild(el("b", undefined, tech.name));
    text.appendChild(el("small", undefined, tech.blurb));
    button.appendChild(text);
    if (tech.id === best) button.appendChild(el("span", "best", "Worked before"));
    button.onclick = () => startTechnique(tech.id);
    menu.appendChild(button);
  });
  b.appendChild(menu);

  if (state.notes.length) {
    const note = state.notes[Math.floor(Math.random() * state.notes.length)] ?? "";
    const quote = el("div", "gtext", `“${note}”`);
    quote.style.marginTop = "26px";
    quote.style.fontStyle = "italic";
    b.appendChild(quote);
  }
}

function startTechnique(id: TechniqueId): void {
  stopLoops();
  $("#gBack").classList.remove("hide");
  $("#gBack").onclick = groundMenu;
  if (id === "breathe") techBreathe();
  else if (id === "senses") techSenses();
  else if (id === "orient") techOrient();
  else if (id === "release") techRelease();
  else techMove();
}

/* --- breathing pacer --- */
function techBreathe(): void {
  const b = body();
  b.innerHTML = "";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pattern = state.settings.breathPattern;
  const phases =
    pattern === "box"
      ? [
          { label: "Breathe in", seconds: 4, to: 1 },
          { label: "Hold", seconds: 4, to: 1 },
          { label: "Breathe out", seconds: 4, to: 0 },
          { label: "Hold", seconds: 4, to: 0 },
        ]
      : [
          { label: "Breathe in", seconds: 4, to: 1 },
          { label: "Hold", seconds: 2, to: 1 },
          { label: "Breathe out", seconds: 6, to: 0 },
          { label: "Rest", seconds: 1, to: 0 },
        ];

  const phaseLabel = el("div", "phase", "Get comfortable");
  const wrap = el("div", "breath-wrap");
  wrap.innerHTML =
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<circle class="breath-ring-bg" cx="50" cy="50" r="45"></circle>' +
    '<circle class="breath-ring" cx="50" cy="50" r="45" stroke-dasharray="283" stroke-dashoffset="283"></circle>' +
    "</svg>";
  const orb = el("div", "orb");
  const count = el("div", "breath-count", "");
  wrap.appendChild(orb);
  wrap.appendChild(count);
  const ring = $(".breath-ring", wrap);

  const rounds = el("div", "cycles", "Follow the circle. Six rounds is plenty.");
  const hint = el(
    "div",
    "gtext",
    "A longer breath out is the part that does the work. Don't force it — just let it be slower than the breath in.",
  );
  hint.style.marginTop = "16px";
  hint.style.fontSize = "16px";

  const actions = el("div", "gactions");
  const done = el("button", "btn primary", "That's enough");
  done.onclick = () => afterTechnique("breathe");
  const swap = el(
    "button",
    "btn small",
    pattern === "box" ? "Switch to longer exhale" : "Switch to box breathing",
  );
  swap.onclick = () => {
    state.settings.breathPattern = pattern === "box" ? "exhale" : "box";
    save();
    techBreathe();
  };
  const other = el("button", "btn small", "Try something else");
  other.onclick = groundMenu;
  actions.append(done, swap, other);

  b.append(phaseLabel, wrap, rounds, hint, actions);
  if (reduced)
    b.appendChild(
      el("div", "reduced-note", "Motion is reduced on this device, so the count does the pacing."),
    );

  let index = -1;
  let phaseStart = 0;
  let round = 0;
  let started = false;

  const next = () => {
    index = (index + 1) % phases.length;
    if (index === 0) round++;
    phaseStart = performance.now();
    phaseLabel.textContent = phases[index]?.label ?? "";
    rounds.textContent = `Round ${round}`;
  };
  const frame = (now: number) => {
    if (started) {
      const phase = phases[index < 0 ? 0 : index];
      if (phase) {
        const progress = Math.min(1, (now - phaseStart) / (phase.seconds * 1000));
        const from = index <= 0 ? 0 : (phases[index - 1]?.to ?? 0);
        const eased =
          progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
        const value = from + (phase.to - from) * eased;
        if (!reduced) orb.style.transform = `scale(${0.72 + value * 0.62})`;
        else orb.style.opacity = String(0.45 + value * 0.55);
        ring.setAttribute("stroke-dashoffset", String(283 - 283 * progress));
        count.textContent = String(
          Math.max(1, Math.ceil(phase.seconds - progress * phase.seconds)),
        );
        if (progress >= 1) next();
      }
    }
    animationFrame = requestAnimationFrame(frame);
  };
  startTimer = setTimeout(() => {
    started = true;
    next();
  }, 1400);
  animationFrame = requestAnimationFrame(frame);
}

/** A stack of one-line steps shown one at a time. */
function stepper(
  title: string,
  lines: string[],
  id: TechniqueId,
  caption: (index: number, total: number) => string,
  options: { back?: boolean; skip?: boolean; lineSize?: string } = {},
): void {
  let i = 0;
  const draw = () => {
    const b = body();
    b.innerHTML = "";
    b.appendChild(el("div", "gtitle", title));
    const line = el("div", "gtext", lines[i] ?? "");
    line.style.fontSize = options.lineSize ?? "clamp(20px,5.2vw,26px)";
    line.style.color = "var(--ink)";
    line.style.marginTop = "14px";
    b.appendChild(line);
    b.appendChild(el("div", "cycles", caption(i, lines.length)));
    const actions = el("div", "gactions");
    const last = i >= lines.length - 1;
    if (options.back && i > 0) {
      const back = el("button", "btn", "Back");
      back.onclick = () => {
        i--;
        draw();
      };
      actions.appendChild(back);
    }
    const next = el("button", "btn primary", last ? "Done" : "Next");
    next.onclick = () => {
      if (last) afterTechnique(id);
      else {
        i++;
        draw();
      }
    };
    actions.appendChild(next);
    if (options.skip) {
      const skip = el("button", "btn ghost", "Skip");
      skip.onclick = next.onclick;
      actions.appendChild(skip);
    }
    b.appendChild(actions);
  };
  draw();
}

function techOrient(): void {
  const d = new Date();
  const name = state.settings.name.trim();
  stepper(
    "Where and when",
    [
      "Say it out loud, even quietly. Out loud works better than thinking it.",
      `My name is ${name || "— say your name."}`,
      `Today is ${d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}.`,
      `It is ${d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}.`,
      "I am in this room. Look at one corner of it and say what's there.",
      "Put a hand flat on something solid. A wall, a table, the arm of the chair.",
      "What I'm remembering happened before now. It is not happening in this room.",
      "I got through it then. I am here now.",
      "Say the date one more time.",
    ],
    "orient",
    (i, n) => `${i + 1} of ${n}`,
    { back: true },
  );
}

function techRelease(): void {
  stepper(
    "Let the muscles go",
    [
      "Unclench your jaw. Let your back teeth come apart.",
      "Drop your shoulders. All the way down, away from your ears.",
      "Open your hands. Spread your fingers, then let them rest.",
      "Press both feet flat into the floor. Push down for five seconds, then stop pushing.",
      "Let your stomach go soft. Most people hold it in without noticing.",
      "Let your head rest back or forward. Nothing needs holding up right now.",
      "One more slow breath out. Longer than the breath in.",
    ],
    "release",
    (i, n) => `Take about ten seconds on each. ${i + 1} of ${n}`,
  );
}

function techMove(): void {
  stepper(
    "Change the room",
    [
      "Stand up. That's the whole step.",
      "Turn a light on, or open the blinds.",
      "Walk to a different room, or to the door.",
      "Get a glass of water and drink it slowly, all the way down.",
      "Open a window or step outside for a minute. Air on your face helps.",
      "Look at something far away — down the street, out to the treeline. Let your eyes go long.",
      "If you have a pet, put a hand on them. If you don't, put a hand on something with weight to it.",
    ],
    "move",
    (i, n) => `Do what you can. Skip what you can't. ${i + 1} of ${n}`,
    { skip: true },
  );
}

/** Step-by-step walkthrough of a playbook, reusing the calm surface. */
export interface WalkOptions {
  /** Start partway through, such as at a routine's next unfinished step. */
  startAt?: number;
  /** Called as each step is done, so a routine on Today keeps up. */
  onStepDone?: (index: number) => void;
  /** Replaces the usual "You got through all N steps" celebration. */
  onFinish?: (from: DOMRect) => void;
}

export function walkSteps(title: string, steps: string[], options: WalkOptions = {}): void {
  openGroundSurface();
  $("#gBack").onclick = groundMenu;
  let i = Math.min(Math.max(options.startAt ?? 0, 0), Math.max(steps.length - 1, 0));
  const draw = () => {
    const b = body();
    b.innerHTML = "";
    b.appendChild(el("div", "gtitle", title));
    const step = el("div", "gtext", steps[i] ?? "");
    step.style.fontSize = "clamp(20px,5.4vw,25px)";
    step.style.color = "var(--ink)";
    b.appendChild(step);
    const count = el("div", "cycles", `Step ${i + 1} of ${steps.length}`);
    count.style.marginTop = "18px";
    b.appendChild(count);
    const actions = el("div", "gactions");
    if (i > 0) {
      const back = el("button", "btn", "Back");
      back.onclick = () => {
        i--;
        draw();
      };
      actions.appendChild(back);
    }
    const last = i >= steps.length - 1;
    const next = el("button", "btn primary", last ? "Finished" : "Done — next");
    next.onclick = () => {
      options.onStepDone?.(i);
      if (last) {
        const from = next.getBoundingClientRect();
        closeGround();
        if (options.onFinish) options.onFinish(from);
        else {
          const message =
            steps.length === 1 ? "You did it." : `You got through all ${steps.length} steps.`;
          celebrate(message, "big", from);
        }
      } else {
        i++;
        draw();
      }
    };
    actions.appendChild(next);
    b.appendChild(actions);
  };
  draw();
}

function techSenses(): void {
  const steps = [
    {
      n: 5,
      verb: "you can see",
      hint: "Say them out loud if you can. Ordinary things count — a door, a mug, your shoes.",
    },
    {
      n: 4,
      verb: "you can touch",
      hint: "Actually touch them. The chair, the floor under your feet, your keys.",
    },
    {
      n: 3,
      verb: "you can hear",
      hint: "Listen past the loud ones. A fan, traffic, your own breathing.",
    },
    {
      n: 2,
      verb: "you can smell",
      hint: "If you can't smell anything, name two smells you like instead.",
    },
    { n: 1, verb: "you can taste", hint: "Or take a drink of water and name that." },
  ];
  let i = 0;
  const draw = () => {
    const b = body();
    b.innerHTML = "";
    const step = steps[i];
    if (!step) return;
    const box = el("div", "senses");
    box.appendChild(el("div", "n", String(step.n)));
    const title = el("div", "gtitle", `things ${step.verb}`);
    title.style.marginTop = "4px";
    box.appendChild(title);
    box.appendChild(el("div", "gtext", step.hint));
    const slots = el("div", "slots");
    for (let k = 0; k < step.n; k++) {
      const input = el("input", "field");
      input.type = "text";
      input.placeholder = "…";
      input.setAttribute("aria-label", `${step.verb} ${k + 1}`);
      slots.appendChild(input);
    }
    box.appendChild(slots);
    const actions = el("div", "gactions");
    const advance = () => {
      if (i < steps.length - 1) {
        i++;
        draw();
        $<HTMLInputElement>(".senses input").focus();
      } else afterTechnique("senses");
    };
    const next = el("button", "btn primary", i < steps.length - 1 ? "Next" : "Done");
    next.onclick = advance;
    const skip = el("button", "btn ghost", "Skip this one");
    skip.onclick = advance;
    actions.append(next, skip);
    box.appendChild(actions);
    b.appendChild(box);
  };
  draw();
}

/* --- after: what helped, and where to go next --- */
function afterTechnique(id: TechniqueId): void {
  stopLoops();
  // Finishing an exercise is the effort, so it counts for the calm tally whatever comes next.
  recordGrounded();
  save();
  $("#gBack").classList.add("hide");
  const b = body();
  b.innerHTML = "";
  b.appendChild(el("div", "gtitle", "How's it sitting now?"));
  const sub = el("div", "gtext", "If it helped, this one gets offered first next time.");
  sub.style.marginBottom = "22px";
  b.appendChild(sub);

  const menu = el("div", "gmenu");
  const options: Array<[string, number]> = [
    ["Better. I'm alright.", 2],
    ["A little. Not much.", 1],
    ["No change.", 0],
  ];
  for (const [label, score] of options) {
    const button = el("button");
    const text = el("span");
    text.appendChild(el("b", undefined, label));
    button.appendChild(text);
    button.onclick = () => {
      if (score > 0) {
        state.helped[id] = (state.helped[id] ?? 0) + score;
        save();
      }
      if (score === 2) {
        Signals.clear();
        closeGround();
        celebrate(pickMessage(MESSAGES.groundedBetter), "calm");
      } else if (score === 1) {
        Signals.dismissedUntil = Date.now() + 10 * 60 * 1000;
        Signals.recompute();
        groundMenu();
        celebrate("A little better still counts. Another one might take it further.", "calm");
      } else stillRough();
    };
    menu.appendChild(button);
  }
  b.appendChild(menu);
}

function stillRough(): void {
  const b = body();
  b.innerHTML = "";
  b.appendChild(el("div", "gtitle", "Then try something else, or call someone."));
  const sub = el(
    "div",
    "gtext",
    "You tried, and that counts. Not every tool works every time, and that's not a failure on your part. You've got options.",
  );
  sub.style.marginBottom = "22px";
  b.appendChild(sub);

  const menu = el("div", "gmenu");
  const again = el("button");
  const againText = el("span");
  againText.append(
    el("b", undefined, "Try a different one"),
    el("small", undefined, "Back to the list"),
  );
  again.appendChild(againText);
  again.onclick = groundMenu;
  menu.appendChild(again);

  for (const contact of state.contacts) {
    const button = el("button");
    const text = el("span");
    text.append(el("b", undefined, `Call ${contact.name}`), el("small", undefined, contact.phone));
    button.appendChild(text);
    button.onclick = () => {
      if (canDial()) window.location.href = `tel:${telDigits(contact.phone)}`;
      else openPhoneOnly({ kind: "call", number: contact.phone, who: contact.name });
    };
    menu.appendChild(button);
  }

  const crisis = el("button");
  crisis.style.borderColor = "var(--alarm)";
  const crisisText = el("span");
  crisisText.append(
    el("b", undefined, "Crisis lines"),
    el("small", undefined, "Call or text 988 · veterans press 1 · 24/7"),
  );
  crisis.appendChild(crisisText);
  crisis.onclick = openCrisis;
  menu.appendChild(crisis);
  b.appendChild(menu);
}

export function initGround(): void {
  $("#gClose").onclick = closeGround;
  $("#gCrisis").onclick = openCrisis;
  $("#gBack").onclick = groundMenu;
  // The panic button: one tap starts the breathing pacer; the other exercises are a tap away.
  $("#groundBtn").onclick = () => {
    Signals.add("manual", "You tapped Ground me", 0);
    openGround("breathe");
  };
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (isSheetOpen()) closeSheet();
    else if ($("#call").classList.contains("open")) $("#cClose").click();
    else if (isGroundOpen()) closeGround();
  });
}
