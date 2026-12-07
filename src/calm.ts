// Calm moments: finishing a Ground me exercise, and making (or trying, or practising) a call
// from Care. They're counted over a rolling 7 days, so the tally on Today only ever counts up
// and never suddenly resets or says anything was missed.
import { MAX_GROUNDED } from "./normalize.js";
import { state } from "./store.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Remember that a Ground me exercise was finished. The caller saves. */
export function recordGrounded(now: number = Date.now()): void {
  state.grounded.push(now);
  if (state.grounded.length > MAX_GROUNDED)
    state.grounded.splice(0, state.grounded.length - MAX_GROUNDED);
}

export interface CalmTally {
  grounded: number;
  calls: number;
}

/** Calm moments in the 7 days up to `now`. Every call in the log counts, including tries. */
export function calmTally(now: number = Date.now()): CalmTally {
  const inWeek = (t: number) => t > now - WEEK_MS && t <= now;
  return {
    grounded: state.grounded.filter(inWeek).length,
    calls: state.calllog.filter((call) => inWeek(call.t)).length,
  };
}

/** "Last 7 days: grounded yourself 3 times · 1 call", or "" when there's nothing yet. */
export function calmTallyText({ grounded, calls }: CalmTally): string {
  const parts: string[] = [];
  if (grounded) parts.push(`grounded yourself ${grounded} ${grounded === 1 ? "time" : "times"}`);
  if (calls) parts.push(`${calls} ${calls === 1 ? "call" : "calls"}`);
  return parts.length ? `Last 7 days: ${parts.join(" · ")}` : "";
}
