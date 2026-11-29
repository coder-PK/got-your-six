import { el } from "./dom.js";
import { closeSheet, openSheet } from "./overlay.js";
import { save, state, uid } from "./store.js";
import { todayKey } from "./time.js";
import { toast } from "./toast.js";

export function openAddMed(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Add a medication"));
    sheet.appendChild(
      el("p", "sub", "Name it however you'll recognize it. Times are when you want the nudge."),
    );
    const section = el("section");
    const name = el("input", "field");
    name.placeholder = "Name (e.g. Prazosin)";
    name.setAttribute("aria-label", "Medication name");
    const dose = el("input", "field");
    dose.placeholder = "Dose (e.g. 2 mg) — optional";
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
    addTimeRow("08:00");
    const more = el("button", "btn small ghost", "Add another time");
    more.style.marginTop = "8px";
    more.onclick = () => addTimeRow("20:00");
    section.appendChild(more);
    sheet.appendChild(section);

    const error = el("div", "form-error hide");
    sheet.appendChild(error);
    const saveButton = el("button", "btn primary wide", "Save medication");
    saveButton.style.marginTop = "20px";
    saveButton.onclick = () => {
      const times = Array.from(timesWrap.querySelectorAll("input"))
        .map((input) => input.value)
        .filter(Boolean);
      const problem = !name.value.trim()
        ? "Give the medication a name."
        : times.length === 0
          ? "Pick at least one time of day."
          : "";
      if (problem) {
        name.classList.toggle("invalid", !name.value.trim());
        error.textContent = problem;
        error.classList.remove("hide");
        return;
      }
      state.meds.push({
        id: uid(),
        name: name.value.trim(),
        dose: dose.value.trim(),
        times: [...new Set(times)].sort(),
        log: {},
      });
      save();
      closeSheet();
      toast(`${name.value.trim()} added.`);
    };
    sheet.appendChild(saveButton);
    sheet.appendChild(
      el(
        "p",
        "foot",
        "Reminders show up here and as notifications while the app is open. For alerts when it's closed, use “Add to my phone's calendar” under your medications.",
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
