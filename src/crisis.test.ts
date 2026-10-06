import { describe, expect, it } from "vitest";
import { scanText } from "./crisis.js";

describe("scanText: crisis language", () => {
  it.each([
    "I want to kill myself",
    "i dont want to be here anymore",
    "I don't want to be here anymore",
    "I don’t want to live", // curly apostrophe from a phone keyboard
    "Everyone would be BETTER OFF DEAD without me",
    "thinking about suicide.",
    "I wish I was dead!!!",
    "i'm going to end my life",
    "no reason to live",
  ])("flags %j", (message) => {
    expect(scanText(message).crisis).toBe(true);
  });

  it.each([
    "I need to refill my prescription",
    "The store was crowded but I got through it",
    "I am dead tired after the appointment",
  ])("does not flag everyday message %j", (message) => {
    expect(scanText(message).crisis).toBe(false);
  });

  it("errs on the side of showing help: a mention of the word is enough", () => {
    expect(scanText("I'm not suicidal, just exhausted").crisis).toBe(true);
  });

  it("matches whole phrases only, not pieces of other words", () => {
    expect(scanText("endless suicidally boring day").crisis).toBe(false);
  });
});

describe("scanText: escalation language", () => {
  it("separates strong from mild words", () => {
    const scan = scanText("I'm having a panic attack and I feel so anxious");
    expect(scan.strong).toEqual(["panic attack"]);
    expect(scan.mild).toEqual(["anxious"]);
    expect(scan.crisis).toBe(false);
  });

  it("finds nothing in a calm message", () => {
    expect(scanText("Add milk to the list please")).toEqual({
      crisis: false,
      strong: [],
      mild: [],
    });
  });
});
