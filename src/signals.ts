/**
 * The "is something happening" read. Local, transparent, and always overridable.
 * It never asserts what the person is feeling; it only offers.
 */

export type Band = "quiet" | "unsettled" | "rough";

export interface SignalEvent {
  id: string;
  label: string;
  weight: number;
  at: number;
}

const MEMORY_MS = 10 * 60 * 1000;
const SAME_KIND_WINDOW_MS = 45 * 1000;
const UNSETTLED_AT = 28;
const ROUGH_AT = 60;
const NIGHT_BONUS = 8;

export class SignalTracker {
  enabled = true;
  events: SignalEvent[] = [];
  score = 0;
  band: Band = "quiet";
  /** When the last automatic "Ground me" screen opened, to avoid re-opening it every few seconds. */
  lastOfferAt = 0;
  /** The offer banner stays hidden until this time (the person said "not now"). */
  dismissedUntil = 0;

  private listeners = new Set<() => void>();

  constructor(private now: () => number = Date.now) {}

  onChange(listener: () => void): void {
    this.listeners.add(listener);
  }

  add(id: string, label: string, weight: number): void {
    if (!this.enabled && id !== "manual") return;
    const now = this.now();
    // One of each kind per 45 seconds, so a single episode doesn't stack itself into a panic.
    const recent = this.events.find((e) => e.id === id && now - e.at < SAME_KIND_WINDOW_MS);
    if (recent) {
      recent.at = now;
    } else {
      this.events.push({ id, label, weight, at: now });
      if (this.events.length > 40) this.events.shift();
    }
    this.recompute();
  }

  recompute(): void {
    const now = this.now();
    let total = 0;
    this.events = this.events.filter((e) => now - e.at <= MEMORY_MS);
    for (const e of this.events) total += e.weight * (1 - (now - e.at) / MEMORY_MS);

    // The middle of the night is a standing modifier, not an event.
    const hour = new Date(now).getHours();
    if (this.enabled && hour >= 1 && hour < 5 && total > 0) total += NIGHT_BONUS;

    this.score = Math.max(0, Math.min(100, Math.round(total)));
    this.band =
      this.score >= ROUGH_AT ? "rough" : this.score >= UNSETTLED_AT ? "unsettled" : "quiet";
    this.listeners.forEach((listener) => listener());
  }

  clear(): void {
    this.events = [];
    this.recompute();
  }
}

export const Signals = new SignalTracker();
