import { normalizeState } from "./normalize.js";
import { todayKey } from "./time.js";
import type { AppState } from "./types.js";

/**
 * Made-up data so someone can try every screen without typing anything real.
 * Phone numbers use the 555-01xx range, which is reserved for fiction.
 */
export function buildSampleState(day: string = todayKey()): AppState {
  return normalizeState({
    sample: true,
    settings: {
      name: "Sam",
      dob: "1 January 1990",
      patientId: "SAMPLE-0001",
      welcomed: true,
    },
    meds: [
      { id: "sample-am", name: "Morning medication", dose: "1 tablet", times: ["08:00"], log: {} },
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
