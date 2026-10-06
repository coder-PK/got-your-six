import { $, el } from "./dom.js";
import { openGround } from "./ground.js";
import { closeSheet, openSheet } from "./overlay.js";
import { Signals } from "./signals.js";
import { save, state } from "./store.js";

function paintChip(): void {
  $("#sigDot").className = `dot ${Signals.band === "quiet" ? "" : Signals.band}`;
  $("#sigWord").textContent = !state.settings.detect
    ? "Off"
    : Signals.band === "rough"
      ? "Rough"
      : Signals.band === "unsettled"
        ? "Unsettled"
        : "Quiet";
}

export function openSignals(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "What the app is noticing"));
    sheet.appendChild(
      el(
        "p",
        "sub",
        "This runs entirely on your device and never leaves it. It's a rough read, not a diagnosis — it can be wrong in both directions, and it will never tell you what you're feeling.",
      ),
    );

    const meter = el("div", "meter");
    const fill = el("i");
    fill.className = Signals.band === "quiet" ? "" : Signals.band;
    fill.style.width = `${Math.max(4, Signals.score)}%`;
    meter.appendChild(fill);
    sheet.appendChild(meter);
    sheet.appendChild(
      el(
        "div",
        "sub",
        Signals.band === "rough"
          ? "Reading: rough. It'll offer to help, and you can always say no."
          : Signals.band === "unsettled"
            ? "Reading: unsettled. A few things stacking up."
            : "Reading: quiet. Nothing standing out.",
      ),
    );

    const noticed = el("section");
    noticed.appendChild(el("h3", undefined, "What went into that"));
    if (!state.settings.detect) {
      noticed.appendChild(
        el(
          "p",
          "sub",
          "Passive detection is turned off. The Ground button still works, and so does the check-in.",
        ),
      );
    } else if (!Signals.events.length) {
      noticed.appendChild(el("p", "sub", "Nothing in the last ten minutes."));
    } else {
      const list = el("div", "sig-list");
      for (const event of [...Signals.events].reverse()) {
        const row = el("div", "sig");
        row.appendChild(el("span", undefined, event.label));
        const minutes = Math.round((Date.now() - event.at) / 60000);
        row.appendChild(el("time", undefined, minutes < 1 ? "just now" : `${minutes} min ago`));
        list.appendChild(row);
      }
      noticed.appendChild(list);
    }
    sheet.appendChild(noticed);

    const watches = el("section");
    watches.appendChild(el("h3", undefined, "What it watches for"));
    watches.appendChild(
      el(
        "p",
        "sub",
        "How fast and how erratically you're typing in Talk. Words in your messages that often show up when things are escalating. Your own check-ins. Whether it's the middle of the night. How quickly you're moving around the app. That's the whole list.",
      ),
    );
    sheet.appendChild(watches);

    const row = el("div", "row");
    row.style.marginTop = "18px";
    const clear = el("button", "btn", "Clear what it noticed");
    clear.onclick = () => {
      Signals.clear();
      closeSheet();
    };
    const toggle = el(
      "button",
      "btn",
      state.settings.detect ? "Turn detection off" : "Turn detection on",
    );
    toggle.onclick = () => {
      state.settings.detect = !state.settings.detect;
      save();
      Signals.clear();
      closeSheet();
    };
    row.append(clear, toggle);
    sheet.appendChild(row);
  });
}

function renderOffer(): void {
  const slot = $("#offerSlot");
  slot.innerHTML = "";
  if (!state.settings.detect || Date.now() < Signals.dismissedUntil || Signals.band === "quiet")
    return;

  const rough = Signals.band === "rough";
  const box = el("div", "offer");
  box.appendChild(
    el("h3", undefined, rough ? "Something's picking up." : "A few things are stacking up."),
  );
  box.appendChild(
    el(
      "p",
      undefined,
      rough
        ? "You don't have to explain it. Sixty seconds of breathing, and then you can decide what's next."
        : "Not saying anything's wrong. But this is usually a good time to slow down for a minute.",
    ),
  );
  const row = el("div", "row");
  const go = el("button", "btn primary", rough ? "Start breathing" : "Take 60 seconds");
  go.onclick = () => {
    Signals.dismissedUntil = Date.now() + 2 * 60 * 1000;
    openGround(rough ? "breathe" : null);
  };
  const later = el("button", "btn ghost", "Not now");
  later.onclick = () => {
    Signals.dismissedUntil = Date.now() + 20 * 60 * 1000;
    renderOffer();
  };
  const why = el("button", "btn ghost small", "Why?");
  why.onclick = openSignals;
  row.append(go, later, why);
  box.appendChild(row);
  slot.appendChild(box);
}

function maybeAutoGround(): void {
  if (
    Signals.band === "rough" &&
    state.settings.autoGround &&
    Date.now() - Signals.lastOfferAt > 90_000
  ) {
    Signals.lastOfferAt = Date.now();
    openGround();
  }
}

export function initSignalsUi(): void {
  $("#sigBtn").onclick = openSignals;
  Signals.onChange(() => {
    paintChip();
    renderOffer();
    maybeAutoGround();
  });
  paintChip();
}

/** Called after settings change so the chip and offer match the detection switch. */
export function refreshSignalsUi(): void {
  Signals.enabled = state.settings.detect;
  paintChip();
  renderOffer();
}
