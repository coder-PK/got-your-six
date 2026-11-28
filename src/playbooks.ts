import { $, el } from "./dom.js";
import { walkSteps } from "./ground.js";
import { show } from "./nav.js";
import { save, state, uid } from "./store.js";
import { todayKey } from "./time.js";
import { toast } from "./toast.js";

export interface Playbook {
  id: string;
  title: string;
  why: string;
  steps: string[];
}

export const PLAYBOOKS: Playbook[] = [
  {
    id: "store",
    title: "Getting through the store",
    why: "Crowds, blind corners and no clear exit are the hard part, not the shopping. Build the trip so you keep sightlines and a way out.",
    steps: [
      "Write the list before you leave. Six items or fewer.",
      "Pick the hour, not the day: right at open or the last hour before close.",
      "Park facing out, near the door you'll come back to.",
      "Walk the perimeter first. It's less crowded and you can see the whole floor.",
      "If the aisle is blocked, skip the item. You can come back or order it.",
      "Self-checkout if the line at the register is more than two deep.",
      "Sit in the car for two minutes before you drive. Breathe out longer than you breathe in.",
    ],
  },
  {
    id: "appt",
    title: "A medical or therapy appointment",
    why: "Most of the dread is the unknowns — parking, waiting rooms, saying the wrong thing. Settle those in advance and the visit is just a visit.",
    steps: [
      "Write the three things you need to say. Three, not ten.",
      "Check where you park and how long the walk is. Add fifteen minutes.",
      "Ask at the desk if you can wait outside or in the hall and be texted or waved in.",
      "Bring your med list with doses, on paper.",
      "Take the seat with your back to the wall. You're allowed to ask to move.",
      "Before you leave the room, ask: what's the next step and who does it?",
      "Put the next appointment in your phone before you're out of the building.",
    ],
  },
  {
    id: "phone",
    title: "Making the phone call",
    why: "Phone calls stall because there's no script and no exit. Write four lines and you've removed both problems.",
    steps: [
      "Write the first sentence word for word. Read it off the paper.",
      "Write your name, date of birth, and any account or file number where you can see them.",
      "Write the one question you need answered.",
      "Set a timer for twelve minutes. When it goes off, you can hang up and call back.",
      "Dial. Standing up helps.",
      "Get the name of whoever you spoke to and write it down.",
      "Cross it off the list out loud.",
    ],
  },
  {
    id: "sleep",
    title: "Winding down for sleep",
    why: "Sleep gets worse when the bed becomes the place you fight. Take the pressure off it and keep the night predictable.",
    steps: [
      "Same shutdown time every night, even on a bad night.",
      "Last screen off thirty minutes before. Radio, paper, or nothing.",
      "Set the room how you need it: locks checked once, light where you want it, door where you want it.",
      "Bathroom, meds, water by the bed — same order, every time.",
      "In bed, breathe out longer than you breathe in for ten rounds.",
      "If you're still awake after twenty minutes, get up and sit somewhere else until you're heavy. Don't lie there fighting it.",
      "If a nightmare wakes you: lights on, feet on the floor, cold water, say the date out loud. Then come back.",
    ],
  },
  {
    id: "leave",
    title: "Getting out the door",
    why: "On the days it's hardest, the goal isn't the errand. It's the door. Everything after that is a bonus.",
    steps: [
      "Feet on the floor. That's step one and it counts.",
      "Water first. Then meds.",
      "Clothes and shoes on, even if you're not going anywhere yet.",
      "Keys, wallet, phone into your pocket.",
      "Stand outside for sixty seconds. Nothing else required.",
      "If you're going, go now while you're already out there.",
      "If you're not, you still got dressed and outside. Log it and move on.",
    ],
  },
  {
    id: "crowd",
    title: "Somewhere loud and packed",
    why: "Parties, ball games, graduations, fireworks. You don't have to skip them — you have to control your exit and your dose.",
    steps: [
      "Drive yourself, or know exactly how you're leaving.",
      "Tell one person you trust: 'I might step out. It's not about you.'",
      "Pick your spot on arrival: back to a wall, exit in sight.",
      "Earplugs in your pocket. Foam ones are fine and nobody notices.",
      "Set a time you're leaving before you go in. Leave at that time even if it's going well.",
      "Step outside every forty minutes whether you need it or not.",
      "Fireworks: know the date in advance, plan where you'll be, and tell your people.",
    ],
  },
];

/** One expandable playbook: its steps, plus Send to today, Walk me through it and any `extraButtons`. */
export function playbookCard(
  playbook: Playbook,
  extraButtons: HTMLElement[] = [],
): HTMLDetailsElement {
  const details = el("details", "pb");
  const summary = el("summary");
  const count = playbook.steps.length;
  summary.append(
    el("span", "t", playbook.title),
    el("span", "c", `${count} ${count === 1 ? "step" : "steps"}`),
  );
  details.appendChild(summary);

  const inner = el("div", "inner");
  if (playbook.why) inner.appendChild(el("div", "why", playbook.why));
  const list = el("ol");
  for (const step of playbook.steps) {
    const item = el("li");
    item.appendChild(el("b", undefined, step));
    list.appendChild(item);
  }
  inner.appendChild(list);

  const row = el("div", "row");
  const send = el("button", "btn small primary", "Send steps to today");
  send.onclick = () => {
    // Stay on Plan, so sending steps never feels like being moved somewhere else.
    const seeToday = { label: "See Today", run: () => show("today") };
    const already = state.tasks.find(
      (task) => task.steps && !task.done && task.title === playbook.title,
    );
    if (already) {
      toast(`“${playbook.title}” is already on today's list.`, { action: seeToday });
      return;
    }
    // One item that keeps its steps in order, rather than a separate task per step.
    state.tasks.push({
      id: uid(),
      title: playbook.title,
      note: "",
      done: false,
      day: todayKey(),
      steps: playbook.steps.map((text) => ({ text, done: false })),
    });
    save();
    toast(
      `Added “${playbook.title}” (${count} ${count === 1 ? "step" : "steps"}) to today's list.`,
      {
        action: seeToday,
      },
    );
  };
  const walk = el("button", "btn small", "Walk me through it");
  walk.onclick = () => walkSteps(playbook.title, playbook.steps);
  row.append(send, walk, ...extraButtons);
  inner.appendChild(row);
  details.appendChild(inner);
  return details;
}

export function renderPlaybooks(): void {
  const wrap = $("#playbooks");
  wrap.innerHTML = "";
  for (const playbook of PLAYBOOKS) wrap.appendChild(playbookCard(playbook));
}
