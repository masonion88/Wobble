// future.js: me, at 80. When he texts, what he says, and when he stands there.
// Pure rules like engine.js: no screen, no storage, no network, the time comes in as "now".
// post.js brings the messages to the mailbox. What he knows is in state.future.

import { FUTURE } from './plan.js';
import { dayOf, addDays, weekday, minuteOf, kindOfDay, kept, questionDue } from './engine.js';

const MIN = 60000;
const DAYS = 14;                    // how far ahead he plans, and how long he keeps texting when I never open the app
export const LATE = 45 * MIN;       // a text this late is never sent. api/_mailbox.js says the same
export const LONGEST = 160;         // letters in one of his lines. The mailbox takes no more
export const LONGEST_NAME = 24;
const SLOTS = { first: 'MORNING', second: 'AFTERNOON', last: 'NIGHT' };

// Until I paste mine.
export const LINES = {
  first: ["It's you, at 80. Go kick up once for me.", "I'm not telling you how it goes. Go find out."],
  second: ["Still here. I've got time.", 'I asked nicely this morning.'],
  last: ["Ten minutes on the floor counts. Then I'll leave you alone."],
};
export const GOODBYE = "I'll stop texting. You know where I live.";
export const THANKS = ['Thanks. I still have those shoulders.', "That one's mine now.", 'I told the eight-year-old. He screamed.', "Good. I'll sleep well."];

// ================================================================ his lines

