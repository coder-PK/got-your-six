/**
 * "Look back on your week", drawn as a garden. Seven days are seven plants, with something growing
 * for each thing that was done; tapping one says what. Four weeks are four hills, with the newest in
 * front; tapping one opens that week's plants. Below are the totals, whose pictures are the key to
 * the garden, the good things someone wrote down, and the notes from that week's calls.
 * A day or week with nothing is only grass, never marked as missed.
 */
import { el } from "./dom.js";
import { openSheet } from "./overlay.js";
import { state } from "./store.js";
import { dayFromKey, todayKey } from "./time.js";
import type { AppState, GoodThing } from "./types.js";
import { removeWithUndo } from "./undo.js";
import {
  callNotes,
  dayName,
  goodThings,
  grownText,
  monthGoodThings,
  monthWeeks,
  totalsOf,
  type CallNote,
  type ThingKind,
  type WeekDay,
  type WeekTotal,
} from "./week.js";

/** A plant stops growing here, so a very busy day still fits. Tapping it lists everything. */
const MOST_BLOOMS = 6;
/** Space between one bloom and the next down the stem, so they never overlap. */
const BLOOM_GAP = 16;
/** Where a day's blooms stand on a hill: across from the day's middle, and up from the ground. */
const HILL_SPOTS = [
  [0, 32],
  [-14, 24],
  [14, 26],
  [-8, 46],
  [9, 45],
  [0, 59],
] as const;
const HILL_WIDTH = 336;
/** How far down the ground is at a hill's ends, and where it curves towards between them. */
const HILL_HIGH_END = 68;
const HILL_LOW_END = 86;
const HILL_CURVE = 52;

