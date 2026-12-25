// engine.js: all the rules, no screen. Nothing in here touches the page,
// the clock or the storage: the time always comes in as "now" (milliseconds).
//
// "state" is the one object that gets saved. Functions that change something
// change it in place. app.js saves it right after.

import { SETTINGS, PHASES, SEASON, FUTURE, WEEKS, BLOCKS, FLOOR, EXERCISES } from './plan.js';
import { DECK, DARES } from './deck.js';
import { FINDS } from './finds.js';

export const VERSION = 4;
const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;

const first = (x) => (Array.isArray(x) ? x[0] : x);
const last = (x) => (Array.isArray(x) ? x[x.length - 1] : x);
const range = (x) => (first(x) === last(x) ? `${first(x)}` : `${first(x)} to ${last(x)}`);
const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

// ================================================================ days
// A day is a string like '2026-12-24'. It starts at 4 AM local time.

export function dayOf(now) {
  const d = new Date(now);
  const early = d.getHours() < 4 ? 1 : 0;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - early)).toISOString().slice(0, 10);
}

export function addDays(day, n) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * 24 * HOUR).toISOString().slice(0, 10);
}

export function weekday(day) {
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date(`${day}T00:00:00Z`).getUTCDay()];
}

// '5:00 PM' or '17:00' as minutes after midnight, or null.
export function minuteOf(text) {
  const [, h, m, half] = /^(\d{1,2}):([0-5]\d)(?: ?([AP])M)?$/i.exec(`${text}`.trim()) ?? [];
  if (h === undefined || (half ? h < 1 || h > 12 : h > 23)) return null;
  return (half ? (h % 12) + (half.toUpperCase() === 'P' ? 12 : 0) : +h) * 60 + +m;
}

// ================================================================ the saved object

export function fresh() {
  return {
    app: 'wobble',
    version: VERSION,
    firstOpen: null,      // the first day I opened the app
    sessions: [],
    didDares: [],         // [{ at, day }], one try each
    dare: null,           // { id, text, day, swapped }
    active: null,         // the session that is running
    after: null,          // { id, day, stage: 'pain', 'walk', 'find', 'wall' or 'last', finished, kind }
    finds: [],            // [{ id, day, x, y, turn }], the one touched last at the end. x null = not on the wall yet
    pain: { wrist: null, elbow: null, finger: null, other: null },
    restDays: [],         // days I said something still ached
    phases: [],           // [{ day, week }], changes made in More. week null = by date
    used: {},             // what was already shown from each pile, until the pile runs out
    last: {},             // when each kind of card was last shown
    facts: {},            // { id: { due, had, lost, in, asked } }, when each fact comes back as Remember
    lines: [],            // my own "Say it" lines
    backupAt: 0,          // number of sessions when a backup was last offered
    settings: { loud: false, cards: true },
    future: {               // me, at 80. The rules are in future.js
      met: false, on: false,
      step: 0,              // how far his three questions got
      knocks: [],           // the days "Somebody wants to talk to you." was on Home, 3 at most
      name: '',             // what he calls me
      time: null,           // his first text of the day, like '08:00'. null = the one in plan.js
      often: 'answer',      // 'answer' (until I answer) or 'once'
      texts: false,         // I said yes to texts on this phone
      letter: '', draft: '',   // what I wrote to him. It never leaves the phone, except in the export
      read: 0,              // the next sentence of it he shows
      lines: '',            // "His lines", just as I typed them
      said: {},             // the lines used up in this round, for each list
      list: [],             // [{ at, day, slot, text }], what he will text
      sent: [],             // the last few that were due
      notToday: null,       // the day I said so, gone the day after
      visit: null, visits: 0,    // the last day he stood there, and how often since he last read to me
      thanked: null, thanks: 0,  // the last day he said thanks, and how often
    },
  };
}

// Older saves are brought up one version at a time.
// STEPS[0] turns version 0 into version 1, and so on. Add to the end, never edit.
const STEPS = [
  (d) => ({ ...d }),      // version 0 had no version number. The defaults below fill the rest.
  // Version 1 counted how often each card was shown, and kept one day per fact.
  ({ seen = {}, facts = {}, ...d }) => ({
    ...d,
    used: { freestyle: Object.keys(seen).filter((id) => id.startsWith('word:')).map((id) => id.slice(5)) },
    facts: Object.fromEntries(Object.entries(facts).map(([id, day]) => [id, { due: day, had: 0 }])),
    active: d.active ? { ...d.active, turn: 0, card: null } : null,
  }),
  // Version 2 had no finds. giveFinds() hands out the ones for the days already kept.
  (d) => ({ ...d, finds: [] }),
  // Version 3 had not met me at 80 yet. upgrade() fills in the rest of "future".
  (d) => ({ ...d, future: {} }),
];

export function upgrade(old) {
  let d = { ...old };
  for (let v = d.version || 0; v < VERSION; v++) d = { ...STEPS[v](d), version: v + 1 };
  const base = fresh();
  const out = { ...base, ...d };
  for (const key of ['pain', 'settings', 'future']) out[key] = { ...base[key], ...d[key] };
  for (const key of ['knocks', 'list', 'sent']) if (!Array.isArray(out.future[key])) out.future[key] = [];
  out.future.said = { ...out.future.said };
  for (const key of ['sessions', 'didDares', 'restDays', 'phases', 'lines', 'finds']) {
    if (!Array.isArray(out[key])) out[key] = [];
  }
  for (const key of ['used', 'last', 'facts']) out[key] = { ...out[key] };
  out.sessions = out.sessions.map((s) => ({
    kind: 'full', blocks: [], finished: false, done: [], ms: 0, log: [], swaps: [], pain: null, ...s,
  }));
  out.finds = out.finds.filter((f) => f && typeof f.id === 'string').map((f) => ({ day: null, x: null, y: null, turn: 0, ...f }));
  if (!out.active?.steps?.[out.active.i]) out.active = null;
  return out;
}

