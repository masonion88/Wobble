# Wobble

A training app for one person, used on an iPhone from the Home Screen.
**The one job:** open it, tap one button, and it runs the session until it is done.

During a set, clarity comes first. Before, between and after sets, it should be a joy.
When something is unclear, take the simpler option and list the choice in the PR.

## Never add
Accounts, analytics, streak numbers, badges, levels, XP, tips, pep talk, a tab bar, an onboarding tour.
One small mailbox on the server, for future me and nothing else. Nothing in the app ever scolds. No comment on a missed day.
Quotes and facts live in rests only. Dares live on the last screen and as one line on Home until 4 AM.
Finds are allowed. They are not badges: nobody earns more by doing better. See "Finds".

## The repo is public
Never commit the owner's name, logs, exports or pain answers, or anyone else's name. The owner's
"Say it" lines, his lines and the letter stay on the phone. Never commit a key or a push address. No place names next to dates in `plan.js`,
and no dates in `deck.js`: `afterDays` counts from the first open, which only the phone knows.

## Stack
- Plain HTML, CSS, ES modules. No framework. package.json exists only for the two functions in api/.
  The app itself has no dependencies and no build step.
- Vercel serves `main` as it is. The owner edits `plan.js` on a phone, so whatever is on `main` must run.
- `plan.js` all training data, with comments for a non-programmer. `deck.js` all cards and dares. `finds.js` the 36 finds.
  `planMistake` in `engine.js` checks the plan at every start, so teach it any new kind of entry.
  `engine.js` pure logic: no DOM, no storage, time comes in as `now`. `app.js` screens, sound, wake lock.
  `store.js` saving. `sprites.js` the turtle and its moves. `scene.js` everything painted behind the words.
  `wall.js` the wall and the two pictures. `sw.js` offline, and it shows a text that arrives.
  `future.js` what future me says and when, pure like `engine.js`. `post.js` the phone's side of the mailbox.
  `api/` the mailbox: `_mailbox.js` all its rules, `mailbox.js` and `ring.js` only plug it in. `vercel.json` the schedule.
- A new file must be added to `FILES` in `sw.js` (a test checks). Editing a file needs no version bump.

## Check before every push
- `npm ci` once, for the mailbox tests. Then `node --test` (rules, saving, files, the mailbox with a fake store and a fake push service).
- `node tests/browser.mjs [folder]` plays the app and shows every card at 390 x 844 and 375 x 667. It can
  save screenshots. `ONLY='the wall' node tests/browser.mjs` plays only the checks with that in their name.
  Needs Playwright on the computer. Look at the screenshots.
- `node tests/safari.mjs [folder]` plays updates, a typo in `plan.js`, no internet and the longest cards in Safari's
  engine. Needs `apt install webkit2gtk-driver xvfb dbus-daemon`. Not an iPhone, but it catches what Chrome never shows.

## iPhone facts
- An iPhone app cannot schedule a notification itself, so the mailbox on the server sends them. See "The mailbox".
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
  The scene fills the screen behind the buttons. Tapping it opens the wall.
- One step fills the screen. Controls in the bottom third, at least 64 px tall. "End here" is always
  there, never asks if I'm sure, and leads to the same pain question.
- After a session: pain question, the walk (3 to 6 s, a tap skips), the find, the wall, the dare, Home.
  Nothing else may add a tap.
- Save after every tap. A killed session comes back on the same step, the screens after a session too.
- Text needed during a set stays large, straight and high contrast. Words come first: the turtle gets the room they leave.

## Future me
- Me, at 80. He texts on training days until I answer, and he stands there when I open the app. He never does tricks.
- Home shows "Somebody wants to talk to you." on three days, then the label moves to More. "Can I text you?" is only asked
  from the Home Screen, and iOS only allows it straight from the tap: nothing may be waited for before `requestPermission`.
