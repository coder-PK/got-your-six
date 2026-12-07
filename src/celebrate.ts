import { el } from "./dom.js";
import { state } from "./store.js";
import { toast } from "./toast.js";

/** "calm" is for moments of settling down: a soft message only, no confetti or sound. */
export type CelebrationSize = "small" | "big" | "calm";

/** Soft colours that read on both the light and dark themes. */
const CONFETTI_COLORS = ["var(--accent)", "var(--signal)", "#9cc9b5", "#e8c27a", "#b8a9d9"];

export const MESSAGES = {
  doseOnTime: [
    "Taken on time. Nice work.",
    "On time. That's you looking after yourself.",
    "Right on schedule.",
    "Done, and on time.",
  ],
  taskDone: ["Done. One less thing.", "Checked off.", "That's done. Nice.", "One down."],
  groundedBetter: [
    "You brought yourself back down. That's a skill, and you just used it.",
    "You did that. You brought yourself back.",
    "That took effort, and it worked. Well done.",
  ],
  callMade: [
    "You made the call. That's the hard part done. It's saved in your log.",
    "Call made. That's not a small thing. It's saved in your log.",
  ],
  practiceCall: [
    "Practice counts. The real call will feel more familiar. It's saved in your log.",
    "Good practice. Next time you'll know how it goes. It's saved in your log.",
  ],
};

const lastPicked = new Map<string[], string>();

/** A random line from `options`, never the same one twice in a row. */
export function pickMessage(options: string[]): string {
  const fresh = options.filter((option) => option !== lastPicked.get(options));
  const choice = fresh[Math.floor(Math.random() * fresh.length)] ?? options[0] ?? "";
  lastPicked.set(options, choice);
  return choice;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

/** Where a burst should start: the centre of `rect`, or the middle of the screen. */
function burstOrigin(rect: DOMRect | null | undefined): { x: number; y: number } {
  if (rect && rect.width > 0)
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

function confetti(from: DOMRect | null | undefined, size: CelebrationSize): void {
  // Older browsers without the Web Animations API just get the message.
  if (typeof HTMLElement.prototype.animate !== "function") return;
  const layer = el("div", "confetti-layer");
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  const origins =
    size === "big"
      ? [
          burstOrigin(from),
          { x: window.innerWidth * 0.2, y: window.innerHeight * 0.45 },
          { x: window.innerWidth * 0.8, y: window.innerHeight * 0.45 },
        ]
      : [burstOrigin(from)];
  const perBurst = size === "big" ? 26 : 18;
  const spread = size === "big" ? 190 : 120;

  // Every piece is done within 1.7 s. A timer rather than the animations' own
  // finish events, because a hidden tab may pause them and never finish.
  setTimeout(() => layer.remove(), 2000);
  for (const origin of origins) {
    for (let i = 0; i < perBurst; i++) {
      const piece = el("i", "confetti");
      piece.style.left = `${origin.x}px`;
      piece.style.top = `${origin.y}px`;
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? "var(--accent)";
      if (i % 3 === 0) piece.style.borderRadius = "50%";
      layer.appendChild(piece);

      const angle = Math.random() * Math.PI * 2;
      const distance = spread * (0.45 + Math.random() * 0.55);
      const dx = Math.cos(angle) * distance;
      const rise = Math.sin(angle) * distance - 60;
      const fall = rise + 140 + Math.random() * 120;
      const turn = (Math.random() - 0.5) * 720;
      piece.animate(
        [
          { transform: "translate(-50%, -50%) scale(0.6) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${rise}px)) rotate(${turn / 2}deg)`,
            opacity: 1,
            offset: 0.35,
          },
          {
            transform: `translate(calc(-50% + ${dx * 1.25}px), calc(-50% + ${fall}px)) rotate(${turn}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: 1100 + Math.random() * 600,
          easing: "cubic-bezier(.2,.7,.3,1)",
          fill: "forwards",
        },
      );
    }
  }
}

let audio: AudioContext | null = null;

/** A quiet rising chime: two soft notes, three for a big moment. */
export function playChime(size: CelebrationSize): void {
  try {
    audio ??= new AudioContext();
    const notes = size === "big" ? [523.25, 659.25, 783.99] : [659.25, 880];
    notes.forEach((frequency, index) => {
      const context = audio as AudioContext;
      const start = context.currentTime + index * 0.11;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.05, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.75);
    });
  } catch {
    // No audio on this device; the confetti and message still show.
  }
}

/**
 * Mark a good moment: a confetti burst from `from` (the button that was pressed),
 * an optional chime, and `message` at the bottom of the screen. With celebrations
 * turned off in Setup, only the message shows.
 */
export function celebrate(message: string, size: CelebrationSize, from?: DOMRect | null): void {
  if (!state.settings.celebrations) {
    toast(message);
    return;
  }
  // Someone who has just settled shouldn't be jolted, so calm moments get no burst or chime.
  if (size === "calm") {
    toast(message, { tone: "calm" });
    return;
  }
  if (!prefersReducedMotion()) confetti(from, size);
  if (state.settings.chime) playChime(size);
  toast(message, { tone: "celebrate" });
}
