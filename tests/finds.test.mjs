// The finds: one for every kept day, in order, never two, never taken away. And the poster.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../engine.js';
import { FINDS } from '../finds.js';
import { SEASON } from '../plan.js';
import { zone, at, newState, days, play, past } from './help.mjs';

beforeEach(() => zone('America/Los_Angeles'));

const keptDay = (day) => past(day, { done: ['handstand'], log: [{ ex: 'kick-ups', s: 3, t: 1 }] });
const ids = (s) => s.finds.map((f) => f.id);
const order = FINDS.map((f) => f.id);
// Everything after the last set, the way the app does it.
const afterwards = (s, now, answer = 'no') => {
  E.answerPain(s, answer, now);
  const stages = [];
  while (s.after) {
    stages.push(s.after.stage);
    if (s.after.stage === 'walk') E.walked(s);
    else if (s.after.stage === 'find') E.stick(s);
    else if (s.after.stage === 'wall') E.leaveWall(s);
    else E.leaveLast(s);
  }
  return stages;
};

test('a kept day brings one find: walk, find, wall, dare', () => {
  const s = newState();
  assert.equal(E.home(s, at('2026-12-28', '08:00')).ahead.id, 'capybara');
  const now = play(s, 'full', at('2026-12-28'));
  assert.deepEqual(ids(s), [], 'not before the pain question');
  assert.deepEqual(afterwards(s, now), ['walk', 'find', 'wall', 'last']);
  assert.deepEqual(ids(s), ['capybara']);
  assert.equal(E.home(s, now).ahead.id, 'lantern', 'a new shape up ahead');
});

test('never two in a day', () => {
  const s = newState();
  let now = play(s, 'floor', at('2026-12-28', '08:00'));
  afterwards(s, now);
  now = play(s, 'full', at('2026-12-28', '18:00'));
  assert.deepEqual(afterwards(s, now), ['walk', 'last'], 'the second time the turtle walks, and the shape stays ahead');
  now = play(s, 'floor', at('2026-12-28', '21:00'));
  afterwards(s, now);
  E.newDay(s, at('2026-12-29', '08:00'));
  assert.deepEqual(ids(s), ['capybara']);
});

test('a floor day and a full day bring the same', () => {
  const [floor, full] = ['floor', 'full'].map((kind) => {
    const s = newState();
    const stages = afterwards(s, play(s, kind, at('2026-12-28')));
    return { stages, finds: s.finds };
  });
  assert.deepEqual(floor, full);
});

test('a pain day, a travel day and a Sunday count like any other when they are kept', () => {
  for (const [day, pain] of [['2026-12-28', 'elbow'], ['2027-01-04', 'no'], ['2026-12-27', 'no']]) {
    const s = newState();
    afterwards(s, play(s, 'floor', at(day)), pain);
    assert.deepEqual(ids(s), ['capybara'], day);
  }
});

test('a missed day changes nothing: the same shape waits, and nothing is said', () => {
  const s = newState();
  afterwards(s, play(s, 'full', at('2026-12-28')));
  const before = JSON.stringify([s.finds, E.home(s, at('2026-12-29')).ahead, E.home(s, at('2026-12-29')).tape]);
  for (const day of days('2026-12-29', 20)) {
    E.newDay(s, at(day));
    const view = E.home(s, at(day));
    if (E.kindOfDay(s, day) !== 'rest') assert.equal(JSON.stringify([s.finds, view.ahead, view.tape]), before, day);
    assert.equal(view.ahead.id, 'lantern', day);
  }
});

test('a day that is not kept brings nothing, and the turtle still walks', () => {
  const s = newState();
  const now = at('2026-12-28');
  E.start(s, 'full', now);
  s.active.i = s.active.steps.findIndex((x) => x.ex === 'kick-ups');
  s.active.mode = 'work';
  E.logTry(s, 4, now + 60000);
  E.endHere(s, now + 90000);
  assert.equal(E.kept(s, '2026-12-28'), false);
  assert.deepEqual(afterwards(s, now), ['walk', 'last']);
  const none = play(s, 'full', at('2026-12-29'), { stopWhen: (a) => a.i === 1 });
  assert.deepEqual(afterwards(s, none), ['last'], 'no try, no walk');
  assert.deepEqual(ids(s), []);
});

test('two short sessions on one day can keep it together', () => {
  const s = newState();
  s.sessions.push(past('2026-12-28', { ms: 6 * 60000 }));
  E.newDay(s, at('2026-12-28'));
  assert.deepEqual(ids(s), []);
  s.sessions.push(past('2026-12-28', { ms: 6 * 60000 }));
  E.newDay(s, at('2026-12-28', '20:00'));
  assert.deepEqual(ids(s), ['capybara']);
});

