# Got Your Six

Got Your Six is a daily-life companion for people living with PTSD who find ordinary tasks hard: taking medication on time, starting something that feels too big, making a phone call, or calming down when things escalate. It is for anyone with PTSD, not only veterans. Everything you enter stays on your own device, except the messages you send in Talk.

It is a self-management tool, not treatment, medical advice or a crisis service. The crisis lines (988, 911 and the Veterans Crisis Line) are one tap away on every screen.

## Try it

Open **https://got-your-six.netlify.app/** on a phone or computer and tap **Try it with sample data**. A short tour offers to show you around.

- **Today:** your medications with a "due now" card, a task list, a quick check-in, and "One good thing" for the day.
- **Ground me:** breathing and other calming exercises. Works offline after your first visit.
- **Plan:** hard situations (the store, an appointment, a phone call, sleep) broken into small steps, plus routines you write yourself.
- **Care:** pick why you need to call a clinician and it writes your opening line. On a computer, you can practise the call.
- **Talk:** a chat that can add tasks and medications for you. It needs your own free key from Lumen, the University of Illinois's AI service, which takes an Illinois NetID. Everything else works without it.
- **Your garden:** the last week or four weeks of what you've done, grown as plants.
- **Simple mode** for hard days, and **dark mode**.

On an iPhone, the app shows how to add it to your home screen so it opens like an app. To get medication reminders while the app is closed, use "Add reminders to my phone's calendar".

## Run it from the code

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev       # then open http://localhost:5173
npm test          # unit tests
npm run build     # typecheck and build the website into dist/web/
npm run desktop   # on Windows: build the Windows app and open it in its own window
```

## Built with

TypeScript and [Vite](https://vite.dev), with no UI framework, and tests in [Vitest](https://vitest.dev). [Electron](https://www.electronjs.org) for the Windows app. Talk runs on [Lumen](https://lumen.ncsa.illinois.edu), called straight from the browser with each person's own key. The website is static files on [Netlify](https://www.netlify.com), and your data lives in the browser's `localStorage`.

## How it was made

I built Got Your Six by directing [Claude Code](https://claude.com/claude-code): I decided what to build and tried each feature in the running app, and Claude Code wrote the code. [PLAN.md](PLAN.md) records every feature, decision and problem along the way.

## License

MIT (see [LICENSE](LICENSE)). The Newsreader and Public Sans fonts are under the SIL Open Font License 1.1.
