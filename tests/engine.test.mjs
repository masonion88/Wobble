// Run with: node --test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { WEEKS, BLOCKS, EXERCISES, FLOOR } from '../plan.js';
import { DECK, DARES } from '../deck.js';

const MIN = 60000;
const HOUR = 60 * MIN;
const zone = (tz) => { process.env.TZ = tz; };
beforeEach(() => zone('America/Los_Angeles'));

const at = (day, time = '18:00') => new Date(`${day}T${time}:00`).getTime();
const newState = (firstOpen = '2026-12-22') => Object.assign(E.fresh(), { firstOpen });
const days = (from, n) => Array.from({ length: n }, (_, i) => E.addDays(from, i));

// A repeatable "random".
const dice = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Plays a session through on a fake clock. watch(a, now) sees every new screen.
function play(state, kind, now, { rng = dice(1), watch = () => {}, stopWhen = () => false, seconds = 3 } = {}) {
  E.start(state, kind, now);
  for (let guard = 0; state.active && guard < 3000; guard++) {
    const a = state.active;
    watch(a, now);
    if (stopWhen(a, now)) { E.endHere(state, now); break; }
    const s = a.steps[a.i];
    if (a.mode === 'rest') now = a.until;
    else if (a.mode === 'ready') now += 5000;
    else if (s.type === 'hold') now += s.seconds * 1000;
    else {
      now += s.type === 'check' ? s.minutes * MIN : 10000;
      E.tick(state, now, rng);
      if (!state.active) break;
      if (s.type === 'tries') E.logTry(state, seconds, now, rng);
      else E.done(state, now, rng);
      continue;
    }
    E.tick(state, now, rng);
  }
  assert.equal(state.active, null, 'the session ends');
  return now;
}

// A session that is already in the list.
const past = (day, extra = {}) => ({
  id: `${day}-${Math.random()}`, kind: 'full', day, startedAt: `${day}T18:00:00.000Z`,
  blocks: [], finished: false, done: [], ms: 0, log: [], swaps: [], pain: 'no', ...extra,
});

// ================================================================ the plan

test('the right blocks for every weekday in every phase', () => {
  const s = newState();
  const floor = {
    mon: 'warm-up handstand planche posture',
    tue: 'warm-up handstand hspu core posture',
    wed: 'warm-up handstand planche posture',
    thu: 'warm-up handstand hspu core posture',
    fri: 'warm-up handstand planche posture',
    sat: 'warm-up handstand hspu core posture',
    sun: '',
  };
  const gym = {
    mon: 'warm-up handstand planche hspu posture',
    tue: 'warm-up handstand-short climb-technique',
    wed: 'warm-up handstand planche hspu posture',
    thu: 'warm-up handstand-short climb-projecting',
    fri: 'warm-up handstand planche posture',
    sat: 'warm-up handstand-short climb-dynamic',
    sun: '',
  };
  const check = (from, to, week, name) => {
    for (let d = from; d <= to; d = E.addDays(d, 1)) {
      assert.equal(E.weekOn(s, d), name, d);
      assert.equal(E.blocksOn(s, d).join(' '), week ? week[E.weekday(d)] : '', d);
    }
  };
  check('2026-12-22', '2027-01-02', floor, 'floor');
  check('2027-01-03', '2027-01-05', null, 'travel');
  check('2027-01-06', '2027-01-10', floor, 'floor');
  check('2027-01-11', '2027-01-24', gym, 'gym');
  check('2027-01-25', '2027-05-11', gym, 'gym');
  check('2027-05-12', '2028-02-01', gym, 'gym');       // it stays on gym weeks
  assert.equal(E.weekday('2027-01-11'), 'mon');
});

test('every name used in the plan exists', () => {
  for (const week of Object.values(WEEKS)) {
    for (const list of Object.values(week)) for (const b of list) assert.ok(BLOCKS[b], b);
  }
  const items = [...Object.values(BLOCKS).flatMap((b) => b.items), ...FLOOR.start, ...FLOOR.untilTheEnd, ...FLOOR.noHands];
  for (const it of items) assert.ok(EXERCISES[it.id ?? it], it.id ?? it);
  for (const [id, x] of Object.entries(EXERCISES)) {
    assert.ok(x.name && x.cue && x.dose && Number.isFinite(x.rest), id);
    assert.ok(['hold', 'reps', 'tries', 'check'].includes(x.type), id);
  }
});

