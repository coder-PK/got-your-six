// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { openAddProvider } from "./care.js";
import { checkContact } from "./contactCheck.js";
import { state } from "./store.js";

const ok = { name: "Dr. Reyes", phone: "(217) 555-0142", ext: "" };

describe("checking a care team contact", () => {
  it("accepts real names, including periods, apostrophes, hyphens, ampersands and accents", () => {
    for (const name of [
      "Dr. Reyes",
      "St. Mary's Clinic",
      "Anne-Marie O'Neil",
      "Smith & Sons Pharmacy",
      "José Núñez",
    ]) {
      expect(checkContact({ ...ok, name }).name).toBe("");
    }
  });

  it("refuses names with numbers or made-up symbols", () => {
    for (const name of ["12345", "Clinic 2", "Dr. R3yes", "@@@", "..."]) {
      expect(checkContact({ ...ok, name }).name).not.toBe("");
    }
  });

  it("accepts US phone numbers written the usual ways", () => {
    for (const phone of [
      "217-555-0142",
      "(217) 555-0142",
      "217.555.0142",
      "2175550142",
      "1-800-698-2411",
      "1 (217) 555-0142",
    ]) {
      expect(checkContact({ ...ok, phone }).phone).toBe("");
    }
  });

  it("refuses numbers that aren't US numbers, are the wrong length, or have letters", () => {
    for (const phone of [
      "123",
      "555-0142",
      "217-555-014",
      "2-217-555-0142",
      "+44 20 7946 0958",
      "+1 217 555 0142",
      "555-CALL-NOW",
      "abc",
    ]) {
      expect(checkContact({ ...ok, phone }).phone).not.toBe("");
    }
  });

  it("lets the extension be left empty, but only takes numbers when it is filled in", () => {
    expect(checkContact({ ...ok, ext: "" }).ext).toBe("");
    expect(checkContact({ ...ok, ext: "204" }).ext).toBe("");
    expect(checkContact({ ...ok, ext: "pharmacy" }).ext).not.toBe("");
    expect(checkContact({ ...ok, ext: "123456789" }).ext).not.toBe("");
  });

  it("still needs a name and a phone number", () => {
    const result = checkContact({ name: " ", phone: "", ext: "" });
    expect(result.name).not.toBe("");
    expect(result.phone).not.toBe("");
  });
});

describe("the Add to your care team form", () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="sheetBg"><div id="sheet"></div></div><div id="ground"></div><div id="call"></div><div id="lock"></div>';
    state.providers = [];
    openAddProvider();
  });

  const field = (label: string) =>
    document.querySelector<HTMLInputElement>(`#sheet input[aria-label="${label}"]`)!;
  const save = () =>
    Array.from(document.querySelectorAll<HTMLButtonElement>("#sheet button"))
      .find((b) => b.textContent === "Save")!
      .click();
  const message = () => document.querySelector("#sheet .form-error");

  it("turns the wrong boxes red, explains, and saves nothing when the input isn't right", () => {
    field("Name").value = "12345";
    field("Phone").value = "123";
    field("Extension").value = "abc";
    save();
    expect(state.providers).toHaveLength(0);
    expect(field("Name").classList.contains("invalid")).toBe(true);
    expect(field("Phone").classList.contains("invalid")).toBe(true);
    expect(field("Extension").classList.contains("invalid")).toBe(true);
    expect(message()?.classList.contains("hide")).toBe(false);
    expect(message()?.textContent).toMatch(/name/i);
  });

  it("saves a correct contact", () => {
    field("Name").value = "Main Street Pharmacy";
    field("Phone").value = "217-555-0187";
    field("Extension").value = "2";
    save();
    expect(state.providers.map((p) => p.name)).toEqual(["Main Street Pharmacy"]);
  });

  it("clears the red once a box is fixed", () => {
    field("Name").value = "12345";
    field("Phone").value = "217-555-0187";
    save();
    expect(field("Name").classList.contains("invalid")).toBe(true);
    field("Name").value = "Dr. Reyes";
    field("Name").dispatchEvent(new Event("input"));
    expect(field("Name").classList.contains("invalid")).toBe(false);
  });
});