// Looks at a file before anything is replaced.
export function checkFile(text) {
  let d;
  try { d = JSON.parse(text); } catch { return { ok: false, why: 'This is not a Wobble file.' }; }
  const good = d && typeof d === 'object' && d.app === 'wobble' && Array.isArray(d.sessions)
    && d.sessions.every((s) => s && typeof s.day === 'string' && !Number.isNaN(Date.parse(s.startedAt))
      && (s.log === undefined || Array.isArray(s.log)));
  if (!good) return { ok: false, why: 'This is not a Wobble file.' };
  if (d.version > VERSION) return { ok: false, why: 'This file comes from a newer Wobble. Open the app online first.' };
  const data = upgrade(d);
  return { ok: true, data, holds: summary(data) };
}

export function summary(state) {
  const days = state.sessions.map((s) => s.day).sort();
  return { sessions: days.length, tries: totalTries(state), from: days[0] ?? null, to: days.at(-1) ?? null };
}

// ================================================================ is plan.js all right?
// Looked at once at every start. Returns the first mistake in plain words, or null.

export function planMistake() {
  const number = (x) => Number.isFinite(x) && x >= 0;
  const amount = (x) => number(x) || (Array.isArray(x) && x.length === 2 && x.every(number) && x[0] <= x[1]);
  const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d));
  const needs = { hold: ['seconds'], reps: ['reps'], tries: ['tries', 'seconds'], check: ['minutes'] };

  for (const [key, x] of Object.entries(SETTINGS)) {
    if (!number(x) && !(Array.isArray(x) && x.length && x.every(number))) return `"${key}" in SETTINGS is not a number.`;
  }
  for (const [i, p] of PHASES.entries()) {
    if (!isDay(p.from)) return `"${p.from}" in PHASES is not a date like 2027-01-03.`;
    if (!WEEKS[p.week]) return `"${p.week}" in PHASES is not in WEEKS.`;
    if (i && p.from <= PHASES[i - 1].from) return `${p.from} in PHASES has to come after ${PHASES[i - 1].from}.`;
  }
  for (const key of ['from', 'to']) if (!isDay(SEASON[key])) return `"${SEASON[key]}" in SEASON is not a date like 2027-01-03.`;
  if (SEASON.to < SEASON.from) return `${SEASON.to} in SEASON has to come after ${SEASON.from}.`;
  for (const key of ['first', 'second', 'last']) if (minuteOf(FUTURE[key]) === null) return `"${FUTURE[key]}" in FUTURE is not a time like 8:00 AM.`;
  for (const [week, list] of Object.entries(WEEKS)) {
    for (const day of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) {
      if (!Array.isArray(list[day])) return `${day} is missing in the ${week} week.`;
      const odd = list[day].find((b) => !BLOCKS[b]);
      if (odd !== undefined) return `"${odd}" on ${day} in the ${week} week is not in BLOCKS.`;
    }
  }
  const lists = [...Object.entries(BLOCKS).map(([name, b]) => [name, b.items]),
    ...['start', 'untilTheEnd', 'noHands'].map((key) => [`FLOOR ${key}`, FLOOR[key]])];
  if (!number(FLOOR.minutes)) return '"minutes" in FLOOR is not a number.';
  for (const [name, items] of lists) {
    if (!Array.isArray(items)) return `The list in ${name} is missing.`;
    for (const it of items) {
      const id = typeof it === 'string' ? it : it?.id;
      if (!EXERCISES[id]) return `"${id}" in ${name} is not in EXERCISES.`;
      const x = { ...EXERCISES[id], ...it };
      if (!needs[x.type]) return `"${id}" has the type "${x.type}". It can be hold, reps, tries or check.`;
      for (const key of needs[x.type]) if (!amount(x.dose?.[key])) return `"${key}" of "${id}" is not a number.`;
      for (const n of [x.dose.sets ?? 1, x.rest ?? 0, x.setup ?? 0]) if (!number(n)) return `"${id}" has sets, rest or setup that is not a number.`;
    }
  }
  return null;
}

// ================================================================ the plan for a day

export function weekOn(state, day) {
  const mine = state.phases.filter((p) => p.day <= day).at(-1);
  if (mine?.week && WEEKS[mine.week]) return mine.week;
  return (PHASES.filter((p) => p.from <= day).at(-1) ?? PHASES[0]).week;
}

export function setWeek(state, week, now) {
  const day = dayOf(now);
  state.phases = [...state.phases.filter((p) => p.day < day), { day, week }];
}

// 'sharp' (nothing on my hands), 'easy' (leans and wall holds only) or null
export function wristOn(state, day) {
  const w = state.pain.wrist;
  if (!w || day < w.since) return null;
  if (!w.quietOn || day < w.quietOn) return 'sharp';
  return !w.cleared && day < addDays(w.quietOn, SETTINGS.easyWristDays) ? 'easy' : null;
}

export function blocksOn(state, day) {
  if (state.restDays.includes(day)) return [];
  const wd = weekday(day);
  let blocks = WEEKS[weekOn(state, day)][wd] ?? [];
  if (state.pain.elbow && wd !== 'mon' && wd !== 'fri') {
    blocks = blocks.map((b) => (b === 'planche' ? 'core' : b));
  }
  if (state.pain.finger) blocks = blocks.filter((b) => !BLOCKS[b].climb);
  if (blocks.some((b) => BLOCKS[b].climb)) blocks = blocks.filter((b) => b !== 'planche');
  return [...new Set(blocks)];
}

// 'rest', 'travel', 'no-hands' or 'train'
export function kindOfDay(state, day) {
  if (state.restDays.includes(day)) return 'rest';
  const sharp = wristOn(state, day) === 'sharp';
  if (weekOn(state, day) === 'travel') return sharp ? 'no-hands' : 'travel';
  if (!blocksOn(state, day).length) return 'rest';
  return sharp ? 'no-hands' : 'train';
}

