import { normalizeState } from "./normalize.js";
import { todayKey } from "./time.js";
import type { AppState } from "./types.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Made-up data so someone can try every screen without typing anything real.
 * Phone numbers use the 555-01xx range, which is reserved for fiction.
 */
/** A few minutes before `now` ("HH:MM"), so the first sample dose is due and ticking it is on time. */
function justBefore(now: Date): string {
  const minutes = Math.max(0, now.getHours() * 60 + now.getMinutes() - 5);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function buildSampleState(day: string = todayKey(), now: Date = new Date()): AppState {
  return normalizeState({
    sample: true,
    settings: {
      name: "Sam",
      dob: "1 January 1990",
      patientId: "SAMPLE-0001",
      welcomed: true,
    },
    meds: [
      {
        id: "sample-am",
        name: "Daily medication",
        dose: "1 tablet",
        times: [justBefore(now)],
        log: {},
      },
      {
        id: "sample-pm",
        name: "Evening medication",
        dose: "1 tablet",
        times: ["21:00"],
        log: {},
      },
    ],
    tasks: [
      { id: "sample-t1", title: "Open the mail from this week", note: "", done: false, day },
      { id: "sample-t2", title: "Call the pharmacy about a refill", note: "", done: false, day },
      { id: "sample-t3", title: "Text a friend back", note: "", done: true, day },
    ],
    notes: ["This always passes. Give it twenty minutes.", "I got through it then. I am here now."],
    // Two earlier Ground me sessions, so the calm tally on Today shows and counts up when tried.
    grounded: [now.getTime() - 3 * DAY_MS, now.getTime() - DAY_MS],
    contacts: [{ name: "Alex (sample friend)", phone: "555-0123" }],
    providers: [
      {
        id: "sample-p1",
        name: "Dr. Rivera (sample)",
        role: "Prescriber",
        phone: "555-0142",
        ext: "",
        note: "Mondays and Thursdays",
      },
      {
        id: "sample-p2",
        name: "Sample Pharmacy",
        role: "Pharmacy",
        phone: "555-0187",
        ext: "2",
        note: "Open until 9",
      },
    ],
  });
}
