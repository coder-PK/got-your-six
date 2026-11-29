// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removePin, setPin } from "./lock.js";
import { lockNow } from "./lockScreen.js";

const page = readFileSync("index.html", "utf8");
const body = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? "";
const browserConfirm = vi.fn(() => true);
const lockText = () => document.querySelector("#lockBody")?.textContent ?? "";
const lockButton = (label: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>("#lockBody button")).find(
    (b) => b.textContent?.trim() === label && !b.closest(".hide") && !b.classList.contains("hide"),
  );

describe("Forgot your PIN on the lock screen", () => {
  beforeEach(async () => {
    document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, "");
    vi.stubGlobal("confirm", browserConfirm);
    await setPin("2468");
    lockNow();
  });

  afterEach(() => {
    removePin();
    vi.unstubAllGlobals();
  });

  it("asks right on the lock screen, never with the browser's pop-up", () => {
    lockButton("Forgot your PIN? Erase everything and start over")!.click();
    expect(lockText()).toContain("can't be undone");
    expect(lockButton("Erase everything")).toBeDefined();
    expect(lockButton("Keep my data")).toBeDefined();
    expect(browserConfirm).not.toHaveBeenCalled();
  });

  it("Keep my data puts the lock screen back as it was", () => {
    lockButton("Forgot your PIN? Erase everything and start over")!.click();
    lockButton("Keep my data")!.click();
    expect(lockButton("Erase everything")).toBeUndefined();
    expect(lockButton("Forgot your PIN? Erase everything and start over")).toBeDefined();
  });
});
