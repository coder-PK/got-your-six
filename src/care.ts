import { PROVIDER_ROLES } from "../shared/protocol.js";
import { askToConfirm } from "./askToConfirm.js";
import { celebrate, MESSAGES, pickMessage } from "./celebrate.js";
import { checkContact, type ContactInput } from "./contactCheck.js";
import { $, el, esc } from "./dom.js";
import { canDial, dialMode, openCrisis, openPhoneOnly, telDigits } from "./help.js";
import { closeSheet, openSheet, syncScrollLock } from "./overlay.js";
import { save, state, subscribe, uid } from "./store.js";
import { fmtTime, todayKey } from "./time.js";
import { toast } from "./toast.js";
import type { Medication, Provider, ProviderRole } from "./types.js";

/**
 * Getting to a clinician fast. The value isn't the phone number: it's that the opening
 * sentence is written for you and the details a clinician always asks for are already on
 * screen when they pick up.
 */

/** What's logged when a call didn't connect, in place of a note about what was said. */
export const COULD_NOT_GET_THROUGH = "Couldn't get through";

export interface CallReason {
  id: string;
  label: string;
  hint: string;
  roles: ProviderRole[];
  open: string;
  ask: string;
  meds: boolean;
  have: string[];
  tip: string;
  showCrisis?: boolean;
}

export const CALL_REASONS: CallReason[] = [
  {
    id: "refill",
    label: "I need a refill",
    hint: "Running low or already out",
    roles: ["Pharmacy", "Prescriber", "Primary care"],
    open: "Hi — I'd like to request a refill on a prescription.",
    ask: "Can you refill it, and when will it be ready or in the mail?",
    meds: true,
    have: [
      "The prescription number from the label, if you have the bottle",
      "The medication name, strength and form",
      "Whether you're picking it up or having it mailed",
    ],
    tip: "If you're already out, say that in the first sentence. It changes how they handle it.",
  },
  {
    id: "outnow",
    label: "I'm out and I take it daily",
    hint: "Gap in a daily medication",
    roles: ["Prescriber", "Pharmacy", "Nurse line", "Primary care"],
    open: "Hi — I've run out of a medication I take every day and I need help today, not in a week.",
    ask: "Can I get an emergency supply or a bridge prescription while the refill goes through?",
    meds: true,
    have: [
      "Which medication and when your last dose was",
      "A pharmacy you can get to today",
      "Your prescriber's name",
    ],
    tip: 'Missing doses of some psychiatric medications is not something to ride out. Say the words "I\'ve run out" early.',
  },
  {
    id: "side",
    label: "Side effects or it isn't working",
    hint: "Something changed",
    roles: ["Prescriber", "Nurse line", "Primary care"],
    open: "Hi — I'm having a problem with one of my medications and I need to talk to someone about it.",
    ask: "What should I do between now and my next appointment?",
    meds: true,
    have: [
      "What you noticed and when it started",
      "Whether anything changed recently — dose, timing, a new medication",
      "Whether you've missed any doses",
    ],
    tip: "Don't stop a psychiatric medication on your own while you wait for the call back. Ask them first.",
  },
  {
    id: "dose",
    label: "A question about a dose",
    hint: "Timing, missed dose, interactions",
    roles: ["Pharmacy", "Prescriber", "Nurse line"],
    open: "Hi — I have a question about how to take one of my medications.",
    ask: "What exactly should I do today?",
    meds: true,
    have: [
      "The exact question, written down before you dial",
      "Everything you're taking, including over-the-counter and supplements",
    ],
    tip: "A pharmacist can usually answer this faster than a prescriber, and you don't need an appointment.",
  },
  {
    id: "sooner",
    label: "I need to be seen sooner",
    hint: "Move the appointment up",
    roles: ["Scheduling", "Primary care", "Prescriber"],
    open: "Hi — I have an appointment scheduled, but things have gotten worse and I need to be seen sooner.",
    ask: "Is there a cancellation list, a same-day slot, or a telehealth visit available?",
    meds: false,
    have: [
      "The date of the appointment you already have",
      "What's changed since it was booked",
      "Days and times you could actually make",
    ],
    tip: "Ask to be put on the cancellation list even if nothing is open today. It costs one sentence.",
  },
  {
    id: "worse",
    label: "Things are getting worse",
    hint: "Mental health, not an emergency",
    roles: ["Prescriber", "Therapist", "Nurse line"],
    open: "Hi — I'm a patient in mental health. Things have gotten worse over the last few days and I need to talk to someone.",
    ask: "Can I speak to someone today, or get an earlier appointment?",
    meds: true,
    have: [
      "Roughly when it started getting worse",
      "Sleep — how much, and how many nights",
      "Anything that changed: medication, a date, an anniversary, a loss",
    ],
    tip: "If it's worse than that right now, don't work through a phone tree. Call or text 988.",
    showCrisis: true,
  },
  {
    id: "records",
    label: "Test results or paperwork",
    hint: "Results, letters, referrals",
    roles: ["Primary care", "Scheduling", "Other"],
    open: "Hi — I'm calling to follow up on something in my record.",
    ask: "Who do I need to talk to, and what's the timeline?",
    meds: false,
    have: [
      "What you're chasing and roughly when it was ordered or sent",
      "Any reference or claim number you were given",
    ],
    tip: "Get the name of whoever you speak to. It saves an hour next time.",
  },
  {
    id: "other",
    label: "Something else",
    hint: "Write your own",
    roles: [...PROVIDER_ROLES],
    open: "Hi — I'm a patient, and I need help with something.",
    ask: "",
    meds: false,
    have: ["The one thing you need answered"],
    tip: "",
  },
];

