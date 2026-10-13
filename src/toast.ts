import { el } from "./dom.js";

export interface ToastOptions {
  /** "celebrate" shows the message in the app's accent colour with a gentle rise. */
  tone?: "plain" | "celebrate";
  /** A button inside the toast, such as Undo. */
  action?: { label: string; run: () => void };
}

let toastNode: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** A short confirmation at the bottom of the screen. Screen readers announce it too. */
export function toast(message: string, options: ToastOptions = {}): void {
  if (!toastNode) {
    toastNode = el("div", "toast hide");
    toastNode.setAttribute("role", "status");
    toastNode.setAttribute("aria-live", "polite");
    document.body.appendChild(toastNode);
  }
  const node = toastNode;
  node.innerHTML = "";
  node.appendChild(el("span", undefined, message));
  if (options.action) {
    const { label, run } = options.action;
    const button = el("button", "toast-action", label);
    button.onclick = () => {
      node.classList.add("hide");
      run();
    };
    node.appendChild(button);
  }
  node.classList.toggle("celebrate", options.tone === "celebrate");
  // Restart the entrance animation even when a toast is already showing.
  node.classList.add("hide");
  void node.offsetWidth;
  node.classList.remove("hide");
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => node.classList.add("hide"), options.action ? 6000 : 3200);
}
