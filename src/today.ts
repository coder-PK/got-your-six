import { askToConfirm } from "./askToConfirm.js";
import { calmTally, calmTallyText } from "./calm.js";
import { openMedCall } from "./care.js";
import { celebrate, MESSAGES, pickMessage } from "./celebrate.js";
import { $, $$, CHECK_ICON, el } from "./dom.js";
import { openAddNote, openAddTask, openMedForm } from "./forms.js";
import { initGood } from "./good.js";
import { openGround, walkSteps } from "./ground.js";
import { installCard } from "./install.js";
import { allDosesTaken, doseOccurrence, doseTiming, isDoseTaken, medStreak } from "./medStatus.js";
import { show } from "./nav.js";
import { leaveSampleData, loadSampleData } from "./onboarding.js";
import { openSheet } from "./overlay.js";
import { downloadMedicationCalendar } from "./reminders.js";
import { Signals } from "./signals.js";
import { save, state, storageWorks, subscribe } from "./store.js";
import { finishedToday, taskHistory, taskProgress, todaysTasks } from "./taskStatus.js";
import { dayFromKey, fmtTime, toMins, todayKey } from "./time.js";
import { toast } from "./toast.js";
import type { Medication, RoutineStep, Task } from "./types.js";
import { removeWithUndo } from "./undo.js";
import { viewerSample } from "./viewerClaude.js";
import { desktopApp } from "./desktop.js";
import { grownText, monthWeeks } from "./week.js";
import { openWeek } from "./weekView.js";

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

/** Log or un-log a dose under `day`: the day it belongs to, which around midnight isn't always today. */
function setDoseTaken(med: Medication, time: string, taken: boolean, day: string): void {
  const times = (med.log[day] ?? []).filter((t) => t !== time);
  if (taken) times.push(time);
  med.log[day] = times;
}

function toggleMed(med: Medication, time: string, from: DOMRect): void {
  const { day } = doseOccurrence(time);
  if (isDoseTaken(med, time)) {
    setDoseTaken(med, time, false, day);
    save();
    return;
  }
  setDoseTaken(med, time, true, day);
  saveWithPop(`med:${med.id}:${time}`);

  if (allDosesTaken(state.meds, day)) {
    const streak = medStreak(state.meds);
    const which = day === todayKey() ? "today" : "for last night";
    const message =
      streak >= 2
        ? `Every dose ${which}, taken. That's ${streak} days in a row.`
        : `Every dose ${which}, taken.`;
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
          setDoseTaken(med, time, false, day);
          save();
        },
      },
    });
  }
}

function toggleTask(task: Task, from: DOMRect): void {
  if (task.done) {
    setDone(task, false);
    save();
    return;
  }
  setDone(task, true);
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
    const taken = isDoseTaken(med, time);
    const key = `med:${med.id}:${time}`;
    const item = el("div", `item${taken ? " done" : ""}${key === justChecked ? " just-done" : ""}`);
    const check = checkButton(
      taken,
      `${taken ? "Mark not taken" : "Mark taken"}: ${med.name} at ${fmtTime(time)}`,
      key,
      (from) => toggleMed(med, time, from),
    );
    const body = el("div", "body");
    // Tapping the name opens the medication for editing, as tapping a note does.
    const name = el("button", "t med-edit", med.name + (med.dose ? ` · ${med.dose}` : ""));
    name.setAttribute("aria-label", `Edit ${med.name}`);
    name.title = "Change the name, dose or times";
    name.onclick = () => openMedForm(med);
    body.appendChild(name);
    const due = !taken && doseOccurrence(time).minutesLate >= 0;
    const chip = el("span", `time-chip${due ? " due" : ""}`, fmtTime(time) + (due ? " · due" : ""));
    const ask = el("button", "askbtn", "Ask");
    ask.title = "Get ready to call someone about this medication";
    ask.setAttribute("aria-label", `Call someone about ${med.name}`);
    ask.onclick = () => openMedCall(med);
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", `Remove ${med.name}`);
    remove.onclick = async () => {
      const yes = await askToConfirm({
        title: `Remove ${med.name}?`,
        detail:
          "It comes off your list and this app stops reminding you. Its history of taken doses goes too. If you added it to your phone's calendar, delete its alerts there as well, or they'll keep going off.",
        confirmLabel: "Remove",
      });
      if (!yes) return;
      state.meds = state.meds.filter((m) => m.id !== med.id);
      save();
      toast(`${med.name} removed.`);
    };
    item.append(check, body, chip, ask, remove);
    list.appendChild(item);
  }

  actions.appendChild(
    el("div", "foot med-hint", "Tap a medication's name to change its dose or times."),
  );
  const calendar = el("button", "btn small wide", "Add reminders to my phone's calendar");
  calendar.style.marginTop = "12px";
  calendar.onclick = downloadMedicationCalendar;
  actions.appendChild(calendar);
  actions.appendChild(
    el(
      "div",
      "foot",
      "A calendar alert still goes off when this app is closed. Open the file that downloads to add them. If you later remove a medication or change its times here, delete the old alert in your calendar too.",
    ),
  );
}

