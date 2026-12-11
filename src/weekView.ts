/**
 * "Your last 7 days", drawn as a small garden: one plant a day, with something growing on it for
 * each thing that was done. Tapping a day says what they were. Below it are the week's totals, whose
 * pictures are the key to the garden, and the notes from its calls, which are easy to forget.
 * A day with nothing is only grass, never marked as missed.
 */
import { el } from "./dom.js";
import { openSheet } from "./overlay.js";
import { dayFromKey, todayKey } from "./time.js";
import {
  callNotes,
  dayName,
  weekDays,
  weekTotals,
  type CallNote,
  type ThingKind,
  type WeekDay,
  type WeekTotal,
} from "./week.js";

/** A plant stops growing here, so a very busy day still fits. Tapping it lists everything. */
const MOST_BLOOMS = 6;
/** Space between one bloom and the next down the stem, so they never overlap. */
const BLOOM_GAP = 16;

/** What grows for each kind of thing, drawn around 0,0 and about 18 wide. */
const BLOOMS: Record<ThingKind, string> = {
  // A flower with five petals.
  task: `${[0, 72, 144, 216, 288]
    .map((turn) => `<circle cy="-5" r="4.3" transform="rotate(${turn})"/>`)
    .join("")}<circle class="bloom-heart" r="3"/>`,
  // A pair of leaves.
  dose: '<path d="M0 5C-9 4-11-3-10-8C-4-8 0-3 0 5Z"/><path d="M0 5C9 4 11-3 10-8C4-8 0-3 0 5Z"/>',
  // A tulip.
  grounded: '<path d="M-7-7L-3.5-3L0-9L3.5-3L7-7C8.5 2 5 7 0 7C-5 7-8.5 2-7-7Z"/>',
  // A round, many-dotted flower head.
  call: '<circle r="8"/><g class="bloom-heart"><circle cx="-3" cy="-3" r="1.3"/><circle cx="3" cy="-3" r="1.3"/><circle r="1.3"/><circle cx="-3" cy="3" r="1.3"/><circle cx="3" cy="3" r="1.3"/></g>',
};

/** The drawings hold no one's words, only the shapes above, so building them as text is safe. */
function plantSvg({ things }: WeekDay, index: number): string {
  const kinds = things
    .flatMap(({ kind, count }) => Array<ThingKind>(count).fill(kind))
    .slice(0, MOST_BLOOMS);
  const grass =
    '<path class="grass" d="M15 152Q15 145 11 141M19 152Q20 144 19 139M29 152Q29 145 33 140"/>';
  if (!kinds.length) return grass;
  const lean = index % 2 ? 2 : -2;
  const top = 108 - BLOOM_GAP * (kinds.length - 1);
  const blooms = kinds.map((kind, i) => {
    // The first one tops the stem; the rest grow from alternate sides below it.
    const x = i === 0 ? 24 + lean : 24 + (i % 2 ? -13 : 13);
    const y = top + i * BLOOM_GAP;
    const branch = i === 0 ? "" : `<path class="stem" d="M24 ${y + 10}Q${x} ${y + 9} ${x} ${y}"/>`;
    return `${branch}<g transform="translate(${x} ${y})"><g class="bloom kind-${kind}" style="--i:${i}">${BLOOMS[kind]}</g></g>`;
  });
  return `${grass}<g class="sway"><path class="stem" d="M24 153Q${24 - lean} ${(152 + top) / 2} ${24 + lean} ${top}"/>${blooms.join("")}</g>`;
}

function bloomIcon(kind: ThingKind): HTMLElement {
  const icon = el("span", `bloom-icon kind-${kind}`);
  icon.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true">${BLOOMS[kind]}</svg>`;
  return icon;
}

/** What the chosen day held, said in words beside the same pictures. */
function drawDay(card: HTMLElement, { day, things }: WeekDay, now: Date): void {
  card.innerHTML = "";
  card.appendChild(el("b", undefined, dayName(day, now)));
  if (!things.length) {
    card.appendChild(el("p", undefined, "A quiet day. Those are fine too."));
    return;
  }
  const list = el("ul");
  for (const { kind, text } of things) {
    const item = el("li");
    item.append(bloomIcon(kind), el("span", undefined, text));
    list.appendChild(item);
  }
  card.appendChild(list);
}

function garden(days: WeekDay[], now: Date): HTMLElement[] {
  const scene = el("div", "garden");
  const card = el("div", "garden-day");
  card.setAttribute("aria-live", "polite");
  const plants: HTMLButtonElement[] = [];
  const choose = (index: number) => {
    plants.forEach((plant, i) => plant.setAttribute("aria-pressed", String(i === index)));
    drawDay(card, days[index]!, now);
  };
  days.forEach((entry, index) => {
    const isToday = entry.day === todayKey(now);
    const plant = el("button", "plant");
    plant.style.setProperty("--day", String(index));
    plant.setAttribute("aria-label", `${dayName(entry.day, now)}: see what you did`);
    plant.innerHTML = `<svg viewBox="0 0 48 152" aria-hidden="true">${plantSvg(entry, index)}</svg>`;
    const short = dayFromKey(entry.day).toLocaleDateString(undefined, { weekday: "short" });
    plant.appendChild(el("span", "plant-day", isToday ? "Today" : short));
    plant.onclick = () => choose(index);
    plants.push(plant);
    scene.appendChild(plant);
  });
  // Start on the latest day that has something to say.
  choose(Math.max(0, days.map((entry) => entry.things.length > 0).lastIndexOf(true)));
  return [scene, card];
}

function totalTiles(totals: WeekTotal[]): HTMLElement {
  const tiles = el("ul", "week-tiles");
  for (const { kind, count, label } of totals) {
    const tile = el("li", `kind-${kind}`);
    const words = el("div");
    words.append(el("b", undefined, String(count)), el("span", undefined, label));
    tile.append(bloomIcon(kind), words);
    tiles.appendChild(tile);
  }
  return tiles;
}

function noteBubbles(notes: CallNote[]): HTMLElement {
  const list = el("ul", "week-notes");
  for (const { said, by } of notes) {
    const item = el("li");
    item.append(el("p", undefined, said), el("small", undefined, by));
    list.appendChild(item);
  }
  return list;
}

export function openWeek(): void {
  const now = new Date();
  const totals = weekTotals(now);
  const notes = callNotes(now);
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Your last 7 days"));
    if (!totals.length) {
      sheet.appendChild(
        el(
          "p",
          "empty",
          "Nothing here yet. Tick something off or try Ground me, and it will start to grow.",
        ),
      );
      return;
    }
    sheet.append(
      el("p", "sub week-intro", "Everything you did grew something. Tap a day to see what."),
      ...garden(weekDays(now), now),
      el("h3", "week-heading", "What you did"),
      totalTiles(totals),
    );
    if (notes.length)
      sheet.append(el("h3", "week-heading", "What you were told on calls"), noteBubbles(notes));
    sheet.appendChild(el("p", "foot", "This only counts what you did, never what you didn't."));
  });
}