const MYVA411: Provider = {
  id: "va411",
  name: "1-800-MyVA411",
  role: "Other",
  phone: "1-800-698-2411",
  ext: "",
  note: "National VA line",
};

function telHref(provider: Pick<Provider, "phone" | "ext">): string {
  let number = telDigits(provider.phone);
  if (provider.ext) number += ",," + provider.ext.replace(/[^0-9]/g, ""); // pause, pause, extension
  return `tel:${number}`;
}

/* ---------- the Care tab ---------- */

function renderReasonTiles(): void {
  const wrap = $("#reasonTiles");
  wrap.innerHTML = "";
  for (const reason of CALL_REASONS) {
    const tile = el("button", "tile");
    tile.append(el("b", undefined, reason.label), el("small", undefined, reason.hint));
    tile.onclick = () => openCall(reason.id);
    wrap.appendChild(tile);
  }
}

function renderProviders(): void {
  const wrap = $("#provList");
  wrap.innerHTML = "";
  if (!state.providers.length) {
    wrap.appendChild(
      el(
        "div",
        "empty",
        "Nobody saved yet. Add your prescriber, your clinic and your pharmacy while things are calm — then reaching them is one tap instead of a search.",
      ),
    );
    return;
  }
  for (const provider of state.providers) {
    const row = el("div", "prov");
    const body = el("div", "body");
    const title = el("div", "t", provider.name);
    title.appendChild(el("span", "role-chip", provider.role));
    body.appendChild(title);
    body.appendChild(
      el(
        "div",
        "m",
        provider.phone +
          (provider.ext ? ` ext. ${provider.ext}` : "") +
          (provider.note ? ` · ${provider.note}` : ""),
      ),
    );
    const call = el("a", "callnow", "Call");
    call.href = telHref(provider);
    call.setAttribute("aria-label", `Call ${provider.name}`);
    call.onclick = (event) => {
      const mode = dialMode();
      if (mode === "dial") return;
      event.preventDefault();
      // Inside claude.ai on a phone, show the number to copy; on a computer, a practice call.
      if (mode === "copy") {
        openPhoneOnly({
          kind: "call",
          number: provider.phone,
          extension: provider.ext,
          who: provider.name,
        });
      } else startPracticeCall(provider);
    };
    const remove = el("button", "xbtn", "×");
    remove.setAttribute("aria-label", `Remove ${provider.name}`);
    remove.onclick = async () => {
      const yes = await askToConfirm({
        title: `Remove ${provider.name}?`,
        detail: "They come off your care team. Your past calls to them stay in Recent calls.",
        confirmLabel: "Remove",
      });
      if (!yes) return;
      state.providers = state.providers.filter((p) => p.id !== provider.id);
      save();
      toast(`${provider.name} removed from your care team.`);
    };
    row.append(body, call, remove);
    wrap.appendChild(row);
  }
}