/** Routines on Today the person has opened, so a redraw keeps them open. */
const openRoutines = new Set<string>();
/** How long a finished task stays on the list, so its tick and celebration can be seen. */
const LINGER_MS = 2200;
/** Tasks just finished, still on the list for a moment before moving under Done today. */
const lingering = new Set<string>();
let showDoneToday = false;

/** Finish or reopen a task, remembering when it was finished for the history. */
function setDone(task: Task, done: boolean): void {
  task.done = done;
  if (!done) {
    delete task.doneAt;
    lingering.delete(task.id);
    return;
  }
  task.doneAt = Date.now();
  lingering.add(task.id);
  setTimeout(() => {
    lingering.delete(task.id);
    renderTasks();
  }, LINGER_MS);
}

/** Mark a routine's step done; the routine is done once every step is. */
function markStep(task: Task, steps: RoutineStep[], index: number): void {
  const step = steps[index];
  if (!step || step.done) return;
  step.done = true;
  if (steps.every((s) => s.done)) setDone(task, true);
}

/** Take back a step ticked by mistake; the routine is open again. */
function unmarkStep(task: Task, steps: RoutineStep[], index: number): void {
  const step = steps[index];
  if (!step?.done) return;
  step.done = false;
  if (task.done) setDone(task, false);
}

function finishRoutine(task: Task, from?: DOMRect): void {
  celebrate(`You finished “${task.title}”.`, "big", from);
}

/**
 * A routine sent from Plan: one line with its progress and next step, which opens to show
 * every step in order. Only the next step can be ticked, and only the last ticked one
 * unticked, so it stays step by step.
 */
