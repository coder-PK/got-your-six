import { openMedCall } from "./care.js";
import { celebrate, MESSAGES, pickMessage } from "./celebrate.js";
import { $, $$, CHECK_ICON, el } from "./dom.js";
import { openAddMed, openAddNote, openAddTask } from "./forms.js";
import { openGround } from "./ground.js";
import { allDosesTaken, doseTiming, medStreak, medTakenToday } from "./medStatus.js";
import { show } from "./nav.js";
import { leaveSampleData } from "./onboarding.js";
import { downloadMedicationCalendar } from "./reminders.js";
import { Signals } from "./signals.js";
import { save, state, storageWorks, subscribe } from "./store.js";
import { taskProgress, todaysTasks } from "./taskStatus.js";
import { fmtTime, nowMins, toMins, todayKey } from "./time.js";
import { toast } from "./toast.js";
import type { Medication, Task } from "./types.js";
import { removeWithUndo } from "./undo.js";
import { viewerSample } from "./viewerClaude.js";

let checkinSkipped = false;
/** True once claude.ai has offered the visitor's own Claude, so Talk can actually reply. */
let talkWorks = false;

/** The sample-data banner's "Things to try". Talk is only suggested where it can reply. */
export function sampleTips(canTalk: boolean): string[] {
  return [
    "Check off the medication that's due now, then tap Ask beside it.",
    "Open Plan, tap a playbook, then “Walk me through it”.",
    "Open Care and tap “I need a refill”.",
    ...(canTalk ? ["Open Talk and say what's on your mind."] : []),
    "Tap Ground me at the bottom.",
  ];
}
/** The item just checked off, so the redraw can animate its check box. */
let justChecked: string | null = null;