test('the finds come in the order of the list, until all 36 are there', () => {
  assert.equal(FINDS.length, 36);
  assert.equal(new Set(order).size, 36);
  assert.deepEqual(order.slice(0, 13), ['capybara', 'lantern', 'door', 'pigeon', 'bun', 'cone', 'rock', 'guitar', 'surfboard', 'joystick', 'glove', 'snowman', 'kettle']);
  assert.equal(order.at(-1), 'chair');
  const s = newState();
  days('2026-12-22', 40).forEach((day, i) => {
    s.sessions.push(keptDay(day));
    E.newDay(s, at(day, '20:00'));
    assert.deepEqual(ids(s), order.slice(0, i + 1));
  });
  const view = E.home(s, at('2027-02-01'));
  assert.deepEqual([view.ahead, view.tape], [null, null], 'nothing up ahead, and it does not say so');
  const now = play(s, 'floor', at('2027-02-01'));
  while (E.waitingFinds(s).length) E.stick(s);
  assert.deepEqual(afterwards(s, now), ['walk', 'last']);
});

test('catching up: the days kept before there were finds, oldest first', () => {
  const s = E.upgrade(JSON.parse(readFileSync(new URL('./save-v2.json', import.meta.url), 'utf8')));
  s.active = null;
  E.newDay(s, at('2026-12-26', '08:00'));
  assert.deepEqual(s.finds, [
    { id: 'capybara', day: '2026-12-22', x: null, y: null, turn: 0 },
    { id: 'lantern', day: '2026-12-23', x: null, y: null, turn: 0 },
  ]);
  assert.equal(E.waitingFinds(s).length, 2);
  E.stick(s); E.stick(s);
  assert.deepEqual([E.waitingFinds(s).length, E.onWall(s).length], [0, 2]);
  E.newDay(s, at('2026-12-26', '09:00'));
  assert.equal(s.finds.length, 2, 'only once');
});

test('a session killed before the pain question still brings its find the next morning', () => {
  const s = newState();
  play(s, 'full', at('2026-12-28'));
  E.newDay(s, at('2026-12-29', '08:00'));
  assert.deepEqual([s.after, ids(s)], [null, ['capybara']]);
});

// ================================================================ a save from the app before this one

test('a version 2 save loads, with everything in it, and the running session goes on', () => {
  const text = readFileSync(new URL('./save-v2.json', import.meta.url), 'utf8');     // written by version 2 itself, with made-up training
  const old = JSON.parse(text);
  assert.equal(old.version, 2);
  const found = E.checkFile(text);
  assert.equal(found.ok, true);
  const s = found.data;
  assert.equal(s.version, E.VERSION);
  assert.deepEqual(s.finds, []);
  for (const key of Object.keys(old)) if (!['version', 'sessions'].includes(key)) assert.deepEqual(s[key], old[key], key);
  assert.deepEqual(s.sessions, old.sessions);
  assert.ok(E.totalTries(s) > 40);
  const a = s.active;
  const now = a.savedAt + 60000;
  assert.ok(E.openedAgain(s, now));
  E.resume(s, now);
  E.skipRest(s, now);
  E.logTry(s, 0, now + 8000);
  assert.equal(s.active.act.s, 0);
  E.endHere(s, now + 9000);
  assert.deepEqual(afterwards(s, now + 9000), ['walk', 'find', 'find', 'find', 'wall', 'last'], 'today and the two days from before');
  assert.deepEqual(E.upgrade(JSON.parse(JSON.stringify(s))), s);
});

// ================================================================ the wall

test('a sticker stays where I put it, and the one touched last is on top', () => {
  const s = newState();
  for (const day of days('2026-12-22', 3)) s.sessions.push(keptDay(day));
  E.newDay(s, at('2026-12-25'));
  for (let i = 0; i < 3; i++) E.stick(s);
  assert.deepEqual(ids(s), ['capybara', 'lantern', 'door']);
  E.moveFind(s, 'capybara', 0.2, 0.7);
  E.moveFind(s, 'lantern', -3, 9);
  assert.deepEqual(ids(s), ['door', 'capybara', 'lantern']);
  const { turn } = s.finds[1];
  E.turnFind(s, 'capybara');
  const back = E.checkFile(JSON.stringify(s)).data;
  assert.deepEqual(back.finds[1], { id: 'capybara', day: '2026-12-22', x: 0.2, y: 0.7, turn: (turn + 15) % 360 });
  assert.deepEqual([back.finds[2].x, back.finds[2].y], [0.05, 0.95], 'never out of reach');
  for (let i = 0; i < 24; i++) E.turnFind(s, 'door');
  assert.equal(s.finds[0].turn, back.finds[0].turn, 'all the way round');
  assert.equal(E.nextFind(s).id, 'pigeon', 'moving them changes nothing about what comes next');
});

test('new stickers land where there is room', () => {
  const s = newState();
  for (const day of days('2026-12-22', 36)) s.sessions.push(keptDay(day));
  E.newDay(s, at('2027-02-01'));
  while (E.waitingFinds(s).length) E.stick(s);
  const spots = E.onWall(s);
  assert.equal(spots.length, 36);
  for (const f of spots) {
    const near = Math.min(...spots.filter((g) => g !== f).map((g) => Math.hypot(g.x - f.x, (g.y - f.y) * 1.6)));
    assert.ok(near > 0.13, `${f.id} ${near}`);
  }
});