test('no date ever holds both planche and climbing', () => {
  const s = newState();
  const sore = [
    {}, { elbow: { since: '2026-12-22' } }, { finger: { since: '2026-12-22', from: 0 } },
    { wrist: { since: '2026-12-22', quietOn: '2026-12-23' } },
  ];
  for (const week of [null, 'floor', 'gym', 'travel']) {
    s.phases = [{ day: '2026-12-01', week }];
    for (const pain of sore) {
      s.pain = { ...E.fresh().pain, ...pain };
      for (const d of days('2026-12-01', 500)) {
        const blocks = E.blocksOn(s, d);
        assert.ok(!(blocks.includes('planche') && blocks.some((b) => BLOCKS[b].climb)), d);
        const ex = new Set(E.fullSteps(s, d).map((x) => x.ex));
        assert.ok(!(ex.has('tuck-planche') && ex.has('one-v3')), d);
      }
    }
  }
});

test('the plan override starts today and never rewrites the past', () => {
  const s = newState();
  E.setWeek(s, 'travel', at('2027-02-01'));
  E.setWeek(s, null, at('2027-02-04'));
  assert.equal(E.weekOn(s, '2027-01-31'), 'gym');
  assert.equal(E.weekOn(s, '2027-02-03'), 'travel');
  assert.equal(E.weekOn(s, '2027-02-04'), 'gym');
  assert.equal(E.canMiss(s, '2027-02-03'), false);
});

test('posture is one set in floor weeks and two in gym weeks, extras are switched off', () => {
  const sets = (d, ex) => E.fullSteps(newState(), d).filter((x) => x.block === 'posture' && x.ex === ex).length;
  assert.equal(sets('2026-12-23', 'wall-angels'), 1);
  assert.equal(sets('2027-01-13', 'wall-angels'), 2);
  assert.equal(sets('2027-01-13', 'face-pulls'), 0);
  assert.equal(sets('2027-01-13', 'dead-hang'), 0);
});

test('easy traversing only on climbing days', () => {
  const has = (d) => E.fullSteps(newState(), d).some((x) => x.ex === 'traverse');
  assert.deepEqual(days('2027-01-11', 7).map(has), [false, true, false, true, false, true, false]);
});

test('cartwheel bails come before kick-ups in the first five sessions only', () => {
  const s = newState();
  const list = () => E.fullSteps(s, '2026-12-23').map((x) => x.ex);
  for (let n = 0; n < 5; n++) {
    assert.equal(list().indexOf('cartwheel-bails') + 1, list().indexOf('kick-ups'));
    s.sessions.push(past('2026-12-23', { log: [{ ex: 'cartwheel-bails' }] }));
  }
  assert.ok(!list().includes('cartwheel-bails'));
});

test('the minutes come from the plan: work + rest + 10 s per step', () => {
  const step = { type: 'hold', ex: 'x', block: 'b', least: 30, seconds: 45, rest: 60 };
  assert.equal(E.minutesOf([step, step]) * 60, 30 + 10 + 60 + 30 + 10);
  const tries = { type: 'tries', ex: 'y', block: 'b', work: 5, min: 6, max: 8, rest: 120 };
  assert.equal(E.minutesOf([tries]) * 60, 6 * 15 + 5 * 120);
  assert.equal(E.home(newState('2026-12-23'), at('2026-12-23')).big.line, 'Handstand, planche. About 45 min');
});

// ================================================================ days

test('a day rolls over at 4 AM local time', () => {
  assert.equal(E.dayOf(at('2026-12-24', '03:59')), '2026-12-23');
  assert.equal(E.dayOf(at('2026-12-24', '04:00')), '2026-12-24');
  assert.equal(E.dayOf(at('2027-01-01', '01:00')), '2026-12-31');
  // Also on the nights the clocks change.
  assert.equal(E.dayOf(at('2027-03-14', '03:30')), '2027-03-13');
  assert.equal(E.dayOf(at('2027-03-14', '04:00')), '2027-03-14');
  assert.equal(E.dayOf(at('2027-11-07', '03:59')), '2027-11-06');
  assert.equal(E.dayOf(at('2027-11-07', '04:00')), '2027-11-07');
});

test('a session in Taipei followed by one in Los Angeles', () => {
  const s = newState('2026-12-22');
  zone('Asia/Taipei');
  const taipei = new Date('2027-01-04T01:00:00Z').getTime();       // Jan 4, 9 AM there
  play(s, 'floor', taipei);
  E.answerPain(s, 'no', taipei + 11 * MIN, dice(2));
  zone('America/Los_Angeles');
  const la = new Date('2027-01-04T04:00:00Z').getTime();           // Jan 3, 8 PM here
  play(s, 'floor', la);
  assert.deepEqual(s.sessions.map((x) => x.day), ['2027-01-04', '2027-01-03']);
  assert.deepEqual(s.sessions.map((x) => x.offset), [480, -480]);
  assert.ok(s.sessions[0].startedAt < s.sessions[1].startedAt);
  assert.equal(E.totalTries(s), s.sessions.reduce((n, x) => n + E.triesIn(x), 0));
  assert.equal(E.missedLast(s, '2027-01-04'), !E.kept(s, '2027-01-02'));   // travel is skipped over
  // Back in Los Angeles the days go on as normal.
  assert.equal(E.dayOf(la + 9 * HOUR), '2027-01-04');
});