function renderGreeting(): void {
  const hour = new Date().getHours();
  const name = state.settings.name.trim();
  let greeting =
    hour < 5
      ? "Still up."
      : hour < 12
        ? "Morning."
        : hour < 17
          ? "Afternoon."
          : hour < 22
            ? "Evening."
            : "Late one.";
  if (name) greeting = greeting.replace(".", `, ${name}.`);
  $("#greeting").textContent = greeting;
  $("#dateline").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

/** Save a change and redraw, animating the check box for `key`. */
function saveWithPop(key: string): void {
  justChecked = key;
  save();
  justChecked = null;
}

function setDoseTaken(med: Medication, time: string, taken: boolean): void {
  const key = todayKey();
  const times = (med.log[key] ?? []).filter((t) => t !== time);
  if (taken) times.push(time);
  med.log[key] = times;
}

function toggleMed(med: Medication, time: string, from: DOMRect): void {
  if (medTakenToday(med, time)) {
    setDoseTaken(med, time, false);
    save();
    return;
  }
  setDoseTaken(med, time, true);
  saveWithPop(`med:${med.id}:${time}`);

  if (allDosesTaken(state.meds, todayKey())) {
    const streak = medStreak(state.meds);
    const message =
      streak >= 2
        ? `Every dose today, taken. That's ${streak} days in a row.`
        : "Every dose today, taken.";
    celebrate(message, "big", from);
    return;
  }
  const timing = doseTiming(time);
  if (timing === "on-time") celebrate(pickMessage(MESSAGES.doseOnTime), "small", from);
  else if (timing === "late") toast(`${med.name} taken. Late still counts.`);
  else {
    // More than an hour early is often a mis-tap, so make it easy to take back.
    toast(`${med.name} marked taken. It isn't due until ${fmtTime(time)}.`, {
      action: {
        label: "Undo",
        run: () => {
          setDoseTaken(med, time, false);
          save();
        },
      },
    });
  }
}

function toggleTask(task: Task, from: DOMRect): void {
  task.done = !task.done;
  if (!task.done) {
    save();
    return;
  }
  saveWithPop(`task:${task.id}`);
  const { done, total } = taskProgress(state.tasks, todayKey());
  if (total >= 2 && done === total) celebrate("Everything on today's list is done.", "big", from);
  else celebrate(pickMessage(MESSAGES.taskDone), "small", from);
}

function checkButton(
  pressed: boolean,
  label: string,
  key: string,
  onClick: (from: DOMRect) => void,
): HTMLButtonElement {
  const button = el("button", "check");
  button.setAttribute("aria-pressed", String(pressed));
  button.setAttribute("aria-label", label);
  button.innerHTML = CHECK_ICON;
  if (pressed && key === justChecked) button.classList.add("pop");
  button.onclick = () => onClick(button.getBoundingClientRect());
  return button;
}

function renderStreak(): void {
  const chip = $("#medStreak");
  const streak = medStreak(state.meds);
  chip.classList.toggle("hide", streak < 2);
  chip.textContent = `${streak}-day streak`;
  chip.title = "Days in a row with every dose taken";
}

function renderTaskProgress(): void {
  const { done, total } = taskProgress(state.tasks, todayKey());
  const count = $("#taskCount");
  const bar = $("#taskProgress");
  const allDone = total > 0 && done === total;
  count.classList.toggle("hide", total === 0);
  bar.classList.toggle("hide", total === 0);
  count.classList.toggle("all-done", allDone);
  count.textContent = allDone ? `All ${total} done` : `${done} of ${total}`;
  bar.setAttribute("aria-valuemax", String(total));
  bar.setAttribute("aria-valuenow", String(done));
  $("i", bar).style.width = total ? `${(done / total) * 100}%` : "0";
}

function renderMeds(): void {
  const list = $("#medList");
  list.innerHTML = "";
  const rows = state.meds.flatMap((med) => med.times.map((time) => ({ med, time })));
  rows.sort((a, b) => toMins(a.time) - toMins(b.time));

  const actions = $("#medActions");
  actions.innerHTML = "";

  if (!rows.length) {
    list.appendChild(
      el(
        "div",
        "empty",
        "No medications yet. Add one and it'll show up here every day, with a nudge when it's due.",
      ),
    );
    return;
  }

  for (const { med, time } of rows) {
    const taken = medTakenToday(med, time);
    const key = `med:${med.id}:${time}`;
    const item = el("div", `item${taken ? " done" : ""}${key === justChecked ? " just-done" : ""}`);
    const check = checkButton(
      taken,
      `${taken ? "Mark not taken" : "Mark taken"}: ${med.name} at ${fmtTime(time)}`,
      key,
      (from) => toggleMed(med, time, from),
    );
    const body = el("div", "body");
    body.appendChild(el("div", "t", med.name + (med.dose ? ` · ${med.dose}` : "")));
    const due = !taken && toMins(time) <= nowMins();
    const chip = el("span", `time-chip${due ? " due" : ""}`, fmtTime(time) + (due ? " · due" : ""));
    const ask = el("button", "askbtn", "Ask");
    ask.title = "Get ready to call someone about this medication";
    ask.setAttribute("aria-label", `Call someone about ${med.name}`);
    ask.onclick = () => openMedCall(med);
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", `Remove ${med.name}`);
    remove.onclick = () => {
      if (!confirm(`Remove ${med.name}?`)) return;
      state.meds = state.meds.filter((m) => m.id !== med.id);
      save();
    };
    item.append(check, body, chip, ask, remove);
    list.appendChild(item);
  }

  const calendar = el("button", "btn small wide", "Add reminders to my phone's calendar");
  calendar.style.marginTop = "12px";
  calendar.onclick = downloadMedicationCalendar;
  actions.appendChild(calendar);
  actions.appendChild(
    el(
      "div",
      "foot",
      "A calendar alert still goes off when this app is closed. Open the file that downloads to add them.",
    ),
  );
}

function renderTasks(): void {
  const list = $("#taskList");
  list.innerHTML = "";
  const today = todayKey();
  const tasks = todaysTasks(state.tasks, today);
  if (!tasks.length) {
    list.appendChild(
      el(
        "div",
        "empty",
        "Nothing on the list. If there's one thing you've been putting off, put it here and the Plan tab will cut it into pieces.",
      ),
    );
    return;
  }
  for (const task of tasks) {
    const key = `task:${task.id}`;
    const item = el(
      "div",
      `item${task.done ? " done" : ""}${key === justChecked ? " just-done" : ""}`,
    );
    const check = checkButton(
      task.done,
      `${task.done ? "Mark not done" : "Mark done"}: ${task.title}`,
      key,
      (from) => toggleTask(task, from),
    );
    const body = el("div", "body");
    body.appendChild(el("div", "t", task.title));
    if (task.note) body.appendChild(el("div", "m", task.note));
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", `Remove ${task.title}`);
    remove.onclick = () => removeWithUndo(state.tasks, task, `Removed “${task.title}”.`);
    item.append(check, body, remove);
    list.appendChild(item);
  }
}

function renderNotes(): void {
  const list = $("#noteList");
  list.innerHTML = "";
  if (!state.notes.length) {
    list.appendChild(
      el(
        "div",
        "empty",
        "Nothing yet. Good ones: what actually works when it's bad, who you'd call, what you'd want to hear.",
      ),
    );
    return;
  }
  for (const note of state.notes) {
    const item = el("div", "item");
    const body = el("div", "body");
    const quote = el("div", "t", note);
    quote.style.cssText = 'font-weight:400;font-family:"Newsreader",Georgia,serif;font-size:16.5px';
    body.appendChild(quote);
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", "Remove note");
    remove.onclick = () => removeWithUndo(state.notes, note, "Note removed.");
    item.append(body, remove);
    list.appendChild(item);
  }
}

function renderDue(): void {
  const slot = $("#dueSlot");
  slot.innerHTML = "";
  const minutes = nowMins();
  const due = state.meds.flatMap((med) =>
    med.times
      .filter((t) => toMins(t) <= minutes && !medTakenToday(med, t))
      .map((time) => ({ med, time })),
  );
  if (!due.length) return;
  const box = el("div", "block");
  box.style.borderColor = "var(--accent)";
  box.appendChild(el("h2", undefined, "Due now"));
  for (const { med, time } of due) {
    const item = el("div", "item");
    const check = checkButton(false, `Mark taken: ${med.name}`, `med:${med.id}:${time}`, (from) =>
      toggleMed(med, time, from),
    );
    const body = el("div", "body");
    body.appendChild(el("div", "t", med.name + (med.dose ? ` · ${med.dose}` : "")));
    body.appendChild(el("div", "m", `Scheduled for ${fmtTime(time)}`));
    item.append(check, body);
    box.appendChild(item);
  }
  slot.appendChild(box);
}

function renderCheckin(): void {
  const last = state.checkins[state.checkins.length - 1];
  const fresh = last !== undefined && Date.now() - last.t < 3 * 60 * 60 * 1000;
  $("#checkinBlock").classList.toggle("hide", fresh || checkinSkipped);
  for (const button of $$("#scale button")) {
    button.setAttribute("aria-pressed", String(fresh && last?.v === Number(button.dataset.v)));
  }
}

/* ---------- notices at the top: saving trouble, sample data, getting started ---------- */

function renderNotices(): void {
  const slot = $("#noticeSlot");
  slot.innerHTML = "";

  if (!storageWorks) {
    const warn = el("div", "banner warn");
    warn.appendChild(el("h3", undefined, "This browser isn't saving anything"));
    warn.appendChild(
      el(
        "p",
        undefined,
        "Private browsing or blocked site data is stopping the app from saving. What you add will disappear when you close this tab. Try a normal (non-private) window.",
      ),
    );
    slot.appendChild(warn);
  }

  if (state.sample) {
    const banner = el("div", "banner");
    banner.appendChild(el("h3", undefined, "You're looking at sample data"));
    banner.appendChild(el("p", undefined, "Everything here is made up. Things to try:"));
    const list = el("ol");
    for (const line of sampleTips(talkWorks)) list.appendChild(el("li", undefined, line));
    banner.appendChild(list);
    const leave = el("button", "btn small", "Clear sample data and start my own");
    leave.onclick = leaveSampleData;
    banner.appendChild(leave);
    slot.appendChild(banner);
    return;
  }

  if (!state.settings.hideGettingStarted) {
    const steps = [
      { done: state.meds.length > 0, label: "Add a medication", action: openAddMed },
      { done: state.notes.length > 0, label: "Write a note to yourself", action: openAddNote },
      {
        done: state.providers.length > 0,
        label: "Save a clinician or pharmacy",
        action: () => show("care"),
      },
      {
        done: state.settings.triedGround,
        label: "Try Ground me once, while you're calm",
        action: () => openGround(),
      },
    ];
    if (steps.every((s) => s.done)) return;
    const card = el("div", "banner");
    card.appendChild(el("h3", undefined, "Getting set up"));
    card.appendChild(el("p", undefined, "A few minutes now makes the hard moments easier later."));
    const list = el("ul", "checklist");
    for (const step of steps) {
      const item = el("li", step.done ? "done" : undefined);
      const box = el("span", "box");
      if (step.done) box.innerHTML = CHECK_ICON;
      item.append(box, el("span", undefined, step.label));
      list.appendChild(item);
    }
    card.appendChild(list);
    const row = el("div", "row");
    const next = steps.find((s) => !s.done && s.action);
    if (next?.action) {
      const go = el("button", "btn small primary", next.label);
      go.onclick = next.action;
      row.appendChild(go);
    }
    const hide = el("button", "btn small ghost", "Hide this");
    hide.onclick = () => {
      state.settings.hideGettingStarted = true;
      save();
    };
    row.appendChild(hide);
    card.appendChild(row);
    slot.appendChild(card);
  }
}

export function renderToday(): void {
  renderGreeting();
  renderNotices();
  renderDue();
  renderCheckin();
  renderMeds();
  renderStreak();
  renderTasks();
  renderTaskProgress();
  renderNotes();
}

export function initToday(): void {
  $("#addMedBtn").onclick = openAddMed;
  $("#addTaskBtn").onclick = openAddTask;
  $("#addNoteBtn").onclick = openAddNote;
  $("#skipCheckin").onclick = () => {
    checkinSkipped = true;
    renderCheckin();
  };
  for (const button of $$("#scale button")) {
    button.onclick = () => {
      const value = Number(button.dataset.v);
      state.checkins.push({ t: Date.now(), v: value });
      if (state.checkins.length > 200) state.checkins.shift();
      checkinSkipped = false;
      save();
      if (value >= 5) Signals.add("checkin", "You said you're losing it", 55);
      else if (value === 4) Signals.add("checkin", "You said you're doing badly", 34);
      else if (value === 3) Signals.add("checkin", "You said you're on edge", 16);
      else Signals.clear();
      if (value >= 4) openGround();
    };
  }
  subscribe(renderToday);
  renderToday();
  void viewerSample().then((sample) => {
    talkWorks = sample !== null;
    if (talkWorks) renderToday();
  });
}