// ---------------------------------------------------------------- steps
// A session is a flat list of steps. One step fills the screen once
// (a 'tries' step comes back for every try).

function bailSessions(state) {
  return state.sessions.filter((s) => s.log.some((e) => e.ex === 'cartwheel-bails')).length;
}

function itemsFor(state, day, list, { climbDay = false } = {}) {
  const wrist = wristOn(state, day);
  return list
    .map((it) => (typeof it === 'string' ? { id: it } : it))
    .map((it) => ({ ...EXERCISES[it.id], ...it }))
    .filter((x) => x.on !== false)
    .filter((x) => !x.climbDaysOnly || climbDay)
    .filter((x) => !x.firstSessions || bailSessions(state) < x.firstSessions)
    .filter((x) => !x.onHands || !wrist || (wrist === 'easy' && x.gentle));
}

function stepsOf(x, block, sets) {
  const { dose } = x;
  const base = {
    ex: x.id, block, type: x.type, name: x.name, cue: x.cue, rest: x.rest || 0,
    ...(x.setup !== undefined && { setup: x.setup }),
    ...(x.counts && { counts: true }),
    ...(x.skip && { skip: x.skip }),
  };
  if (x.type === 'tries') {
    return [{
      ...base, min: first(dose.tries), max: last(dose.tries), work: first(dose.seconds),
      dose: Array.isArray(dose.seconds) ? `Hold ${range(dose.seconds)} s` : '',
    }];
  }
  if (x.type === 'check') {
    return [{ ...base, minutes: dose.minutes, timer: !!dose.timer, dose: dose.timer ? `${dose.minutes} min` : '' }];
  }
  const own = x.type === 'hold'
    ? { seconds: last(dose.seconds), least: first(dose.seconds), dose: `${range(dose.seconds)} s` }
    : { reps: range(dose.reps).replace(' to ', '-'), work: first(dose.reps) * (x.repSeconds ?? SETTINGS.secondsPerRep), dose: dose.each ?? '' };
  const out = [];
  const of = sets ?? dose.sets ?? 1;
  for (let set = 1; set <= of; set++) {
    for (const part of x.parts ?? [null]) out.push({ ...base, ...own, set, of, ...(part && { part }) });
  }
  return out;
}

export function fullSteps(state, day) {
  const blocks = blocksOn(state, day);
  const climbDay = blocks.some((b) => BLOCKS[b].climb);
  const floorWeek = weekOn(state, day) === 'floor';
  return blocks.flatMap((id) => {
    const block = BLOCKS[id];
    return itemsFor(state, day, block.items, { climbDay }).flatMap((x) => {
      const cap = floorWeek && block.floorWeekSets;
      return stepsOf(x, id, cap ? Math.min(cap, x.dose.sets ?? 1) : undefined);
    });
  });
}

export function floorSteps(state, day) {
  const wrist = wristOn(state, day);
  const start = wrist === 'sharp' ? [] : itemsFor(state, day, FLOOR.start);
  const steps = start.flatMap((x) => stepsOf(x, 'floor'));
  if (!wrist) {
    for (const x of itemsFor(state, day, FLOOR.untilTheEnd)) {
      for (const s of stepsOf(x, 'floor')) steps.push({ ...s, min: null, max: null });
    }
    return steps;
  }
  // No kick-ups with a sore wrist: rounds of quiet moves until the clock says 10:00.
  const round = itemsFor(state, day, FLOOR.noHands).flatMap((x) => stepsOf(x, 'floor', 1));
  for (let n = 0; n < 15; n++) steps.push(...round);
  return steps;
}

// Seconds of blue between one step and the next.
function gap(a, b) {
  if (a.ex === b.ex && a.block === b.block) return a.rest;
  return b.setup ?? (a.type === 'hold' || b.type === 'hold' ? SETTINGS.changeover : 0);
}

// ---------------------------------------------------------------- "About 45 min"
// Work + rest + 10 s per step, from the plan. A range counts as its low end.

export function minutesOf(steps) {
  let sec = 0;
  steps.forEach((s, j) => {
    const work = s.type === 'hold' ? s.least : s.type === 'check' ? s.minutes * 60 : s.work;
    const times = s.type === 'tries' ? s.min ?? 1 : 1;
    sec += times * (work + SETTINGS.secondsPerStep) + (times - 1) * s.rest;
    if (steps[j + 1]) sec += gap(s, steps[j + 1]);
  });
  return sec / 60;
}

export function about(minutes) {
  const m = minutes < 15 ? Math.max(1, Math.round(minutes)) : Math.round(minutes / 5) * 5;
  return `About ${m} min`;
}

export function labelOf(steps) {
  const labels = [...new Set(steps.map((s) => BLOCKS[s.block]?.label).filter(Boolean))];
  return labels.map((l, i) => (i && l !== l.toUpperCase() ? l[0].toLowerCase() + l.slice(1) : l)).join(', ');
}

// ================================================================ what counts

export const triesIn = (s) => s.log.filter((e) => e.t).length;

export function totalTries(state) {
  const live = state.active ? triesIn(state.active) : 0;
  return state.sessions.reduce((n, s) => n + triesIn(s), 0) + state.didDares.length + live;
}

export function triesOn(state, day) {
  return state.sessions.filter((s) => s.day === day).reduce((n, s) => n + triesIn(s), 0)
    + state.didDares.filter((d) => d.day === day).length;
}

// The longest hold of one exercise, up to and including a day.
export function bestHold(state, ex, until = '9999') {
  let best = 0;
  for (const s of [...state.sessions, ...(state.active ? [state.active] : [])]) {
    if (s.day <= until) for (const e of s.log) if (e.ex === ex && e.s > best) best = e.s;
  }
  return best;
}
export const bestKickUp = (state) => bestHold(state, 'kick-ups');

export function turtlePose(best) {
  if (best >= 15) return 'walk';
  if (best >= 5) return 'hold';
  return best >= 1 ? 'wobble' : 'stand';
}

