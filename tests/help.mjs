// Shared by the tests: days, a repeatable dice, and a session played on a fake clock.
import assert from 'node:assert/strict';
import * as E from '../engine.js';

export const MIN = 60000;
export const HOUR = 60 * MIN;
export const zone = (tz) => { process.env.TZ = tz; };

export const at = (day, time = '18:00') => new Date(`${day}T${time}:00`).getTime();
export const newState = (firstOpen = '2026-12-22') => Object.assign(E.fresh(), { firstOpen });
export const days = (from, n) => Array.from({ length: n }, (_, i) => E.addDays(from, i));

// A repeatable "random".
export const dice = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Plays a session through on a fake clock. watch(a, now) sees every new screen.
export function play(state, kind, now, { rng = dice(1), watch = () => {}, stopWhen = () => false, seconds = 3 } = {}) {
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
export const past = (day, extra = {}) => ({
  id: `${day}-${Math.random()}`, kind: 'full', day, startedAt: `${day}T18:00:00.000Z`,
  blocks: [], finished: false, done: [], ms: 0, log: [], swaps: [], pain: 'no', ...extra,
});