- `FUTURE` in `plan.js` holds his times. The second text is left out less than 3 h after the first, the last less than 2 h after the one before.
- None on rest days, travel days or days with pain. A kept day, "Not today", pain and Start stop the day. An early end brings the rest back.
- After 14 days without the app one goodbye, then silence. "Not today" is an answer: no reason asked, never counted, never brought up.
- He fills the screen on the first opening of a training day and after a tap on a text. One tap there starts the session.
  A session that is not finished comes first: then he stays away. He never appears during one.
- His lines, the owner's lines and the letter are shown word for word. No line comes back until its list has run out.
  About every fifth visit he shows one sentence of the letter. At most every third kept day he says thanks on the last screen.

## The mailbox
- The phone does the thinking: `replan` makes the next 14 days, `keep()` in `app.js` calls it after every change, and `post.js` brings
  the whole list, which replaces the old one. Nobody waits for it, and nothing about it shows up during a session.
- Only the push address, the messages with their times, and a random key leave the phone. No tries, no pain, no letter, no logs.
  The key and the push address are kept apart from the saved object (`wobble-mailbox`), so the export never holds them.
- `api/mailbox.js`: GET gives the public push key, POST takes the list. The first phone claims the mailbox, and only a hash of its key is stored.
  A new phone, or the app deleted and added again, is refused until `mailbox-production.json` is deleted in Vercel, Storage.
- `api/ring.js` runs every 15 minutes and has no public address. Hobby allows 5,000 runs a month, so never more often. A run can be late by
  15 minutes, or come twice: a message is marked as sent before it is sent. More than 45 minutes late, it is dropped.
- One private Blob store, read without the cache. Hobby allows 10,000 simple and 2,000 advanced operations a month, then it locks the store
  for 30 days: one read a run, and a write only when something is due.
- Previews have files of their own (`…-preview.json`), and schedules don't run there by themselves.
- Texts are Declarative Web Push. `sw.js` has a handler that shows the same text. It never stores anything from `/api`.
- Without a store the mailbox answers 503, and everything else works.

## The look: punk poster, printed in riso ink
- Pink #FF4FA3, light pink #FF8FC4, coral #FF6B5E, yellow #FFD93B, gold #FFC23B, blue #3D5AFE, sky #8FD0F5,
  deep blue #25257A, ink #1F1A33, cream #FFF6E0. WORK is coral, REST sky, DONE yellow, the reveal blue, all with ink text.
- No white backgrounds, no big empty area of one flat color. Edges are pixel dots and broken lines (`dot` in `scene.js`).
  Never a smooth gradient, blur, a soft shadow or emoji. 3 px borders, hard corners.
- Shadows are a solid ink copy, 6 px down and right. A pressed button drops onto it. Tape labels are cream and tilted 1 to 3 degrees.
- Pixelify Sans 700 for titles, never for digits (`unicode-range` keeps them out) and without ligatures.
  Digits are the heavy system font, all the same width. The rest is the system font, nothing under 17 px.
- Cut-out letters (`cutout`) only for a new best, "Done", and the name of a find. Never for instructions. A word never breaks.
- Sprites are drawn at whole-number scales and move in 2 to 4 steps. The rays hold still during a set.
- With reduced motion nothing shakes, turns or scrolls, the walk is left out, and every step still works.
- The turtle's sounds stay well below the timer's, and there are none during a hold. What it does never delays a rest or blocks a tap.
- A canvas view paints only when its `key` changes. Keep it that way, for the battery.

## Finds
- One for every kept day, in the order of `finds.js`. Never two in a day, a floor day counts the same as a full one.
  After a missed day the same shape waits, and nothing mentions the miss.
- An `id` never changes and the order never changes: phones remember them. New ones go at the end.
- Up to 36 x 36 pixels, the poster's flat colors, 1 px ink around, 1 px white around that. Original designs only.
- The wall saves where each one hangs (`x` and `y` from 0 to 1), its turn, and the order: the last one touched is on top.
- Pictures for the share sheet are made before the tap, because iOS only shares straight from a tap.
- `SEASON` in `plan.js` holds the two dates on the poster. "Print it" shows up once its last day is trained or over.

## Dares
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
