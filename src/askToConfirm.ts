import { el } from "./dom.js";
import { closeSheet, openSheet } from "./overlay.js";

export interface ConfirmOptions {
  /** The question, such as "Remove Morning pill?" */
  title: string;
  /** What happens if they go ahead, in plain words. */
  detail?: string;
  /** The button that does it, such as "Remove". */
  confirmLabel: string;
  /** The button that leaves everything as it is. */
  cancelLabel?: string;
}

/**
 * Ask before something that can't easily be undone, inside the app. The browser's own
 * confirm() pop-up is blocked on claude.ai (it answers "no" without showing anything), so the
 * question is a sheet like the app's forms. Resolves true only when the action button is pressed;
 * Keep, Close, tapping outside or Ground me all mean no.
 */
export function askToConfirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let answered = false;
    const answer = (yes: boolean) => {
      if (answered) return;
      answered = true;
      resolve(yes);
    };
    openSheet(
      (sheet) => {
        sheet.appendChild(el("h2", "", options.title));
        if (options.detail) sheet.appendChild(el("p", "sub", options.detail));
        const row = el("div", "confirm-row");
        const go = el("button", "btn danger", options.confirmLabel);
        go.onclick = () => {
          answer(true);
          closeSheet();
        };
        const keep = el("button", "btn primary", options.cancelLabel ?? "Keep");
        keep.onclick = () => {
          answer(false);
          closeSheet();
        };
        row.append(keep, go);
        sheet.appendChild(row);
        setTimeout(() => keep.focus(), 80);
      },
      () => answer(false),
    );
  });
}