export function kept(state, day) {
  const mine = state.sessions.filter((s) => s.day === day);
  return mine.some((s) => (s.kind === 'floor' && s.finished)
      || s.done.includes('handstand') || s.done.includes('handstand-short'))
    || mine.reduce((ms, s) => ms + s.ms, 0) >= SETTINGS.keepsDayMinutes * MIN;
}

// Could this day ever be a miss? Rest days, travel, pain days and
// anything before the first open never are.
export function canMiss(state, day) {
  if (!state.firstOpen || day < state.firstOpen) return false;
  if (kindOfDay(state, day) !== 'train') return false;
  return !state.sessions.some((s) => s.day === day && s.pain && s.pain !== 'no');
}

export function missedLast(state, today) {
  if (!state.firstOpen) return false;
  for (let day = addDays(today, -1); day >= state.firstOpen; day = addDays(day, -1)) {
    if (canMiss(state, day)) return !kept(state, day);
  }
  return false;
}

// ================================================================ finds
// One for every kept day, never two, whatever kind of day it was. Nothing takes one away.

const shown = (state) => state.finds.filter((f) => FINDS.some((x) => x.id === f.id));
export const waitingFinds = (state) => shown(state).filter((f) => f.x === null);   // found, not on the wall yet
export const onWall = (state) => shown(state).filter((f) => f.x !== null);

// The shape up ahead, or null when all of them are found.
export const nextFind = (state) => FINDS.find((f) => !state.finds.some((mine) => mine.id === f.id)) ?? null;

// Hands out what is due, the oldest day first. Also catches up on days kept before there were finds.
export function giveFinds(state) {
  const had = new Set(state.finds.map((f) => f.day));
  for (const day of [...new Set(state.sessions.map((s) => s.day))].sort()) {
    if (had.has(day) || !kept(state, day)) continue;
    const next = nextFind(state);
    if (!next) return;
    state.finds.push({ id: next.id, day, x: null, y: null, turn: 0 });
  }
}

const inside = (n) => Math.min(0.95, Math.max(0.05, n));

// x and y are the middle of the sticker, from 0 to 1 across the wall. The one touched last is on top.
export function moveFind(state, id, x, y) {
  const mine = state.finds.find((f) => f.id === id);
  if (!mine) return;
  Object.assign(mine, { x: inside(x), y: inside(y) });
  state.finds = [...state.finds.filter((f) => f !== mine), mine];
}

export function turnFind(state, id) {
  const mine = state.finds.find((f) => f.id === id);
  if (mine) mine.turn = (mine.turn + 15) % 360;
}

// Where a new sticker lands until I drag it: every sticker pushes it away, near ones much more.
// "shape" is how much taller than wide the wall is.
export function freeSpot(state, shape = 1.6) {
  const others = onWall(state);
  if (!others.length) return { x: 0.5, y: 0.45 };
  let best = null;
  for (let row = 0; row <= 16; row++) {
    for (let col = 0; col <= 12; col++) {
      const spot = { x: 0.14 + col * 0.06, y: 0.1 + row * 0.05 };
      const push = others.reduce((sum, f) => sum + 1 / (Math.hypot(f.x - spot.x, (f.y - spot.y) * shape) ** 3 + 1e-4), 0);
      if (!best || push < best.push) best = { ...spot, push };
    }
  }
  return { x: best.x, y: best.y };
}

// "Print it" shows up once the last day of the season is trained or over, and stays.
export function posterReady(state, now) {
  const today = dayOf(now);
  return today > SEASON.to || (today === SEASON.to && state.sessions.some((s) => s.day === today && (s.finished || kept(state, today))));
}

// What the poster says: everything up to the last day of the season.
export function season(state) {
  const { from, to } = SEASON;
  return {
    from, to,
    tries: state.sessions.filter((s) => s.day <= to).reduce((n, s) => n + triesIn(s), 0) + state.didDares.filter((d) => d.day <= to).length,
    best: bestHold(state, 'kick-ups', to),
  };
}

// ================================================================ the turtle acts out a try

const ACTS = ['kick-ups', 'tuck-planche'];
const FALLS = ['Thud. Counts.', 'Good bail.', 'Gravity won that one.', 'Still a step.', 'The floor is fine.', 'Again.'];

// What the rest after this try shows. Called before the try is written down.
function reactionTo(state, ex, seconds, now) {
  if (!ACTS.includes(ex)) return null;
  const falls = [...state.sessions, state.active].reduce((n, s) => n + s.log.filter((e) => e.s === 0 && ACTS.includes(e.ex)).length, 0);
  return { ex, s: seconds, at: now, best: seconds > bestHold(state, ex), line: seconds === 0 ? FALLS[falls % FALLS.length] : null };
}

// ================================================================ a session

export function start(state, kind, now) {
  if (state.active) file(state, state.active.savedAt, false);
  const day = dayOf(now);
  const steps = kind === 'floor' ? floorSteps(state, day) : fullSteps(state, day);
  state.after = null;
  state.active = {
    id: new Date(now).toISOString(),
    kind, day,
    startedAt: new Date(now).toISOString(),
    offset: -new Date(now).getTimezoneOffset(),   // minutes ahead of UTC
    week: weekOn(state, day),
    blocks: [...new Set(steps.map((s) => s.block))],
    steps, i: 0, n: 0,          // n = tries done in this step
    mode: null, at: now, until: 0,
    card: null, long: false,
    log: [], done: [], swaps: [],
    cards: [], kinds: [],       // cards and kinds shown so far
    turn: 0, held: null,        // the place in ORDER, and a card kept back by Undo
    ms: 0, mark: now,           // time trained, and since when
    clock: now, timeUp: false,  // the floor's own clock
    undo: null, savedAt: now,
    act: null,                  // the try the turtle acts out in this rest
  };
  enter(state.active, now);
}

function enter(a, now) {
  a.mode = a.steps[a.i].type === 'hold' ? 'ready' : 'work';
  a.at = now;
  a.card = null;
  a.long = false;
  a.act = null;
}