function ladderRow(tag: "a" | "button", key: string, title: string, detail: string): HTMLElement {
  const row = document.createElement(tag);
  row.innerHTML = `<span class="k">${esc(key)}</span><span><b>${esc(title)}</b><small>${esc(detail)}</small></span>`;
  return row;
}

function renderLadder(): void {
  const wrap = $("#ladder");
  wrap.innerHTML = "";

  const emergency = ladderRow(
    "a",
    "911",
    "Someone could die",
    "Chest pain, trouble breathing, severe bleeding, an overdose, immediate danger",
  ) as HTMLAnchorElement;
  emergency.href = "tel:911";
  emergency.className = "urgent";
  emergency.onclick = (event) => {
    if (canDial()) return;
    event.preventDefault();
    openPhoneOnly({
      kind: "call",
      number: "911",
      who: "911",
      urgent: true,
      notes: [
        "A mobile phone can call 911 even without a phone plan. If someone could die, call first and stay on the line.",
        "Some areas also accept texts to 911, but calling is best.",
      ],
      offerCrisisLines: true,
    });
  };
  wrap.appendChild(emergency);

  const crisis = ladderRow(
    "button",
    "988",
    "Mental health crisis",
    "Call or text 988, 24/7. Veterans: press 1 after dialing, or text 838255.",
  );
  crisis.className = "crisis-row";
  crisis.onclick = openCrisis;
  wrap.appendChild(crisis);

  const nurse = state.providers.find((p) => p.role === "Nurse line");
  if (nurse) {
    const row = ladderRow(
      "a",
      "24/7",
      nurse.name,
      "Your nurse line — urgent but not an emergency, medication questions, whether to go in",
    ) as HTMLAnchorElement;
    row.href = telHref(nurse);
    row.onclick = (event) => {
      if (canDial()) return;
      event.preventDefault();
      openPhoneOnly({ kind: "call", number: nurse.phone, extension: nurse.ext, who: nurse.name });
    };
    wrap.appendChild(row);
  }

  if (state.settings.veteran) {
    const va = ladderRow(
      "a",
      "411",
      "1-800-MyVA411",
      "National VA line, 24/7. Routes you to your facility, an advice nurse, pharmacy, or mental health if you don't know who to call.",
    ) as HTMLAnchorElement;
    va.href = "tel:18006982411";
    va.onclick = (event) => {
      if (canDial()) return;
      event.preventDefault();
      openPhoneOnly({ kind: "call", number: MYVA411.phone, who: MYVA411.name });
    };
    wrap.appendChild(va);
  }

  const note = $("#ladderNote");
  note.textContent = "";
  note.append(
    "Pharmacy and nurse-line numbers are different at every clinic. Yours is on your prescription label or appointment letter, then save it above.",
  );
  if (state.settings.veteran) {
    note.append(" VA facilities: ");
    const link = el("a", undefined, "va.gov/find-locations");
    link.href = "https://www.va.gov/find-locations/";
    link.target = "_blank";
    link.rel = "noopener";
    note.append(link, ".");
  }
}

