import { desktopApp } from "./desktop.js";
import { el } from "./dom.js";
import {
  doseProblem,
  MAX_DOSE_LENGTH,
  MAX_NAME_LENGTH,
  medNameProblem,
  recognizeMedicine,
  timesProblem,
} from "./medCheck.js";
import { closeSheet, openSheet } from "./overlay.js";
import { save, state, uid } from "./store.js";
import { todayKey } from "./time.js";
import { toast } from "./toast.js";
import type { Medication } from "./types.js";

const tidy = (text: string) => text.trim().replace(/\s+/g, " ");

/** The form for a new medication, or for changing `existing` (its details are filled in). */
export function openMedForm(existing?: Medication): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", existing ? "Edit medication" : "Add a medication"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        existing
          ? "Change its name, dose or times. Doses you've already ticked off stay ticked."
          : "Use the name on the label. Times are when you want the nudge.",
      ),
    );
    const section = el("section");
    const name = el("input", "field");
    name.placeholder = "Name (e.g. Prazosin)";
    name.maxLength = MAX_NAME_LENGTH;
    name.value = existing?.name ?? "";
    name.setAttribute("aria-label", "Medication name");
    const dose = el("input", "field");
    dose.placeholder = "Dose (e.g. 2 mg or 1 tablet) — optional";
    dose.maxLength = MAX_DOSE_LENGTH;
    dose.value = existing?.dose ?? "";
    dose.style.marginTop = "8px";
    dose.setAttribute("aria-label", "Dose");
    section.append(name, dose);

    section.appendChild(el("h3", undefined, "Times of day")).style.marginTop = "14px";
    const timesWrap = el("div");
    section.appendChild(timesWrap);
    const addTimeRow = (value: string) => {
      const row = el("div", "row");
      row.style.marginTop = "8px";
      const input = el("input", "field");
      input.type = "time";
      input.value = value;
      input.style.flex = "1";
      input.setAttribute("aria-label", "Time of day");
      const remove = el("button", "btn small ghost", "Remove");
      remove.onclick = () => row.remove();
      row.append(input, remove);
      timesWrap.appendChild(row);
    };
    for (const time of existing?.times ?? ["08:00"]) addTimeRow(time);
    const more = el("button", "btn small ghost", "Add another time");
    more.style.marginTop = "8px";
    more.onclick = () => addTimeRow("20:00");
    section.appendChild(more);
    sheet.appendChild(section);

    // A warning (unknown name) can be overridden with "Save anyway"; an error can't.
    const warning = el("div", "form-warning hide");
    warning.setAttribute("role", "status");
    const error = el("div", "form-error hide");
    error.setAttribute("role", "alert");
    sheet.append(warning, error);
    const saveLabel = existing ? "Save changes" : "Save medication";
    const saveButton = el("button", "btn primary wide", saveLabel);
    saveButton.style.marginTop = "20px";
    let keptAnyway = "";
    const clearWarning = () => {
      keptAnyway = "";
      warning.classList.add("hide");
      saveButton.textContent = saveLabel;
    };
    name.oninput = () => {
      name.classList.remove("invalid");
      clearWarning();
    };
    dose.oninput = () => dose.classList.remove("invalid");

    const showWarning = (typed: string, suggestion?: string) => {
      warning.innerHTML = "";
      warning.appendChild(
        el(
          "p",
          undefined,
          `“${typed}” doesn't match any medicine we know. Check the spelling on the label.`,
        ),
      );
      if (suggestion) {
        const use = el("button", "btn small", `Use ${suggestion}`);
        use.onclick = () => {
          name.value = suggestion;
          clearWarning();
          name.focus();
        };
        warning.appendChild(use);
      }
      warning.appendChild(el("p", "foot", "If the name is right, press Save anyway."));
      warning.classList.remove("hide");
      keptAnyway = typed;
      saveButton.textContent = "Save anyway";
    };

    saveButton.onclick = () => {
      const typedName = tidy(name.value);
      const typedDose = tidy(dose.value);
      const times = [
        ...new Set(
          Array.from(timesWrap.querySelectorAll("input"))
            .map((input) => input.value)
            .filter(Boolean),
        ),
      ].sort();
      const nameIssue = medNameProblem(typedName, state.meds, existing?.id);
      const doseIssue = doseProblem(typedDose);
      const problem = nameIssue || doseIssue || timesProblem(times);
      name.classList.toggle("invalid", Boolean(nameIssue));
      dose.classList.toggle("invalid", Boolean(doseIssue && !nameIssue));
      if (problem) {
        warning.classList.add("hide");
        error.textContent = problem;
        error.classList.remove("hide");
        return;
      }
      error.classList.add("hide");

      // Only a new or changed name is checked against the list, and only until they keep it anyway.
      const nameChanged =
        !existing || tidy(existing.name).toLowerCase() !== typedName.toLowerCase();
      if (nameChanged && keptAnyway !== typedName) {
        const { known, suggestion } = recognizeMedicine(typedName);
        if (!known) {
          showWarning(typedName, suggestion);
          return;
        }
      }

      const current = existing && state.meds.find((med) => med.id === existing.id);
      if (current) {
        current.name = typedName;
        current.dose = typedDose;
        current.times = times;
      } else {
        state.meds.push({ id: uid(), name: typedName, dose: typedDose, times, log: {} });
      }
      save();
      closeSheet();
      toast(current ? `${typedName} updated.` : `${typedName} added.`);
    };
    sheet.appendChild(saveButton);
    sheet.appendChild(
      el(
        "p",
        "foot",
        desktopApp()
          ? "Reminders show up on Today and as notifications, even with the window closed, while the app is running by the clock."
          : "Reminders show up here and as notifications while the app is open. For alerts when it's closed, use “Add to my phone's calendar” under your medications.",
      ),
    );
    setTimeout(() => name.focus(), 80);
  });
}