// Adds the time since the last change, but not hours of a forgotten phone.
function credit(a, now) {
  const s = a.steps[a.i];
  const cap = 5 * MIN + (s?.minutes ?? 0) * MIN + (a.mode === 'rest' ? a.until - a.at : 0);
  a.ms += Math.min(Math.max(0, now - a.mark), cap);
  a.mark = Math.max(a.mark, now);
}

function note(a, seconds) {
  const s = a.steps[a.i];
  a.log.push({ ex: s.ex, ...(seconds != null && { s: seconds }), ...(s.counts && { t: 1 }) });
}

function rest(state, seconds, now, rng) {
  const a = state.active;
  a.mode = 'rest';
  a.at = now;
  a.until = now + seconds * SEC;
  a.long = seconds >= SETTINGS.cardFrom && state.settings.cards;
  a.card = !a.long ? null : a.held ? { ...a.held, at: now } : pickCard(state, now, rng);
  if (a.long) a.held = null;
}

// Leaves step a.i for good.
function advance(state, now, rng) {
  const a = state.active;
  const s = a.steps[a.i];
  const next = a.steps[a.i + 1];
  credit(a, now);
  if (next?.block !== s.block) a.done.push(s.block);
  if (!next) return finish(state, now, true);
  a.i += 1;
  a.n = 0;
  const seconds = gap(s, next);
  if (seconds > 0) rest(state, seconds, now, rng);
  else enter(a, now);
}

// Moves the session along by the clock. Returns the sounds to play:
// 'ready' (rest is over), 'go' (start working), 'end' (time is up), 'done' (session over).
export function tick(state, now, rng = Math.random) {
  const sounds = [];
  for (let guard = 0; guard < 20 && state.active; guard++) {
    const a = state.active;
    const s = a.steps[a.i];
    if (a.kind === 'floor' && now - a.clock >= FLOOR.minutes * MIN) {
      if (s.type === 'tries' && a.mode === 'work') {   // let me log the last one
        if (!a.timeUp) { a.timeUp = true; sounds.push('end'); }
        break;
      }
      finish(state, now, true);
      sounds.push('done');
      break;
    }
    if (a.mode === 'ready' && now >= a.at + SETTINGS.getReady * SEC) {
      a.mode = 'work';
      a.at += SETTINGS.getReady * SEC;
      sounds.push('go');
    } else if (a.mode === 'work' && s.type === 'hold' && now >= a.at + s.seconds * SEC) {
      const end = a.at + s.seconds * SEC;
      a.undo = null;
      note(a, s.seconds);
      advance(state, end, rng);
      sounds.push(state.active ? 'end' : 'done');
    } else if (a.mode === 'work' && s.timer && now >= a.at + s.minutes * MIN) {
      a.mode = 'over';
      sounds.push('end');
    } else if (a.mode === 'rest' && now >= a.until) {
      // After a long time away the next set starts now, not back then.
      endRest(state, now - a.until < 1500 ? a.until : now);
      sounds.push(!state.active ? 'done' : state.active.mode === 'ready' ? 'ready' : 'go');
    } else break;
  }
  return sounds;
}

function endRest(state, now) {
  const a = state.active;
  credit(a, now);
  const { card } = a;
  if (card && now - card.at >= (cardSeconds(card) || 20) * SEC) {
    if (card.kind === 'fact') state.facts[card.id] ??= { due: a.day, had: 0, in: a.id };
    if (card.block) {   // done here, so the posture block at the end skips it
      const same = (s, j) => j >= a.i && s.block === 'posture' && s.ex === card.block;
      if (card.leaves) a.steps = a.steps.map((s, j) => (same(s, j) ? { ...s, dose: card.leaves } : s));
      else a.steps = a.steps.filter((s, j) => !same(s, j));
      if (!a.steps[a.i]) return finish(state, now, true);
    }
  }
  enter(a, now);
}

export function skipRest(state, now) {
  if (state.active?.mode === 'rest') endRest(state, now);
}

export function moreRest(state) {
  if (state.active?.mode === 'rest') state.active.until += 30 * SEC;
}

// "Done" on a hold, reps or check.
export function done(state, now, rng = Math.random) {
  const a = state.active;
  const s = a?.steps[a.i];
  if (!s || s.type === 'tries' || a.mode === 'ready' || a.mode === 'rest') return;
  a.undo = null;
  note(a, s.type === 'hold' ? Math.min(s.seconds, Math.round((now - a.at) / SEC)) : null);
  advance(state, now, rng);
}

export function logTry(state, seconds, now, rng = Math.random) {
  const a = state.active;
  const s = a?.steps[a.i];
  if (s?.type !== 'tries' || a.mode !== 'work') return;
  a.undo = { i: a.i, n: a.n, done: a.done.length, s: seconds };
  a.act = reactionTo(state, s.ex, seconds, now);
  note(a, seconds);
  a.n += 1;
  if (a.timeUp) { credit(a, now); return finish(state, now, true); }
  if (s.max && a.n >= s.max) return advance(state, now, rng);
  credit(a, now);
  if (s.rest > 0) rest(state, s.rest, now, rng);
  else enter(a, now);
}

export function undo(state, now) {
  const a = state.active;
  if (!a?.undo) return;
  a.i = a.undo.i;
  a.n = a.undo.n;
  a.done.length = a.undo.done;
  a.log.pop();
  a.undo = null;
  if (a.card) a.held = a.card;   // the same card comes back in the next long rest
  enter(a, now);
}

export function canStop(a) {
  const s = a.steps[a.i];
  return s.type === 'tries' && a.mode === 'work' && (a.timeUp || (!!s.min && a.n >= s.min));
}

export function enough(state, now, rng = Math.random) {
  const a = state.active;
  if (!a || !canStop(a)) return;
  a.undo = null;
  advance(state, now, rng);
}

