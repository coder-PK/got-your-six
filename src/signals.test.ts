import { describe, expect, it, vi } from "vitest";
import { SignalTracker } from "./signals.js";

const MINUTE = 60_000;
// Noon, so the middle-of-the-night bonus does not apply unless a test asks for it.
const NOON = new Date(2026, 9, 6, 12, 0, 0).getTime();
const THREE_AM = new Date(2026, 9, 6, 3, 0, 0).getTime();

function trackerAt(start: number) {
  let t = start;
  const tracker = new SignalTracker(() => t);
  return { tracker, advance: (ms: number) => (t += ms) };
}

describe("SignalTracker", () => {
  it("starts quiet", () => {
    expect(trackerAt(NOON).tracker.band).toBe("quiet");
  });

  it("moves to unsettled, then rough, as events add up", () => {
    const { tracker } = trackerAt(NOON);
    tracker.add("words", "Something hard mentioned", 30);
    expect(tracker.band).toBe("unsettled");
    tracker.add("checkin", "You said you're losing it", 55);
    expect(tracker.band).toBe("rough");
  });

  it("counts the same kind of event once per 45 seconds", () => {
    const { tracker } = trackerAt(NOON);
    for (let i = 0; i < 10; i++) tracker.add("fast", "Typing fast", 13);
    expect(tracker.events).toHaveLength(1);
    expect(tracker.band).toBe("quiet");
  });

  it("fades events out over ten minutes", () => {
    const { tracker, advance } = trackerAt(NOON);
    tracker.add("checkin", "You said you're doing badly", 34);
    expect(tracker.band).toBe("unsettled");
    advance(6 * MINUTE);
    tracker.recompute();
    expect(tracker.band).toBe("quiet");
    advance(5 * MINUTE);
    tracker.recompute();
    expect(tracker.events).toHaveLength(0);
  });

  it("adds a bump in the middle of the night, but only when something is already happening", () => {
    const night = trackerAt(THREE_AM).tracker;
    night.recompute();
    expect(night.score).toBe(0);
    night.add("words", "Something hard mentioned", 22);
    expect(night.score).toBe(30);
    expect(night.band).toBe("unsettled");
  });

  it("ignores everything except a manual tap when turned off", () => {
    const { tracker } = trackerAt(NOON);
    tracker.enabled = false;
    tracker.add("words", "ignored", 80);
    expect(tracker.events).toHaveLength(0);
    tracker.add("manual", "You tapped Ground me", 0);
    expect(tracker.events).toHaveLength(1);
  });

  it("tells listeners after every change and after clear()", () => {
    const { tracker } = trackerAt(NOON);
    const listener = vi.fn();
    tracker.onChange(listener);
    tracker.add("words", "x", 40);
    tracker.clear();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(tracker.band).toBe("quiet");
  });
});
