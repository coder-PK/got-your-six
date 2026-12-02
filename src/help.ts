import { desktopApp } from "./desktop.js";
import { el, esc } from "./dom.js";
import { closeSheet, openSheet } from "./overlay.js";
import { state } from "./store.js";
import { toast } from "./toast.js";
import { insideClaude } from "./viewerClaude.js";

export const VETERANS_TEXT_LINE = "838255";

export function telDigits(phone: string): string {
  return phone.replace(/[^0-9+]/g, "");
}

const LIFELINE_CHAT = "https://988lifeline.org/chat/";
const VETERANS_CHAT = "https://www.veteranscrisisline.net/get-help-now/chat/";

/**
 * How a call or text button can work here:
 * - "dial": a phone on the app's own website, where phone links open the Phone app;
 * - "copy": a phone inside claude.ai, which blocks phone links, so the number is shown to copy;
 * - "computer": a laptop (touchscreen or not), which can't call at all.
 * Phones and tablets are driven by a finger; laptops by a mouse or trackpad. The Windows app
 * is always on a computer, even a touchscreen one.
 */
export function dialMode(): "dial" | "copy" | "computer" {
  if (desktopApp()) return "computer";
  const finger = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (!finger) return "computer";
  return insideClaude() ? "copy" : "dial";
}

export function canDial(): boolean {
  return dialMode() === "dial";
}

/** Copy a number, or select it on screen if this browser won't copy. */
function copyNumber(number: string, shown: HTMLElement): void {
  navigator.clipboard.writeText(number).then(
    () => toast("Number copied. Paste it into your Phone app."),
    () => {
      const range = document.createRange();
      range.selectNodeContents(shown);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      toast("The number is selected. Copy it from there.");
    },
  );
}

export interface PhoneOnlyOptions {
  kind: "call" | "text";
  /** The number as people write it: "988", "911", "217-555-0123". */
  number: string;
  /** Who it is, for the heading: "988", "Alex", "Sample Pharmacy". */
  who: string;
  extension?: string;
  /** Red number and wording for emergencies and crisis lines. */
  urgent?: boolean;
  /** Extra lines under the main one. */
  notes?: string[];
  /** An online chat that does work on a computer. */
  chat?: { href: string; label: string };
  /** Show a button to the 988 lines (for 911). */
  offerCrisisLines?: boolean;
  /** Where Back goes, such as the full list of crisis lines. */
  back?: { label: string; run: () => void };
}

/**
 * What a call or text button does on a computer, which can't dial: say so plainly, show the
 * number large, and offer what does work here. Never a pretend call.
 */
export function openPhoneOnly(options: PhoneOnlyOptions): void {
  openSheet((sheet) => {
    const verb = options.kind === "call" ? "Call" : "Text";
    sheet.appendChild(el("h2", "", `${verb} ${options.who}${options.urgent ? " now" : ""}`));
    const number = el("div", `big-number${options.urgent ? " urgent" : ""}`, options.number);
    sheet.appendChild(number);
    if (options.extension)
      sheet.appendChild(el("div", "sub", `then extension ${options.extension}`));
    const mode = dialMode();
    const why =
      mode === "copy"
        ? options.kind === "call"
          ? `Calls can't start from inside claude.ai. Copy the number and paste it into your Phone app, or try calling below.`
          : `Texts can't start from inside claude.ai. Copy the number and send it a text from your Messages app.`
        : options.kind === "call"
          ? `This computer can't make calls. Call ${options.number} from your phone.`
          : `This computer can't send texts. Text ${options.number} from your phone.`;
    sheet.appendChild(el("p", "sub", why));

    const row = el("div", "confirm-row");
    const copy = el("button", "btn primary", "Copy number");
    copy.onclick = () => copyNumber(options.number, number);
    row.appendChild(copy);
    if (mode === "copy") {
      // claude.ai usually blocks this, but some phones let it through.
      const tryIt = el("a", "btn", options.kind === "call" ? "Try calling" : "Try texting");
      const digits = telDigits(options.number);
      const extension = options.extension ? ",," + options.extension.replace(/[^0-9]/g, "") : "";
      tryIt.href = options.kind === "call" ? `tel:${digits}${extension}` : `sms:${digits}`;
      row.appendChild(tryIt);
    }
    sheet.appendChild(row);
    for (const note of options.notes ?? []) sheet.appendChild(el("p", "sub", note));
    if (options.chat) {
      const calls = el("div", "calls");
      calls.style.marginTop = "14px";
      calls.appendChild(
        callLink(options.chat.href, options.chat.label, "Works right here", "Chat", true),
      );
      sheet.appendChild(calls);
    }
    if (options.offerCrisisLines) {
      const crisis = el("button", "btn wide", "Mental health crisis? 988 instead");
      crisis.style.marginTop = "16px";
      crisis.onclick = () => {
        closeSheet();
        openCrisis();
      };
      sheet.appendChild(crisis);
    }
    if (options.back) {
      const { label, run } = options.back;
      const back = el("button", "btn wide ghost", label);
      back.style.marginTop = "10px";
      back.onclick = run;
      sheet.appendChild(back);
    }
  });
}