test('missed days: Sundays, travel, pain and first use', () => {
  const full = (d) => past(d, { done: ['handstand'] });
  // First use: nothing before it is a miss.
  assert.equal(E.missedLast(newState('2026-12-24'), '2026-12-24'), false);
  assert.equal(E.missedLast(newState('2026-12-23'), '2026-12-24'), true);
  assert.equal(E.missedLast(E.fresh(), '2026-12-24'), false);
  assert.equal(E.canMiss(newState('2026-12-24'), '2026-12-23'), false);
  // Sunday looks through to Saturday.
  const s = newState();
  s.sessions = [full('2026-12-26')];
  assert.equal(E.missedLast(s, '2026-12-28'), false);
  s.sessions = [];
  assert.equal(E.missedLast(s, '2026-12-28'), true);
  // Travel days Jan 3 to 5 look through to Saturday Jan 2.
  s.sessions = [full('2027-01-02')];
  assert.equal(E.missedLast(s, '2027-01-06'), false);
  // A pain rest day looks through as well.
  s.sessions = [full('2027-01-11')];
  assert.equal(E.missedLast(s, '2027-01-13'), true);
  s.restDays = ['2027-01-12'];
  assert.equal(E.missedLast(s, '2027-01-13'), false);
  // So do a day that ended in pain, and the days a wrist is sharp.
  s.restDays = [];
  s.sessions.push(past('2027-01-12', { pain: 'finger' }));
  assert.equal(E.missedLast(s, '2027-01-13'), false);
  s.sessions.pop();
  s.pain.wrist = { first: '2027-01-12', since: '2027-01-12', quietOn: '2027-01-15' };
  assert.equal(E.missedLast(s, '2027-01-15'), false);
});

test('any one of three things keeps the day', () => {
  const kept = (extra) => { const s = newState(); s.sessions = [past('2026-12-23', extra)].flat(); return E.kept(s, '2026-12-23'); };
  assert.equal(kept({ kind: 'floor', finished: true, ms: 1 }), true);
  assert.equal(kept({ done: ['warm-up', 'handstand'] }), true);
  assert.equal(kept({ done: ['warm-up', 'handstand-short'] }), true);
  assert.equal(kept({ ms: 10 * MIN }), true);
  assert.equal(kept({ ms: 10 * MIN - 1, done: ['warm-up'] }), false);
  const s = newState();
  s.sessions = [past('2026-12-23', { ms: 6 * MIN }), past('2026-12-23', { ms: 5 * MIN })];
  assert.equal(E.kept(s, '2026-12-23'), true);
});

test('Home swaps the two buttons after a miss, and says nothing', () => {
  const s = newState('2026-12-22');
  s.sessions = [past('2026-12-22', { done: ['handstand'] })];
  let home = E.home(s, at('2026-12-23'));
  assert.equal(home.big.label, 'Start');
  assert.equal(home.small.label, 'Just the floor, 10 min');
  home = E.home(s, at('2026-12-24'));
  assert.equal(home.big.label, 'Just the floor');
  assert.equal(home.small.label, 'Handstand, HSPU, core. About 40 min');
  assert.equal(home.title, null);
});

test('Home on a rest day, a travel day and a finished day', () => {
  const s = newState();
  const sunday = E.home(s, at('2026-12-27'));
  assert.deepEqual([sunday.title, sunday.pose, sunday.big, sunday.link.label], ['Rest day', 'sun', null, 'Play for 10 minutes anyway']);
  const travel = E.home(s, at('2027-01-04'));
  assert.deepEqual([travel.big.kind, travel.small, travel.title], ['floor', null, null]);
  s.sessions = [past('2026-12-23', { finished: true })];
  assert.equal(E.home(s, at('2026-12-23')).title, 'Done for today');
});

// ================================================================ running

