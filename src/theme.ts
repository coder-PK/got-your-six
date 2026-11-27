import { save, state } from "./store.js";

function deviceIsDark(): boolean {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

/** What the person is actually looking at, working out "Match device". */
function currentLook(): "light" | "dark" {
  const theme = state.settings.theme;
  if (theme !== "system") return theme;
  return deviceIsDark() ? "dark" : "light";
}

/** The header button offers whichever look isn't showing. */
function refreshThemeButton(): void {
  const button = document.querySelector<HTMLElement>("#themeBtn");
  const word = document.querySelector("#themeWord");
  if (!button || !word) return;
  const offer = currentLook() === "dark" ? "light" : "dark";
  button.dataset.offer = offer;
  button.setAttribute("aria-label", `Switch to ${offer} mode`);
  word.textContent = offer === "dark" ? "Dark" : "Light";
}

export function applyTheme(): void {
  const theme = state.settings.theme;
  if (theme === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", theme);
  refreshThemeButton();
}

export function initThemeButton(): void {
  const button = document.querySelector<HTMLElement>("#themeBtn");
  if (!button) return;
  button.onclick = () => {
    state.settings.theme = currentLook() === "dark" ? "light" : "dark";
    save();
    applyTheme();
  };
  // Keep the button right if the device switches on its own while on "Match device".
  window
    .matchMedia?.("(prefers-color-scheme: dark)")
    .addEventListener?.("change", refreshThemeButton);
  refreshThemeButton();
}
