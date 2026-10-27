import { celebrate, prefersReducedMotion } from "./celebrate.js";
import { $, el } from "./dom.js";
import { MAX_ROUTINE_STEPS } from "./normalize.js";
import { closeSheet, openSheet } from "./overlay.js";
import { playbookCard } from "./playbooks.js";
import { save, state, subscribe, uid } from "./store.js";
import { toast } from "./toast.js";
import type { Routine } from "./types.js";
import { removeWithUndo } from "./undo.js";

/** Routines the person has expanded, so a redraw doesn't fold them shut. */
const openRoutineIds = new Set<string>();
/** A routine that was just made, to open, highlight and scroll to on the next redraw. */
let justMadeId: string | null = null;

/** The form for a new routine, or for changing `existing`. */
export function openRoutineForm(existing?: Routine): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", existing ? "Edit routine" : "Make your own routine"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "Small steps, in the order you'd do them. Make the first one easy enough to start right now.",
      ),
    );

    const section = el("section");
    const name = el("input", "field");
    name.placeholder = "Name (e.g. Getting the kids to school)";
    name.maxLength = 80;
    name.value = existing?.title ?? "";
    name.setAttribute("aria-label", "Routine name");
    section.appendChild(name);

    section.appendChild(el("h3", undefined, "Steps")).style.marginTop = "16px";
    const stepsWrap = el("div");
    section.appendChild(stepsWrap);
    const addStep = el("button", "btn small ghost", "Add a step");
    addStep.style.marginTop = "8px";
    section.appendChild(addStep);

    const stepInputs = () => Array.from(stepsWrap.querySelectorAll("input"));
    const renumber = () => {
      stepInputs().forEach((input, index) => {
        const row = input.parentElement;
        const number = row?.querySelector(".step-num");
        if (number) number.textContent = `${index + 1}.`;
        input.placeholder = index === 0 ? "First, something small" : `Step ${index + 1}`;
        input.setAttribute("aria-label", `Step ${index + 1}`);
        row?.querySelector("button")?.setAttribute("aria-label", `Remove step ${index + 1}`);
      });
      addStep.disabled = stepInputs().length >= MAX_ROUTINE_STEPS;
    };
    const addStepRow = (value: string, after?: HTMLElement): HTMLInputElement => {
      const row = el("div", "step-row");
      const input = el("input", "field");
      input.value = value;
      input.maxLength = 200;
      // Enter moves on to the next step, adding one if this is the last.
      input.onkeydown = (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        const inputs = stepInputs();
        const next = inputs[inputs.indexOf(input) + 1];
        if (next) next.focus();
        else if (inputs.length < MAX_ROUTINE_STEPS) addStepRow("", row).focus();
      };
      const remove = el("button", "btn small ghost", "Remove");
      remove.onclick = () => {
        // Keep at least one box to type in.
        if (stepInputs().length === 1) input.value = "";
        else row.remove();
        renumber();
      };
      row.append(el("span", "step-num"), input, remove);
      if (after) after.after(row);
      else stepsWrap.appendChild(row);
      renumber();
      return input;
    };
    const startingSteps = existing?.steps ?? ["", "", ""];
    for (const step of startingSteps) addStepRow(step);
    addStep.onclick = () => addStepRow("").focus();

    section.appendChild(el("h3", undefined, "Why it helps — optional")).style.marginTop = "16px";
    const why = el("textarea", "field");
    why.rows = 2;
    why.maxLength = 300;
    why.placeholder = "A line for future you, e.g. Mornings go better when I don't have to think.";
    why.value = existing?.why ?? "";
    why.setAttribute("aria-label", "Why it helps");
    section.appendChild(why);
    sheet.appendChild(section);

    const error = el("div", "form-error hide");
    sheet.appendChild(error);
    const saveButton = el("button", "btn primary wide", existing ? "Save changes" : "Save routine");
    saveButton.style.marginTop = "20px";
    saveButton.onclick = () => {
      const title = name.value.trim();
      const steps = stepInputs()
        .map((input) => input.value.trim())
        .filter(Boolean);
      name.classList.toggle("invalid", !title);
      stepInputs()[0]?.classList.toggle("invalid", Boolean(title) && steps.length === 0);
      const problem = !title
        ? "Give the routine a name."
        : steps.length === 0
          ? "Add at least one step."
          : "";
      if (problem) {
        error.textContent = problem;
        error.classList.remove("hide");
        (title ? stepInputs()[0] : name)?.focus();
        return;
      }

      if (existing) {
        existing.title = title;
        existing.steps = steps;
        existing.why = why.value.trim();
        save();
        closeSheet();
        toast("Routine updated.");
        return;
      }
      const from = saveButton.getBoundingClientRect();
      const routine: Routine = { id: uid(), title, why: why.value.trim(), steps };
      state.routines.push(routine);
      justMadeId = routine.id;
      save();
      closeSheet();
      celebrate("Your routine is ready. Walk through it whenever you need it.", "small", from);
    };
    sheet.appendChild(saveButton);
    setTimeout(() => (existing ? stepInputs()[0] : name)?.focus(), 80);
  });
}

function routineCard(routine: Routine): HTMLDetailsElement {
  const edit = el("button", "btn small ghost", "Edit");
  edit.onclick = () => openRoutineForm(routine);
  const remove = el("button", "btn small ghost danger", "Delete");
  remove.onclick = () => removeWithUndo(state.routines, routine, `Deleted “${routine.title}”.`);
  const card = playbookCard(routine, [edit, remove]);
  card.open = openRoutineIds.has(routine.id);
  card.addEventListener("toggle", () => {
    if (card.open) openRoutineIds.add(routine.id);
    else openRoutineIds.delete(routine.id);
  });
  return card;
}

export function renderRoutines(): void {
  const wrap = $("#routines");
  wrap.innerHTML = "";
  wrap.appendChild(el("h3", "plan-heading", "Your routines"));

  if (!state.routines.length) {
    const empty = el("div", "routine-empty");
    empty.appendChild(
      el(
        "p",
        "sub",
        "Something hard that isn't on the list below? Write your own steps once, while you're steady, and walk through them when you're not.",
      ),
    );
    const make = el("button", "btn primary", "Make your own routine");
    make.onclick = () => openRoutineForm();
    empty.appendChild(make);
    wrap.appendChild(empty);
    return;
  }

  let justMade: HTMLDetailsElement | null = null;
  for (const routine of state.routines) {
    if (routine.id === justMadeId) openRoutineIds.add(routine.id);
    const card = routineCard(routine);
    if (routine.id === justMadeId) {
      card.classList.add("just-made");
      justMade = card;
    }
    wrap.appendChild(card);
  }
  justMadeId = null;
  justMade?.scrollIntoView({
    block: "nearest",
    behavior: prefersReducedMotion() ? "auto" : "smooth",
  });

  const another = el("button", "btn small ghost", "Make another routine");
  another.style.marginTop = "10px";
  another.onclick = () => openRoutineForm();
  wrap.appendChild(another);
}

export function initRoutines(): void {
  subscribe(renderRoutines);
  renderRoutines();
}
