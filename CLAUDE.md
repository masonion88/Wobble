# Wobble

A training app for one person, used on an iPhone from the Home Screen.
**The one job:** open it, tap one button, and it runs the session until it is done.

The test for anything on screen: *does this help do the next set?* If not, leave it out.
When something is unclear, take the simpler option and list the choice in the PR.

## Never add
Accounts, a backend, analytics, streak numbers, badges, levels, XP, tips, pep talk, a tab bar,
an onboarding tour, notification code. Nothing in the app ever scolds. No comment on a missed day.
Quotes and facts live in rests only. Dares live on the last screen and as one line on Home until 4 AM.

## The repo is public
Never commit the owner's name, logs, exports or pain answers, or anyone else's name. The owner's
"Say it" lines stay on the phone. No place names next to dates in `plan.js`,
and no dates in `deck.js`: `afterDays` counts from the first open, which only the phone knows.

## Stack
- Plain HTML, CSS, ES modules. No framework, no build step, no runtime dependencies, no package.json.
- Vercel serves `main` as it is. The owner edits `plan.js` on a phone, so whatever is on `main` must run.
- `plan.js` all training data, with comments for a non-programmer. `deck.js` all cards and dares.
  `planMistake` in `engine.js` checks the plan at every start, so teach it any new kind of entry.
  `engine.js` pure logic: no DOM, no storage, time comes in as `now`. `app.js` screens, sound, wake lock.
  `store.js` saving. `sprites.js` turtle and scene. `sw.js` offline.
- A new file must be added to `FILES` in `sw.js` (a test checks). Editing a file needs no version bump.

## Check before every push
- `node --test` (rules, saving, files).
- `node tests/browser.mjs [folder]` plays the app and shows every card at 390 x 844 and 375 x 667. It can
  save screenshots.
  Needs Playwright on the computer. Look at the screenshots.
- `node tests/safari.mjs [folder]` plays updates, a typo in `plan.js`, no internet and the longest cards in Safari's
  engine. Needs `apt install webkit2gtk-driver xvfb dbus-daemon`. Not an iPhone, but it catches what Chrome never shows.

## iPhone facts
- No scheduled notifications without a push server. Don't try. The reminder is a phone alarm.
- No vibration. Every state change is a full-screen color change plus a sound.
- Timers come from timestamps, never from counting ticks.
- Wake lock on the first tap of a session and whenever the page is visible again. Refused: carry on.
  (Home Screen apps need iOS 18.4 for it.)
- Sound unlocks on a tap. `navigator.audioSession.type` is "ambient", or "playback" with
  "Beep in silent mode". iOS can leave a sound context stuck, so a tap may build a new one.
- Safe-area padding, no zoom, no pull to refresh, no text selection on buttons.
- Service worker: every start downloads all files as one set and uses only a complete set. When a new set does
  not start, the app goes back to the last one that did and Home says what is wrong. The page may reload itself
  only before the app has started, never during a session.
- Never use `modulepreload`. Safari then keeps the old `plan.js` in memory and runs it with the new `app.js`.
- iOS may ignore `orientation` in the manifest, so the phone on its side has its own layout at the end of `style.css`.
  There a card may go down to 18 px.
- Safari allows about 5 MB, and one curly quote makes every letter count double. `store.js` takes care of that.

## Screens
- Home is the only screen with a choice. After a missed training day the floor is the big button.
- One step fills the screen. Controls in the bottom third, at least 64 px tall. "End here" is always
  there, never asks if I'm sure, and leads to the same pain question.
- Save after every tap. A killed session comes back on the same step.
- WORK coral #FF6B5E, REST blue #8FD0F5, DONE yellow #FFD93B, all with ink #1F1A33.
  Ground #1B1A3A, text #FFF6E0. 3 px borders, hard corners. No gradients, blur, soft shadows or emoji.
- Pixelify Sans 700 for titles and big digits, system font for the rest, nothing under 17 px.
- Sprites are drawn at whole-number scales and move in 2 or 3 steps. Respect reduced motion.
- A dare makes someone's day lighter. It never embarrasses or tricks anyone.

## Rest cards
- A rest of 90 s or more shows one card, except its last 30 s, which only say "Breathe". The app picks it.
  One swap. No menu, no library, no browsing. Nothing is scored.
- **Never write a quote or a fact from memory.** Find a source, show the owner the link, wait for a yes.
  The owner's texts in `deck.js` stay exactly as they are: don't fix, shorten or reword them.
- An `id` in `deck.js` never changes and is never reused. Phones remember them.
- Planche days: Remember, Posture, Aura, Quote, Fact, Posture, Freestyle, Say it, then whatever I've gone
  longest without. Other days: Posture, then whatever I've gone longest without.
- At most one quote and one new fact in a session. Nothing repeats until its pile has run out, dares too.
- Remember shows only the question. A tap shows the fact with "Had it" (back in 7, 21, then 60 days) and
  "Lost it" (back next session). Skipping counts as neither.
- A posture move done in a rest is skipped in the posture block. Posture cards must never tire the next set.
- With a sore wrist no card puts weight on the hands (`onHands: true` in `deck.js`).
- With the phone upright, everything on a card screen is 22 px or larger. The text shrinks to fit, never below that.

## What counts
- A try: one kick-up, heel pull, planche set, HSPU set, dare done, later one climb. 0 s counts like 10 s.
  Warm-up, core and posture don't. In `plan.js` that is `counts: true`.
- Total tries only goes up.
- A day is kept by finishing the floor, or the handstand block, or 10 minutes of training.
- Never a miss: Sundays, travel days, pain days, anything before the first open.
- A day starts at 4 AM local time. Sessions store an ISO timestamp and the local date.
- No day ever holds both planche and climbing.
- The turtle can only do what the best kick-up hold allows (kick-ups only).

## Saved data
One versioned object. To change its shape: raise `VERSION` in `engine.js`, add one function to the end
of `STEPS`, and a test that loads the old shape. Never lose a session.