function renderCallLog(): void {
  const wrap = $("#callLog");
  wrap.innerHTML = "";
  if (!state.calllog.length) {
    wrap.appendChild(
      el(
        "div",
        "empty",
        "Nothing logged. After a call you can note who you spoke to and what they said — it saves repeating yourself next time.",
      ),
    );
    return;
  }
  for (const call of state.calllog.slice(-6).reverse()) {
    const item = el("div", "item");
    const body = el("div", "body");
    body.appendChild(el("div", "t", call.who));
    const bits: string[] = [];
    if (call.spokeTo) bits.push(`Spoke to ${call.spokeTo}`);
    if (call.outcome) bits.push(call.outcome);
    body.appendChild(
      el(
        "div",
        "m",
        new Date(call.t).toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
          (call.reason ? ` · ${call.reason}` : "") +
          (bits.length ? ` · ${bits.join(" · ")}` : ""),
      ),
    );
    item.appendChild(body);
    wrap.appendChild(item);
  }
}

/* ---------- add a provider ---------- */

export function openAddProvider(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Add to your care team"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "Your prescriber, your clinic's scheduling line, your pharmacy, your nurse line. The numbers are on your appointment letter or your prescription label.",
      ),
    );
    const section = el("section");
    const name = el("input", "field");
    name.placeholder = "Name (e.g. Dr. Reyes, or Main Street Pharmacy)";
    name.setAttribute("aria-label", "Name");
    const role = el("select", "field");
    role.style.marginTop = "8px";
    role.setAttribute("aria-label", "Role");
    for (const r of PROVIDER_ROLES) role.appendChild(new Option(r, r));
    const phone = el("input", "field");
    phone.type = "tel";
    phone.placeholder = "Phone";
    phone.style.marginTop = "8px";
    phone.setAttribute("aria-label", "Phone");
    const ext = el("input", "field");
    ext.placeholder = "Extension — optional, numbers only (e.g. 2)";
    ext.inputMode = "numeric";
    ext.style.marginTop = "8px";
    ext.setAttribute("aria-label", "Extension");
    const note = el("input", "field");
    note.placeholder = "Note — hours, what they handle — optional";
    note.style.marginTop = "8px";
    note.setAttribute("aria-label", "Note");
    section.append(name, role, phone, ext, note);
    sheet.appendChild(section);

    const error = el("div", "form-error hide");
    sheet.appendChild(error);
    const saveButton = el("button", "btn primary wide", "Save");
    saveButton.style.marginTop = "18px";
    const checked: Array<[keyof ContactInput, HTMLInputElement]> = [
      ["name", name],
      ["phone", phone],
      ["ext", ext],
    ];
    // Once a box is fixed, it stops being red.
    for (const [, input] of checked) {
      input.addEventListener("input", () => input.classList.remove("invalid"));
    }
    saveButton.onclick = () => {
      const problems = checkContact({ name: name.value, phone: phone.value, ext: ext.value });
      const wrong = checked.filter(([key]) => problems[key]);
      for (const [key, input] of checked) input.classList.toggle("invalid", Boolean(problems[key]));
      if (wrong.length) {
        error.textContent = wrong.map(([key]) => problems[key]).join(" ");
        error.classList.remove("hide");
        wrong[0]?.[1].focus();
        return;
      }
      state.providers.push({
        id: uid(),
        name: name.value.trim(),
        role: role.value as ProviderRole,
        phone: phone.value.trim(),
        ext: ext.value.trim(),
        note: note.value.trim(),
      });
      save();
      closeSheet();
      toast(`${name.value.trim()} saved to your care team.`);
    };
    sheet.appendChild(saveButton);
    sheet.appendChild(
      el(
        "p",
        "foot",
        "Stored in this browser only, same as everything else. Nothing is sent anywhere.",
      ),
    );
    setTimeout(() => name.focus(), 80);
  });
}

/* ---------- the call screen ---------- */

interface CallState {
  reason: CallReason;
  provider: Provider | null;
  med: Medication | null;
  ask: string;
  started: number;
  /** True after a practice call, so the log can say so. */
  practice: boolean;
}

