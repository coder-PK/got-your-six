import { $, el } from "./dom.js";

/** Stop the page behind from scrolling while any full-screen surface or sheet is open. */
export function syncScrollLock(): void {
  const open =
    ["#ground", "#call", "#lock"].some((selector) => $(selector).classList.contains("open")) ||
    $("#sheetBg").classList.contains("open");
  document.body.style.overflow = open ? "hidden" : "";
}

let returnFocusTo: HTMLElement | null = null;

export function openSheet(build: (sheet: HTMLElement) => void): void {
  const background = $("#sheetBg");
  const sheet = $("#sheet");
  if (!background.classList.contains("open") && document.activeElement instanceof HTMLElement) {
    returnFocusTo = document.activeElement;
  }
  sheet.innerHTML = "";
  sheet.scrollTop = 0;
  const close = el("button", "iconbtn close", "Close");
  close.onclick = closeSheet;
  sheet.appendChild(close);
  build(sheet);
  background.classList.add("open");
  syncScrollLock();
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.tabIndex = -1;
  sheet.focus({ preventScroll: true });
}

export function closeSheet(): void {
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
