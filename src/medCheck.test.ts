import { describe, expect, it } from "vitest";
import { doseProblem, medNameProblem, recognizeMedicine, timesProblem } from "./medCheck.js";
import { KNOWN_MEDICINES } from "./medicineNames.js";
import type { Medication } from "./types.js";

const med = (name: string, id = "m1"): Medication => ({
  id,
  name,
  dose: "",
  times: ["08:00"],
  log: {},
});

describe("medication names", () => {
  it.each(["werty", "poiuytr", "asdfgh", "zxcvbn", "xkcdq", "aaaa"])(
    "refuses random typing like %s",
    (name) => {
      expect(medNameProblem(name)).toMatch(/random typing/);
    },
  );

  it.each(["", "   ", "1234", "!!", "sertraline <script>", "x".repeat(61)])(
    "refuses %j",
    (name) => {
      expect(medNameProblem(name)).not.toBe("");
    },
  );

  it.each([
    "Sertraline",
    "Prazosin 2 mg",
    "Vitamin D3",
    "St. John's Wort",
    "Pepto-Bismol",
    "Daily medication",
  ])("accepts %s", (name) => {
    expect(medNameProblem(name)).toBe("");
  });

  it("accepts every name on the built-in list, so the rules never block a real medicine", () => {
    const refused = KNOWN_MEDICINES.filter((name) => medNameProblem(name) !== "");
    expect(refused).toEqual([]);
  });

  it("refuses a second medication with the same name, but not the one being edited", () => {
    const saved = [med("Prazosin")];
    expect(medNameProblem("prazosin", saved)).toMatch(/already have Prazosin/);
    expect(medNameProblem("Prazosin", saved, "m1")).toBe("");
  });
});

describe("recognizing medicines", () => {
  it("knows every name on the built-in list", () => {
    const unknown = KNOWN_MEDICINES.filter((name) => !recognizeMedicine(name).known);
    expect(unknown).toEqual([]);
  });

  it.each([
    "sertraline",
    "Zoloft 50mg",
    "Sertraline HCl 50 mg tablet",
    "vitamin d 1000 IU",
    "Metoprolol ER",
  ])("recognizes %s", (name) => {
    expect(recognizeMedicine(name).known).toBe(true);
  });

  it("suggests the medicine a misspelling was probably meant to be", () => {
    expect(recognizeMedicine("sertralin")).toEqual({ known: false, suggestion: "Sertraline" });
    expect(recognizeMedicine("Prazocin 2 mg")).toEqual({ known: false, suggestion: "Prazosin" });
  });

  it("doesn't guess when the name is nothing like a medicine", () => {
    expect(recognizeMedicine("Blue pill")).toEqual({ known: false });
  });
});

describe("doses", () => {
  it.each([
    "",
    "2 mg",
    "2mg",
    "0.5 mg",
    "1 tablet",
    "1-2 tablets",
    "half a tablet",
    "10 mL",
    "2 puffs",
    "1 tablet with food",
    "5000 IU",
  ])("accepts %j", (dose) => {
    expect(doseProblem(dose)).toBe("");
  });

  it.each(["werterf", "lots", "mg", "2", "2 bananas", "0 mg", "2 mg qwerty"])(
    "refuses %j",
    (dose) => {
      expect(doseProblem(dose)).not.toBe("");
    },
  );
});

describe("times", () => {
  it("needs at least one, and no more than eight", () => {
    expect(timesProblem([])).toMatch(/at least one/);
    expect(timesProblem(["08:00"])).toBe("");
    const nine = Array.from({ length: 9 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);
    expect(timesProblem(nine)).toMatch(/Up to 8/);
  });
});