let callState: CallState | null = null;
let holdTimer: ReturnType<typeof setInterval> | null = null;

const callBody = () => $("#cBody");

function stopHoldTimer(): void {
  if (holdTimer !== null) clearInterval(holdTimer);
  holdTimer = null;
}

export function openCall(reasonId: string, options: { med?: Medication } = {}): void {
  const reason =
    CALL_REASONS.find((r) => r.id === reasonId) ?? CALL_REASONS[CALL_REASONS.length - 1];
  if (!reason) return;
  callState = {
    reason,
    provider: null,
    med: options.med ?? null,
    ask: reason.ask,
    started: 0,
    practice: false,
  };
  $("#call").classList.add("open");
  syncScrollLock();
  drawWho();
}

/** Straight to a practice call with one contact, from the Call button beside them. */
function startPracticeCall(provider: Provider): void {
  const reason =
    CALL_REASONS.find((r) => r.id === "other") ?? CALL_REASONS[CALL_REASONS.length - 1];
  if (!reason) return;
  callState = { reason, provider, med: null, ask: reason.ask, started: 0, practice: false };
  $("#call").classList.add("open");
  syncScrollLock();
  $("#cBack").classList.remove("hide");
  drawPracticeCall();
}

function closeCall(): void {
  stopHoldTimer();
  $("#call").classList.remove("open");
  syncScrollLock();
}

/** Ask what about a specific medication, then open the call screen with it already chosen. */
export function openMedCall(med: Medication): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", med.name));
    sheet.appendChild(el("p", "sub", "What do you need to ask about it?"));
    const menu = el("div", "gmenu");
    menu.style.marginTop = "14px";
    for (const id of ["refill", "outnow", "side", "dose"]) {
      const reason = CALL_REASONS.find((r) => r.id === id);
      if (!reason) continue;
      const button = el("button");
      const text = el("span");
      text.append(el("b", undefined, reason.label), el("small", undefined, reason.hint));
      button.appendChild(text);
      button.onclick = () => {
        closeSheet();
        openCall(id, { med });
      };
      menu.appendChild(button);
    }
    sheet.appendChild(menu);
    sheet.appendChild(
      el(
        "p",
        "foot",
        "This app can't tell you what to do about a medication. It can get you to the person who can, with your details already on the screen.",
      ),
    );
  });
}

