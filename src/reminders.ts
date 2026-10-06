import { buildMedicationCalendar, countReminders } from "./ics.js";
import { medTakenToday } from "./medStatus.js";
import { state } from "./store.js";
import { fmtTime, nowMins, todayKey, toMins } from "./time.js";
import { toast } from "./toast.js";

/** Hand the person a .ics file; their phone's calendar will fire a daily alarm for each time. */
export function downloadMedicationCalendar(): void {
  const text = buildMedicationCalendar(state.meds);
  if (!text) {
    toast("Add a medication with a time first.");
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
        if (alreadyNotified.has(id) || overdueBy < 0 || overdueBy >= 60 || medTakenToday(med, time))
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
