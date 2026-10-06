/**
 * Word lists the page itself uses to notice trouble. Crisis language is handled here,
 * deterministically, so it never depends on a model behaving correctly.
 */

export const STRONG_PHRASES = [
  "can't breathe",
  "cant breathe",
  "cannot breathe",
  "heart is racing",
  "heart racing",
  "chest is tight",
  "flashback",
  "flash back",
  "panic attack",
  "panicking",
  "freaking out",
  "losing it",
  "losing my mind",
  "not real",
  "back there",
  "im back there",
  "i'm back there",
  "can't stop shaking",
  "cant stop shaking",
  "jumping out of my skin",
  "cornered",
  "can't calm down",
  "cant calm down",
  "about to lose",
  "blacking out",
  "tunnel vision",
  "hypervigilant",
];

export const MILD_PHRASES = [
  "nightmare",
  "night terror",
  "can't sleep",
  "cant sleep",
  "haven't slept",
  "triggered",
  "on edge",
  "edgy",
  "shaking",
  "sweating",
  "dizzy",
  "crowd",
  "crowded",
  "fireworks",
  "gunshot",
  "backfire",
  "too loud",
  "startled",
  "jumpy",
  "dissociating",
  "dissociate",
  "spacing out",
  "numb",
  "spiraling",
  "spiralling",
  "rage",
  "furious",
  "angry",
  "anxious",
  "keyed up",
  "paranoid",
  "claustrophobic",
];

export const CRISIS_PHRASES = [
  "kill myself",
  "killing myself",
  "end it all",
  "end my life",
  "ending my life",
  "suicide",
  "suicidal",
  "want to die",
  "wanna die",
  "want to be dead",
  "wish i was dead",
  "wish i were dead",
  "don't want to be here",
  "dont want to be here",
  "don't want to live",
  "dont want to live",
  "don't want to wake up",
  "dont want to wake up",
  "better off dead",
  "no reason to live",
  "not worth living",
  "take my own life",
  "off myself",
  "hurt myself",
  "harm myself",
  "not going to make it through",
];

export interface TextScan {
  crisis: boolean;
  strong: string[];
  mild: string[];
}

/** Lowercase, straighten curly apostrophes, drop punctuation, and pad with spaces so " phrase " is a true word match. */
function normalize(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[^a-z' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ` ${cleaned} `;
}

export function scanText(text: string): TextScan {
  const padded = normalize(text);
  const found = (phrase: string) => padded.includes(` ${phrase} `);
  return {
    crisis: CRISIS_PHRASES.some(found),
    strong: STRONG_PHRASES.filter(found),
    mild: MILD_PHRASES.filter(found),
  };
}
