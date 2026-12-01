import { buildMedicationCalendar, countReminders } from "./ics.js";
import { isDoseTaken } from "./medStatus.js";
import { state } from "./store.js";
import { fmtTime, nowMins, todayKey, toMins } from "./time.js";
import { toast } from "./toast.js";
import { el } from "./dom.js";
import { openSheet } from "./overlay.js";
import { insideClaude } from "./viewerClaude.js";

/**
 * claude.ai won't save calendar files, so list the reminders to add by hand, with a copy button.
 * On the app's own website the button saves one file that adds them all.
 */
function openReminderList(): void {
  const lines = state.meds
    .flatMap((med) => med.times.map((time) => ({ med, time })))
    .sort((a, b) => toMins(a.time) - toMins(b.time))
    .map(
      ({ med, time }) =>
        `${fmtTime(time)} · ${med.name}${med.dose ? ` ${med.dose}` : ""}, every day`,
    );
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Add your reminders"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "Calendar files can't be saved from inside claude.ai, so here are your reminders. Add each one in your phone's Calendar app, repeating every day.",
      ),
    );
    const list = el("ul", "history-list");
    for (const line of lines) list.appendChild(el("li", undefined, line));
    sheet.appendChild(list);
    const copy = el("button", "btn primary wide", "Copy reminders");
    copy.style.marginTop = "14px";
    copy.onclick = () => {
      navigator.clipboard.writeText(lines.join("\n")).then(
        () => toast("Reminders copied."),
        () => toast("This browser wouldn't copy them. You can select the text above instead."),
      );
    };
    sheet.appendChild(copy);
    sheet.appendChild(
      el(
        "p",
        "foot",
        "On the app's own website, this button saves one file that adds them all to your calendar at once.",
      ),
    );
  });
}

/** Hand the person a .ics file; their phone's calendar will fire a daily alarm for each time. */
export function downloadMedicationCalendar(): void {
  const text = buildMedicationCalendar(state.meds);
  if (!text) {
    toast("Add a medication with a time first.");
    return;
  }
  if (insideClaude()) {
    openReminderList();
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "medication-reminders.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  toast(
    `Saved ${countReminders(state.meds)} daily reminders. Open the file to add them to your calendar.`,
  );
}

export async function enableNotifications(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}

async function showNotification(title: string, body: string, tag: string): Promise<void> {
  try {
    // A service-worker notification also works on Android, where `new Notification` does not.
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration)
      await registration.showNotification(title, { body, tag, icon: "/icon-192.png" });
    else new Notification(title, { body, tag, icon: "/icon-192.png" });
  } catch {
    // Notifications are a bonus; the in-app "Due now" card still shows.
  }
}

const alreadyNotified = new Set<string>();
let lastDay = todayKey();

/** Check every 30 seconds (and when the tab comes back) for medications that have just become due. */
export function startReminders(onTick: () => void): void {
  const check = () => {
    const today = todayKey();
    if (today !== lastDay) {
      lastDay = today;
      alreadyNotified.clear();
    }
    const minutes = nowMins();
    for (const med of state.meds) {
      for (const time of med.times) {
        const id = `${today}|${med.id}|${time}`;
        const overdueBy = minutes - toMins(time);
        if (alreadyNotified.has(id) || overdueBy < 0 || overdueBy >= 60 || isDoseTaken(med, time))
          continue;
        alreadyNotified.add(id);
        if (
          state.settings.notify &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          void showNotification(
            `Time for ${med.name}`,
            `${med.dose ? `${med.dose} — ` : ""}scheduled for ${fmtTime(time)}`,
            id,
          );
        }
      }
    }
    onTick();
  };
  setInterval(check, 30_000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
  check();
}