// Reads "His lines" as I typed them. mistakes are plain sentences for the screen, and those lines are left out.
export function readLines(text) {
  const out = { first: [], second: [], last: [], dates: {}, mistakes: [] };
  let list = null;
  text.split('\n').map((line) => line.trim()).forEach((line, i) => {
    if (!line) return;
    const heading = line.toUpperCase().replace(/:$/, '');
    if (heading === 'DATES') { list = 'dates'; return; }
    const slot = Object.keys(SLOTS).find((key) => SLOTS[key] === heading);
    if (slot) { list = slot; return; }
    const wrong = (why) => out.mistakes.push(`Line ${i + 1}: ${why}`);
    if (!list) return wrong('put MORNING, AFTERNOON, NIGHT or DATES above it.');
    let say = line;
    let date = null;
    if (list === 'dates') {
      const [, month, day, words] = /^(\d{1,2})\/(\d{1,2})\s*\|\s*(.+)$/.exec(line) ?? [];
      date = words && `${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      const real = date && new Date(`2028-${date}T00:00:00Z`);       // 2028 has a February 29
      if (!real || Number.isNaN(+real) || real.getUTCDate() !== +day) return wrong('write it like 1/12 | First climbing day.');
      say = words;
    }
    if (say.length > LONGEST) return wrong(`it is longer than ${LONGEST} letters.`);
    if (date) out.dates[date] ??= say;
    else if (!out[list].includes(say)) out[list].push(say);
  });
  return out;
}

// Mine, and the ones above for every list I left empty.
function linesOf(state) {
  const mine = readLines(state.future.lines);
  for (const slot of Object.keys(SLOTS)) if (!mine[slot].length) mine[slot] = LINES[slot];
  return mine;
}

// A list goes from top to bottom, and starts again only when all of it was said.
function use(said, slot, lines, text) {
  const used = said[slot] ?? [];
  said[slot] = [...(lines.every((l) => used.includes(l)) ? [] : used), text];
}
function nextLine(said, slot, lines) {
  const used = said[slot] ?? [];
  return lines.find((l) => !used.includes(l)) ?? lines.find((l) => l !== used.at(-1)) ?? lines[0];
}

// ================================================================ when he texts

export const firstTime = (state) => minuteOf(state.future.time) ?? minuteOf(FUTURE.first);
const sinceFour = (minute) => (minute + 20 * 60) % (24 * 60);      // a day starts at 4 AM

// The times of one day as [slot, minutes after midnight].
export function timesOf(state) {
  const out = [['first', firstTime(state)]];
  if (state.future.often === 'once') return out;
  for (const [slot, gap] of [['second', 180], ['last', 120]]) {
    const minute = minuteOf(FUTURE[slot]);
    if (sinceFour(minute) - sinceFour(out.at(-1)[1]) >= gap) out.push([slot, minute]);
  }
  return out;
}

// That minute on that day, by the clock where the phone is now.
function momentOf(day, minute) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d + (minute < 240 ? 1 : 0), Math.floor(minute / 60), minute % 60).getTime();
}

const hurt = (state, day) => state.sessions.some((s) => s.day === day && s.pain && s.pain !== 'no');

// A day he waits for me: training, and I have not trained, answered or hurt myself yet.
export const waitsOn = (state, day) => kindOfDay(state, day) === 'train' && !kept(state, day)
  && state.future.notToday !== day && !hurt(state, day);

// Works out the messages from now on: the next 14 days, then one goodbye.
function workOut(state, now) {
  const f = state.future;
  if (!f.met || !f.on) return [];
  const today = dayOf(now);
  const lines = linesOf(state);
  const said = { ...f.said };
  const out = [];
  for (let n = 0; n < DAYS; n++) {
    const day = addDays(today, n);
    if (!waitsOn(state, day) || (n === 0 && state.active)) continue;
    for (const [slot, minute] of timesOf(state)) {
      const at = momentOf(day, minute);
      if (at <= now || f.sent.some((m) => m.day === day && m.slot === slot)) continue;
      const dated = slot === 'first' && lines.dates[day.slice(5)];
      const text = dated || nextLine(said, slot, lines[slot]);
      if (!dated) use(said, slot, lines[slot], text);
      out.push({ at, day, slot, text });
    }
  }
  for (let n = DAYS; n < 2 * DAYS; n++) {
    const day = addDays(today, n);
    if (kindOfDay(state, day) !== 'train') continue;
    out.push({ at: momentOf(day, firstTime(state)), day, slot: 'bye', text: GOODBYE });
    break;
  }
  return out;
}

// Keeps the list up to date. Called on every start and after every change. Says whether anything he will text is new.
export function replan(state, now) {
  const f = state.future;
  if (f.notToday && f.notToday !== dayOf(now)) f.notToday = null;
  const due = f.list.filter((m) => m.at <= now);
  const before = JSON.stringify(f.list.filter((m) => m.at > now));
  if (due.length) {
    const lines = linesOf(state);
    for (const m of due) if (lines[m.slot]?.includes(m.text)) use(f.said, m.slot, lines[m.slot], m.text);
    f.sent = [...f.sent, ...due].slice(-9);
  }
  f.list = workOut(state, now);
  return JSON.stringify(f.list) !== before;
}

export const signed = (state) => (state.future.name ? `Future ${state.future.name}` : 'You, at 80');

// What the mailbox gets: times and words, nothing else. A text that is due right now may still be on its way,
// so it stays in for as long as it could be sent. The mailbox knows which ones it has sent.
export function mail(state, now) {
  const f = state.future;
  const today = dayOf(now);
  const due = f.met && f.on && !state.active && waitsOn(state, today) ? f.sent.filter((m) => m.day === today && m.at > now - LATE) : [];
  return [...due, ...f.list].map(({ at, text }) => ({ at, title: signed(state), text }));
}

// The 1 on the icon comes with the first text. It goes when the day is done, or on a later day.
export function badgeStays(state, now) {
  const f = state.future;
  const today = dayOf(now);
  return f.met && f.on && waitsOn(state, today) && f.sent.some((m) => m.day === today);
}

const clock = (minute) => `${(Math.floor(minute / 60) + 11) % 12 + 1}:${String(minute % 60).padStart(2, '0')}`;
export const niceTime = (minute) => `${clock(minute)} ${minute < 720 ? 'AM' : 'PM'}`;
export const testLine = (state) => `It works. See you at ${clock(firstTime(state)).replace(':00', '')}.`;

// ================================================================ meeting him

// Is "Somebody wants to talk to you." on Home? Three different days, then it moves to More.
export function knocks(state, now) {
  const f = state.future;
  const today = dayOf(now);
  if (f.met) return false;
  if (!f.knocks.includes(today)) {
    if (f.knocks.length >= 3) return false;
    f.knocks.push(today);
  }
  return true;
}

// Left alone on three days, so now the label is in More.
export const waitsInMore = (state, now) => !state.future.met && state.future.knocks.length >= 3 && !state.future.knocks.includes(dayOf(now));

// His three questions are done. He has been here today, so he doesn't come in again.
export function meet(state, now) {
  Object.assign(state.future, { met: true, on: true, step: 0, visit: dayOf(now) });
}

// ================================================================ the visit

// The first time I open the app on a training day, before I've trained.
export function visitDue(state, now) {
  const f = state.future;
  const today = dayOf(now);
  return f.met && f.on && f.visit !== today && !state.active && waitsOn(state, today)
    && !state.sessions.some((s) => s.day === today) && !questionDue(state, now);
}

// He is standing there. tapped is the time of the message I tapped, 'now' for a test, or null.
// About every fifth time he also has a sentence from my letter. Not next to a long line: there is no room for both.
export function comeIn(state, now, tapped = null) {
  const f = state.future;
  const today = dayOf(now);
  f.visit = today;
  f.visits += 1;           // since he last read to me
  const line = tapped === 'now' ? testLine(state)
    : f.sent.find((m) => m.at === +tapped)?.text
      ?? f.sent.findLast((m) => m.day === today)?.text
      ?? f.list.find((m) => m.day === today)?.text
      ?? linesOf(state).first[0];
  const letter = f.visits >= 5 && line.length <= 90 ? nextSentence(state) : null;
  if (letter) f.visits = 0;
  return { line, letter };
}

// The sentences of my letter, word for word.
export function sentences(text) {
  return [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)]
    .map(({ segment }) => segment.trim()).filter((s) => /\p{L}/u.test(s));
}
function nextSentence(state) {
  const f = state.future;
  const all = sentences(f.letter);
  if (!all.length) return null;
  const i = f.read % all.length;
  f.read = i + 1;
  return all[i];
}

// "Not today" is an answer. Says when he is back.
export function notToday(state, now) {
  const today = dayOf(now);
  state.future.notToday = today;
  for (let n = 1; n <= 2 * DAYS; n++) {
    const day = addDays(today, n);
    if (kindOfDay(state, day) !== 'train') continue;
    if (n === 1) return 'All right. Same time tomorrow.';
    const name = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' }[weekday(day)];
    return `All right. Same time ${n < 7 ? name : `on ${+day.slice(5, 7)}/${+day.slice(8)}`}.`;
  }
  return 'All right.';
}

// His line on the last screen, at most every third kept day. Asking twice on one day gives the same one.
export function thanksFor(state, now) {
  const f = state.future;
  const today = dayOf(now);
  if (!f.met || !f.on || !kept(state, today) || hurt(state, today)) return null;
  if (f.thanked !== today) {
    const since = new Set(state.sessions.filter((s) => f.thanked && s.day > f.thanked && kept(state, s.day)).map((s) => s.day));
    if (f.thanked && since.size < 3) return null;
    f.thanked = today;
    f.thanks += 1;
  }
  return THANKS[(f.thanks - 1) % THANKS.length];
}
