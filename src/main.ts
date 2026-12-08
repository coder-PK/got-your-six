import "@fontsource/newsreader/latin-300-italic.css";
import "@fontsource/newsreader/latin-300.css";
import "@fontsource/newsreader/latin-400.css";
import "@fontsource/public-sans/latin-400.css";
import "@fontsource/public-sans/latin-500.css";
import "@fontsource/public-sans/latin-600.css";
import "@fontsource/public-sans/latin-700.css";
import "./styles.css";

import { initCare } from "./care.js";
import { initChat } from "./chat.js";
import { initGround } from "./ground.js";
import { initLock, isLocked } from "./lockScreen.js";
import { initNav } from "./nav.js";
import { openWelcome } from "./onboarding.js";
import { initSheets } from "./overlay.js";
import { renderPlaybooks } from "./playbooks.js";
import { initPressFeedback } from "./pressFeedback.js";
import { initProblemLog } from "./problemLog.js";
import { initInstall } from "./install.js";
import { registerServiceWorker } from "./pwa.js";
import { remindersOnForNewWindowsInstall, startReminders } from "./reminders.js";
import { initRoutines } from "./routines.js";
import { initSetup } from "./setup.js";
import { Signals } from "./signals.js";
import { initSignalsUi, refreshSignalsUi } from "./signalsUi.js";
import { initSimpleMode } from "./simpleMode.js";
import { flushSave, load, state, subscribe } from "./store.js";
import { applyTheme, initThemeButton } from "./theme.js";
import { initToday, renderToday } from "./today.js";

// First, so a problem during startup gets recorded too.
initProblemLog();

load();
remindersOnForNewWindowsInstall();
applyTheme();
Signals.enabled = state.settings.detect;

// Cover the screen first if a PIN is set, before anything is drawn.
initLock();

initSheets();
initPressFeedback();
initThemeButton();
initNav();
initGround();
initToday();
initInstall(renderToday);
initSimpleMode();
initCare();
renderPlaybooks();
initRoutines();
initChat();
initSignalsUi();
initSetup();

subscribe(refreshSignalsUi);
startReminders(() => {
  renderToday();
  Signals.recompute();
});

// Write pending changes right away if the page is being hidden or closed.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushSave();
});
window.addEventListener("pagehide", flushSave);

registerServiceWorker();

if (!state.settings.welcomed && !isLocked()) openWelcome();
