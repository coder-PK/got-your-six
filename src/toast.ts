import { el } from "./dom.js";

let toastNode: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** A short confirmation at the bottom of the screen. Screen readers announce it too. */
export function toast(message: string): void {
  if (!toastNode) {
    toastNode = el("div", "toast hide");
    toastNode.setAttribute("role", "status");
    toastNode.setAttribute("aria-live", "polite");
    document.body.appendChild(toastNode);
  }
  toastNode.textContent = message;
  toastNode.classList.remove("hide");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => toastNode?.classList.add("hide"), 3200);
}