test('one card in every long rest and none in short ones, on every day', () => {
  for (const [i, d] of days('2026-12-22', 40).entries()) {
    const s = newState();
    s.lines = ['a line of mine'];
    s.facts = { 'f-yushan': '2026-12-01' };
    if (!E.fullSteps(s, d).length) continue;
    let long = 0;
    let rest = null;
    play(s, 'full', at(d), {
      rng: dice(i + 1),
      watch: (a, now) => {
        if (a.mode !== 'rest') { assert.equal(a.card, null); return; }
        const seconds = (a.until - a.at) / 1000;
        assert.equal(!!a.card, seconds >= 90, `${d} ${seconds}`);
        if (!a.card) return;
        assert.notEqual(rest, a.at, 'one per rest');
        rest = a.at;
        long += 1;
        assert.equal(E.breathing(a, a.until - 30001), false);
        assert.equal(E.breathing(a, a.until - 30000), true);
      },
    });
    const blocks = E.blocksOn(newState(), d);
    // 8 tuck planche tries and 3 push-up sets have 7 + 2 long rests. 3 HSPU sets have 2.
    assert.equal(long, (blocks.includes('planche') ? 9 : 0) + (blocks.includes('hspu') ? 2 : 0), d);
  }
});

test('the planche rests add up to 10 to 14 minutes', () => {
  const tuck = E.fullSteps(newState(), '2026-12-23').find((x) => x.ex === 'tuck-planche');
  assert.deepEqual([(tuck.min - 1) * tuck.rest / 60, (tuck.max - 1) * tuck.rest / 60], [10, 14]);
});

test('the rest-round switch turns cards off', () => {
  const s = newState();
  s.settings.cards = false;
  play(s, 'full', at('2026-12-23'), { watch: (a, now) => { assert.equal(a.card, null); assert.equal(E.breathing(a, now), false); } });
});

test('a posture move is never repeated in a session', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = newState();
    const inRest = [];
    const inBlock = [];
    play(s, 'full', at('2026-12-23'), {
      rng: dice(seed),
      watch: (a) => {
        const step = a.steps[a.i];
        if (a.card?.move) inRest.push(a.card.move);
        if (a.mode === 'work' && step.block === 'posture') inBlock.push(step.ex);
      },
    });
    const all = [...inRest, ...inBlock];
    assert.equal(new Set(all).size, all.length, `seed ${seed}: ${all}`);
    assert.ok(inBlock.includes('ytw-raises'));
    assert.ok(all.includes('chin-tucks') && all.includes('wall-angels'), 'still done once, somewhere');
  }
});

test('a posture card that I swap away or skip at once stays in the posture block', () => {
  const setup = () => {
    const s = newState();
    E.start(s, 'full', at('2026-12-23'));
    const a = s.active;
    a.i = a.steps.findIndex((x) => x.ex === 'tuck-planche');
    a.mode = 'work';
    let seed = 1;
    do { E.logTry(s, 5, a.mark, dice(seed++)); if (a.card.move) break; E.undo(s, a.mark); a.cards = []; a.kinds = []; } while (seed < 200);
    assert.ok(a.card.move);
    return [s, a, a.card.move, a.at];
  };
  const inBlock = (a, move) => a.steps.some((x) => x.block === 'posture' && x.ex === move);
  let [s, a, move, t] = setup();
  E.skipRest(s, t + 3000);
  assert.equal(inBlock(a, move), true);
  [s, a, move, t] = setup();
  E.swapCard(s, t + 1000, dice(5));
  assert.notEqual(a.card.kind, 'posture');
  assert.deepEqual(a.swaps, ['posture']);
  const second = a.card.id;
  E.swapCard(s, t + 2000, dice(5));
  assert.equal(a.card.id, second, 'only one swap');
  E.skipRest(s, t + 80000);
  assert.equal(inBlock(a, move), true);
  [s, a, move, t] = setup();
  E.skipRest(s, t + 60000);
  assert.equal(inBlock(a, move), false);
});

test('Say it needs my lines, Remember needs a fact from an earlier day', () => {
  const kinds = (s, day) => {
    const seen = new Set();
    for (let seed = 1; seed < 80; seed++) {
      const copy = structuredClone(s);
      E.start(copy, 'full', at(day));
      seen.add(E.pickCard(copy, 0, dice(seed)).kind);
    }
    return seen;
  };
  const s = newState();
  assert.deepEqual([...kinds(s, '2026-12-23')].sort(), ['aura', 'fact', 'freestyle', 'posture', 'quote']);
  s.lines = ['mine'];
  s.facts = { 'f-shell': '2026-12-23' };
  assert.equal(kinds(s, '2026-12-23').has('remember'), false);
  assert.ok(kinds(s, '2026-12-25').has('remember'));
  assert.ok(kinds(s, '2026-12-25').has('say'));
});

