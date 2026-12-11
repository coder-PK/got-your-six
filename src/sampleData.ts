import { normalizeState } from "./normalize.js";
import { todayKey } from "./time.js";
import type { AppState } from "./types.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A few minutes before `now` ("HH:MM"), so the first sample dose is due and ticking it is on time. */
function justBefore(now: Date): string {
  const minutes = Math.max(0, now.getHours() * 60 + now.getMinutes() - 5);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Made-up data so someone can try every screen without typing anything real, with four weeks behind it
 * so "Look back on your week" has a garden to show.
 * Phone numbers use the 555-01xx range, which is reserved for fiction.
 */
export function buildSampleState(day: string = todayKey(), now: Date = new Date()): AppState {
  const morningDose = justBefore(now);
  /** 6 PM, `daysAgo` days back. */
  const evening = (daysAgo: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 18);
  const taken = (time: string, daysAgo: number[]) =>
    Object.fromEntries(daysAgo.map((days) => [todayKey(evening(days)), [time]]));
  const finishedTask = (id: string, title: string, daysAgo: number) => ({
    id,
    title,
    note: "",
    done: true,
    day: todayKey(evening(daysAgo)),
    doneAt: evening(daysAgo).getTime(),
  });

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
        times: [morningDose],
        log: taken(morningDose, [26, 24, 20, 18, 17, 15, 13, 11, 10, 8, 7, 6, 5, 4, 2, 1]),
      },
      {
        id: "sample-pm",
        name: "Evening medication",
        dose: "1 tablet",
        times: ["21:00"],
        log: taken("21:00", [26, 20, 17, 13, 11, 10, 7, 6, 5, 2, 1]),
      },
    ],
    tasks: [
      { id: "sample-t1", title: "Open the mail from this week", note: "", done: false, day },
      { id: "sample-t2", title: "Call the pharmacy about a refill", note: "", done: false, day },
      { id: "sample-t3", title: "Text a friend back", note: "", done: true, day },
      finishedTask("sample-t4", "Take the bins out", 2),
      finishedTask("sample-t5", "Walk around the block", 5),
      finishedTask("sample-t6", "Wash the dishes", 8),
      finishedTask("sample-t7", "Reply to one email", 9),
      finishedTask("sample-t8", "Put the laundry in", 12),
      finishedTask("sample-t9", "Buy milk and bread", 16),
      finishedTask("sample-t10", "Sit outside for ten minutes", 18),
      finishedTask("sample-t11", "Open the curtains", 23),
    ],
    notes: ["This always passes. Give it twenty minutes.", "I got through it then. I am here now."],
    // Earlier Ground me sessions, two of them this week, so the calm tally on Today shows and counts up when tried.
    grounded: [25, 19, 16, 12, 10, 3, 1].map((daysAgo) => now.getTime() - daysAgo * DAY_MS),
    // None today, so there's room to plant the first one.
    good: [
      { t: evening(22).getTime(), text: "The sun was out on the way home." },
      { t: evening(16).getTime(), text: "My sister called just to talk." },
      { t: evening(9).getTime(), text: "A dog on my street was happy to see me." },
      { t: evening(2).getTime(), text: "The coffee was really good this morning." },
    ],
    calllog: [
      {
        t: evening(9).getTime(),
        who: "Dr. Rivera (sample)",
        reason: "Book an appointment",
        spokeTo: "",
        outcome: "Booked for the 18th. Write down questions before then.",
      },
      {
        t: evening(2).getTime(),
        who: "Sample Pharmacy",
        reason: "I need a refill",
        spokeTo: "Dana",
        outcome: "The refill is ready. Bring your ID when you pick it up.",
      },
    ],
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
