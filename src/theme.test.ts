// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { normalizeState } from "./normalize.js";
import { state } from "./store.js";
import { applyTheme, initThemeButton } from "./theme.js";

const button = () => document.querySelector<HTMLButtonElement>("#themeBtn")!;
const rootTheme = () => document.documentElement.getAttribute("data-theme");

describe("the dark mode button in the header", () => {
  beforeEach(() => {
    document.body.innerHTML = '<button id="themeBtn"><span id="themeWord"></span></button>';
    state.settings.theme = "light";
    applyTheme();
    initThemeButton();
  });

  it("offers dark mode while the app is light, and turns it on with one press", () => {
    expect(button().textContent).toContain("Dark");
    button().click();
    expect(rootTheme()).toBe("dark");
    expect(state.settings.theme).toBe("dark");
  });

  it("offers light mode while the app is dark, and goes back with a second press", () => {
    button().click();
    expect(button().textContent).toContain("Light");
    button().click();
    expect(rootTheme()).toBe("light");
    expect(button().textContent).toContain("Dark");
  });

  it("tells screen readers what the button will do", () => {
    expect(button().getAttribute("aria-label")).toBe("Switch to dark mode");
    button().click();
    expect(button().getAttribute("aria-label")).toBe("Switch to light mode");
  });

  it("stays in step when the theme is changed from Setup", () => {
    state.settings.theme = "dark";
    applyTheme();
    expect(button().textContent).toContain("Light");
  });

  it("is remembered the next time the app opens", () => {
    button().click();
    const saved = normalizeState(JSON.parse(JSON.stringify(state)));
    expect(saved.settings.theme).toBe("dark");
  });
});