test('timers follow the clock, not the ticks', () => {
  const s = newState();
  const t = at('2026-12-23');
  E.start(s, 'full', t);
  assert.equal(E.secondsLeft(s.active, t + 1200), 4);
  assert.deepEqual(E.tick(s, t + 5000), ['go']);
  assert.equal(E.secondsLeft(s.active, t + 15000), 20);
  // Locked in the middle of a hold, back 2 s after its end: next step, right time.
  assert.deepEqual(E.tick(s, t + 37000), ['end']);
  assert.equal(s.active.i, 1);
  assert.equal(E.secondsLeft(s.active, t + 37000), 3);
  // Locked in a rest and back long after: the next set starts now, not back then.
  const a = s.active;
  a.i = a.steps.findIndex((x) => x.ex === 'wall-hold');
  a.mode = 'rest';
  a.at = t;
  a.until = t + 60000;
  assert.deepEqual(E.tick(s, t + 10 * MIN), ['ready']);
  assert.equal(E.secondsLeft(a, t + 10 * MIN), 5);
});

test('beeps at 3, 2, 1 before a hold and at the end of a rest', () => {
  const s = newState();
  const t = at('2026-12-23');
  E.start(s, 'full', t);
  const a = s.active;
  assert.deepEqual([0, 1, 2, 3, 4].map((n) => !!E.beep(a, t + n * 1000 + 1)), [false, false, true, true, true]);
  a.mode = 'rest';
  a.at = t;
  a.until = t + 20000;
  assert.deepEqual([16, 17, 18, 19].map((n) => !!E.beep(a, t + n * 1000 + 1)), [false, true, true, true]);
  E.moreRest(s);
  assert.equal(E.secondsLeft(a, t), 50);
});

test('tries: undo, Enough after the minimum, moving on after the maximum', () => {
  const s = newState();
  const t = at('2026-12-23');
  E.start(s, 'full', t);
  const a = s.active;
  const kick = a.steps.findIndex((x) => x.ex === 'kick-ups');
  a.i = kick;
  a.mode = 'work';
  E.logTry(s, 7, t);
  assert.equal(a.mode, 'rest');
  E.undo(s, t);
  assert.deepEqual([a.n, a.mode, a.log.length, a.undo], [0, 'work', 0, null]);
  for (let n = 1; n <= 15; n++) {
    assert.equal(E.canStop(a), n > 10, `try ${n}`);
    E.logTry(s, 0, t);
    if (n < 15) E.skipRest(s, t);
  }
  assert.equal(E.triesIn(a), 15);
  assert.equal(a.i, kick + 1);
  E.undo(s, t);                                   // also takes back the very last one
  assert.deepEqual([a.i, a.n, a.done.includes('handstand')], [kick, 14, false]);
  E.enough(s, t);
  assert.deepEqual([a.i, a.done.includes('handstand')], [kick + 1, true]);
});

test('"No bar" leaves out every dead hang', () => {
  const s = newState();
  E.start(s, 'full', at('2026-12-24'));
  const a = s.active;
  a.i = a.steps.findIndex((x) => x.ex === 'dead-hang');
  a.mode = 'ready';
  E.leaveOut(s, at('2026-12-24'));
  assert.equal(a.steps[a.i].block, 'posture');
});

test('the floor ends when its clock says 10:00 and counts', () => {
  const s = newState();
  const t = at('2026-12-24');
  const end = play(s, 'floor', t);
  assert.ok(end - t >= 10 * MIN && end - t < 11 * MIN);
  const f = s.sessions[0];
  assert.equal(f.finished, true);
  assert.ok(E.triesIn(f) >= 5);
  assert.ok(E.kept(s, '2026-12-24'));
  assert.equal(E.floorSteps(s, '2026-12-24').filter((x) => x.ex === 'wall-hold').length, 2);
});

test('at 10:00 the last floor try can still be logged', () => {
  const s = newState();
  const t = at('2026-12-24');
  E.start(s, 'floor', t);
  s.active.i = s.active.steps.length - 1;
  s.active.mode = 'work';
  assert.deepEqual(E.tick(s, t + 10 * MIN), ['end']);
  assert.deepEqual(E.tick(s, t + 10 * MIN + 100), []);
  E.logTry(s, 4, t + 10 * MIN + 5000);
  assert.equal(s.active, null);
  assert.deepEqual([s.sessions[0].finished, E.triesIn(s.sessions[0])], [true, 1]);
});

test('"End here" saves what I did and asks the same pain question', () => {
  const s = newState();
  play(s, 'full', at('2026-12-23'), { stopWhen: (a) => a.steps[a.i].ex === 'kick-ups' && a.n === 3 });
  assert.deepEqual([s.after.stage, s.after.finished, E.totalTries(s)], ['pain', false, 8]);
  E.answerPain(s, 'no', at('2026-12-23'), dice(1));
  assert.equal(s.after.stage, 'last');
  assert.ok(E.dareToday(s, at('2026-12-23')));
});

