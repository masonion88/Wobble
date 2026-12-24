// Saving and loading, on a pretend localStorage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh } from '../engine.js';
import { load, save } from '../store.js';

const box = new Map();
globalThis.localStorage = {
  getItem: (k) => box.get(k) ?? null,
  setItem: (k, v) => { box.set(k, String(v)); },
};
const withSessions = (n) => {
  const s = fresh();
  for (let i = 0; i < n; i++) s.sessions.push({ id: `${i}`, day: '2026-12-22', startedAt: '2026-12-22T18:00:00.000Z', log: [] });
  return s;
};

test('a first start is empty', () => assert.deepEqual(load(), fresh()));

test('the previous good copy sits under a second key and saves the day', () => {
  save(withSessions(1));
  save(withSessions(2));
  assert.equal(load().sessions.length, 2);
  box.set('wobble', '{"app":"wobble","sess');            // cut off half way
  const back = load();
  assert.equal(back.sessions.length, 1);
  back.sessions.push(withSessions(1).sessions[0]);
  save(back);                                             // must not copy the broken one over the good one
  assert.equal(JSON.parse(box.get('wobble-previous')).sessions.length, 1);
  assert.equal(load().sessions.length, 2);
});

test('a save from a newer app is used, not thrown away', () => {
  box.set('wobble', JSON.stringify({ ...withSessions(3), version: 99 }));
  const s = load();
  assert.deepEqual([s.sessions.length, s.version], [3, 99]);
});

test('a full or blocked phone says so instead of crashing', () => {
  const { setItem } = localStorage;
  localStorage.setItem = () => { throw new Error('full'); };
  assert.equal(save(fresh()), false);
  localStorage.setItem = setItem;
});