export function openAddTask(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Add to today"));
    sheet.appendChild(
      el("p", "sub", "Small enough that you'd actually start it in the next five minutes."),
    );
    const section = el("section");
    const title = el("input", "field");
    title.placeholder = "What is it?";
    title.setAttribute("aria-label", "Task");
    const note = el("input", "field");
    note.placeholder = "Note — optional";
    note.style.marginTop = "8px";
    note.setAttribute("aria-label", "Note");
    section.append(title, note);
    sheet.appendChild(section);
    const add = el("button", "btn primary wide", "Add it");
    add.style.marginTop = "18px";
    add.onclick = () => {
      if (!title.value.trim()) {
        title.classList.add("invalid");
        title.focus();
        return;
      }
      state.tasks.push({
        id: uid(),
        title: title.value.trim(),
        note: note.value.trim(),
        done: false,
        day: todayKey(),
      });
      save();
      closeSheet();
      toast("Added to today.");
    };
    sheet.appendChild(add);
    setTimeout(() => title.focus(), 80);
  });
}

/** Write a new note, or change the note at `editIndex` (its words are filled in). */
export function openAddNote(editIndex?: number): void {
  const original = editIndex === undefined ? undefined : state.notes[editIndex];
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", original === undefined ? "A note to yourself" : "Edit note"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "This shows up on the grounding screen. Write it the way you'd want to hear it at 3am.",
      ),
    );
    const text = el("textarea", "field");
    text.rows = 4;
    text.placeholder = "e.g. This always passes. Give it twenty minutes.";
    text.style.marginTop = "12px";
    text.setAttribute("aria-label", "Note to yourself");
    text.value = original ?? "";
    sheet.appendChild(text);
    const saveButton = el("button", "btn primary wide", "Save note");
    saveButton.style.marginTop = "14px";
    saveButton.onclick = () => {
      const value = text.value.trim();
      if (!value) {
        text.classList.add("invalid");
        text.focus();
        return;
      }
      // Edit in place, unless the list changed underneath: then look the note up by its words.
      const index =
        original === undefined
          ? -1
          : state.notes[editIndex ?? -1] === original
            ? (editIndex ?? -1)
            : state.notes.indexOf(original);
      if (index >= 0) state.notes[index] = value;
      else state.notes.push(value);
      save();
      closeSheet();
      toast(original === undefined ? "Note saved." : "Note updated.");
    };
    sheet.appendChild(saveButton);
    setTimeout(() => text.focus(), 80);
  });
}
