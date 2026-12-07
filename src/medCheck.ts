// The rules for a medication's name, dose and times, shared by the form and by Talk.
// A "problem" stops the save; an unrecognized name only warns, because no list is complete.
import { KNOWN_MEDICINES } from "./medicineNames.js";
import type { Medication } from "./types.js";

export const MAX_NAME_LENGTH = 60;
export const MAX_DOSE_LENGTH = 40;
export const MAX_TIMES_PER_DAY = 8;

const UNITS = [
  "mg",
  "mcg",
  "µg",
  "ug",
  "g",
  "grams?",
  "ml",
  "l",
  "iu",
  "units?",
  "tablets?",
  "tabs?",
  "capsules?",
  "caps?",
  "pills?",
  "puffs?",
  "drops?",
  "sprays?",
  "patch(?:es)?",
  "injections?",
  "shots?",
  "teaspoons?",
  "tsp",
  "tablespoons?",
  "tbsp",
  "gumm(?:y|ies)",
  "scoops?",
  "packets?",
  "sachets?",
  "lozenges?",
  "doses?",
  "applications?",
  "inhalations?",
  "suppositor(?:y|ies)",
  "vials?",
  "pens?",
  "%",
];
const AMOUNT = String.raw`(?:\d+(?:[.,]\d+)?|\d+/\d+|[½¼¾]|one|two|three|four|five|six|half|an|a)`;
const DOSE_PATTERN = new RegExp(
  String.raw`^(${AMOUNT})(?:\s*(?:-|to)\s*${AMOUNT})?(?:\s+an?)?\s*(?:${UNITS.join("|")})(?!\p{L})(.*)$`,
  "iu",
);

/** Words that say how a medicine comes, not which medicine it is: ignored when matching names. */
const FORM_WORDS = new Set(
  `er xr sr cr xl la odt dr ec hcl hydrochloride extended release delayed oral daily solution
  liquid cream ointment gel inhaler nasal chewable tablet tablets tab tabs capsule capsules cap
  caps pill pills mg mcg ml iu units dose generic`.split(/\s+/),
);
const STRENGTH = /^\d+(?:[.,]\d+)?(?:mg|mcg|g|ml|iu|%)?$/;

/** Lowercase words of a name, without strengths ("50mg"), forms ("ER") or punctuation. */
function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[’'.]/g, "")
    .replace(/[-/(),+&]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !STRENGTH.test(word) && !FORM_WORDS.has(word));
}

let known: Map<string, string> | null = null;
let knownWords: Set<string> | null = null;
function knownIndex(): { phrases: Map<string, string>; words: Set<string> } {
  if (!known || !knownWords) {
    known = new Map();
    knownWords = new Set();
    for (const display of KNOWN_MEDICINES) {
      const words = nameWords(display);
      known.set(words.join(" "), display);
      for (const word of words) knownWords.add(word);
    }
  }
  return { phrases: known, words: knownWords };
}

const KEYBOARD_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

/** A word that reads like keyboard mashing: "werty", "sdfgh", "xkcdq", "aaaa". */
function looksRandom(word: string): boolean {
  if (!/^[a-z]+$/.test(word) || knownIndex().words.has(word)) return false;
  const oneRow =
    word.length >= 5 && KEYBOARD_ROWS.some((row) => [...word].every((ch) => row.includes(ch)));
  const noVowel = word.length >= 4 && !/[aeiouy]/.test(word);
  const repeated = /(.)\1\1/.test(word);
  return oneRow || noVowel || repeated;
}

function randomWord(text: string): string | undefined {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .find(looksRandom);
}

const clean = (text: string) => text.trim().replace(/\s+/g, " ");

/** Why this name can't be saved, or "" if it can. `others` are the meds already saved. */
export function medNameProblem(
  rawName: string,
  others: readonly Medication[] = [],
  selfId?: string,
): string {
  const name = clean(rawName);
  if (!name) return "Give the medication a name.";
  if (name.length > MAX_NAME_LENGTH)
    return `Keep the name to ${MAX_NAME_LENGTH} characters or fewer.`;
  if (!/^[\p{L}\p{N} .,'’()/+&-]+$/u.test(name))
    return "Use letters and numbers for the name. Symbols like that aren't part of medication names.";
  if ((name.match(/\p{L}/gu) ?? []).length < 2)
    return "That doesn't look like a medication name. Write the name from the label, like Sertraline.";
  const random = randomWord(name);
  if (random)
    return `“${random}” looks like random typing, not a medication name. Write the name from the label, like Sertraline.`;
  const same = others.find(
    (med) => med.id !== selfId && clean(med.name).toLowerCase() === name.toLowerCase(),
  );
  if (same)
    return `You already have ${same.name}. Tap it in your list to change its times instead.`;
  return "";
}

/** Why this dose can't be saved, or "" if it can (a blank dose is fine). */
export function doseProblem(rawDose: string): string {
  const dose = clean(rawDose);
  if (!dose) return "";
  if (dose.length > MAX_DOSE_LENGTH)
    return `Keep the dose to ${MAX_DOSE_LENGTH} characters or fewer.`;
  const match = DOSE_PATTERN.exec(dose);
  if (!match || randomWord(match[2] ?? ""))
    return "Write the dose as an amount and a unit, like 2 mg or 1 tablet, or leave it blank.";
  if (/^0+(?:[.,]0+)?$/.test(match[1] ?? "")) return "The amount should be more than 0.";
  return "";
}

/** Why these times can't be saved, or "" if they can. */
export function timesProblem(times: readonly string[]): string {
  const unique = new Set(times.filter(Boolean));
  if (unique.size === 0) return "Pick at least one time of day.";
  if (unique.size > MAX_TIMES_PER_DAY) return `Up to ${MAX_TIMES_PER_DAY} reminder times a day.`;
  return "";
}

/** How many single-letter edits turn `a` into `b`, giving up once it's past `limit`. */
function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      current.push(value);
      best = Math.min(best, value);
    }
    if (best > limit) return limit + 1;
    previous = current;
  }
  return previous[b.length]!;
}

/** How far off a typed word may be and still get a suggestion. Short words are too ambiguous. */
const allowedTypos = (length: number) => (length < 5 ? 0 : length <= 6 ? 1 : length <= 9 ? 2 : 3);

export interface Recognition {
  known: boolean;
  /** The closest known name, when the typed one looks like a misspelling of it. */
  suggestion?: string;
}

/** Whether a name matches a known medicine, and if not, which one it was probably meant to be. */
export function recognizeMedicine(name: string): Recognition {
  const words = nameWords(name);
  if (!words.length) return { known: false };
  const { phrases } = knownIndex();
  for (let size = Math.min(3, words.length); size >= 1; size--) {
    for (let start = 0; start + size <= words.length; start++) {
      if (phrases.has(words.slice(start, start + size).join(" "))) return { known: true };
    }
  }
  let suggestion: string | undefined;
  let closest = Infinity;
  for (const typed of new Set([words.join(" "), ...words])) {
    const limit = allowedTypos(typed.length);
    if (!limit) continue;
    for (const [phrase, display] of phrases) {
      const distance = editDistance(typed, phrase, limit);
      if (distance <= limit && distance < closest) {
        closest = distance;
        suggestion = display;
      }
    }
  }
  return suggestion ? { known: false, suggestion } : { known: false };
}
