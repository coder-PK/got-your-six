import { askToConfirm } from "./askToConfirm.js";
import { createBackup, parseBackup } from "./backup.js";
import { insideClaude, viewerDownloads } from "./viewerClaude.js";
import { playChime } from "./celebrate.js";
import { desktopApp } from "./desktop.js";
import { $, el } from "./dom.js";
import { isValidPin, hasPin, removePin, setPin } from "./lock.js";
import { lockNow } from "./lockScreen.js";
import { loadSampleData, openWelcome } from "./onboarding.js";
import { closeSheet, openSheet } from "./overlay.js";
import { problemLogSection } from "./problemLog.js";
import { downloadMedicationCalendar, enableNotifications } from "./reminders.js";
import { Signals } from "./signals.js";
import { refreshSignalsUi } from "./signalsUi.js";
import { eraseAll, replaceState, save, state } from "./store.js";
import { setSimpleMode } from "./simpleMode.js";
import { installSection } from "./install.js";
import { talkSetupSection } from "./talkSetup.js";
import { tourSection } from "./tour.js";
import { applyTheme } from "./theme.js";
import { toast } from "./toast.js";
import type { ThemeSetting } from "./types.js";

function section(title: string, intro?: string): HTMLElement {
  const wrap = el("section");
  wrap.appendChild(el("h3", undefined, title));
  if (intro) wrap.appendChild(el("p", "sub", intro));
  return wrap;
}

function textField(
  placeholder: string,
  value: string,
  onInput: (value: string) => void,
  label: string,
): HTMLInputElement {
  const input = el("input", "field");
  input.placeholder = placeholder;
  input.value = value;
  input.setAttribute("aria-label", label);
  input.oninput = () => onInput(input.value);
  return input;
}

function toggleRow(
  title: string,
  detail: string,
  checked: boolean,
  onChange: (checked: boolean, box: HTMLInputElement) => void,
): HTMLElement {
  const label = el("label", "sw");
  const box = el("input");
  box.type = "checkbox";
  box.checked = checked;
  box.onchange = () => onChange(box.checked, box);
  const text = el("div");
  text.append(el("div", undefined, title), el("div", "d", detail));
  label.append(box, text);
  return label;
}

/**
 * In the installed Windows app only: a switch for starting with Windows, placed after `after`
 * once the desktop side answers. The website and a copy run from the project folder never show it.
 */
function addStartWithWindowsRow(after: HTMLElement): void {
  const bridge = desktopApp();
  if (!bridge) return;
  void bridge
    .startWithWindows()
    .then((startup) => {
      if (!startup.available) return;
      after.after(
        toggleRow(
          "Start when Windows starts",
          "Got Your Six opens quietly by the clock when you sign in, so medication reminders arrive without you opening it first.",
          startup.on,
          (checked, box) => {
            bridge
              .setStartWithWindows(checked)
              .then((now) => {
                box.checked = now.on;
                toast(
                  now.on
                    ? "Got Your Six will start by the clock when you sign in to Windows."
                    : "Got Your Six won't start on its own now. Open it to get reminders.",
                );
              })
              .catch(() => {
                box.checked = !checked;
                toast("Couldn't change that setting. Try again in a moment.");
              });
          },
        ),
      );
    })
    .catch(() => {
      // The desktop side didn't answer: leave the switch out rather than show a wrong state.
    });
}

