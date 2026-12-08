// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { LUMEN_KEY_STORAGE } from "./browserKey.js";
import { initChat } from "./chat.js";
import { initGround } from "./ground.js";
import { initSheets } from "./overlay.js";
import { state } from "./store.js";
import { initToday } from "./today.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const button = (selector: string, label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(`${selector} button`)).find((b) =>
    b.textContent?.includes(label),
  );

beforeEach(() => {
  document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
  window.matchMedia ??= () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  state.chat = [];
  state.meds = [];
  state.tasks = [];
  state.notes = ["This always passes."];
  state.sample = false;
  state.settings.hideGettingStarted = true;
  // On the website Talk shows its welcome once a Lumen key is saved.
  localStorage.setItem(LUMEN_KEY_STORAGE, `sk_${"Q7r-t9Z_".repeat(5)}x1y`);
  initSheets();
  initGround();
  initToday();
  initChat();
});

describe("Ground me as a panic button", () => {
  it("says what it's for on the button", () => {
    expect(document.querySelector("#groundBtn")?.textContent).toContain("panic? tap here");
  });

  it("starts the breathing exercise in one tap", () => {
    document.querySelector<HTMLButtonElement>("#groundBtn")!.click();
    expect(document.querySelector("#ground")?.classList.contains("open")).toBe(true);
    expect(document.querySelector("#gBody .breath-wrap")).not.toBeNull();
  });

  it("offers the other exercises from there", () => {
    document.querySelector<HTMLButtonElement>("#groundBtn")!.click();
    button("#gBody", "Try something else")!.click();
    expect(document.querySelector("#gBody")?.textContent).toContain("Five senses");
  });
});

describe("Talk's examples", () => {
  it("show in the welcome message and fill in the message box when tapped", () => {
    const example = document.querySelector<HTMLButtonElement>("#thread .talk-example");
    expect(example).not.toBeNull();
    example!.click();
    expect(document.querySelector<HTMLTextAreaElement>("#chatBox")?.value).toBe(
      example!.textContent,
    );
  });

  it("include adding a task and adding a medication", () => {
    const examples = Array.from(document.querySelectorAll("#thread .talk-example")).map(
      (e) => e.textContent ?? "",
    );
    expect(examples.some((e) => /remind|task|today/i.test(e))).toBe(true);
    expect(examples.some((e) => /medication|AM|PM/i.test(e))).toBe(true);
  });
});

describe("editing a note", () => {
  const openNote = () =>
    document.querySelector<HTMLButtonElement>('#noteList [aria-label^="Edit note"]')!.click();
  const noteBox = () => document.querySelector<HTMLTextAreaElement>("#sheet textarea")!;

  it("opens the note with its words filled in", () => {
    openNote();
    expect(document.querySelector("#sheet h2")?.textContent).toBe("Edit note");
    expect(noteBox().value).toBe("This always passes.");
  });

  it("saves the change in place", () => {
    openNote();
    noteBox().value = "This always passes. Give it twenty minutes.";
    button("#sheet", "Save note")!.click();
    expect(state.notes).toEqual(["This always passes. Give it twenty minutes."]);
    expect(document.querySelector("#noteList")?.textContent).toContain("twenty minutes");
  });

  it("Add a note still starts a new, empty note", () => {
    document.querySelector<HTMLButtonElement>("#addNoteBtn")!.click();
    expect(document.querySelector("#sheet h2")?.textContent).toBe("A note to yourself");
    expect(noteBox().value).toBe("");
    noteBox().value = "Call Alex.";
    button("#sheet", "Save note")!.click();
    expect(state.notes).toEqual(["This always passes.", "Call Alex."]);
  });

  it("won't save an empty note", () => {
    openNote();
    noteBox().value = "   ";
    button("#sheet", "Save note")!.click();
    expect(state.notes).toEqual(["This always passes."]);
  });
});
