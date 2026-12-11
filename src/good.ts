/**
 * "One good thing" on Today: somewhere to write down a good moment, however small. Each one grows a
 * sunflower in the garden (src/weekView.ts), so the garden holds more than chores.
 * It never asks twice or mentions a day without one, and the words are never sent to Talk.
 */
import { $, el } from "./dom.js";
import { MAX_GOOD, MAX_GOOD_LENGTH } from "./normalize.js";
import { save, state, subscribe } from "./store.js";
import { todayKey } from "./time.js";
import { toast } from "./toast.js";
import type { GoodThing } from "./types.js";
import { removeWithUndo } from "./undo.js";
import { bloomIcon, openWeek } from "./weekView.js";

/** The one just planted, so only that one opens its petals when the list is drawn. */
let justPlanted: GoodThing | null = null;

function renderGood(): void {
  const list = $("#goodList");
  list.innerHTML = "";
  const today = state.good.filter(({ t }) => todayKey(new Date(t)) === todayKey());
  for (const thing of today) {
    const item = el("div", "item good-item");
    const icon = bloomIcon("good");
    icon.classList.toggle("opening", thing === justPlanted);
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", `Remove: ${thing.text.slice(0, 60)}`);
    remove.onclick = () => removeWithUndo(state.good, thing, "Removed.");
    item.append(icon, el("div", "body", thing.text), remove);
    list.appendChild(item);
  }
  justPlanted = null;
  $("#goodBox").setAttribute(
    "placeholder",
    today.length ? "Another one, if you like" : "e.g. The coffee was good",
  );
}

function plant(): void {
  const box = $<HTMLInputElement>("#goodBox");
  const text = box.value.trim();
  box.classList.toggle("invalid", !text);
  $("#goodError").classList.toggle("hide", Boolean(text));
  if (!text) {
    box.focus();
    return;
  }
  justPlanted = { t: Date.now(), text };
  state.good.push(justPlanted);
  if (state.good.length > MAX_GOOD) state.good.shift();
  box.value = "";
  // Puts a phone's keyboard away, which would cover the message and the new sunflower.
  box.blur();
  save();
  toast("Planted a sunflower.", {
    tone: "calm",
    action: { label: "See it", run: () => openWeek() },
  });
}

export function initGood(): void {
  const box = $<HTMLInputElement>("#goodBox");
  box.maxLength = MAX_GOOD_LENGTH;
  box.oninput = () => {
    box.classList.remove("invalid");
    $("#goodError").classList.add("hide");
  };
  $("#goodForm").onsubmit = (event) => {
    event.preventDefault();
    plant();
  };
  subscribe(renderGood);
  renderGood();
}