function download(filename: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function contactsSection(): HTMLElement {
  const wrap = section("People to call");
  const list = el("div");
  const draw = () => {
    list.innerHTML = "";
    if (!state.contacts.length)
      list.appendChild(el("div", "empty", "Nobody saved. Two or three is plenty."));
    state.contacts.forEach((contact, index) => {
      const item = el("div", "item");
      const body = el("div", "body");
      body.append(el("div", "t", contact.name), el("div", "m", contact.phone));
      const remove = el("button", "xbtn", "×");
      remove.setAttribute("aria-label", `Remove ${contact.name}`);
      remove.onclick = () => {
        state.contacts.splice(index, 1);
        save();
        draw();
      };
      item.append(body, remove);
      list.appendChild(item);
    });
  };
  draw();
  wrap.appendChild(list);

  const name = el("input", "field");
  name.placeholder = "Name";
  name.style.marginTop = "10px";
  name.setAttribute("aria-label", "Contact name");
  const phone = el("input", "field");
  phone.placeholder = "Phone";
  phone.type = "tel";
  phone.style.marginTop = "8px";
  phone.setAttribute("aria-label", "Contact phone");
  const add = el("button", "btn small wide", "Add person");
  add.style.marginTop = "8px";
  add.onclick = () => {
    if (!name.value.trim() || !phone.value.trim()) {
      (name.value.trim() ? phone : name).classList.add("invalid");
      return;
    }
    state.contacts.push({ name: name.value.trim(), phone: phone.value.trim() });
    name.value = "";
    phone.value = "";
    save();
    draw();
    toast("Saved.");
  };
  wrap.append(name, phone, add);
  return wrap;
}

function lockSection(): HTMLElement {
  const wrap = section(
    "Privacy lock",
    "A PIN screen that covers the app when you open it or come back to it. It keeps someone glancing at your phone out. It is not encryption, so it won't stop someone with technical access to this device.",
  );
  const body = el("div");
  wrap.appendChild(body);

  const draw = () => {
    body.innerHTML = "";
    if (hasPin()) {
      body.appendChild(el("p", "sub", "A PIN is set."));
      const minutes = el("select", "field");
      minutes.setAttribute("aria-label", "Lock after");
      for (const [value, label] of [
        [0, "Lock every time I leave the app"],
        [1, "Lock after 1 minute away"],
        [5, "Lock after 5 minutes away"],
        [15, "Lock after 15 minutes away"],
        [60, "Lock after 1 hour away"],
      ] as const) {
        const option = new Option(label, String(value));
        option.selected = state.settings.lockMinutes === value;
        minutes.appendChild(option);
      }
      minutes.onchange = () => {
        state.settings.lockMinutes = Number(minutes.value);
        save();
      };
      const row = el("div", "row");
      row.style.marginTop = "10px";
      const lock = el("button", "btn small", "Lock now");
      lock.onclick = () => {
        closeSheet();
        lockNow();
      };
      const remove = el("button", "btn small danger", "Remove PIN");
      remove.onclick = () => {
        removePin();
        draw();
        toast("PIN removed.");
      };
      row.append(lock, remove);
      body.append(minutes, row);
      return;
    }

    const pin = el("input", "field pin-field");
    pin.type = "password";
    pin.inputMode = "numeric";
    pin.autocomplete = "off";
    pin.maxLength = 8;
    pin.placeholder = "4 to 8 digits";
    pin.setAttribute("aria-label", "New PIN");
    pin.style.maxWidth = "none";
    pin.style.letterSpacing = "normal";
    pin.style.fontSize = "16px";
    const error = el("div", "form-error hide");
    const set = el("button", "btn small", "Set PIN");
    set.style.marginTop = "8px";
    set.onclick = async () => {
      if (!isValidPin(pin.value)) {
        error.textContent = "A PIN is 4 to 8 digits, numbers only.";
        error.classList.remove("hide");
        return;
      }
      try {
        await setPin(pin.value);
      } catch {
        error.textContent = "This browser couldn't save a PIN here.";
        error.classList.remove("hide");
        return;
      }
      draw();
      toast("PIN set. If you forget it, the only way back in is to erase the app's data.");
    };
    body.append(pin, error, set);
  };
  draw();
  return wrap;
}

function dataSection(): HTMLElement {
  const wrap = section(
    "Your data",
    "Everything is saved on this device as you go, so closing the app doesn't lose it. The only thing that leaves it is what you send in Talk (see above). Clearing your browser data clears it, so keep a backup.",
  );

  const row = el("div", "row");
  row.style.marginTop = "10px";
  const exportButton = el("button", "btn small", "Download a backup");
  exportButton.onclick = async () => {
    const file = createBackup(state);
    const saved =
      "Backup saved. It holds your health details in plain text, so keep it somewhere private.";
    if (!insideClaude()) {
      download(file.filename, file.text, "application/json");
      toast(saved);
      return;
    }
    // claude.ai blocks ordinary downloads; files go through its own save prompt instead.
    const downloads = await viewerDownloads();
    if (!downloads) {
      toast("This view can't save files. Try the app on its own website.");
      return;
    }
    try {
      await downloads.save({ filename: file.filename, data: file.text });
      toast(saved);
    } catch (error) {
      const code = (error as { code?: string }).code;
      toast(code === "declined" ? "Backup not saved." : "The backup couldn't be saved here.");
    }
  };
  const importInput = el("input");
  importInput.type = "file";
  importInput.accept = "application/json,.json";
  importInput.className = "hide";
  const importButton = el("button", "btn small", "Restore from a backup");
  importButton.onclick = () => importInput.click();
  const message = el("div", "form-error hide");
  importInput.onchange = async () => {
    const file = importInput.files?.[0];
    importInput.value = "";
    if (!file) return;
    const result = parseBackup(await file.text());
    if (!result.ok) {
      message.textContent = result.error;
      message.classList.remove("hide");
      return;
    }
    const yes = await askToConfirm({
      title: "Replace everything with this backup?",
      detail: "What's in the app now is replaced by what's in the backup file.",
      confirmLabel: "Restore backup",
      cancelLabel: "Keep what I have",
    });
    if (!yes) {
      toast("Nothing was changed.");
      return;
    }
    replaceState(result.state);
    applyTheme();
    closeSheet();
    toast("Backup restored.");
  };
  row.append(exportButton, importButton, importInput);
  wrap.append(row, message);

  const wipe = el("button", "btn wide danger", "Erase everything");
  wipe.style.marginTop = "14px";
  wipe.onclick = async () => {
    const yes = await askToConfirm({
      title: "Erase everything on this device?",
      detail:
        "All medications, tasks, notes, contacts, chat history and your PIN are deleted. This can't be undone.",
      confirmLabel: "Erase everything",
      cancelLabel: "Keep my data",
    });
    if (!yes) {
      toast("Nothing was erased.");
      return;
    }
    eraseAll();
  };
  wrap.appendChild(wipe);
  return wrap;
}

export function openSetup(): void {
  openSheet((sheet) => {
    sheet.appendChild(el("h2", "", "Setup"));
    // Setup is several screens long, so Close and Ground me stay in view while it scrolls.
    sheet.querySelectorAll(".close").forEach((button) => button.classList.add("close-stays"));

    const you = section("Your name");
    you.appendChild(
      textField(
        "What should it call you?",
        state.settings.name,
        (v) => {
          state.settings.name = v;
          save();
        },
        "Your name",
      ),
    );
    sheet.appendChild(you);

    const details = section(
      "Details clinics always ask for",
      "Saved here so they're on screen when someone picks up, instead of you hunting for them mid-call.",
    );
    const dob = textField(
      "Date of birth (e.g. 4 March 1988)",
      state.settings.dob,
      (v) => {
        state.settings.dob = v;
        save();
      },
      "Date of birth",
    );
    dob.style.marginTop = "10px";
    const patient = textField(
      "Patient, file or claim number",
      state.settings.patientId,
      (v) => {
        state.settings.patientId = v;
        save();
      },
      "Patient, file or claim number",
    );
    patient.style.marginTop = "8px";
    details.append(dob, patient);
    details.appendChild(
      el(
        "p",
        "foot",
        "Don't put your full Social Security number here. Clinics can find you by name and date of birth, and this is a browser, not a medical record.",
      ),
    );
    sheet.appendChild(details);

    sheet.appendChild(contactsSection());

    const watch = section("How it works for you");
    watch.appendChild(
      toggleRow(
        "Simple mode",
        "Shows only your medications, today's tasks, Ground me, Talk and a button to call for help, for days when the full app is too much. Nothing is deleted: everything comes back when you turn it off.",
        state.settings.simple,
        (checked) => setSimpleMode(checked),
      ),
    );
    watch.appendChild(
      toggleRow(
        "Notice when things are escalating",
        "Reads typing speed, your own check-ins, message wording and the time of day. All on this device.",
        state.settings.detect,
        (checked) => {
          state.settings.detect = checked;
          save();
          Signals.clear();
          refreshSignalsUi();
        },
      ),
    );
    watch.appendChild(
      toggleRow(
        "Open the breathing screen on its own when it reads rough",
        "Off by default. Some people want it to take over; some want to be asked. You can close it instantly either way.",
        state.settings.autoGround,
        (checked) => {
          state.settings.autoGround = checked;
          save();
        },
      ),
    );
    const notifyRow = watch.appendChild(
      toggleRow(
        "Medication notifications",
        desktopApp()
          ? "Show a notification when a dose is due. Closing the window keeps the app running by the clock, so reminders still arrive; quitting from its icon there stops them."
          : "Show a notification when a dose is due while the app is open. For alerts when it's closed, add the reminders to your phone's calendar (button under Medication on Today).",
        state.settings.notify,
        (checked, box) => {
          if (!checked) {
            state.settings.notify = false;
            save();
            return;
          }
          void enableNotifications().then((granted) => {
            state.settings.notify = granted;
            box.checked = granted;
            save();
            if (!granted)
              toast("Notifications are blocked for this site in your browser settings.");
          });
        },
      ),
    );
    addStartWithWindowsRow(notifyRow);
    watch.appendChild(
      toggleRow(
        "Let Talk see my medications, tasks and care team",
        "Talk sends your messages to Claude to write a reply. With this on, a short summary of your medications, open tasks and care team goes along so replies can be specific. Off means Talk only sees what you type.",
        state.settings.shareWithChat,
        (checked) => {
          state.settings.shareWithChat = checked;
          save();
        },
      ),
    );
    watch.appendChild(
      toggleRow(
        "I'm a veteran",
        "Shows VA numbers (like 1-800-MyVA411) in the Care tab. The crisis screen always shows the Veterans Crisis Line.",
        state.settings.veteran,
        (checked) => {
          state.settings.veteran = checked;
          save();
        },
      ),
    );
    watch.appendChild(
      toggleRow(
        "Celebrate when I take a dose or finish a task",
        "A little confetti and a kind word. Off means just a short message. It stays still if your device is set to reduce motion.",
        state.settings.celebrations,
        (checked) => {
          state.settings.celebrations = checked;
          save();
        },
      ),
    );
    watch.appendChild(
      toggleRow(
        "Play a soft chime with celebrations",
        "Off by default so the app never makes a sudden sound.",
        state.settings.chime,
        (checked) => {
          state.settings.chime = checked;
          save();
          if (checked) playChime("small");
        },
      ),
    );
    sheet.appendChild(watch);

    sheet.appendChild(tourSection());

    const install = installSection();
    if (install) sheet.appendChild(install);

    const talk = talkSetupSection();
    if (talk) sheet.appendChild(talk);

    const reminders = section("Medication reminders");
    reminders.appendChild(
      el(
        "p",
        "sub",
        "A web page can't ring your phone while it's closed. The reliable fix is your phone's calendar: this makes one daily alarm per medication time.",
      ),
    );
    const calendar = el("button", "btn small", "Download calendar reminders");
    calendar.style.marginTop = "10px";
    calendar.onclick = downloadMedicationCalendar;
    reminders.appendChild(calendar);
    sheet.appendChild(reminders);

    sheet.appendChild(lockSection());

    const look = section("Appearance");
    const grid = el("div", "grid2");
    const themes: Array<[ThemeSetting, string]> = [
      ["system", "Match device"],
      ["light", "Light"],
      ["dark", "Dark"],
    ];
    for (const [value, label] of themes) {
      const button = el(
        "button",
        `btn small${state.settings.theme === value ? " primary" : ""}`,
        label,
      );
      button.onclick = () => {
        state.settings.theme = value;
        save();
        applyTheme();
        closeSheet();
      };
      grid.appendChild(button);
    }
    look.appendChild(grid);
    sheet.appendChild(look);

    sheet.appendChild(dataSection());
    sheet.appendChild(problemLogSection());

    const help = section("Help");
    const row = el("div", "row");
    const welcome = el("button", "btn small", "Show the welcome again");
    welcome.onclick = openWelcome;
    const sample = el("button", "btn small", "Load sample data");
    sample.onclick = loadSampleData;
    row.append(welcome, sample);
    help.appendChild(row);
    sheet.appendChild(help);

    sheet.appendChild(
      el(
        "p",
        "foot",
        "Got Your Six is a self-management tool. It isn't treatment, it isn't a clinician, and it isn't a crisis service. Keep working with whoever you're working with.",
      ),
    );
  });
}

export function initSetup(): void {
  $("#setupBtn").onclick = openSetup;
}