/** What grows for each kind of thing, drawn around 0,0 and about 18 wide (a sunflower is 23). */
const BLOOMS: Record<ThingKind, string> = {
  // A sunflower: twelve pointed petals round a wide, dark middle.
  good: `${Array.from({ length: 12 }, (_, i) => `<path d="M-2.6-5Q-2.8-9 0-11.6Q2.8-9 2.6-5Z" transform="rotate(${i * 30})"/>`).join("")}<circle class="bloom-heart" r="5.4"/>`,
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

const bloomsOf = ({ things }: WeekDay): ThingKind[] =>
  things.flatMap(({ kind, count }) => Array<ThingKind>(count).fill(kind)).slice(0, MOST_BLOOMS);

// The drawings hold no one's words, only the shapes above, so building them as text is safe.

function plantSvg(entry: WeekDay, index: number): string {
  const kinds = bloomsOf(entry);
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

/** One week as a hill, with each day's blooms standing where that day falls across it. */
function hillSvg(days: WeekDay[], week: number): string {
  const slot = HILL_WIDTH / days.length;
  // Every other hill leans the other way, so they roll instead of stacking like shelves.
  const [left, right] = week % 2 ? [HILL_LOW_END, HILL_HIGH_END] : [HILL_HIGH_END, HILL_LOW_END];
  const groundAt = (x: number) => {
    const t = x / HILL_WIDTH;
    return (1 - t) ** 2 * left + 2 * t * (1 - t) * HILL_CURVE + t ** 2 * right;
  };
  const plants = days.map((entry, day) => {
    const middle = slot * (day + 0.5);
    const ground = groundAt(middle) + 3;
    const grass = `<path class="grass" d="M${middle - 5} ${ground}q0-6-4-9M${middle} ${ground}q1-7 0-11M${middle + 5} ${ground}q0-6 4-9"/>`;
    const blooms = bloomsOf(entry).map((kind, i) => {
      const [across, up] = HILL_SPOTS[i]!;
      const x = middle + across;
      const y = ground - up;
      return `<path class="stem" d="M${middle + across / 3} ${ground}Q${x} ${ground - 8} ${x} ${y}"/><g transform="translate(${x} ${y}) scale(0.8)"><g class="bloom kind-${kind}" style="--day:${week * 4 + day};--i:${i}">${BLOOMS[kind]}</g></g>`;
    });
    // The tallest is drawn first, so its stem passes behind the others.
    return `<g data-day="${day}">${grass}${blooms.reverse().join("")}</g>`;
  });
  // The ground runs on down behind the next hill, so there's no gap between them.
  return `<path class="hill-ground" d="M0 ${left}Q${HILL_WIDTH / 2} ${HILL_CURVE} ${HILL_WIDTH} ${right}V240H0Z"/>${plants.join("")}`;
}

export function bloomIcon(kind: ThingKind): HTMLElement {
  const icon = el("span", `bloom-icon kind-${kind}`);
  icon.innerHTML = `<svg viewBox="-12 -12 24 24" aria-hidden="true">${BLOOMS[kind]}</svg>`;
  return icon;
}

/** What each bloom stands for, for the tour. */
export function bloomKey(): HTMLElement {
  const meanings: [ThingKind, string][] = [
    ["good", "One good thing"],
    ["task", "A task done"],
    ["dose", "A dose taken"],
    ["grounded", "A Ground me"],
    ["call", "A call"],
  ];
  const key = el("ul", "bloom-key");
  for (const [kind, meaning] of meanings) {
    const item = el("li");
    item.append(bloomIcon(kind), el("span", undefined, meaning));
    key.appendChild(item);
  }
  return key;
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

/** Seven plants and what the chosen day held, starting on `startOn` if it has something to say. */
function garden(days: WeekDay[], now: Date, startOn?: number): HTMLElement {
  const plot = el("div", "garden-plot");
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
  // Otherwise start on the latest day that does.
  const latest = days.map((entry) => entry.things.length > 0).lastIndexOf(true);
  choose(startOn !== undefined && days[startOn]?.things.length ? startOn : Math.max(0, latest));
  plot.append(scene, card);
  return plot;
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

/** The good things someone wrote, to read again. `onRemove` is left out for an example garden. */
function goodCards(
  good: GoodThing[],
  now: Date,
  onRemove?: (thing: GoodThing) => void,
): HTMLElement {
  const list = el("ul", "good-cards");
  for (const thing of good) {
    const item = el("li");
    const words = el("div");
    words.append(
      el("p", undefined, thing.text),
      el("small", undefined, dayName(todayKey(new Date(thing.t)), now)),
    );
    item.append(bloomIcon("good"), words);
    if (onRemove) {
      const remove = el("button", "xbtn", "×");
      remove.setAttribute("aria-label", `Remove: ${thing.text.slice(0, 60)}`);
      remove.onclick = () => onRemove(thing);
      item.appendChild(remove);
    }
    list.appendChild(item);
  }
  return list;
}

/** "Nov 27 – Dec 3" */
function weekRange(days: WeekDay[]): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).formatRange(
    dayFromKey(days[0]!.day),
    dayFromKey(days.at(-1)!.day),
  );
}

/** `onPick` gets the week, and the day too if it was a plant that was tapped. */
function meadow(weeks: WeekDay[][], onPick: (week: number, day?: number) => void): HTMLElement {
  const scene = el("div", "meadow");
  weeks.forEach((days, week) => {
    const isNewest = week === weeks.length - 1;
    const name = isNewest ? "Last 7 days" : weekRange(days);
    const hill = el("button", "hill");
    hill.style.setProperty("--far", String(weeks.length - 1 - week));
    hill.setAttribute("aria-label", `${name}: ${grownText(days) || "a quiet week"}. See this week`);
    hill.innerHTML = `<svg viewBox="0 0 ${HILL_WIDTH} 112" aria-hidden="true">${hillSvg(days, week)}</svg>`;
    hill.appendChild(el("span", "hill-name", name));
    hill.onclick = (event) => {
      const plant = (event.target as Element).closest("[data-day]");
      onPick(week, plant ? Number(plant.getAttribute("data-day")) : undefined);
    };
    scene.appendChild(hill);
  });
  return scene;
}

/** Opens the person's own garden, or an `example` one that says it isn't theirs. */
export function openWeek(example?: AppState): void {
  const from = example ?? state;
  const now = new Date();
  let weeks = monthWeeks(now, from);
  const newest = weeks.length - 1;
  openSheet((sheet) => {
    const title = el("h2", "", "Your last 7 days");
    sheet.appendChild(title);
    if (!grownText(weeks.flat())) {
      sheet.appendChild(
        el(
          "p",
          "empty",
          "Nothing here yet. Tick something off, write down one good thing or try Ground me, and it will start to grow.",
        ),
      );
      return;
    }
    const view = el("div", "week-view");
    /** Draws what's showing again, after something in it was removed or put back. */
    let redraw = () => {};
    const start = (heading: string) => {
      title.textContent = heading;
      view.innerHTML = "";
      sheet.scrollTop = 0;
    };
    const remove = (thing: GoodThing) =>
      removeWithUndo(state.good, thing, "Removed.", () => {
        if (!view.isConnected) return; // they've closed the garden since
        weeks = monthWeeks(now, from);
        const scrolled = sheet.scrollTop;
        redraw();
        sheet.scrollTop = scrolled;
      });
    const addGoodThings = (good: GoodThing[]) => {
      if (!good.length) return;
      view.append(
        el("h3", "week-heading", "Good things"),
        goodCards(good, now, example ? undefined : remove),
      );
    };

    const showWeek = (week: number, day?: number) => {
      redraw = () => showWeek(week, day);
      start(week === newest ? "Your last 7 days" : weekRange(weeks[week]!));
      const days = weeks[week]!;
      const totals = totalsOf(days);
      const intro = totals.length
        ? "Everything you did grew something. Tap a day to see what."
        : "A quiet week. Those are fine too.";
      view.append(el("p", "sub week-intro", intro), garden(days, now, day));
      if (totals.length) view.append(el("h3", "week-heading", "What you did"), totalTiles(totals));
      addGoodThings(goodThings(now, newest - week, from));
      const notes = callNotes(now, newest - week, from);
      if (notes.length)
        view.append(el("h3", "week-heading", "What you were told on calls"), noteBubbles(notes));
    };

    /** A week visited from its hill, with a way back to the rest. */
    const visitWeek = (week: number, day?: number) => {
      showWeek(week, day);
      redraw = () => visitWeek(week, day);
      const back = el("button", "btn small week-back", "Back to all 4 weeks");
      back.onclick = () => {
        showMonth();
        view.querySelectorAll<HTMLElement>(".hill")[week]?.focus({ preventScroll: true });
      };
      view.prepend(back);
      back.focus({ preventScroll: true });
    };

    const showMonth = () => {
      redraw = showMonth;
      start("Your last 4 weeks");
      const grown = grownText(weeks.flat());
      const count = el("p", "grown");
      if (grown) count.append("You grew ", el("b", undefined, grown), ".");
      const plot = el("div", "meadow-plot");
      plot.append(
        count,
        el("p", "sub week-intro", "Each hill is a week. Tap one to visit its garden."),
        meadow(weeks, visitWeek),
      );
      view.appendChild(plot);
      const totals = totalsOf(weeks.flat());
      if (totals.length) view.append(el("h3", "week-heading", "What you did"), totalTiles(totals));
      addGoodThings(monthGoodThings(now, from));
    };

    const switcher = el("div", "week-switch");
    const choices = [
      { name: "7 days", show: () => showWeek(newest) },
      { name: "4 weeks", show: showMonth },
    ].map(({ name, show }) => {
      const choice = el("button", undefined, name);
      choice.onclick = () => {
        choices.forEach((other) => other.setAttribute("aria-pressed", String(other === choice)));
        show();
      };
      return choice;
    });
    switcher.append(...choices);
    sheet.appendChild(switcher);
    if (example)
      sheet.appendChild(
        el("p", "sub week-example", "An example garden. Yours starts with the first thing you do."),
      );
    sheet.append(view, el("p", "foot", "This only counts what you did, never what you didn't."));
    choices[0]!.click();
  });
}
