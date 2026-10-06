import { el, esc } from "./dom.js";
import { openSheet } from "./overlay.js";
import { state } from "./store.js";

export const VETERANS_TEXT_LINE = "838255";

export function telDigits(phone: string): string {
  return phone.replace(/[^0-9+]/g, "");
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
    calls.appendChild(callLink("tel:988", "Call 988", "Talk to a counselor now", "988"));
    calls.appendChild(callLink("sms:988", "Text 988", "If you'd rather not talk out loud", "Text"));
    calls.appendChild(
      callLink("https://988lifeline.org/chat/", "Chat online", "988lifeline.org", "Chat", true),
    );
    calls.appendChild(
      callLink("tel:911", "911", "If someone is in immediate physical danger", "911"),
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
      callLink("sms:" + VETERANS_TEXT_LINE, "Text 838255", "Veterans Crisis Line", "Text"),
    );
    vCalls.appendChild(
      callLink(
        "https://www.veteranscrisisline.net/get-help-now/chat/",
        "Chat online",
        "veteranscrisisline.net",
        "Chat",
        true,
      ),
    );
    veterans.appendChild(vCalls);
    sheet.appendChild(veterans);

    const people = el("section");
    people.appendChild(el("h3", undefined, "Your people"));
    if (state.contacts.length) {
      const list = el("div", "calls");
      for (const contact of state.contacts) {
        list.appendChild(
          callLink(`tel:${telDigits(contact.phone)}`, contact.name, contact.phone, "Call"),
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

    if (!("ontouchstart" in window)) {
      sheet.appendChild(
        el(
          "p",
          "foot",
          "On a computer these buttons may not dial. The numbers are 988 (call or text; veterans press 1) and 911.",
        ),
      );
    }
  });
}

function callLink(
  href: string,
  title: string,
  detail: string,
  action: string,
  external = false,
): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = "call";
  link.href = href;
  if (external) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  link.innerHTML = `<span><b>${esc(title)}</b><small>${esc(detail)}</small></span><span class="big">${esc(action)}</span>`;
  return link;
}
