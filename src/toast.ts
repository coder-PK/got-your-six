import { el } from "./dom.js";

export interface ToastOptions {
  /**
   * "celebrate" shows the message in the app's accent colour with a gentle rise.
   * "calm" fades in softly with a glow, and stays a little longer to be read.
   */
  tone?: "plain" | "celebrate" | "calm";
  /** A button inside the toast, such as Undo. */
  action?: { label: string; run: () => void };
}

let toastNode: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** A short confirmation at the bottom of the screen. Screen readers announce it too. */
export function toast(message: string, options: ToastOptions = {}): void {
  // Made again if the page was rebuilt underneath it (as tests do), so messages never go missing.
  if (!toastNode?.isConnected) {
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
  node.classList.toggle("calm", options.tone === "calm");
  // Restart the entrance animation even when a toast is already showing.
  node.classList.add("hide");
  void node.offsetWidth;
  node.classList.remove("hide");
  clearTimeout(hideTimer);
  const shownFor = options.action ? 6000 : options.tone === "calm" ? 5000 : 3200;
  hideTimer = setTimeout(() => node.classList.add("hide"), shownFor);
}