function drawWho(): void {
  if (!callState) return;
  stopHoldTimer();
  $("#cBack").classList.add("hide");
  const b = callBody();
  b.innerHTML = "";
  const { reason } = callState;
  b.appendChild(el("div", "gtitle", reason.label));
  b.appendChild(el("div", "sub", "Who are you calling?"));

  const menu = el("div", "gmenu");
  menu.style.marginTop = "16px";
  const choose = (provider: Provider, suggested: boolean) => {
    const button = el("button");
    const text = el("span");
    text.append(
      el("b", undefined, provider.name),
      el(
        "small",
        undefined,
        `${provider.role} · ${provider.phone}${provider.ext ? ` ext. ${provider.ext}` : ""}`,
      ),
    );
    button.appendChild(text);
    if (suggested) button.appendChild(el("span", "best", "Usually handles this"));
    button.onclick = () => {
      if (callState) callState.provider = provider;
      drawCall();
    };
    menu.appendChild(button);
  };
  const matches = state.providers
    .filter((p) => reason.roles.includes(p.role))
    .sort((a, b) => reason.roles.indexOf(a.role) - reason.roles.indexOf(b.role));
  const rest = state.providers.filter((p) => !reason.roles.includes(p.role));
  if (matches.length) {
    b.appendChild(
      el(
        "div",
        "sub",
        "Suggestions come from the kind of contact you saved, like pharmacy or prescriber.",
      ),
    ).style.marginTop = "6px";
  }
  matches.forEach((p) => choose(p, true));
  rest.forEach((p) => choose(p, false));

  if (state.settings.veteran) {
    const va = el("button");
    const text = el("span");
    text.append(
      el("b", undefined, "1-800-MyVA411"),
      el(
        "small",
        undefined,
        "24/7 · routes to your facility, advice nurse, pharmacy or mental health",
      ),
    );
    va.appendChild(text);
    va.onclick = () => {
      if (callState) callState.provider = MYVA411;
      drawCall();
    };
    menu.appendChild(va);
  }

  const add = el("button");
  const addText = el("span");
  addText.append(
    el("b", undefined, "Add a number"),
    el("small", undefined, "Save it once and it'll be here every time"),
  );
  add.appendChild(addText);
  add.onclick = openAddProvider;
  menu.appendChild(add);
  b.appendChild(menu);

  if (!state.providers.length) {
    b.appendChild(
      el(
        "p",
        "sub",
        "No one is saved yet. Add the number for your pharmacy or prescriber (it's on your prescription label) and this screen will remember it.",
      ),
    ).style.marginTop = "16px";
  }

  if (reason.showCrisis) {
    const warn = el("div", "crisis-card");
    warn.style.marginTop = "20px";
    warn.appendChild(el("h3", undefined, "If it's worse than that right now"));
    warn.appendChild(
      el(
        "p",
        undefined,
        "Don't sit in a phone tree. Call or text 988 — someone answers, any hour.",
      ),
    );
    const button = el("button", "btn wide", "Crisis lines");
    button.style.marginTop = "10px";
    button.style.background = "var(--alarm)";
    button.style.borderColor = "var(--alarm)";
    button.style.color = "#fff";
    button.style.fontWeight = "600";
    button.onclick = openCrisis;
    warn.appendChild(button);
    b.appendChild(warn);
  }
}

