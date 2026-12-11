import { $, el } from "./dom.js";

/** Stop the page behind from scrolling while any full-screen surface or sheet is open. */
export function syncScrollLock(): void {
  const open =
    ["#ground", "#call", "#lock"].some((selector) => $(selector).classList.contains("open")) ||
    $("#sheetBg").classList.contains("open");
  document.body.style.overflow = open ? "hidden" : "";
}

let returnFocusTo: HTMLElement | null = null;
/** Told when the current sheet goes away, whether closed or replaced by another sheet. */
let onSheetGone: (() => void) | null = null;

function sheetGone(): void {
  const listener = onSheetGone;
  onSheetGone = null;
  listener?.();
}

export function openSheet(build: (sheet: HTMLElement) => void, onGone?: () => void): void {
  sheetGone();
  onSheetGone = onGone ?? null;
  const background = $("#sheetBg");
  const sheet = $("#sheet");
  if (!background.classList.contains("open") && document.activeElement instanceof HTMLElement) {
    returnFocusTo = document.activeElement;
  }
  sheet.innerHTML = "";
  const close = el("button", "iconbtn close", "Close");
  close.onclick = closeSheet;
  sheet.appendChild(close);
  // Ground me stays one tap away even with a form open. Anything typed in the form is dropped.
  if (!document.getElementById("ground")?.classList.contains("open")) {
    const ground = el("button", "iconbtn close ground-quick", "Ground me");
    ground.onclick = () => {
      closeSheet();
      document.getElementById("groundBtn")?.click();
    };
    sheet.appendChild(ground);
  }
  build(sheet);
  background.classList.add("open");
  // Only once it's showing: a hidden sheet ignores this and opens where the last one was scrolled to.
  sheet.scrollTop = 0;
  syncScrollLock();
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.tabIndex = -1;
  sheet.focus({ preventScroll: true });
}

export function closeSheet(): void {
  sheetGone();
  $("#sheetBg").classList.remove("open");
  syncScrollLock();
  returnFocusTo?.focus({ preventScroll: true });
  returnFocusTo = null;
}

export function isSheetOpen(): boolean {
  return $("#sheetBg").classList.contains("open");
}

export function initSheets(): void {
  $("#sheetBg").addEventListener("click", (event) => {
    if (event.target === $("#sheetBg")) closeSheet();
  });
}