// "No bar": leaves out every set of this exercise.
export function leaveOut(state, now, rng = Math.random) {
  const a = state.active;
  const s = a?.steps[a.i];
  if (!s?.skip) return;
  a.undo = null;
  let j = a.i;
  while (a.steps[j + 1]?.ex === s.ex && a.steps[j + 1].block === s.block) j += 1;
  a.i = j;
  advance(state, now, rng);
}

export function endHere(state, now) {
  if (!state.active) return;
  credit(state.active, now);
  finish(state, now, false);
}

// The app was closed and opened again: same step, clocks set right.
export function resume(state, now) {
  const a = state.active;
  a.clock += now - a.savedAt;                    // the floor's clock stood still
  if (a.steps[a.i].type !== 'check') a.mark = now;   // a long drill still counts as training
  a.undo = null;
  if (a.steps[a.i].type === 'hold' && a.mode !== 'rest') enter(a, now);
}

function finish(state, now, finished) {
  const { id, kind } = state.active;
  file(state, now, finished);
  state.after = { id, kind, finished, stage: 'pain', day: dayOf(now) };
}

function file(state, endedAt, finished) {
  const { id, kind, day, startedAt, offset, week, blocks, done: d, ms, log, swaps } = state.active;
  state.sessions.push({
    id, kind, day, startedAt, endedAt: new Date(endedAt).toISOString(), offset, week,
    blocks, finished, done: d, ms, log, swaps, pain: null,
  });
  state.active = null;
}

// ---------------------------------------------------------------- what the clock shows

export function secondsLeft(a, now) {
  const s = a.steps[a.i];
  const until = a.mode === 'ready' ? a.at + SETTINGS.getReady * SEC
    : a.mode === 'rest' ? a.until
      : a.mode === 'over' ? now
        : s.type === 'hold' ? a.at + s.seconds * SEC
          : s.timer ? a.at + s.minutes * MIN : null;
  return until === null ? null : Math.max(0, Math.ceil((until - now) / SEC));
}

// The floor's clock, counting up to 10:00.
export function floorClock(a, now) {
  return a.kind === 'floor' ? Math.min(FLOOR.minutes * 60, Math.floor((now - a.clock) / SEC)) : null;
}

export function breathing(a, now) {
  return a.mode === 'rest' && a.long && secondsLeft(a, now) <= SETTINGS.breathe;
}

// The short beep that belongs to this very second, or null.
export function beep(a, now) {
  const left = secondsLeft(a, now);
  if ((a.mode === 'ready' || a.mode === 'rest') && left >= 1 && left <= 3) return `${a.mode}${left}`;
  const s = a.steps[a.i];
  if (a.mode === 'work' && s.type === 'hold' && s.least < s.seconds && left === s.seconds - s.least) return 'least';
  const c = cardClock(a, now);
  if (c?.step && c.since < 1) return c.word === 'Hold' ? `card-go${c.step}` : `card-end${c.step}`;
  return null;
}

// ================================================================ rest cards

// On a planche day the cards come in this order. A kind with nothing to show is passed over.
const ORDER = ['remember', 'posture', 'aura', 'quote', 'fact', 'posture', 'freestyle', 'say'];
const ONCE = ['quote', 'fact'];   // at most one of these in a session

// A pile is a list of cards that starts again only when all of them were shown.
// "ok" says which ones fit right now.
function pile(state, name, cards, ok = () => true) {
  const used = state.used[name] ?? [];
  let left = cards.filter((c) => !used.includes(c.id));
  if (left.length) return { name, cards, left: left.filter(ok) };
  left = cards.filter(ok);
  return { name, cards, left: left.length > 1 ? left.filter((c) => c.id !== used.at(-1)) : left };
}

function use(state, { name, cards }, id) {
  const used = state.used[name] ?? [];
  state.used[name] = [...(cards.every((c) => used.includes(c.id)) ? [] : used.filter((x) => x !== id)), id];
}

function draw(state, from, rng) {
  const card = pick(from.left, rng);
  use(state, from, card.id);
  return card;
}

// Facts whose question is due: just lost ones first, then the ones not asked for longest,
// so a question I skip does not block the others.
function dueFacts(state) {
  const a = state.active;
  const mine = (f) => state.facts[f.id];
  return DECK.fact
    .filter((f) => mine(f) && mine(f).in !== a.id && mine(f).due <= a.day)
    .sort((f, g) => !!mine(g).lost - !!mine(f).lost
      || (mine(f).asked ?? 0) - (mine(g).asked ?? 0) || mine(f).due.localeCompare(mine(g).due))
    .map((f) => ({ id: `remember:${f.id}`, of: f.id, text: f.ask, fact: f.text }));
}

function pilesNow(state, now) {
  const a = state.active;
  const sore = wristOn(state, a.day);
  const safe = (cards) => cards.filter((c) => !sore || !c.onHands);
  const unseen = (c) => !a.cards.includes(c.id);
  const inTime = (c) => now + (cardSeconds(c) + SETTINGS.breathe) * SEC <= a.until;
  const words = (list) => list.map((text) => ({ id: text, text }));
  const piles = {
    remember: { left: dueFacts(state).filter((c) => unseen(c) && unseen({ id: c.of })) },
    posture: pile(state, 'posture', safe(DECK.posture), (c) => unseen(c) && inTime(c)),
    aura: pile(state, 'aura', safe(DECK.aura), unseen),
    quote: pile(state, 'quote', DECK.quote, unseen),
    fact: pile(state, 'fact', DECK.fact, (c) => unseen(c) && unseen({ id: `remember:${c.id}` })),
    freestyle: pile(state, 'freestyle', words(DECK.freestyle), unseen),
    say: pile(state, 'say', words(state.lines), unseen),
  };
  for (const kind of ONCE) if (a.kinds.includes(kind)) piles[kind].left = [];
  return piles;
}

