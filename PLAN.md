# Project Plan

<!-- Claude keeps this file current; see "Keeping PLAN.md" in CLAUDE.md. -->

## The App

**Got Your Six** helps people with PTSD from a traumatic event get through ordinary daily tasks that have become hard: taking medication on time, starting a task that feels too big, making a phone call, getting out the door, reaching a clinician, and calming down when things escalate. The student wants it for people in general with PTSD, not only veterans. It started as a claude.ai prototype built in the September 15–29 Tuesday activities (https://claude.ai/artifact/LSBfv4XkRTe3UF8L7yC11R) and is now a real web app a classmate can open from a link.

Milestone: a classmate opens a link, taps "Try with sample data", and can use all four tabs and Ground me without being told how.

## Done

(Nothing is marked done until the student has tried it in the running app.)

- 2026-10-13 — Finishing a task celebrates: the check pops, the row glows, confetti, a short encouraging message, and a "2 of 3" count with a progress bar on Today. Student tried it with sample data.
- 2026-10-27 — Make your own routine in Plan: name, numbered steps (Enter adds the next one), an optional "why"; then Walk me through it, Send steps to today, Edit, and Delete with Undo, like the built-in playbooks (now under "Ready-made"). Saved with everything else and in backups. Student made one and walked through it.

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

1. **Deploy to Vercel** so a classmate can open a link: import the GitHub repo, add `ANTHROPIC_API_KEY`, set a spend limit in the Anthropic Console (steps in README). Needs the student, since it is their accounts and key.
2. Student tries the app (sample data, then their own), and we fix what they find.
3. Act on the rest of the 2026-10-27 classmate feedback (Shamba and Michael tried it on the student's laptop; see Decisions). Points not yet addressed:
   - Plan felt like it "diverts to a scheduler": Send steps to today jumps straight to the Today tab.
   - Shamba asked for a panic button. Ground me is meant to be that, but wasn't recognised as one. Shamba also wanted the colours for symptoms changed.
   - Michael couldn't tell where the Care tab's suggestions come from.
   - Michael wanted Talk to take actions in the app. It can already add tasks and medications, but he didn't discover that.
   - From a simulated first-time user: what "Losing it" on the check-in scale means and what choosing 4 or 5 does; whether data is saved after closing the tab; how to edit a note.
   - Later, share the deployed link so a classmate can try it on their own device.
4. Test the installed PWA and calendar reminders on a real phone.
5. More features that keep people engaged. The student's partner tried the app, and the interactive, engaging part was what they noticed most, so the student wants to build more of it. One idea: celebrate calm moments too, such as finishing a Ground me exercise or making a call from Care.
6. Maybe: make sample data easier to find after the first visit (see Problems).
7. Later, if wanted: true push notifications while the app is closed (needs a server that schedules them), an Android app for stronger reminders, a name that fits a general audience, per-person feedback form.

## Decisions

- **2026-10-06 — Web app first (PWA).** A link is the easiest way for a classmate to try it, it runs on the student's Windows laptop, and it keeps the existing code. Alternative considered: Android, which gives stronger reminders but needs an emulator or phone and no link to share. Revisit if reminders prove too weak.
- **2026-10-06 — Audience is people with PTSD in general, not only veterans.** The student chose this. Wording that assumed a veteran (VA appointment, "the truck", Veterans Crisis Line first) was generalized. VA numbers stay as optional extras, and 988 comes first for everyone (veterans press 1). The name "Got Your Six" is a military phrase and was kept for now; it may not fit a general audience (Next, item 5).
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
- **2026-10-27 — First change after classmate feedback: custom routines in Plan.** The student chose this. Claude suggested starting with making Plan easier to understand (its feedback was mostly about features not being recognised) and agreed that custom routines make Plan feel like the user's own. Kept to that one change; the rest of the feedback is under Next, item 3.

## Problems

- **2026-10-06 — Node.js was not installed.** Installed with `winget install OpenJS.NodeJS.LTS --source winget` (the default winget source failed with a certificate error). A new terminal is needed to see `node` on the PATH.
- **2026-10-06 — Git did not know who the student is,** so the first commit was refused. Set a repository-only name and email.
- **2026-10-06 — Crisis messages broke the next chat request.** After a crisis phrase, the page adds its own reply to the history, so the request to Claude ended with an assistant message and the server rejected it ("bad_request"). Found by driving the real screens. Fixed with `buildHistory` and a regression test (`src/chatHistory.test.ts`).
- **2026-10-06 — A closing page re-saved old data.** The "save now" step on page close kept firing after the timer had already run, so it could write stale state back. Fixed by clearing the pending marker once the save runs.
- **2026-10-06 — Service worker not verifiable here.** The built-in browser blocked registering the service worker, so offline mode and install are untested. Must be checked in a normal browser after deploying.
- **2026-10-13 — Confetti piled up in a hidden tab.** A browser tab in the background can pause animations, so the "animation finished" event that removed the confetti never fired. Now a timer removes it after 2 seconds (the same for button ripples).
- **2026-10-13 — Student couldn't find "Try with sample data".** It is only on the welcome screen, which appears just the first time a browser opens the app. Workaround: Setup → Load sample data. Not fixed yet (Next, item 6).