test('a find this version does not know is kept, not shown', () => {
  const s = E.upgrade({ ...newState(), finds: [{ id: 'from-later', day: '2026-12-22', x: 0.5, y: 0.5, turn: 0 }, null, { id: 'door', day: '2026-12-23' }] });
  assert.deepEqual(ids(s), ['from-later', 'door']);
  assert.deepEqual([E.onWall(s).length, E.waitingFinds(s).length], [0, 1]);
});

// ================================================================ the poster

test('"Print it" comes once the last day of the season is trained or over, and stays', () => {
  assert.deepEqual(SEASON, { from: '2026-12-25', to: '2027-01-23' });
  const s = newState();
  assert.equal(E.posterReady(s, at('2027-01-22', '23:00')), false);
  assert.equal(E.posterReady(s, at('2027-01-23', '09:00')), false, 'the last day has begun, nothing is done yet');
  assert.equal(E.posterReady(s, at('2027-01-24', '03:59')), false, 'still the last day until 4 AM');
  assert.equal(E.posterReady(s, at('2027-01-24', '04:00')), true, 'the day has passed');
  assert.equal(E.posterReady(s, at('2027-06-01')), true);
  const now = play(s, 'floor', at('2027-01-23', '10:00'));
  assert.equal(E.posterReady(s, now), true, 'trained on the day');
});

test('the poster counts up to the last day of the season', () => {
  const s = newState();
  s.sessions.push(past('2026-12-22', { log: [{ ex: 'kick-ups', s: 4, t: 1 }] }));
  s.sessions.push(past('2027-01-23', { log: [{ ex: 'kick-ups', s: 9, t: 1 }, { ex: 'tuck-planche', s: 12, t: 1 }] }));
  s.sessions.push(past('2027-01-25', { log: [{ ex: 'kick-ups', s: 30, t: 1 }] }));
  s.didDares.push({ at: '', day: '2027-01-23' }, { at: '', day: '2027-01-24' });
  assert.deepEqual(E.season(s), { from: '2026-12-25', to: '2027-01-23', tries: 4, best: 9 });
});

test('the finds go on after the season', () => {
  const s = newState();
  for (const day of days('2026-12-25', 30)) s.sessions.push(keptDay(day));
  E.newDay(s, at('2027-01-24'));
  assert.equal(E.home(s, at('2027-01-25')).ahead.id, FINDS[30].id);
});

// ================================================================ the turtle acts out a try

test('after a kick-up or a tuck try the rest shows what happened', () => {
  const s = newState();
  const seen = [];
  play(s, 'full', at('2026-12-28'), { stopWhen: (a) => a.steps[a.i].ex === 'pseudo-planche-push-ups',
    watch: (a) => { if (a.mode === 'rest') seen.push([a.steps[a.i].ex, a.act?.ex ?? null]); else assert.equal(a.act, null); } });
  assert.ok(seen.some(([, ex]) => ex === 'kick-ups') && seen.some(([, ex]) => ex === 'tuck-planche'));
  assert.ok(seen.some(([, ex]) => ex === null), 'other rests show nothing');
  assert.ok(seen.every(([, ex]) => [null, 'kick-ups', 'tuck-planche'].includes(ex)));
});

test('0 s gets the next line, a longer hold than ever is a new best, for each exercise on its own', () => {
  const s = newState();
  const now = at('2026-12-28');
  E.start(s, 'full', now);
  const a = s.active;
  const at_ = (ex) => { a.i = a.steps.findIndex((x) => x.ex === ex); a.n = 0; a.mode = 'work'; };
  const log = (sec) => { E.logTry(s, sec, now); const { act } = s.active; E.skipRest(s, now); return [act.best, act.line]; };
  at_('kick-ups');
  assert.deepEqual([log(0), log(0), log(3), log(3), log(4), log(0)], [
    [false, 'Thud. Counts.'], [false, 'Good bail.'], [true, null], [false, null], [true, null], [false, 'Gravity won that one.']]);
  at_('tuck-planche');
  assert.deepEqual([log(2), log(0), log(0), log(0), log(0)], [
    [true, null], [false, 'Still a step.'], [false, 'The floor is fine.'], [false, 'Again.'], [false, 'Thud. Counts.']]);
  E.logTry(s, 0, now);
  const { until } = s.active;
  assert.equal(until, now + 120000, 'the rest is as long as ever');
  E.undo(s, now);
  assert.equal(s.active.act, null);
});

test('36 stickers that nobody moved fill the whole wall, not only the top', () => {
  for (const shape of [1.4, 1.75]) {
    const s = Object.assign(E.fresh(), { finds: FINDS.map((f) => ({ id: f.id, day: '2026-12-23', x: null, y: null, turn: 0 })) });
    while (E.waitingFinds(s).length) E.stick(s, shape);
    const high = s.finds.filter((f) => f.y < 0.5).length;
    assert.ok(high >= 14 && high <= 22, `${high} in the top half`);
    for (const a of s.finds) for (const b of s.finds) if (a !== b) assert.ok(Math.hypot(a.x - b.x, (a.y - b.y) * shape) > 0.1, `${a.id} on ${b.id}`);
  }
});
