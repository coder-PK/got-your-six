# Got Your Six

## The App

- **Vision:** Got Your Six is a daily-life companion for people with PTSD from a traumatic event who find ordinary tasks hard. It has medication reminders and a task list, step-by-step "playbooks" for things that are hard to start (the store, appointments, phone calls, sleep), a "Ground me" calming screen that works offline, a Care tab that writes the opening line for a call to a clinician, a garden that shows what was done over the last week or four weeks, and a chat (Talk) that can add tasks or medications and open those tools. It began as a claude.ai prototype (https://claude.ai/artifact/LSBfv4XkRTe3UF8L7yC11R). It is for people with PTSD in general, not only veterans; VA resources are optional extras.
- **Platform:** Web app (installable PWA), public at https://got-your-six.netlify.app/ (Netlify, static files only). Talk runs on each person's own free Lumen key (the University of Illinois's AI service), sent from the browser straight to Lumen. A claude.ai version runs Talk on the visitor's own Claude account, and a Windows app (Electron) also exists. All user data stays on the device (the browser's localStorage).
- **Current milestone:** Someone new opens the link, taps "Try with sample data", and can use all four tabs (Today, Talk, Plan, Care) and Ground me without being told how.

## Stack

- Vite and TypeScript (strict), no UI framework. `src/store.ts` holds the one copy of state; views redraw after `save()`.
- Tests: Vitest with jsdom. Formatting: Prettier.
- `server/` holds Talk's instructions and tools (`prompt.ts`), Talk on Lumen (`lumen.ts`) and on Claude (`chat.ts`); `shared/` holds types shared by the browser, server code and Windows app; `electron/` is the Windows app; `public/` has the manifest, service worker and icons.
- README.md is a short introduction for someone who has never seen the app. Keep it accurate enough for a fresh clone to build and run the app, and describe only features that work. Longer details (the Windows app, Smart App Control, deploying) live here and in PLAN.md.

## Commands

```bash
npm install
npm run dev             # local dev server (usually http://localhost:5173)
npm test                # unit tests (Vitest)
npm run typecheck       # TypeScript, strict
npm run build           # typecheck + production website build into dist/web/
npm run format          # Prettier
npm run build:artifact  # the claude.ai version, into dist/artifact/
npm run desktop         # build the Windows app and open it
npm run dist:desktop    # build the Windows installer into release/
```

- **Deploy the website:** `npm run build`, then drag the `dist/web` folder itself onto "Drop new files" on the site's page in Netlify, check it lists about 23 files, and publish. There is no automatic deploy on push.
- **Republish the claude.ai version:** see PLAN.md, Next, item 2.

## Keeping PLAN.md

`PLAN.md` is the project's running plan and history, and Claude keeps it. Read it at the start of every session. Update it whenever something below changes, and before committing at the end of a session, so a reader who never saw the conversation can follow the project from it.

- **The app:** what it does, who it is for, and why.
- **Done:** features that work, newest last, one line each.
- **Next:** what to build next, in order.
- **Decisions:** each significant choice with the reason and the alternatives considered, in the author's own terms.
- **Problems:** bugs or obstacles that took real effort, what caused them, and how they were resolved.

Keep entries short and dated. Don't invent progress or reasons; if a reason is unclear, ask. A feature isn't "Done" until the author has tried it in the running app, unless they say to skip that.

## Working Together

- **Collaboration style:** Conversational. Claude does most of the coding; the author guides direction and reviews results.
- **Learning:** When a new feature is added, briefly explain what happened and offer to go deeper into a concept. If the author says "tell me more", follow their curiosity as long as it lasts. When they show interest in a concept, ask what they already know, what interests them, and what they want to know more about.
- **Starting a feature:** ask how the author will know it works: what they'll do in the app and what they expect to see.
- **Finishing a feature:** check what you can yourself (tests, typecheck, build, driving it in a browser), then name one quick thing for the author to try in the running app and ask what happened.
- **When something is wrong:** ask what they saw before chasing their diagnosis.
- **When you make a choice they didn't ask for,** say so in a sentence so they can overrule it.

### Standing corrections

- Ask in chat before installing any package from the internet (`npm install`, `npx` of a new package, anything else), naming the package and why. Some packages that look safe are not. (2026-12-06)

## Conventions

- **Privacy first:** user data stays on the device. Only what's typed in Talk (plus an optional summary the person can turn off) leaves it. Nothing typed goes in the Problems log. Don't add anything that uploads health data.
- **Calm by design:** celebrations are soft (no sudden sound, flashing or big motion), nothing shames or scolds, and everything respects "reduce motion". Crisis lines (988 first) are reachable from every full-screen surface, are detected by the page rather than the model, and are never pretend calls.
- **Every state handled:** loading, empty, populated and error, with visible feedback for every action. Confirmations happen inside the app, never with the browser's pop-ups (claude.ai blocks them).
- **Code quality:** standard TypeScript style, formatted with Prettier; treat compiler warnings as bugs and fix the cause; descriptive names; no dead code or TODOs that won't get done.
- **Tests:** add a test with each feature that checks behavior a user would notice, and a regression test with each bug fix. Run `npm test` and `npm run build` before committing.
- **Security:** no secrets in source or git (`.env*` is ignored). Validate input; use HTTPS only; don't log keys or personal data.
- **Git:** commit when something works, one logical change per commit, with a message that says why. Never commit build output (`dist/`, `release/`) or secrets. Never force-push or rewrite history. The repository is public on GitHub at https://github.com/coder-PK/got-your-six (`origin`, branch `main`); push after each commit so GitHub always has the latest working version.