export function pickCard(state, now, rng = Math.random, notKind = null) {
  const a = state.active;
  const piles = pilesNow(state, now);
  const ready = (kind) => kind !== notKind && piles[kind].left.length > 0;
  let kind = null;
  if (a.blocks.includes('planche')) {
    while (!kind && a.turn < ORDER.length) {
      const next = ORDER[a.turn];
      a.turn += 1;
      if (ready(next)) kind = next;
    }
  } else if (!a.kinds.length && ready('posture')) kind = 'posture';
  // Other days, and rests after the end of the order: the kind I've gone longest without.
  const when = (k) => state.last[k] ?? 0;
  kind ??= [...new Set(ORDER)].filter(ready).sort((x, y) => when(x) - when(y))[0];
  if (!kind) return null;
  let card;
  if (kind === 'remember') {
    [card] = piles.remember.left;
    Object.assign(state.facts[card.of], { asked: now, lost: false });
    use(state, piles.fact, card.of);     // no need to tell me the same fact again this round
  } else card = draw(state, piles[kind], rng);
  state.last[kind] = now;
  a.cards.push(card.id);
  a.kinds.push(kind);
  return { ...card, kind, at: now };
}

const cardUp = (a, now) => a?.mode === 'rest' && a.card && !breathing(a, now);

export function swapCard(state, now, rng = Math.random) {
  const a = state.active;
  if (!cardUp(a, now) || a.card.swapped || a.card.kind === 'remember') return;
  const other = pickCard(state, now, rng, a.card.kind);
  if (!other) return;
  a.swaps.push(a.card.kind);
  a.card = { ...other, swapped: true };
}

// ---------------------------------------------------------------- Remember

export function showFact(state, now) {
  const a = state.active;
  if (cardUp(a, now) && a.card.kind === 'remember') a.card.open = true;
}

// "Had it" or "Lost it". Without an answer nothing changes and it stays due.
export function answerFact(state, had, now) {
  const a = state.active;
  if (!cardUp(a, now) || !a.card.open || a.card.answered) return;
  const f = state.facts[a.card.of];
  const days = SETTINGS.factDays;
  f.due = had ? addDays(a.day, days[Math.min(f.had, days.length - 1)]) : a.day;
  f.had = had ? f.had + 1 : 0;
  f.lost = !had;
  f.in = a.id;                 // never again in this session
  a.card.answered = true;
}

// Every fact I've had, the newest first, for the sources in More.
export function factsSoFar(state) {
  return Object.keys(state.facts).reverse().map((id) => DECK.fact.find((f) => f.id === id)).filter(Boolean);
}

// ---------------------------------------------------------------- the countdown on a posture card

// How long a card with a countdown takes, 0 for one without.
const cardSeconds = (c) => (c.seconds ? (SETTINGS.getReady + c.seconds) * (c.sides ?? 1) : 0);

// Which part it is in: getting ready, holding, the other side, done.
export function cardClock(a, now) {
  const { card } = a;
  if (a.mode !== 'rest' || !card?.seconds) return null;
  const { getReady } = SETTINGS;
  const total = getReady + card.seconds;
  const sides = card.sides ?? 1;
  const passed = (now - card.at) / SEC;
  const side = Math.min(sides, Math.floor(passed / total));
  const t = passed - side * total;
  if (side === sides) return { step: 2 * side, since: t, word: 'Done', left: 0 };
  if (t < getReady) return { step: 2 * side, since: t, word: side ? 'Other side' : 'Get ready', left: Math.ceil(getReady - t) };
  return { step: 2 * side + 1, since: t - getReady, word: 'Hold', left: Math.ceil(total - t) };
}

// ================================================================ after a session

export function answerPain(state, answer, now, rng = Math.random) {
  const session = state.sessions.find((s) => s.id === state.after?.id);
  if (!session) return;
  session.pain = answer;
  const day = dayOf(now);
  const p = state.pain;
  if (answer === 'wrist' && wristOn(state, day) !== 'sharp') {
    const again = wristOn(state, day) === 'easy';   // it came back within the easy days
    p.wrist = { first: again ? p.wrist.first : day, since: day, quietOn: null, asked: null, told: again && p.wrist.told };
  }
  if (answer === 'elbow') p.elbow = { since: day, asked: null };
  if (answer === 'finger') p.finger = { since: day, from: now };
  if (answer === 'other') p.other = { since: day, asked: null };
  giveFinds(state);
  state.after.stage = triesIn(session) || waitingFinds(state).length ? 'walk' : 'last';
  dealDare(state, day, rng);
}

// The walk, then what it found, then the wall, then the dare.
export function walked(state) {
  if (state.after?.stage === 'walk') state.after.stage = waitingFinds(state).length ? 'find' : 'last';
}

export function stick(state, shape) {
  const [mine] = waitingFinds(state);
  if (!mine) return;
  mine.turn = [345, 0, 15][onWall(state).length % 3];
  const { x, y } = freeSpot(state, shape);
  moveFind(state, mine.id, x, y);
  if (state.after) state.after.stage = waitingFinds(state).length ? 'find' : 'wall';
}

export function leaveWall(state) {
  if (state.after) state.after.stage = 'last';
}

function dealDare(state, day, rng, notId = null) {
  const dares = pile(state, 'dare', DARES.filter((d) => !d.afterDays || (state.firstOpen && day >= addDays(state.firstOpen, d.afterDays))), (d) => d.id !== notId);
  if (!dares.left.length) return;
  const d = draw(state, dares, rng);
  state.dare = { id: d.id, text: d.text, day, swapped: notId !== null };
}

export function anotherDare(state, rng = Math.random) {
  if (state.dare && !state.dare.swapped) dealDare(state, state.dare.day, rng, state.dare.id);
}

export function dareToday(state, now) {
  return state.dare?.day === dayOf(now) ? state.dare : null;
}

export function didDare(state, now) {
  if (!dareToday(state, now)) return;
  state.didDares.push({ at: new Date(now).toISOString(), day: dayOf(now) });
  state.dare = null;
}

