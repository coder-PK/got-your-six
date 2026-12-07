# Project Plan

<!-- Claude keeps this file current; see "Keeping PLAN.md" in CLAUDE.md. -->

## The App

**Got Your Six** helps people with PTSD from a traumatic event get through ordinary daily tasks that have become hard: taking medication on time, starting a task that feels too big, making a phone call, getting out the door, reaching a clinician, and calming down when things escalate. The student wants it for people in general with PTSD, not only veterans. It started as a claude.ai prototype built in the September 15–29 Tuesday activities (https://claude.ai/artifact/LSBfv4XkRTe3UF8L7yC11R) and is now a real web app a classmate can open from a link.

Milestone: a classmate opens a link, taps "Try with sample data", and can use all four tabs and Ground me without being told how.

## Done

(Nothing is marked done until the student has tried it in the running app.)

- 2026-10-13 — Finishing a task celebrates: the check pops, the row glows, confetti, a short encouraging message, and a "2 of 3" count with a progress bar on Today. Student tried it with sample data.
- 2026-10-27 — Make your own routine in Plan: name, numbered steps (Enter adds the next one), an optional "why"; then Walk me through it, Send steps to today, Edit, and Delete with Undo, like the built-in playbooks (now under "Ready-made"). Saved with everything else and in backups. Student made one and walked through it.
- 2026-11-05 — Dark mode button in the header on every screen (moon or sun icon; the word shows on wider screens). Dark mode already existed but was buried in Setup. The choice is remembered. Student asked for it after light mode hurt their eyes at night, and used it.
- 2026-11-12 — Practice call screen: on a computer, the big Call button on Care's call screen opens "Practice call: Calling …" with the number, extension and a timer, then End call leads to "How did it go?". On phones the button still dials for real. Student tried it and liked the after-call notes.
- 2026-11-19 — Care team contact check: names must be letters (plus spaces, periods, apostrophes, hyphens, &, commas and brackets), phone numbers must look real, extensions numbers only; wrong boxes turn red with a message and nothing is saved. Student tried it.
- 2026-11-27 — Phone numbers US-only (10 digits, or 11 starting with 1). On a computer, the Call button beside each contact opens the practice call, and the 911 button opens a "Call 911 now" screen saying the computer can't call and to use any phone, with a link to 988 (never a pretend call; phones still dial). Student checked both.
- 2026-11-27 — Getting help on a computer and fixes from the simulated-user report. Every call and text link (crisis sheet, Care's nurse and VA rows, Ground me's call buttons) opens an honest "use your phone" screen with the number large, the 988 online chat where it applies, and a way back; the lock screen shows the chat link directly; phones still call and text for real. Ground me button at the top of every form, Setup and the call screen (a half-filled form is dropped, the student's choice). Plan playbooks show an arrow and a hint, and "Send steps to today" stays on Plan with a "See Today" button. "Best fit" became "Usually handles this" with an explanation; Care's subtitle no longer promises to dial; the sample banner suggests Talk only where it works; the first sample dose is due a few minutes before loading; practice calls are marked in Recent calls. The student checked these and confirmed sample data, Ground me from a form and staying on Plan.
- 2026-11-27 — A routine sent from Plan arrives on Today as one step-by-step item ("Getting through the store · 2 of 7"): steps in order, only the next one tickable, the last ticked one untickable for misclicks, the square beside the name ticks itself when done, and "Walk me through it" picks up where they left off. Finished tasks leave Today about 2 seconds after the tick and go under "Done today (n)", where a mistake can be unticked; "See history" shows the last 14 days of finished and unfinished tasks. The student checked all of it.
- 2026-11-27 — Late-night doses count for the right day: an evening dose ticked after midnight is last night's (on time if within an hour, shown in Due now as "last night"), and tonight's dose stays untaken. The student tested it by setting their laptop's clock to 12:10 AM.
- 2026-11-27 — The claude.ai link (https://claude.ai/artifact/JBVgUhkHV7tomtb8SnwhXR) republished with everything up to the late-night dose fix.
- 2026-11-29 — "Are you sure?" asked inside the app instead of the browser's pop-up (which claude.ai blocks): removing a medication or care team contact, loading or clearing sample data, restoring a backup, erasing everything, and "Forgot your PIN?" on the lock screen. "Keep" is the main button; the action is in red. The student checked Keep and Remove.
- 2026-11-29 — Ground me reads as the panic button ("Ground me / panic? tap here") and one tap starts the breathing pacer, with "Try something else" for the other exercises. Talk's welcome shows tappable examples of what it can do (add a task, add a medication, break something into steps). Notes can be edited by tapping them. The student checked all three. The claude.ai link was republished with them (version 4).
- 2026-12-01 — Fixes from the student's first iPhone test, inside the claude.ai link. Call buttons (which claude.ai blocks) show the number large with "Copy number" and "Try calling"; on the app's own website a phone still dials, and a computer still gets the practice call or "use your phone" screen (now with Copy number too). "Add reminders to my phone's calendar" (claude.ai won't save calendar files) lists the reminders with "Copy reminders". Download a backup goes through claude.ai's own save prompt (the page declares the `downloads` capability). Talk opens at the top or on the latest message instead of in empty space below. The student checked all four on their iPhone. The claude.ai link was republished with them (version 5).
- 2026-12-01 — A Windows app (Electron). `npm run dist:desktop` builds `release/Got Your Six Setup 0.1.0.exe`; it installs without setup screens, adds Got Your Six to the Start menu and desktop, and opens in its own window. Talk asks for the person's own Anthropic API key (checked with Anthropic, stored encrypted on that computer, removable in Setup and by Erase everything), or "I don't have an API key" opens the claude.ai version in the browser and is remembered. The student installed it, used sample data on all four tabs and Ground me, and tried "I don't have an API key", which opened the claude.ai version. Not yet tried: a real key's replies. Classmates without a key need the claude.ai link shared first.
- 2026-12-06 — Simple mode, for days when the full app is too much. "Switch to simple mode" at the top of Today (or Setup) leaves only Due now, medications, today's tasks, Talk, Ground me and a red "Call for help now" button that opens the crisis lines (988, 911, Veterans Crisis Line, the person's own contacts). Plan, Care, notes, the check-in and the getting-started cards are hidden, nothing is deleted, and "Show everything" at the top brings it all back. It is remembered after closing. The student tried it, then asked to move the switch to the top, add the help button and keep today's tasks, and checked those too.
- 2026-12-06 — Reminders in the Windows app after the window is closed. Closing hides it and it keeps running with an icon by the clock (behind the ^ on Windows 11); clicking the icon opens it, right-clicking gives "Quit (medication reminders stop)". Clicking a reminder opens Today. Medication notifications start on for a new Windows install. The student set a medication a few minutes ahead, closed the window, got the reminder on time and opened the app from it. The one-time "still running" message reaches Windows but never pops up on the student's laptop (see Problems); the student doesn't mind.
- 2026-12-06 — Medication checks and editing. Names that look like random typing ("werty"), symbols, numbers only, over 60 characters or a second copy of the same name are refused with a red message; doses must be an amount and a unit ("2 mg", "1 tablet", "half a tablet") or blank; up to 8 times a day. A name not on the built-in list of about 640 medicines gets a warning, "doesn't match any medicine we know", with "Use Sertraline"-style suggestions for misspellings and "Save anyway". Talk follows the same rules. Tapping a medication's name on Today opens it for editing (doses already ticked stay ticked). The student edited a medication and chose the warning over blocking.

## Built, waiting for the student to try (2026-12-06)

- Quick wins from the simulated-user report and the "take responsibility" lesson: a line under the check-in explaining the 1–5 scale ("Losing it" means overwhelmed; 4 or 5 opens Ground me); "saved on this device as you go, so closing the app doesn't lose anything" on the welcome screen, Today's footer and Setup's backup section; "Look around with sample data first" in Today's "Getting set up" card; the nine small icons redrawn from scratch (their source was unknown); an MIT `LICENSE` file. Checked by Claude in the browser and by tests.

## Built, waiting for the student to try (2026-10-30 to 2026-11-10)

- Talk on claude.ai: Got Your Six published as a claude.ai artifact (https://claude.ai/artifact/JBVgUhkHV7tomtb8SnwhXR, private until shared) where Talk uses each visitor's own Claude account. `npm run build:artifact` rebuilds it. That copy is behind the app on localhost (no Problems log, dark mode button, practice call or contact check yet) until it is republished.
- Problems log: crashes and Talk failures show a red message and are recorded in Setup → Problems log with a repeat count, never with what anyone typed. The student looked and saw it doesn't catch bad data (it only sees crashes); the red message itself hasn't been seen by the student yet.
- Simulated-user run (Claude playing four personas): report in `checks/walkthrough-2026-11-10.md`.

## Built, waiting for the student to try (2026-10-13)

Checked by Claude (72 tests, typecheck, build, driven in a browser); the student has only tried the task celebration above.

- Every button squeezes slightly and ripples when pressed. Every button in the app was clicked in an automated pass: none was broken or threw an error. Send in Talk with an empty box now shakes the box instead of doing nothing.
- Medication on time (within an hour either side) gets confetti and a rotating encouraging line. Late gets "Late still counts" with no confetti; more than an hour early shows when it's due, with Undo.
- Bigger celebrations: every dose of the day taken, everything on today's list done, a playbook walk-through finished.
- A "N-day streak" chip under Medication after two or more days with every dose taken.
- Undo after removing a task or a note.
- Setup switches: celebrations on/off, and a soft chime (off by default).

## Built, waiting for the student to try (2026-10-06)

Everything below was built and checked by Claude (62 automated tests, strict typecheck, production build, and a walk through the screens in a browser). None of it has been tried by the student yet.

- Prototype ported from one 2,500-line HTML file to a Vite + TypeScript project with a README (`src/`, `server/`, `api/`, `shared/`).
- "Try with sample data" on a first-run welcome sheet, a sample-data banner with four things to try, and a "Getting set up" checklist for people using their own data.
- Talk (the Claude chat) goes through a serverless function (`api/chat.ts`) so the API key stays on the server. Tools (add task, add medication, save a clinician, open call screen, open Ground me) run in the browser.
- Reminders: due-now card, notifications through the service worker, and a downloadable calendar file (.ics) with one daily alarm per medication time.
- Installable PWA: manifest, icons, offline service worker (not yet tested in a real browser; see Problems).
- Backup: download and restore a JSON file of all data.
- Optional PIN screen lock (PBKDF2-hashed, slows down repeated guesses, has a "forgot PIN: erase everything" way out and a 988 link on the lock screen).
- Wording generalized for anyone with PTSD; 988 first everywhere, with the Veterans Crisis Line and VA numbers as extras (a "I'm a veteran" setting controls the Care tab's VA numbers).
- Tests for the crisis-phrase detector, signals, calendar file, PIN, backups, sample data, chat history, and the chat server.

## Next

1. **A public link for other devices.** The student's group suggested Lumen (2026-11-03). Waiting on the student: what Lumen is, who pays for it, and whether others may use their access. The student declined an Anthropic API key on their own account (see Decisions).
2. **The claude.ai version:** republished 2026-12-01 (version 5). It's private until shared from the page's Share button. Behind since 2026-12-06: simple mode, the medication checks and editing, and the quick wins aren't in it yet.
3. Act on the rest of the 2026-10-27 classmate feedback (Shamba and Michael tried it on the student's laptop; see Decisions). Points not yet addressed:
   - ~~Plan felt like it "diverts to a scheduler"~~: addressed 2026-11-27 (sending steps stays on Plan, and a routine arrives on Today as one step-by-step item).
   - ~~Shamba asked for a panic button~~: addressed 2026-11-29 ("Ground me / panic? tap here", one tap starts breathing). Shamba also wanted the colours for symptoms changed (left as they are: nobody knew what Shamba meant, and the student likes the current colours).
   - ~~Michael couldn't tell where the Care tab's suggestions come from~~: addressed 2026-11-27 ("Usually handles this" plus a line explaining suggestions come from the kind of contact saved).
   - ~~Michael wanted Talk to take actions in the app~~: it already could; since 2026-11-29 Talk's welcome shows tappable examples of adding a task and a medication.
   - From a simulated first-time user: ~~what "Losing it" on the check-in scale means and what choosing 4 or 5 does~~ and ~~whether data is saved after closing the tab~~ (both explained on screen since 2026-12-06); ~~how to edit a note~~ (tap it, since 2026-11-29).
   - Later, share the deployed link so a classmate can try it on their own device.
4. Test the installed PWA and calendar reminders on a real phone (see Validation plan, items 5 and 12).
5. More features that keep people engaged. The student's partner tried the app, and the interactive, engaging part was what they noticed most, so the student wants to build more of it. One idea: celebrate calm moments too, such as finishing a Ground me exercise or making a call from Care.
6. ~~Maybe: make sample data easier to find after the first visit~~: addressed 2026-12-06 ("Look around with sample data first" in Today's "Getting set up" card).
7. Later, if wanted: a version for nurses or other carers to keep track of the people they look after, instead of veterans managing everything themselves (the student's idea, 2026-12-02; it needs shared data, accounts and privacy rules); true push notifications while the app is closed (needs a server that schedules them), an Android app for stronger reminders, a name that fits a general audience, per-person feedback form.

## Validation plan

How agents and people check that the app actually works, from single features up to someone using the shared link. The student put this together on 2026-11-10 from a brainstorm with Claude and ideas traded with classmates. Each entry says what it catches and what it misses.

**Running first (week of 2026-11-10): agent personas (simulated users).** The student chose these because they fit the app best: it is for people who may be overwhelmed, tired or in a hurry.

### Agent-written tests

1. **Automated behavior tests** (`npm test`). Checks for behaviors such as late-dose handling and backup recovery, run after every change to catch logic regressions. They miss behaviors nobody specified, and wrong assumptions the tests share with the code.
   - _Time and dose calculations:_ doses around midnight are covered (`src/doseMidnight.test.ts`, 2026-11-27; the suspected bug was real, see Problems). Still to add: daylight-saving days, when a dose shows as due and notifications don't repeat, and the number Call dials with an extension.
2. **Typecheck, build and formatter.** Catch missing pieces, syntax errors and code that can't run. They don't show the app behaves correctly.
3. **Click-every-button checks** (to build). Load the app with sample data, press every button on every tab, and fail when an interaction throws an error. Add checks for known bugs: a numeric contact name is rejected, and Call opens the call screen.
4. **Real-browser flow tests with screenshots** (to build, with Playwright). Set paths such as first visit, sample data, ticking a dose and making a routine, at phone and desktop sizes in light and dark mode; review the screenshots for layout, colour and flow failures.
5. **Cross-browser and device checks** (a classmate's idea). Different browsers, phone and desktop sizes, and device conditions, to catch layout, compatibility and interaction failures one browser or screen can hide. This app needs it because `tel:` call links do nothing on a Windows laptop, the medication time picker differs by phone, iPhone notifications and installing only work from Safari's Share menu, the calendar file opens differently per phone, and the phone's home bar can cover the tab bar. Claude can check sizes, themes and enlarged text in the built-in browser, and Firefox's and Safari's engines with Playwright, but not a real phone.
6. **Unit tests for money calculations** (a classmate's idea). Only if the project does money calculations. This app doesn't, so they don't apply; the same idea is used for time and dose calculations in 1.

### Agent-built instrumentation

7. **Problems log and error analytics.** Built: crashes and Talk failures are recorded in Setup with how often they repeat. To add: the recent actions before each problem (such as opening Care and pressing Call), never anything typed, so repeats and their steps can be studied later. It misses bad data and buttons that silently do nothing, and it stays on each device.

### Agent as a user

8. **Agent drives the running app.** Complete flows in a real browser at phone and desktop widths, light and dark mode, with screenshots and error monitoring. Catches broken screens and interactions, but only covers what it tries.

### Agent personas

9. **Simulated users with different user types** (a classmate's idea). An agent acts as one type of user per run, starting from a fresh first visit (data cleared) at phone width, to find confusing wording, crowded screens and hidden features. It estimates usability problems; it doesn't prove real users will struggle, and it can't feel what it's like with PTSD.
   - _First-time visitor, no instructions:_ uses all four tabs and Ground me without being told how (the milestone).
   - _Distressed, late at night:_ reads only headings, never opens Setup; reaches Ground me in one tap from any screen, can turn on dark mode, sees nothing alarming.
   - _Medication-focused:_ adds a medication, ticks a dose, finds how to get phone reminders.
   - _Skimming classmate:_ gives up after three taps without finding something; checks Plan, Care and Talk make sense at first look (the 2026-10-27 confusion).
   - _Output:_ a report per run in `checks/`, each finish line marked pass or fail, with what the persona saw and where it stalled.
   - _Limit:_ when Claude plays the personas it already knows the app. A fresh agent given only the address and the persona would be closer to a newcomer (10).

### Cross-agent review

10. **Fresh-session review by another agent.** A different model, agent or fresh session inspects the app without the builder's context and reports what the builder may overlook. Its independence can expose wrong assumptions and confusing behavior.

### Other

11. **The student uses the finished app.** Whether it does what was meant and feels right, including contacts and calling. It can miss confusion, because the student already knows how the app works.
12. **Friends run a real-device checklist.** On an iPhone, an Android phone and a laptop, using the shared link: sample data, doses, reminders, Ground me, dark mode, Plan, Call, reload, installing, and Talk. Each device's results are recorded in `checks/`. (localhost only opens on the laptop, so this needs the claude.ai link or the public link.)

## Decisions

- **2026-12-06 — An unknown medication name warns; it doesn't block.** The student preferred the warning. No list of medicines is complete (rare drugs, supplements, other countries' names), so blocking could stop someone saving a real medicine; random typing and doses without an amount and unit are still refused. The list is built into the app instead of looked up online (such as the US drug database, RxNorm), so medication names never leave the device. The student agreed to the limits (60 characters, 8 times a day).
- **2026-12-06 — Closing the Windows app keeps it running by the clock.** The student's finish line was a reminder arriving after closing the window. Alternatives: start with Windows (later, if wanted) or keep relying on the calendar file. Quitting is in the icon's right-click menu and says reminders stop.
- **2026-12-06 — Ask before installing packages.** The student asked for this after the "take responsibility" lesson, because packages that look safe may not be. Recorded under Standing corrections in CLAUDE.md, rather than as a permission setting.

- **2026-12-06 — Simple mode instead of a bigger redesign.** The student worried that the app has so many features it could confuse the people it is meant to help more than it helps them. A version for nurses would address that but needs accounts, shared data and privacy rules, too much before 2026-12-10. Simple mode was the smaller step Claude suggested and the student chose. The student's changes after trying it: the switch belongs at the top of Today because the bottom was too hard to find, a way to call for help is needed in an emergency because Care is hidden, and today's tasks stay.
- **2026-12-01 — A Windows app with Electron, alongside the website and claude.ai link.** The student wanted Got Your Six to be "an actual app that is downloadable on a PC", not just a claude.ai link. Electron was chosen (the student agreed) because it uses the Node tools already in the project and makes a real installer. Alternatives: Tauri (much smaller download, but needs Rust and Microsoft's build tools) and installing the website from the browser (no download file, and needs hosting first). The installer isn't signed (signing costs money every year), so Windows warns on first run.
- **2026-12-01 — Talk in the Windows app: the person's own API key, or claude.ai.** The student chose this: an API key if they have one, and an "I don't have an API key" option that switches to the claude.ai version. This keeps the student's rule that Talk never runs on their own account. Alternatives: hide Talk in the Windows app, or only link to claude.ai.
- **2026-10-06 — Web app first (PWA).** A link is the easiest way for a classmate to try it, it runs on the student's Windows laptop, and it keeps the existing code. Alternative considered: Android, which gives stronger reminders but needs an emulator or phone and no link to share. Revisit if reminders prove too weak.
- **2026-10-06 — Audience is people with PTSD in general, not only veterans.** The student chose this. Wording that assumed a veteran (VA appointment, "the truck", Veterans Crisis Line first) was generalized. VA numbers stay as optional extras, and 988 comes first for everyone (veterans press 1). The name "Got Your Six" is a military phrase and was kept for now; it may not fit a general audience (Next, item 7).
- **2026-10-06 — Chat goes through a serverless function.** The prototype's chat only worked inside claude.ai. A standalone app needs an API key, which must never be in browser code (CLAUDE.md, Security Basics), so a small server function holds it. It validates every request, caps sizes, and limits each visitor to 60 requests per 10 minutes (best effort, since each server instance keeps its own memory).
- **2026-10-06 — Chat model: Claude Opus 5.5 at low effort (the default for the Claude API tooling), overridable with `CHAT_MODEL`.** Opus is the most capable and the costliest; `claude-sonnet-5-5` is cheaper if the student wants. Claude's optional "server-side fallback on safety refusals" was not enabled because it could not be tested without a key; refusals instead show a short message pointing at Ground me.
- **2026-10-06 — Crisis phrases are handled by the page, not the model.** Kept from the prototype: if a message contains crisis language, the app shows the crisis lines itself, so it never depends on the model behaving correctly. The detector deliberately over-warns (even "I'm not suicidal" shows the lines).
- **2026-10-06 — Keep user data in the browser (localStorage), and say exactly what leaves it.** Privacy: nothing about health or medication is uploaded except what the person sends in Talk. Because Talk's context includes medications and tasks, that is on by default but has a switch in Setup, and the Talk tab says so in plain words. Cost: data is lost if browser data is cleared, so backup/export was added.
- **2026-10-06 — Reminders: PWA + calendar file instead of server push.** Real push while the app is closed needs a server that schedules messages. A daily-recurring calendar alarm (.ics) works on any phone with no server, so it comes first.
- **2026-10-06 — PIN lock is a privacy cover, not encryption.** Encrypting everything with the PIN would make a forgotten PIN destroy the data and complicate the app; the lock keeps casual viewers out and the Setup screen says plainly what it does not do.
- **2026-10-06 — Self-hosted fonts** (Fontsource) instead of Google Fonts, so the app works offline and does not send a request to Google every time it opens.
- **2026-10-06 — Slightly darker secondary text** (`--ink-3`) for better readability.
- **2026-10-06 — Collaboration style: Conversational.**
- **2026-10-13 — Celebrations are calm and warm, not big and bright.** The student chose this over full-screen confetti with sound and vibration, and over a minimal check-only version. Sudden noise or flashing can startle someone with PTSD, so the chime is off by default, confetti uses the app's soft colours, and devices set to reduce motion get only the message.
- **2026-10-13 — "On time" means within an hour either side of the scheduled time** (the student's choice over 30 minutes or any time that day). Late doses still get a kind message, never a scolding.
- **2026-10-13 — Streaks never shame.** The streak chip only appears at two or more days, an unfinished day doesn't reset it, and nothing ever says a streak was lost. Claude added this.
- **2026-10-30 — Talk uses each visitor's own Claude account, not an API key on the student's account.** The student didn't want their own credits spent on other people's messages. Alternatives considered: an Anthropic API key on Vercel with a spend limit (the student pays), or each visitor pasting their own key (almost nobody has one). Chosen: publish the app as a claude.ai artifact, where Talk runs on the visitor's account; visitors need a Claude account, and the standalone app's Talk stays off without a key.
- **2026-11-04 — The Problems log stays on the device and holds no typed text.** Sending visitors' logs to one place would need a server and would break the privacy promise without their consent. The app can't fix errors itself; the red message goes away on the next launch and the record stays.
- **2026-11-05 — A dark mode button in the header,** instead of only the setting in Setup, because the student couldn't find dark mode at night. Icon only on narrow screens so the title stays on one line.
- **2026-11-10 — Validation plan, with simulated users first.** The student built it from a brainstorm and classmates' ideas; personas fit an app for people who may be overwhelmed or tired. Money-calculation tests don't apply (no money in the app); time and dose tests stand in for them.
- **2026-11-12 — Practice calls only on computers; crisis numbers always real links.** A computer can't dial, so the big Call button there opens a practice screen; phones keep dialing for real so nothing that works breaks. 988 and 911 must never become pretend. Phone vs computer is decided by whether the main input is a finger, since touchscreen laptops also report touch.
- **2026-11-29 — Ground me is the panic button.** Shamba asked for a panic button and didn't recognise Ground me as one. The student chose a clearer label ("panic? tap here") and one tap straight into breathing, over a one-time tip. The colours for symptoms Shamba mentioned were left unchanged: nobody knew which colours were meant, and the student likes them.
- **2026-11-29 — Ask "Are you sure?" inside the app, everywhere.** claude.ai blocks the browser's confirm pop-up (it silently answers no), which left several buttons dead on the shared link. An in-app question works the same on every host and lets the safe choice ("Keep") be the obvious one.
- **2026-11-27 — A routine is one item on Today, and finished tasks move off the list but are logged.** The student found seven separate tasks confusing for something meant to be step by step, and chose one item with its steps inside over an item that only opens the walk-through or a group of separate tasks. They wanted finished tasks off the screen so it doesn't clog, with a record of what was and wasn't finished.
- **2026-11-19 — Contact names letters only; phone numbers US-only.** The student chose letters only (no store numbers in names) and, after seeing the 7–15 digit rule, US numbers only for now.
- **2026-10-27 — First change after classmate feedback: custom routines in Plan.** The student chose this. Claude suggested starting with making Plan easier to understand (its feedback was mostly about features not being recognised) and agreed that custom routines make Plan feel like the user's own. Kept to that one change; the rest of the feedback is under Next, item 3.

## Problems

- **2026-10-06 — Node.js was not installed.** Installed with `winget install OpenJS.NodeJS.LTS --source winget` (the default winget source failed with a certificate error). A new terminal is needed to see `node` on the PATH.
- **2026-10-06 — Git did not know who the student is,** so the first commit was refused. Set a repository-only name and email.
- **2026-10-06 — Crisis messages broke the next chat request.** After a crisis phrase, the page adds its own reply to the history, so the request to Claude ended with an assistant message and the server rejected it ("bad_request"). Found by driving the real screens. Fixed with `buildHistory` and a regression test (`src/chatHistory.test.ts`).
- **2026-10-06 — A closing page re-saved old data.** The "save now" step on page close kept firing after the timer had already run, so it could write stale state back. Fixed by clearing the pending marker once the save runs.
- **2026-10-06 — Service worker not verifiable here.** The built-in browser blocked registering the service worker, so offline mode and install are untested. Must be checked in a normal browser after deploying.
- **2026-10-13 — Confetti piled up in a hidden tab.** A browser tab in the background can pause animations, so the "animation finished" event that removed the confetti never fired. Now a timer removes it after 2 seconds (the same for button ripples).
- **2026-10-13 — Student couldn't find "Try with sample data".** It is only on the welcome screen, which appears just the first time a browser opens the app. Workaround: Setup → Load sample data. Fixed 2026-12-06 with a link in Today's "Getting set up" card.
- **2026-11-12 — The typecheck program vanished.** `tsc.exe` disappeared from `node_modules` partway through a session (cause unknown; possibly antivirus). A plain `npm install` said "up to date"; deleting `node_modules/@typescript/typescript-win32-x64` and installing again restored it (2026-11-19).
- **2026-11-27 — Late-night doses landed on the wrong day.** Found by a time-and-dose test from the validation plan. Every check assumed a dose belongs to the calendar day it's ticked on, so an 11:30 PM dose ticked at 12:10 AM was called "more than an hour early", was missing from Due now, and was logged for the new day, so that night's dose already looked taken and could be missed. Fixed with `doseOccurrence`: an evening dose (6 PM or later) ticked before 6 AM is last night's, and an early-morning dose (before 6 AM) ticked from 6 PM is tomorrow's; everything else stays on its own day. Due now says "last night" for those. Trade-off: from 6 PM, a missed dose scheduled before 6 AM that day stops showing as due. Tests in `src/doseMidnight.test.ts`.
- **2026-12-06 — Testing took over the installed Windows app's name.** When Claude ran the development copy and it showed a notification, Windows added an "Electron" Start menu entry with the same app ID as the installed Got Your Six. Windows then credited the real app's notifications to "Electron", and clicking one opened a blank Electron window, so the student thought only Electron was installed. Found with Windows' own notification history. Fixed by deleting that entry and giving the development copy its own ID (`edu.illinois.gotyoursix.dev`).
- **2026-12-06 — The "still running" message doesn't pop up.** Windows records it in its notification history every time, but no pop-up appears on the student's laptop, while medication reminders do pop up. Keeping hold of the message and sending it a second after the window hides didn't help. Cause unknown; left as is because the student doesn't mind.
- **2026-11-12 — "Is this a phone?" was wrong on touchscreens.** The app treated any touch-capable screen as a phone, so on a touchscreen laptop (and in the test environment) Call still did nothing. Fixed by checking whether the main input is a finger (`pointer: coarse`); `src/care.test.ts` covers it.