test('a killed session comes back on the same step', () => {
  const s = newState();
  const t = at('2026-12-23');
  E.start(s, 'full', t);
  const a = s.active;
  a.i = a.steps.findIndex((x) => x.ex === 'tuck-planche');
  a.mode = 'work';
  E.logTry(s, 6, t);
  E.skipRest(s, t);
  a.savedAt = t;
  const back = E.upgrade(JSON.parse(JSON.stringify(s)));
  assert.equal(E.openedAgain(back, t + 5 * MIN), true);
  assert.equal(E.home(back, t + 2 * HOUR).big.label, 'Carry on');
  E.resume(back, t + 2 * HOUR);
  assert.deepEqual([back.active.steps[back.active.i].ex, back.active.n, back.active.mode], ['tuck-planche', 1, 'work']);
  // The next day it is filed, with its tries.
  E.newDay(back, at('2026-12-24', '09:00'));
  assert.deepEqual([back.active, back.sessions.length, E.totalTries(back)], [null, 1, 1]);
});

test("the floor's clock stands still while the app is closed", () => {
  const s = newState();
  const t = at('2026-12-24');
  E.start(s, 'floor', t);
  s.active.savedAt = t + 3 * MIN;
  E.resume(s, t + 60 * MIN);
  assert.equal(E.floorClock(s.active, t + 60 * MIN), 180);
});

// ================================================================ counting

test('what is a try and what is not', () => {
  const s = newState();
  play(s, 'full', at('2027-01-11'), { seconds: 0 });
  const by = {};
  for (const e of s.sessions[0].log) if (e.t) by[e.ex] = (by[e.ex] ?? 0) + 1;
  assert.deepEqual(by, {
    'heel-pulls': 5, 'kick-ups': 15, 'planche-lean': 3, 'tuck-planche': 8, 'pseudo-planche-push-ups': 3, 'wall-hspu': 3,
  });
});

test('the total never drops', () => {
  const s = newState();
  let total = 0;
  const look = () => { const n = E.totalTries(s); assert.ok(n >= total, `${n} after ${total}`); total = n; };
  let now = at('2026-12-22');
  for (let i = 0; i < 24; i++) {
    const kind = i % 3 ? 'full' : 'floor';
    const cut = i % 4 === 1 ? 30 : Infinity;
    let seen = 0;
    if (kind === 'floor' || E.fullSteps(s, E.dayOf(now)).length) {
      now = play(s, kind, now, { rng: dice(i + 3), stopWhen: () => (seen += 1) > cut, watch: look });
      look();
      E.answerPain(s, { 3: 'elbow', 6: 'finger', 9: 'other', 14: 'wrist' }[i] ?? 'no', now, dice(i));
      E.leaveLast(s);
      if (i % 2) E.didDare(s, now);
      look();
    }
    now += 24 * HOUR;
    E.newDay(s, now);
    const q = E.questionDue(s, now);
    if (q) E.answerQuestion(s, q.id, i % 2 === 0, now);
    look();
  }
  assert.ok(total > 100, `${total}`);
});

test('the turtle only does what my best kick-up did', () => {
  const s = newState();
  const pose = () => E.turtlePose(E.bestKickUp(s));
  s.sessions = [past('2026-12-22', { log: [{ ex: 'heel-pulls', s: 30, t: 1 }, { ex: 'tuck-planche', s: 20, t: 1 }] })];
  assert.equal(pose(), 'stand');
  for (const [sec, want] of [[0, 'stand'], [1, 'wobble'], [4, 'wobble'], [5, 'hold'], [14, 'hold'], [15, 'walk'], [2, 'walk']]) {
    s.sessions.push(past('2026-12-22', { log: [{ ex: 'kick-ups', s: sec, t: 1 }] }));
    assert.equal(pose(), want, `${sec} s`);
  }
});

// ================================================================ dares

test('an ignored dare is gone at 4 AM, a done one is one try', () => {
  const s = newState();
  const t = at('2026-12-23', '20:00');
  play(s, 'floor', t);
  E.answerPain(s, 'no', t, dice(1));
  E.leaveLast(s);
  const before = E.totalTries(s);
  assert.ok(E.dareToday(s, at('2026-12-24', '03:59')));
  assert.ok(E.home(s, at('2026-12-24', '03:59')).dare);
  assert.equal(E.dareToday(s, at('2026-12-24', '04:00')), null);
  assert.equal(E.home(s, at('2026-12-24', '04:00')).dare, null);
  E.didDare(s, at('2026-12-24', '04:00'));                  // too late, changes nothing
  assert.equal(E.totalTries(s), before);
  E.didDare(s, at('2026-12-24', '03:59'));
  assert.equal(E.totalTries(s), before + 1);
  assert.equal(s.dare, null);
});