export function offerBackup(state) {
  const n = state.sessions.length;
  return n > 0 && n % 10 === 0 && state.backupAt !== n;
}

export function leaveLast(state) {
  if (offerBackup(state)) state.backupAt = state.sessions.length;
  state.after = null;
}

// ================================================================ questions about pain
// At most one at a time, each at most once a day.

const QUESTIONS = {
  wrist: { text: 'Is the wrist quiet today?' },
  other: { text: 'Still aching?' },
  finger: { text: 'Still sore?' },
  elbow: { text: 'Is the elbow clear?' },
};

export function questionDue(state, now) {
  if (state.active) return null;
  const today = dayOf(now);
  const { wrist, other, finger, elbow } = state.pain;
  const ask = (id) => ({ id, ...QUESTIONS[id] });
  if (wrist && !wrist.quietOn && today > wrist.since && wrist.asked !== today) return ask('wrist');
  if (other && today > other.since && other.asked !== today) return ask('other');
  if (finger && now - finger.from >= SETTINGS.fingerHours * HOUR) return ask('finger');
  // The elbow only matters on a day that lost its planche.
  const planned = WEEKS[weekOn(state, today)][weekday(today)] ?? [];
  if (elbow && today > elbow.since && elbow.asked !== today
    && planned.includes('planche') && kindOfDay(state, today) === 'train'
    && !blocksOn(state, today).includes('planche')) return ask('elbow');
  return null;
}

// Returns one plain sentence to show, or null.
export function answerQuestion(state, id, yes, now) {
  const p = state.pain;
  const today = dayOf(now);
  if (id === 'wrist') {
    if (yes) { p.wrist.quietOn = today; return null; }
    p.wrist.asked = today;
    if (p.wrist.told || today < addDays(p.wrist.first, 7)) return null;
    p.wrist.told = true;
    return 'See someone about this wrist.';
  }
  if (id === 'finger') {
    if (!yes) { p.finger = null; return null; }
    p.finger.from = now;
    return 'See someone about this finger.';
  }
  if (id === 'other') {
    if (!yes) { p.other = null; return null; }
    p.other.asked = today;
    if (!state.restDays.includes(today)) state.restDays.push(today);
  }
  if (id === 'elbow') {
    if (yes) p.elbow = null;
    else p.elbow.asked = today;
  }
  return null;
}

// The rules running right now, for the list in More.
export function painNow(state, now) {
  const today = dayOf(now);
  const p = state.pain;
  const wrist = wristOn(state, today);
  return [
    wrist && { id: 'wrist', text: wrist === 'easy' ? 'Wrist: leans and wall holds only' : 'Wrist: nothing on the hands' },
    p.elbow && { id: 'elbow', text: 'Elbow: planche on Mon and Fri only' },
    p.finger && { id: 'finger', text: 'Finger: no climbing' },
    p.other && { id: 'other', text: 'Something aches' },
  ].filter(Boolean);
}

export function clearPain(state, id, now) {
  if (id === 'wrist') {   // keep the dates, so the sharp days never turn into misses
    state.pain.wrist.quietOn ??= dayOf(now);
    state.pain.wrist.cleared = true;
    return;
  }
  state.pain[id] = null;
  if (id === 'other') state.restDays = state.restDays.filter((d) => d !== dayOf(now));
}

// ================================================================ Home

const RECENT = 30 * MIN;

// Clears what belongs to an earlier day. Never called while a session runs.
export function newDay(state, now) {
  const today = dayOf(now);
  state.firstOpen ??= today;
  const a = state.active;
  if (a && a.day !== today && !openedAgain(state, now)) file(state, a.savedAt, false);
  if (state.after && state.after.day !== today) state.after = null;
  if (state.dare && state.dare.day !== today) state.dare = null;
  if (!state.after) giveFinds(state);
}

// iOS closed the app a moment ago: go straight back to the step.
export function openedAgain(state, now) {
  return !!state.active && now - state.active.savedAt < RECENT;
}

export function home(state, now) {
  const today = dayOf(now);
  const day = kindOfDay(state, today);
  const pose = turtlePose(bestKickUp(state));
  const floorLine = `${FLOOR.minutes} min`;
  const view = { total: totalTries(state), pose, title: null, big: null, small: null, link: null, dare: dareToday(state, now),
    ahead: nextFind(state), tape: null };
  if (view.ahead) view.tape = day === 'rest' ? "It'll wait." : "Something's up ahead.";

  const floorBig = { label: 'Just the floor', line: floorLine, kind: 'floor' };
  const floorSmall = { label: `Just the floor, ${floorLine}`, kind: 'floor' };
  const steps = day === 'train' ? fullSteps(state, today) : [];
  const line = steps.length ? `${labelOf(steps)}. ${about(minutesOf(steps))}` : '';

  if (state.active) {
    const a = state.active;
    const floor = a.kind === 'floor';
    const left = floor ? null : minutesOf(a.steps.slice(a.i));
    view.big = {
      label: 'Carry on', kind: 'carry-on',
      line: floor ? 'The floor' : `${labelOf(a.steps)}. ${about(left)} left`,
    };
    if (!floor) view.small = floorSmall;
    else if (steps.length) view.small = { label: line, kind: 'full' };
    return view;
  }
  if (day === 'rest' || state.sessions.some((s) => s.day === today && s.kind === 'full' && s.finished)) {
    view.title = day === 'rest' ? 'Rest day' : 'Done for today';
    if (day === 'rest') view.pose = 'sun';
    view.link = { label: `Play for ${FLOOR.minutes} minutes anyway`, kind: 'floor' };
    return view;
  }
  if (day === 'travel') return { ...view, big: floorBig };
  if (day === 'no-hands') return { ...view, big: { label: 'Start', line: `No hands. ${floorLine}`, kind: 'floor' } };
  if (missedLast(state, today)) return { ...view, big: floorBig, small: { label: line, kind: 'full' } };
  return { ...view, big: { label: 'Start', line, kind: 'full' }, small: floorSmall };
}