function routineItem(task: Task, steps: RoutineStep[]): HTMLElement {
  const doneCount = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);
  const lastDoneIndex = (nextIndex === -1 ? steps.length : nextIndex) - 1;
  const isOpen = openRoutines.has(task.id);
  const item = el(
    "div",
    `item routine${task.done ? " done" : ""}${justChecked?.startsWith(`step:${task.id}:`) ? " just-done" : ""}`,
  );

  // Not a button: it ticks itself once every step is done.
  const box = el("span", `check routine-box${task.done ? " complete" : ""}`);
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = CHECK_ICON;

  const body = el("div", "body");
  const toggle = el("button", "routine-toggle");
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.append(
    el("span", "t", task.title),
    el(
      "span",
      "m",
      task.done
        ? `All ${steps.length} steps done`
        : `${doneCount} of ${steps.length} steps · Next: ${steps[nextIndex]?.text ?? ""}`,
    ),
  );
  toggle.onclick = () => {
    if (isOpen) openRoutines.delete(task.id);
    else openRoutines.add(task.id);
    renderTasks();
  };
  body.appendChild(toggle);

  if (isOpen) {
    const list = el("ol", "routine-steps");
    steps.forEach((step, index) => {
      const row = el("li", step.done ? "step-done" : index === nextIndex ? "next" : "later");
      if (index === nextIndex) {
        row.appendChild(
          checkButton(false, `Done: ${step.text}`, `step:${task.id}:${index}`, (from) => {
            markStep(task, steps, index);
            saveWithPop(`step:${task.id}:${index}`);
            if (task.done) finishRoutine(task, from);
            else celebrate(`Step ${index + 1} of ${steps.length} done.`, "small", from);
          }),
        );
      } else if (index === lastDoneIndex) {
        row.appendChild(
          checkButton(true, `Not done: ${step.text}`, `step:${task.id}:${index}`, () => {
            unmarkStep(task, steps, index);
            save();
          }),
        );
      } else {
        const mark = el("span", `check step-mark${step.done ? " complete" : ""}`);
        mark.setAttribute("aria-hidden", "true");
        mark.innerHTML = CHECK_ICON;
        row.appendChild(mark);
      }
      row.appendChild(el("span", "step-text", step.text));
      list.appendChild(row);
    });
    body.appendChild(list);

    if (!task.done) {
      const walk = el("button", "btn small", "Walk me through it");
      walk.onclick = () =>
        walkSteps(
          task.title,
          steps.map((s) => s.text),
          {
            startAt: nextIndex,
            onStepDone: (index) => {
              markStep(task, steps, index);
              save();
            },
            onFinish: (from) => finishRoutine(task, from),
          },
        );
      body.appendChild(walk);
    }
  }

  const remove = el("button", "xbtn", "×");
  remove.setAttribute("aria-label", `Remove ${task.title}`);
  remove.onclick = () => removeWithUndo(state.tasks, task, `Removed “${task.title}”.`);
  item.append(box, body, remove);
  return item;
}

function taskItem(task: Task): HTMLElement {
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
  return item;
}

function finishedTime(task: Task): string {
  return task.doneAt === undefined
    ? ""
    : new Date(task.doneAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** "Done today (3)": what was finished today, folded away, where a mistake can be unticked. */
function doneTodaySection(finished: Task[]): HTMLElement {
  const wrap = el("div", "done-today");
  const toggle = el("button", "done-toggle", `Done today (${finished.length})`);
  toggle.setAttribute("aria-expanded", String(showDoneToday));
  toggle.onclick = () => {
    showDoneToday = !showDoneToday;
    renderTasks();
  };
  wrap.appendChild(toggle);
  if (!showDoneToday) return wrap;

  for (const task of finished) {
    const item = el("div", "item done");
    const check = checkButton(true, `Mark not done: ${task.title}`, `task:${task.id}`, () => {
      // A routine comes back with its last step open again.
      if (task.steps) unmarkStep(task, task.steps, task.steps.length - 1);
      else setDone(task, false);
      save();
    });
    const body = el("div", "body");
    body.appendChild(el("div", "t", task.title));
    const time = finishedTime(task);
    if (time) body.appendChild(el("div", "m", `Finished at ${time}`));
    item.append(check, body);
    wrap.appendChild(item);
  }
  wrap.appendChild(historyButton());
  return wrap;
}

function historyButton(): HTMLButtonElement {
  const button = el("button", "btn small ghost", "See history");
  button.style.marginTop = "8px";
  button.onclick = openTaskHistory;
  return button;
}

function dayLabel(day: string): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (day === todayKey(today)) return "Today";
  if (day === todayKey(yesterday)) return "Yesterday";
  return dayFromKey(day).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function stepsNote(task: Task): string {
  if (!task.steps) return "";
  const done = task.steps.filter((s) => s.done).length;
  return task.done ? ` · ${task.steps.length} steps` : ` · ${done} of ${task.steps.length} steps`;
}

/** The last two weeks: what was finished and when, and what was left unfinished. */
function openTaskHistory(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Task history"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "The last 14 days on this device: what you finished, and what was left unfinished.",
      ),
    );
    const days = taskHistory(state.tasks);
    if (!days.length) {
      sheet.appendChild(el("p", "empty", "Nothing logged yet."));
      return;
    }
    for (const day of days) {
      const section = el("section");
      section.appendChild(el("h3", undefined, dayLabel(day.day)));
      if (day.finished.length) {
        section.appendChild(el("div", "history-label", "Finished"));
        const list = el("ul", "history-list");
        for (const task of day.finished) {
          const time = finishedTime(task);
          list.appendChild(
            el("li", undefined, `${task.title}${stepsNote(task)}${time ? ` · ${time}` : ""}`),
          );
        }
        section.appendChild(list);
      }
      if (day.unfinished.length) {
        section.appendChild(el("div", "history-label", "Not finished"));
        const list = el("ul", "history-list unfinished");
        for (const task of day.unfinished) {
          list.appendChild(el("li", undefined, `${task.title}${stepsNote(task)}`));
        }
        section.appendChild(list);
      }
      sheet.appendChild(section);
    }
  });
}