test('"Another" works once', () => {
  const s = newState();
  play(s, 'floor', at('2026-12-23'));
  E.answerPain(s, 'no', at('2026-12-23'), dice(1));
  const one = s.dare.id;
  E.anotherDare(s, dice(2));
  const two = s.dare.id;
  assert.notEqual(one, two);
  E.anotherDare(s, dice(3));
  assert.equal(s.dare.id, two);
});

// ================================================================ pain

const hurt = (s, answer, now) => {
  E.start(s, 'floor', now);
  E.endHere(s, now + MIN);
  E.answerPain(s, answer, now + MIN, dice(1));
  E.leaveLast(s);
};

test('sharp wrist: no hands until it is quiet, then 7 easy days', () => {
  const s = newState();
  hurt(s, 'wrist', at('2027-01-11'));
  const hands = (steps) => steps.filter((x) => EXERCISES[x.ex].onHands).map((x) => x.ex);
  assert.equal(E.questionDue(s, at('2027-01-11', '20:00')), null);          // not the same day
  for (const d of days('2027-01-11', 4)) {
    assert.deepEqual(hands(E.floorSteps(s, d)), [], d);
    assert.deepEqual(hands(E.fullSteps(s, d)), [], d);
    assert.deepEqual([E.home(s, at(d)).big.kind, E.home(s, at(d)).small], ['floor', null]);
  }
  assert.deepEqual([...new Set(E.floorSteps(s, '2027-01-12').map((x) => x.ex))], ['hollow-hold', 'wall-angels', 'chin-tucks']);
  // On a travel day too.
  const t = newState();
  t.pain.wrist = { first: '2027-01-03', since: '2027-01-03', quietOn: null };
  assert.equal(E.home(t, at('2027-01-04')).big.line, 'No hands. 10 min');
  // The no-hands floor still counts.
  play(s, 'floor', at('2027-01-12'));
  assert.equal(E.kept(s, '2027-01-12'), true);
  // No, then Yes.
  assert.equal(E.questionDue(s, at('2027-01-13')).text, 'Is the wrist quiet today?');
  assert.equal(E.answerQuestion(s, 'wrist', false, at('2027-01-13')), null);
  assert.equal(E.questionDue(s, at('2027-01-13', '20:00')), null);
  E.answerQuestion(s, 'wrist', true, at('2027-01-15'));
  for (const d of days('2027-01-15', 7)) {
    const seen = new Set(hands([...E.fullSteps(s, d), ...E.floorSteps(s, d)]));
    for (const ex of seen) assert.ok(['easy-wall-hold', 'wall-hold', 'planche-lean'].includes(ex), `${d} ${ex}`);
  }
  assert.ok(E.fullSteps(s, '2027-01-18').some((x) => x.ex === 'planche-lean'));
  assert.ok(E.fullSteps(s, '2027-01-22').some((x) => x.ex === 'tuck-planche'));
  assert.equal(E.questionDue(s, at('2027-01-22')), null);
});

test('a wrist that is not quiet after 7 days: said once', () => {
  const s = newState();
  hurt(s, 'wrist', at('2027-01-11'));
  const said = days('2027-01-12', 14).map((d) => E.answerQuestion(s, 'wrist', false, at(d))).filter(Boolean);
  assert.deepEqual(said, ['See someone about this wrist.']);
  // Coming back during the easy days is the same wrist trouble, not a new one.
  const b = newState();
  hurt(b, 'wrist', at('2027-01-11'));
  E.answerQuestion(b, 'wrist', true, at('2027-01-12'));
  hurt(b, 'wrist', at('2027-01-17'));
  assert.equal(E.wristOn(b, '2027-01-17'), 'sharp');
  assert.equal(E.answerQuestion(b, 'wrist', false, at('2027-01-18')), 'See someone about this wrist.');
});

test('inside of elbow: planche on Mon and Fri, core on Wed, until it is clear', () => {
  for (const [from, week] of [['2027-01-11', 'gym'], ['2026-12-28', 'floor']]) {
    const s = newState();
    hurt(s, 'elbow', at(E.addDays(from, -1)));
    const has = (n, b) => E.blocksOn(s, E.addDays(from, n)).includes(b);
    assert.deepEqual([0, 2, 4].map((n) => has(n, 'planche')), [true, false, true], week);
    assert.equal(has(2, 'core'), true);
    assert.equal(E.questionDue(s, at(E.addDays(from, 0))), null);
    assert.equal(E.questionDue(s, at(E.addDays(from, 2))).id, 'elbow');
    E.answerQuestion(s, 'elbow', true, at(E.addDays(from, 2)));
    assert.equal(has(2, 'planche'), true);
  }
});