function drawCall(): void {
  if (!callState?.provider) return;
  const call = callState;
  const provider = call.provider as Provider;
  $("#cBack").classList.remove("hide");
  const b = callBody();
  b.innerHTML = "";
  const { reason } = call;

  b.appendChild(el("div", "gtitle", `Calling ${provider.name}`));
  b.appendChild(
    el("div", "sub", reason.label + (provider.ext ? ` · extension ${provider.ext}` : "")),
  );

  let openLine = reason.open;
  if (call.med)
    openLine = openLine.replace(/a prescription|one of my medications|a medication/, call.med.name);
  if (state.settings.name && reason.id !== "other") {
    openLine = openLine.replace("Hi —", `Hi, my name is ${state.settings.name} —`);
  }
  const script = el("div", "script");
  script.appendChild(el("div", "lbl", "Say this first — read it straight off the screen"));
  script.appendChild(el("div", "say", openLine));
  b.appendChild(script);

  const askPanel = el("div", "panel");
  askPanel.appendChild(el("h4", undefined, "What you need before you hang up"));
  const ask = el("textarea", "field");
  ask.rows = 2;
  ask.value = call.ask;
  ask.placeholder = "The one thing you need answered";
  ask.setAttribute("aria-label", "What you need before you hang up");
  ask.oninput = () => {
    call.ask = ask.value;
  };
  askPanel.appendChild(ask);
  b.appendChild(askPanel);

  const details = el("div", "panel");
  details.appendChild(el("h4", undefined, "They'll ask for these"));
  const row = (label: string, value: string, missing: boolean) => {
    const kv = el("div", "kv");
    kv.appendChild(el("span", undefined, label));
    kv.appendChild(el("b", missing ? "miss" : undefined, value));
    details.appendChild(kv);
  };
  const s = state.settings;
  row("Full name", s.name || "Not saved — add it in Setup", !s.name);
  row("Date of birth", s.dob || "Not saved — add it in Setup", !s.dob);
  row("Patient / file no.", s.patientId || "Not saved — add it in Setup", !s.patientId);
  if (reason.meds) {
    const medText = call.med
      ? `${call.med.name}${call.med.dose ? `, ${call.med.dose}` : ""} at ${call.med.times.map(fmtTime).join(", ")}`
      : state.meds.length
        ? state.meds.map((m) => m.name + (m.dose ? ` ${m.dose}` : "")).join("; ")
        : "Nothing saved in the app";
    row(call.med ? "Medication" : "Your medications", medText, !state.meds.length && !call.med);
  }
  b.appendChild(details);

  if (reason.have.length) {
    const have = el("div", "panel");
    have.appendChild(el("h4", undefined, "Have these in front of you"));
    const list = el("ul");
    list.style.cssText = "margin:0;padding-left:18px;font-size:14.5px;color:var(--ink-2)";
    for (const item of reason.have) {
      const li = el("li", undefined, item);
      li.style.marginBottom = "5px";
      list.appendChild(li);
    }
    have.appendChild(list);
    b.appendChild(have);
  }

  if (reason.tip) {
    const tip = el("div", "why", reason.tip);
    tip.style.cssText = "margin:0 0 14px;font-size:14px";
    b.appendChild(tip);
  }

  const hold = el("div", "hold");
  hold.append("On hold: ");
  const clock = el("span", "holdclock", "0:00");
  hold.appendChild(clock);
  hold.append(" · ");
  const clockButton = el("button", "btn small ghost", "Start the clock");
  clockButton.onclick = () => {
    if (holdTimer !== null) {
      stopHoldTimer();
      clockButton.textContent = "Start the clock";
      return;
    }
    call.started = Date.now();
    clockButton.textContent = "Stop";
    holdTimer = setInterval(() => {
      const seconds = Math.floor((Date.now() - call.started) / 1000);
      clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    }, 1000);
  };
  hold.appendChild(clockButton);
  b.appendChild(hold);
  b.appendChild(
    el(
      "div",
      "hold",
      "Sitting in a queue is the part that makes people hang up. Put it on speaker, set it down, and do something with your hands.",
    ),
  );

  const bar = el("div", "callbar");
  const dial = el("a", "big-call");
  dial.href = telHref(provider);
  dial.innerHTML = `<span>Call ${esc(provider.phone)}${provider.ext ? `<small>then ${esc(provider.ext)}</small>` : ""}</span>`;
  const mode = dialMode();
  if (mode === "dial") dial.onclick = () => setTimeout(drawAfter, 1200);
  else if (mode === "copy") {
    // Inside claude.ai on a phone: show the number to copy, then the after-call notes are a tap away.
    dial.onclick = (event) => {
      event.preventDefault();
      openPhoneOnly({
        kind: "call",
        number: provider.phone,
        extension: provider.ext,
        who: provider.name,
      });
    };
  } else {
    // A computer can't dial, so the button opens a practice call instead of doing nothing.
    dial.onclick = (event) => {
      event.preventDefault();
      drawPracticeCall();
    };
  }
  bar.appendChild(dial);
  const logIt = el("button", "btn", "Log it");
  logIt.onclick = drawAfter;
  bar.appendChild(logIt);
  b.appendChild(bar);

  if (mode === "computer") {
    b.appendChild(
      el(
        "p",
        "foot",
        `On a computer that button opens a practice call; on a phone it dials. The number is ${provider.phone}${provider.ext ? `, extension ${provider.ext}` : ""}.`,
      ),
    );
  }
}