function renderTasks(): void {
  const list = $("#taskList");
  list.innerHTML = "";
  const today = todayKey();
  // Finished tasks leave the list once their moment is over; they're kept under Done today.
  const shown = todaysTasks(state.tasks, today).filter(
    (task) => !task.done || lingering.has(task.id),
  );
  const finished = finishedToday(state.tasks, today).filter((task) => !lingering.has(task.id));

  if (!shown.length) {
    list.appendChild(
      el(
        "div",
        "empty",
        finished.length
          ? "Everything on today's list is done."
          : "Nothing on the list. If there's one thing you've been putting off, put it here and the Plan tab will cut it into pieces.",
      ),
    );
  }
  for (const task of shown) {
    list.appendChild(task.steps ? routineItem(task, task.steps) : taskItem(task));
  }
  if (finished.length) list.appendChild(doneTodaySection(finished));
  else if (taskHistory(state.tasks).length) list.appendChild(historyButton());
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
  state.notes.forEach((note, index) => {
    const item = el("div", "item");
    const body = el("div", "body");
    // Tapping a note opens it for editing.
    const quote = el("button", "t note-edit", note);
    quote.setAttribute("aria-label", `Edit note: ${note.slice(0, 60)}`);
    quote.onclick = () => openAddNote(index);
    body.appendChild(quote);
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", "Remove note");
    remove.onclick = () => removeWithUndo(state.notes, note, "Note removed.");
    item.append(body, remove);
    list.appendChild(item);
  });
}

function renderDue(): void {
  const slot = $("#dueSlot");
  slot.innerHTML = "";
  const due = state.meds.flatMap((med) =>
    med.times
      .filter((t) => doseOccurrence(t).minutesLate >= 0 && !isDoseTaken(med, t))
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
    const lastNight = doseOccurrence(time).day !== todayKey();
    body.appendChild(
      el("div", "m", `Scheduled for ${fmtTime(time)}${lastNight ? " last night" : ""}`),
    );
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

  const install = installCard();
  if (install) slot.appendChild(install);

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
      { done: state.meds.length > 0, label: "Add a medication", action: () => openMedForm() },
      {
        done: state.notes.length > 0,
        label: "Write a note to yourself",
        action: () => openAddNote(),
      },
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
    // The welcome screen only appears once, so sample data is offered here too.
    const sample = el("button", "link-btn", "Look around with sample data first");
    sample.onclick = () => void loadSampleData();
    card.appendChild(sample);
    slot.appendChild(card);
  }
}

/**
 * "Last 7 days: grounded yourself 3 times · 1 call" under the date, and the button to look back on
 * the week. Each is hidden until there's something to show.
 */
function renderCalmTally(): void {
  const line = $("#calmTally");
  const text = calmTallyText(calmTally());
  line.textContent = text;
  line.classList.toggle("hide", !text);
  $("#weekBtn").classList.toggle("hide", !grownText(monthWeeks().flat()));
}

export function renderToday(): void {
  renderGreeting();
  renderCalmTally();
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
  $("#addMedBtn").onclick = () => openMedForm();
  $("#addTaskBtn").onclick = openAddTask;
  $("#addNoteBtn").onclick = () => openAddNote();
  $("#weekBtn").onclick = () => openWeek();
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
  initGood();
  subscribe(renderToday);
  renderToday();
  void viewerSample().then((sample) => {
    // In the Windows app Talk walks people through setting it up, so it's always worth suggesting.
    talkWorks = sample !== null || desktopApp() !== null;
    if (talkWorks) renderToday();
  });
}
