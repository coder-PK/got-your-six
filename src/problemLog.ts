import { el } from "./dom.js";
import { PROBLEM_LOG_KEY } from "./store.js";
import { toast } from "./toast.js";

/**
 * A record of what has gone wrong on this device, kept apart from the person's data so it
 * survives restarts and can be read in Setup. It holds what failed and when, never what
 * anyone typed. Nothing leaves the device.
 */
export interface Problem {
  where: string;
  message: string;
  count: number;
  firstSeen: number;
  lastSeen: number;
}

const MAX_PROBLEMS = 50;
const MAX_MESSAGE_CHARS = 200;

let listening = false;

export function readProblems(): Problem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PROBLEM_LOG_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as Problem[]) : [];
  } catch {
    return [];
  }
}

/** Add to the record. The same problem again raises its count, so repeats are easy to spot. */
export function logProblem(where: string, rawMessage: string, now: number = Date.now()): void {
  const message = rawMessage.slice(0, MAX_MESSAGE_CHARS);
  console.error(`[Got Your Six] ${where}: ${message}`);
  const problems = readProblems();
  const known = problems.find((p) => p.where === where && p.message === message);
  if (known) {
    known.count++;
    known.lastSeen = now;
  } else {
    problems.push({ where, message, count: 1, firstSeen: now, lastSeen: now });
  }
  try {
    localStorage.setItem(PROBLEM_LOG_KEY, JSON.stringify(problems.slice(-MAX_PROBLEMS)));
  } catch {
    // Storage is blocked or full: the console line above is all that can be kept.
  }
}

/** The red message. It lives only on the page, so the next launch starts without it. */
function showProblemMessage(): void {
  if (document.querySelector(".problem-banner")) return;
  const banner = el("div", "problem-banner");
  banner.setAttribute("role", "alert");
  banner.appendChild(
    el(
      "span",
      undefined,
      "Something didn't work just now, and it's been recorded. Try again, or close this and carry on.",
    ),
  );
  const close = el("button", "problem-close", "Close");
  close.onclick = () => banner.remove();
  banner.appendChild(close);
  document.body.appendChild(banner);
}

/** Catch anything the app didn't handle, from here on. */
export function initProblemLog(): void {
  if (listening) return;
  listening = true;
  window.addEventListener("error", (event) => {
    const file = event.filename ? event.filename.split("/").pop() : "";
    logProblem(file ? `${file}:${event.lineno}` : "App", event.message || "Unknown error");
    showProblemMessage();
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason: unknown = event.reason;
    logProblem("Background work", reason instanceof Error ? reason.message : String(reason));
    showProblemMessage();
  });
}

function describeProblem(problem: Problem): string {
  const times = problem.count === 1 ? "1 time" : `${problem.count} times`;
  return `${problem.where} · ${times} · last on ${new Date(problem.lastSeen).toLocaleString()}`;
}

/** The record as Setup shows it, newest first. */
export function problemLogSection(): HTMLElement {
  const wrap = el("section");
  wrap.appendChild(el("h3", undefined, "Problems log"));
  wrap.appendChild(
    el(
      "p",
      "sub",
      "What has gone wrong in the app on this device, so it can be fixed. It records what failed and when, never what you typed, and it stays on this device.",
    ),
  );

  const problems = readProblems().sort((a, b) => b.lastSeen - a.lastSeen);
  if (!problems.length) {
    wrap.appendChild(el("div", "empty", "Nothing has gone wrong so far."));
    return wrap;
  }
  for (const problem of problems) {
    const row = el("div", "problem-row");
    row.append(el("div", "t", problem.message), el("div", "m", describeProblem(problem)));
    wrap.appendChild(row);
  }
  const copy = el("button", "btn small", "Copy the log");
  copy.style.marginTop = "10px";
  copy.onclick = () => {
    const text = problems.map((p) => `${p.message} (${describeProblem(p)})`).join("\n");
    navigator.clipboard.writeText(text).then(
      () => toast("Log copied."),
      () => toast("This browser wouldn't copy it. You can select the text above instead."),
    );
  };
  wrap.appendChild(copy);
  return wrap;
}