/** The "Getting help right now" sheet. Reachable from every full-screen surface. */
export function openCrisis(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Getting help right now"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "These lines are free, confidential, and open around the clock. You don't have to be sure it's a crisis to call.",
      ),
    );

    const lifeline = el("div", "crisis-card");
    lifeline.style.marginTop = "14px";
    lifeline.appendChild(el("h3", undefined, "988 Suicide & Crisis Lifeline"));
    lifeline.appendChild(
      el("p", undefined, "Call or text from anywhere in the US. Trained counselors answer."),
    );
    const calls = el("div", "calls");
    const backToLines = { label: "All crisis lines", run: openCrisis };
    const lifelineChat = { href: LIFELINE_CHAT, label: "Chat with 988 online" };
    calls.appendChild(
      callLink("tel:988", "Call 988", "Talk to a counselor now", "988", false, {
        kind: "call",
        number: "988",
        who: "988",
        urgent: true,
        notes: ["Veterans: press 1 after dialing."],
        chat: lifelineChat,
        back: backToLines,
      }),
    );
    calls.appendChild(
      callLink("sms:988", "Text 988", "If you'd rather not talk out loud", "Text", false, {
        kind: "text",
        number: "988",
        who: "988",
        urgent: true,
        chat: lifelineChat,
        back: backToLines,
      }),
    );
    calls.appendChild(callLink(LIFELINE_CHAT, "Chat online", "988lifeline.org", "Chat", true));
    calls.appendChild(
      callLink("tel:911", "911", "If someone is in immediate physical danger", "911", false, {
        kind: "call",
        number: "911",
        who: "911",
        urgent: true,
        notes: ["A mobile phone can call 911 even without a phone plan. Stay on the line."],
        back: backToLines,
      }),
    );
    lifeline.appendChild(calls);
    sheet.appendChild(lifeline);

    const veterans = el("div", "crisis-card");
    veterans.appendChild(el("h3", undefined, "Veterans, service members and families"));
    veterans.appendChild(
      el(
        "p",
        undefined,
        "Dial 988 then press 1, or text 838255. Responders are trained in military culture, and many are veterans. You don't need to be enrolled in VA care.",
      ),
    );
    const vCalls = el("div", "calls");
    vCalls.appendChild(
      callLink("sms:" + VETERANS_TEXT_LINE, "Text 838255", "Veterans Crisis Line", "Text", false, {
        kind: "text",
        number: VETERANS_TEXT_LINE,
        who: VETERANS_TEXT_LINE,
        urgent: true,
        chat: { href: VETERANS_CHAT, label: "Chat with the Veterans Crisis Line online" },
        back: backToLines,
      }),
    );
    vCalls.appendChild(
      callLink(VETERANS_CHAT, "Chat online", "veteranscrisisline.net", "Chat", true),
    );
    veterans.appendChild(vCalls);
    sheet.appendChild(veterans);

    const people = el("section");
    people.appendChild(el("h3", undefined, "Your people"));
    if (state.contacts.length) {
      const list = el("div", "calls");
      for (const contact of state.contacts) {
        list.appendChild(
          callLink(`tel:${telDigits(contact.phone)}`, contact.name, contact.phone, "Call", false, {
            kind: "call",
            number: contact.phone,
            who: contact.name,
            back: backToLines,
          }),
        );
      }
      people.appendChild(list);
    } else {
      people.appendChild(
        el(
          "p",
          "sub",
          "No one saved yet. Add a couple of numbers in Setup while things are calm, so they're one tap away when they aren't.",
        ),
      );
    }
    sheet.appendChild(people);
  });
}

function callLink(
  href: string,
  title: string,
  detail: string,
  action: string,
  external = false,
  onComputer?: PhoneOnlyOptions,
): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = "call";
  link.href = href;
  // Phones dial or text for real; a computer can't, so it explains instead of doing nothing.
  if (onComputer) {
    link.onclick = (event) => {
      if (canDial()) return;
      event.preventDefault();
      openPhoneOnly(onComputer);
    };
  }
  if (external) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  link.innerHTML = `<span><b>${esc(title)}</b><small>${esc(detail)}</small></span><span class="big">${esc(action)}</span>`;
  return link;
}
