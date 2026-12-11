import { askToConfirm } from "./askToConfirm.js";
import { buildSampleState } from "./sampleData.js";
import { el } from "./dom.js";
import { defaultState } from "./normalize.js";
import { show } from "./nav.js";
import { closeSheet, openSheet } from "./overlay.js";
import { replaceState, save, state } from "./store.js";
import { toast } from "./toast.js";
import { offerTour } from "./tour.js";
import type { AppState } from "./types.js";

/** Settings a person chose for how the app looks and locks, which should survive swapping data. */
function keepPreferences(next: AppState): void {
  next.settings.theme = state.settings.theme;
  next.settings.lockMinutes = state.settings.lockMinutes;
  next.settings.veteran = state.settings.veteran;
  next.settings.welcomed = true;
}

function hasOwnData(): boolean {
  if (state.sample) return false;
  return (
    state.meds.length +
      state.tasks.length +
      state.notes.length +
      state.good.length +
      state.providers.length +
      state.contacts.length >
    0
  );
}

export async function loadSampleData(): Promise<void> {
  if (
    hasOwnData() &&
    !(await askToConfirm({
      title: "Replace your own data with sample data?",
      detail:
        "Your own medications, tasks and notes on this device will be erased. Download a backup in Setup first if you want to keep them.",
      confirmLabel: "Replace with sample data",
      cancelLabel: "Keep my data",
    }))
  ) {
    return;
  }
  const next = buildSampleState();
  keepPreferences(next);
  replaceState(next);
  closeSheet();
  show("today");
  toast("Sample data loaded. Nothing here is real.");
}

export async function leaveSampleData(): Promise<void> {
  const yes = await askToConfirm({
    title: "Clear the sample data?",
    detail:
      "The app starts empty, ready for your own. Anything you added on top of the sample data goes too.",
    confirmLabel: "Clear sample data",
    cancelLabel: "Keep looking around",
  });
  if (!yes) return;
  const next = defaultState();
  keepPreferences(next);
  replaceState(next);
  toast("Sample data removed. Your app is empty and ready.");
}

/** The first-run welcome. Shown once; Setup can bring it back. */
export function openWelcome(): void {
  if (!state.settings.welcomed) {
    state.settings.welcomed = true;
    save();
  }
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Welcome to Got Your Six"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "A small tool for the days when ordinary things feel hard. Nothing here is medical advice, and it isn't a replacement for the people who care for you.",
      ),
    );
    const list = el("ul");
    list.style.cssText = "margin:14px 0;padding-left:20px;color:var(--ink-2);font-size:14.5px";
    for (const line of [
      "Today: medications, tasks, and a quick check-in.",
      "Talk: a chat that can add tasks and reminders for you.",
      "Plan: hard things (the store, a phone call, sleep) cut into small steps.",
      "Care: gets you ready to call a clinician, with the opening line written.",
      "Ground me: a calming screen that works with no connection.",
    ]) {
      const item = el("li", undefined, line);
      item.style.marginBottom = "5px";
      list.appendChild(item);
    }
    sheet.appendChild(list);

    const sample = el("button", "btn primary wide", "Try it with sample data");
    // Either way in, the next question is whether they'd like the tour first.
    sample.onclick = async () => {
      await loadSampleData();
      if (state.sample) offerTour();
    };
    const own = el("button", "btn wide", "Start with my own");
    own.style.marginTop = "8px";
    own.onclick = offerTour;
    sheet.append(sample, own);
    sheet.appendChild(
      el(
        "p",
        "foot",
        "Sample data is made up, so you can look around without typing anything real. What you enter yourself is saved on this device as you go, so closing the app doesn't lose it.",
      ),
    ).style.marginTop = "14px";
  });
}
