# Project Plan

<!-- Claude keeps this file current; see "Keeping PLAN.md" in CLAUDE.md. -->

## The App

**Got Your Six** helps people with PTSD from a traumatic event get through ordinary daily tasks that have become hard: taking medication on time, starting a task that feels too big, making a phone call, getting out the door, reaching a clinician, and calming down when things escalate. The student wants it for people in general with PTSD, not only veterans. It started as a claude.ai prototype built in the September 15–29 Tuesday activities (https://claude.ai/artifact/LSBfv4XkRTe3UF8L7yC11R) and is now being turned into a real web app a classmate can open from a link.

## Done

(Nothing is marked done until the student has tried it in the running app.)

## Next

1. Turn the single-file prototype into a Vite + TypeScript project with a README (2026-10-06, in progress).
2. "Try with sample data" so a classmate can test without typing real health information.
3. First-run walkthrough and getting-started card.
4. Chat that works outside claude.ai, through a serverless function that holds the API key.
5. Medication reminders that work better: installable PWA, notifications through the service worker, and a daily-alarm calendar file (.ics) per medication.
6. Backup (export/import) and an optional PIN screen lock.
7. Tests for the crisis-phrase detector and the other pure logic.
8. Later, if wanted: true push notifications while the app is closed (needs a server that schedules them), a phone app for stronger reminders, rename the app for a general audience.

## Decisions

- **2026-10-06 — Web app first (PWA).** A link is the easiest way for a classmate to try it, it runs on the student's Windows laptop, and it keeps the existing code. Alternative considered: Android, which gives stronger reminders but needs an emulator or phone and no link to share. Revisit if reminders prove too weak.
- **2026-10-06 — Audience is people with PTSD in general, not only veterans.** The student chose this. Wording that assumed a veteran (VA appointment, "the truck", Veterans Crisis Line first) is being generalized. VA numbers stay as optional extras, and 988 comes first for everyone (veterans press 1).
- **2026-10-06 — Chat goes through a serverless function.** The prototype's chat only worked inside claude.ai. A standalone app needs an API key, which must never be in browser code (CLAUDE.md, Security Basics), so a small server function holds it.
- **2026-10-06 — Crisis phrases are handled by the page, not the model.** Kept from the prototype: if a message contains crisis language, the app shows the crisis line itself, so it never depends on the model behaving correctly.
- **2026-10-06 — Keep user data in the browser (localStorage).** Privacy: nothing about health or medication is uploaded. Cost: it is lost if browser data is cleared, so backup/export is being added.
- **2026-10-06 — Reminders: PWA + calendar file instead of server push.** Real push while the app is closed needs a server that schedules messages. A daily-recurring calendar alarm (.ics) works on any phone with no server, so it comes first.
- **2026-10-06 — Collaboration style: Conversational.**

## Problems

(none yet)