/** A stand-in for dialing on a computer: who is being called, a running timer, and End call. */
function drawPracticeCall(): void {
  if (!callState?.provider) return;
  stopHoldTimer();
  callState.practice = true;
  const { provider } = callState;
  const b = callBody();
  b.innerHTML = "";
  b.appendChild(el("div", "cycles", "Practice call"));
  b.appendChild(el("div", "gtitle", `Calling ${provider.name}`));
  const number = el(
    "div",
    "practice-number",
    provider.phone + (provider.ext ? `, then extension ${provider.ext}` : ""),
  );
  b.appendChild(number);
  const clock = el("div", "practice-clock", "0:00");
  clock.setAttribute("aria-live", "off");
  b.appendChild(clock);
  const started = Date.now();
  holdTimer = setInterval(() => {
    const seconds = Math.floor((Date.now() - started) / 1000);
    clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, 1000);
  b.appendChild(
    el(
      "p",
      "sub",
      "No call is being made. This shows what happens when you press Call; on a phone, the same button dials the number for real.",
    ),
  );
  const end = el("button", "btn end-call", "End call");
  end.onclick = drawAfter;
  b.appendChild(end);
}

function drawAfter(): void {
  if (!callState?.provider) return;
  stopHoldTimer();
  const { provider, reason, practice } = callState;
  const logReason = practice ? `Practice call: ${reason.label}` : reason.label;
  const b = callBody();
  b.innerHTML = "";
  b.appendChild(el("div", "gtitle", "How did it go?"));
  b.appendChild(
    el(
      "div",
      "sub",
      "Write it down now while it's fresh. Next time you call, you won't be starting from nothing.",
    ),
  );

  const panel = el("div", "panel");
  panel.style.marginTop = "16px";
  const who = el("input", "field");
  who.placeholder = "Who did you speak to?";
  who.setAttribute("aria-label", "Who did you speak to?");
  const outcome = el("textarea", "field");
  outcome.rows = 3;
  outcome.placeholder = "What did they say? What happens next?";
  outcome.style.marginTop = "8px";
  outcome.setAttribute("aria-label", "What did they say?");
  panel.append(who, outcome);
  b.appendChild(panel);

  const follow = el("label", "sw");
  const checkbox = el("input");
  checkbox.type = "checkbox";
  const text = el("div");
  text.appendChild(el("div", undefined, "Put the next step on today's list"));
  text.appendChild(
    el(
      "div",
      "d",
      "If they told you to call back, wait for a callback, or do something — make it a task so it doesn't evaporate.",
    ),
  );
  follow.append(checkbox, text);
  b.appendChild(follow);

  const bar = el("div", "callbar");
  const saveButton = el("button", "btn primary", "Save and close");
  saveButton.style.flex = "1";
  saveButton.onclick = () => {
    state.calllog.push({
      t: Date.now(),
      who: provider.name,
      reason: logReason,
      spokeTo: who.value.trim(),
      outcome: outcome.value.trim(),
    });
    if (state.calllog.length > 50) state.calllog.shift();
    if (checkbox.checked && outcome.value.trim()) {
      state.tasks.push({
        id: uid(),
        title: outcome.value.trim().slice(0, 120),
        note: `From your call to ${provider.name}`,
        done: false,
        day: todayKey(),
      });
    }
    save();
    closeCall();
    celebrate(pickMessage(practice ? MESSAGES.practiceCall : MESSAGES.callMade), "calm");
  };
  const noAnswer = el("button", "btn", "Couldn't get through");
  noAnswer.onclick = () => {
    state.calllog.push({
      t: Date.now(),
      who: provider.name,
      reason: logReason,
      spokeTo: "",
      outcome: COULD_NOT_GET_THROUGH,
    });
    save();
    drawWho();
    celebrate("Trying counts. You can try again, or pick someone else.", "calm");
  };
  bar.append(saveButton, noAnswer);
  b.appendChild(bar);
}

export function initCare(): void {
  $("#cClose").onclick = closeCall;
  $("#cGround").onclick = () => {
    closeCall();
    $("#groundBtn").click();
  };
  $("#cCrisis").onclick = openCrisis;
  $("#cBack").onclick = drawWho;
  $("#addProvBtn").onclick = openAddProvider;
  renderReasonTiles();
  const redraw = () => {
    renderProviders();
    renderLadder();
    renderCallLog();
  };
  subscribe(redraw);
  redraw();
}
