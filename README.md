# Got Your Six

A daily-life companion for people with PTSD who find ordinary tasks hard. It's a web app you can install to a phone's home screen.

- **Today**: medications (with a due-now card), a task list, a quick check-in, and notes to your future self.
- **Talk**: a chat with Claude that can add tasks and medications, open the call screen, or open the grounding tools.
- **Plan**: hard situations (the store, an appointment, a phone call, sleep, getting out the door, crowds) cut into small steps.
- **Care**: picks the reason you need to call a clinician, writes the opening sentence, and puts your name, date of birth and medication list on screen before you dial.
- **Ground me**: breathing, five senses, orienting, muscle release and "change the room". Works with no connection.

It is a self-management tool, not treatment, not medical advice, and not a crisis service. The crisis screen (988, 911, and the Veterans Crisis Line) is reachable from every full-screen surface.

## Privacy

Everything you enter is stored in your browser (`localStorage`) on your device. The one thing that leaves it is what you type in **Talk**: those messages go to Claude through this app's server function, which does not store them. A short summary of medications, tasks and care team goes along unless the person turns that off in Setup. An optional PIN screen covers the app, but it is a privacy cover, not encryption.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). Everything works except Talk's real replies until you add an API key:

1. Copy `.env.example` to `.env.local`.
2. Put your Anthropic API key after `ANTHROPIC_API_KEY=`. Never commit this file (git already ignores it).
3. Restart `npm run dev`.

## Test

```bash
npm test          # unit tests (crisis detection, signals, backups, PIN, reminders, chat server)
npm run typecheck # TypeScript, strict
npm run build     # typecheck + production build into dist/
```

## Windows app

The same app, wrapped with [Electron](https://www.electronjs.org) into a program you install. Run these on Windows:

```bash
npm run desktop       # build it and open it in a window, to try changes
npm run dist:desktop  # build the installer: release/Got Your Six Setup <version>.exe
```

The installer is not signed, so the first time someone runs it Windows shows "Windows protected your PC". Click **More info**, then **Run anyway**. It installs for that Windows user only, adds Got Your Six to the Start menu and desktop, and opens it.

- **Data** stays on that computer, separate from the website and the claude.ai version. Setup's backup and restore move it between them.
- **Talk** uses the person's own key, entered in the Talk tab. First choice is a free key from **Lumen**, the University of Illinois's AI service (sign in at lumen.ncsa.illinois.edu with a NetID, then create a key on the profile page); Talk then runs on Lumen's open-weight models (`server/lumen.ts`: `ornith-1.0-35b`, with `gemma-4-31b-it` as a backup), which need no "Acknowledge" step. An Anthropic API key works in the same box (told apart by how it starts: `sk_` for Lumen, `sk-ant-` for Anthropic) and runs Talk on Claude. Either key is checked with its service, stored encrypted with Windows' own protection (Electron's `safeStorage`), and never handed to the page. Anyone without a key can choose "I'm not at Illinois and don't have a key", and Talk then opens the claude.ai version in their browser.
- **Calls** behave as on any computer: a practice call, or the number to call from a phone.
- **Reminders** keep coming after the window is closed: closing it hides it, and the app keeps running with an icon by the clock (the system tray). Click the icon to open it again; right-click it and choose Quit to stop it, which also stops reminders. Medication notifications are on by default on a new install.
- **Starting with Windows** is on by default: at sign-in the app starts by the clock with no window, so reminders work without opening it. Setup's "Start when Windows starts" switch turns it off; uninstalling removes it (`installer/uninstall.nsh`).
- **Smart App Control** (Windows 11) blocks unsigned programs it doesn't recognise. So the build leaves the program file exactly as Electron ships it (`asar: false` and `signAndEditExecutable: false` in `package.json`), which Windows does recognise. The cost: the program file, shortcuts and notifications show Electron's icon rather than ours, and Task Manager may list it as "Electron". Signing the app would remove that trade-off.

Never commit the `release/` folder (git ignores it). Share the installer from the repository's Releases page or a file link instead.

## Deploy (Vercel)

The app is static files plus one serverless function (`api/chat.ts`).

1. Sign in at [vercel.com](https://vercel.com) with GitHub and import this repository. The Vite settings are detected automatically.
2. Under **Settings → Environment Variables** add `ANTHROPIC_API_KEY` (and optionally `CHAT_MODEL`, see `.env.example`).
3. Deploy. Every push to `main` redeploys.
4. In the Anthropic Console, set a monthly spend limit for the key. The function limits each visitor to 60 requests per 10 minutes, but a spend limit is the real safety net.

## How it's built

| Path         | What it is                                                                                                |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| `src/`       | The app (TypeScript, no framework). `store.ts` holds the one copy of state; views redraw after `save()`. |
| `server/`    | The chat function's logic: request checks, rate limit, the call to Claude (official SDK).                 |
| `api/`       | The thin Vercel entry point for `/api/chat`.                                                              |
| `shared/`    | Types shared by the browser, the server and the Windows app.                                              |
| `electron/`  | The Windows app: the window, the encrypted API key, and the bridge the page uses (`preload.ts`).           |
| `public/`    | Web app manifest, service worker (offline), icons. `scripts/make-icons.mjs` redraws the icons.            |

Medication reminders: while the app is open it shows a "Due now" card and (if allowed) a notification. For alerts when it's closed, Setup and the Medication card can download a `.ics` calendar file with one daily alarm per time. The Windows app keeps reminding from the tray after its window is closed. On the web, true push notifications while the app is closed would need a server that schedules them and are not built yet.

## License

Got Your Six is under the MIT license (see `LICENSE`): anyone may use, change and share it, as long as they keep the copyright notice. The parts that came from elsewhere keep their own terms: the Newsreader and Public Sans fonts are under the SIL Open Font License 1.1, and the libraries in `package.json` under their own (MIT and Apache 2.0).
