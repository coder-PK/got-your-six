# Simulated users: 2026-11-10

First run of the agent personas from the validation plan (PLAN.md, item 9).

- **Where:** the student's app on localhost, in the built-in browser at phone size (375 × 812).
- **Starting point:** each persona began from a fresh first visit, with data cleared from outside the app.
- **Who played them:** Claude, acting only on what was on screen. Claude knows the app, so this is not a newcomer's view; a fresh agent would be a stronger check.

## Results

| Persona                   | Finish line                                                     | Result                                          |
| ------------------------- | --------------------------------------------------------------- | ----------------------------------------------- |
| First-time visitor        | Uses all four tabs and Ground me without being told how         | Pass, with snags                                |
| Distressed, late at night | Ground me in one tap from any screen                            | **Fail** when a form or the call screen is open |
|                           | Turns on dark mode without Setup                                | Pass                                            |
|                           | Sees nothing alarming                                           | Pass                                            |
| Medication-focused        | Adds a medication, ticks a dose, finds phone reminders          | Pass                                            |
| Skimming classmate        | Plan, Care and Talk make sense at first look, within three taps | **Fail** on Plan and Care, partly on Talk       |

## What each persona did and saw

### First-time visitor

1. The welcome showed both buttons without scrolling; tapped "Try it with sample data".
2. The sample-data banner listed four things to try. **It never mentions Talk**, so someone following it skips one of the four tabs.
3. Ticked the morning medication: "Late still counts", no confetti. **The sample doses are fixed at 8 AM and 9 PM**, so at most hours a newcomer never sees the on-time celebration.
4. Ask opened a clear list of reasons to call.
5. Plan: the banner says to tap "Walk me through it", but **that button is hidden inside folded playbooks that look like plain rows** with no arrow; had to guess to tap a title. Once open, the walk-through was clear and ended with confetti.
6. Care, "I need a refill": the call screen labelled **both** contacts "Best fit". The call details screen was clear. Call is a `tel:` link, not pressed (known not to work on a laptop).
7. Ground me: five clear choices; Breathe started a paced circle.
8. Talk: friendly intro; after sending "hi, rough day" it replied in red that Talk isn't switched on (expected on localhost).

### Distressed, late at night

- Ground me was one tap away on all four tabs.
- **With the add-medication form, Setup, or the call screen open, Ground me is covered and can't be tapped.** It takes two taps (close, then Ground me). The call screen has a red "Crisis line" button but no Ground me. This is close to Shamba's "panic button" request.
- Dark mode: one tap on the moon in the header turned the app and Ground me dark. On phones the button is an icon only.
- Nothing red or alarming on Today; crisis numbers are in small print at the bottom.

### Medication-focused (own data)

- "Start with my own", then "Add a medication" from the Getting set up card. The form was clear; saved with "Sertraline added."
- The dose appeared under Medication and in a Due now card. Ticking it gave the check pop, confetti and "Every dose today, taken."
- "Add reminders to my phone's calendar" sits under the list with an explanation (not pressed: it downloads a file).

### Skimming classmate

- **Plan:** Plan, open a playbook, "Send steps to today", and the app jumps to the Today tab ("Added 7 steps to today's list"). This is likely the 2026-10-27 "diverts to a scheduler" moment, still unchanged.
- **Care:** the subtitle says it "writes the opening line… then dials", but dialling does nothing on a laptop. "Best fit" is never explained, which matches Michael's question about where Care's suggestions come from.
- **Talk:** the note under the message box is 70 words. On localhost, you only find out Talk is off after typing and sending.

## Problems log

Empty after personas 3 and 4 (nothing crashed). Not checked after personas 1 and 2 before their data was cleared.

## Not checked

- A real phone.
- Talk replies (the claude.ai link).
- Pressing Call.
- The calendar download.
- Any persona played by an agent without knowledge of the app.
- How any of this feels to someone with PTSD.

## Suggested next steps (for the student to decide)

1. Make Ground me reachable in one tap from forms and the call screen.
2. Show that Plan's playbooks open (and maybe stop the jump to Today).
3. Explain or drop "Best fit"; make Care's "then dials" true (the pretend call screen is already planned).
4. Mention Talk in the sample-data banner.
5. Schedule a sample dose near the current time so the celebration shows.