test('finger: no climbing until it is clear, asked after 48 hours', () => {
  const s = newState();
  hurt(s, 'finger', at('2027-01-11'));
  const climbs = (d) => E.fullSteps(s, d).some((x) => x.ex === 'traverse' || BLOCKS[x.block].climb);
  assert.deepEqual(days('2027-01-11', 7).map(climbs), Array(7).fill(false));
  assert.equal(E.questionDue(s, at('2027-01-13', '17:00')), null);
  assert.equal(E.questionDue(s, at('2027-01-13', '18:02')).text, 'Still sore?');
  assert.equal(E.answerQuestion(s, 'finger', true, at('2027-01-13', '18:02')), 'See someone about this finger.');
  assert.equal(climbs('2027-01-14'), false);
  assert.equal(E.answerQuestion(s, 'finger', false, at('2027-01-16')), null);
  assert.equal(climbs('2027-01-16'), true);
});

test('something else aches: asked next morning, Yes makes a rest day that is no miss', () => {
  const s = newState();
  hurt(s, 'other', at('2027-01-12'));
  assert.equal(E.questionDue(s, at('2027-01-12', '23:00')), null);
  assert.equal(E.questionDue(s, at('2027-01-13', '07:00')).text, 'Still aching?');
  E.answerQuestion(s, 'other', true, at('2027-01-13', '07:00'));
  assert.equal(E.home(s, at('2027-01-13', '07:01')).title, 'Rest day');
  assert.equal(E.canMiss(s, '2027-01-13'), false);
  assert.equal(E.questionDue(s, at('2027-01-14', '07:00')).id, 'other');
  E.answerQuestion(s, 'other', false, at('2027-01-14', '07:00'));
  assert.equal(E.home(s, at('2027-01-14')).title, null);
  assert.equal(E.questionDue(s, at('2027-01-15')), null);
});

test('clearing pain by hand in More brings the plan back at once', () => {
  const s = newState();
  for (const p of ['wrist', 'elbow', 'finger', 'other']) hurt(s, p, at('2027-01-11'));
  assert.equal(E.painNow(s, at('2027-01-13')).length, 4);
  for (const p of ['wrist', 'elbow', 'finger', 'other']) E.clearPain(s, p, at('2027-01-13'));
  assert.deepEqual(E.painNow(s, at('2027-01-13')), []);
  assert.deepEqual(E.fullSteps(s, '2027-01-13'), E.fullSteps(newState(), '2027-01-13'));
  assert.equal(E.canMiss(s, '2027-01-12'), false);         // the sharp day stays forgiven
});

// ================================================================ data

test('an old data version loads and keeps everything', () => {
  const old = {
    app: 'wobble',
    sessions: [{ id: 'a', day: '2026-12-22', startedAt: '2026-12-22T18:00:00.000Z', log: [{ ex: 'kick-ups', s: 6, t: 1 }] }],
    pain: { elbow: { since: '2026-12-22' } },
    settings: { loud: true },
  };
  const s = E.upgrade(old);
  assert.equal(s.version, E.VERSION);
  assert.equal(E.totalTries(s), 1);
  assert.deepEqual(s.settings, { loud: true, cards: true });
  assert.ok(s.pain.elbow && s.pain.wrist === null);
  assert.equal(E.home(s, at('2026-12-23')).pose, 'hold');
  play(s, 'full', at('2026-12-23'));
  assert.deepEqual(E.upgrade(JSON.parse(JSON.stringify(s))), s);     // and today's data is left alone
});

test('import checks a file and says what it holds', () => {
  const s = newState();
  play(s, 'floor', at('2026-12-23'));
  const good = E.checkFile(JSON.stringify(s));
  assert.equal(good.ok, true);
  assert.deepEqual(good.holds, { sessions: 1, tries: E.totalTries(s), from: '2026-12-23', to: '2026-12-23' });
  for (const bad of ['', 'hello', '{}', 'null', '[]', '{"app":"wobble"}', '{"app":"wobble","sessions":[{}]}',
    JSON.stringify({ ...s, version: 99 })]) assert.equal(E.checkFile(bad).ok, false, bad.slice(0, 40));
});

test('a backup is offered once after every 10th session', () => {
  const s = newState();
  const offers = [];
  for (let n = 1; n <= 21; n++) {
    s.sessions.push(past('2026-12-22'));
    if (E.offerBackup(s)) offers.push(n);
    E.leaveLast(s);
    assert.equal(E.offerBackup(s), false);
  }
  assert.deepEqual(offers, [10, 20]);
});

test('the deck is well formed', () => {
  assert.equal(new Set(DECK.freestyle).size, 150);
  const ids = [...DECK.posture, ...DECK.aura, ...DECK.quote, ...DECK.fact, ...DARES].map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of DECK.posture) assert.ok(EXERCISES[c.move], c.id);
  for (const c of DECK.fact) assert.ok(c.ask, c.id);
});
