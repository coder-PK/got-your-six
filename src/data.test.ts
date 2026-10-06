import { describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "./backup.js";
import { defaultState, normalizeState } from "./normalize.js";
import { buildSampleState } from "./sampleData.js";
import { fmtTime, normalizeTime, toMins } from "./time.js";

describe("normalizeState", () => {
  it("turns garbage into a complete empty state", () => {
    expect(normalizeState(null)).toEqual(defaultState());
    expect(normalizeState("hello")).toEqual(defaultState());
    expect(normalizeState({ meds: "nope", settings: 7 })).toEqual(defaultState());
  });

  it("keeps good items and drops bad ones", () => {
    const state = normalizeState({
      meds: [
        { id: "m1", name: " Sertraline ", dose: "50 mg", times: ["8:00", "25:00", "x"], log: {} },
        { name: "" },
        42,
      ],
      tasks: [{ title: "Call", done: true, day: "2026-10-06" }, { title: "" }],
      providers: [{ name: "Dr. A", role: "Wizard", phone: "555-0100" }, { name: "No phone" }],
      checkins: [
        { t: 1, v: 3 },
        { t: 2, v: 9 },
      ],
    });
    expect(state.meds).toHaveLength(1);
    expect(state.meds[0]).toMatchObject({ name: "Sertraline", times: ["08:00"] });
    expect(state.tasks).toHaveLength(1);
    expect(state.providers).toEqual([
      expect.objectContaining({ name: "Dr. A", role: "Other", phone: "555-0100" }),
    ]);
    expect(state.checkins).toEqual([{ t: 1, v: 3 }]);
  });

  it("fills in settings added in later versions and rejects wrong types", () => {
    const state = normalizeState({ settings: { name: "Sam", detect: "yes", theme: "dark" } });
    expect(state.settings.name).toBe("Sam");
    expect(state.settings.theme).toBe("dark");
    expect(state.settings.detect).toBe(true);
    expect(state.settings.shareWithChat).toBe(true);
    expect(state.settings.lockMinutes).toBe(5);
  });
});

describe("backups", () => {
  it("round-trips everything through a file", () => {
    const original = normalizeState({
      meds: [
        {
          id: "m1",
          name: "Vitamin D",
          dose: "1000 IU",
          times: ["09:00"],
          log: { "2026-10-05": ["09:00"] },
        },
      ],
      notes: ["This passes."],
      settings: { name: "Pat" },
    });
    const file = createBackup(original, new Date(2026, 9, 6));
    expect(file.filename).toBe("got-your-six-backup-2026-10-06.json");
    const result = parseBackup(file.text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state).toEqual(original);
  });

  it("explains what is wrong with a file that is not a backup", () => {
    for (const text of [
      "not json",
      "{}",
      '{"app":"something-else","data":{}}',
      '{"app":"got-your-six"}',
    ]) {
      const result = parseBackup(text);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/backup/i);
    }
  });
});

describe("sample data", () => {
  const sample = buildSampleState("2026-10-06");

  it("is flagged as sample and fills every tab", () => {
    expect(sample.sample).toBe(true);
    expect(sample.meds.length).toBeGreaterThan(0);
    expect(sample.tasks.length).toBeGreaterThan(0);
    expect(sample.notes.length).toBeGreaterThan(0);
    expect(sample.providers.length).toBeGreaterThan(0);
  });

  it("uses only fictional 555-01xx phone numbers", () => {
    const numbers = [
      ...sample.providers.map((p) => p.phone),
      ...sample.contacts.map((c) => c.phone),
    ];
    expect(numbers.length).toBeGreaterThan(0);
    for (const n of numbers) expect(n).toMatch(/^555-01\d\d$/);
  });
});

describe("time helpers", () => {
  it("formats and parses times of day", () => {
    expect(fmtTime("00:05")).toBe("12:05 AM");
    expect(fmtTime("13:30")).toBe("1:30 PM");
    expect(toMins("08:15")).toBe(495);
    expect(normalizeTime("7:05")).toBe("07:05");
    expect(normalizeTime("24:00")).toBeNull();
    expect(normalizeTime("noon")).toBeNull();
  });
});
