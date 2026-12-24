// Saving and loading, on a pretend localStorage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh } from '../engine.js';
import { load, save } from '../store.js';

const box = new Map();
globalThis.localStorage = {
  getItem: (k) => box.get(k) ?? null,
  setItem: (k, v) => { box.set(k, String(v)); },
  removeItem: (k) => { box.delete(k); },
};
// Counts like Safari: one letter outside Latin-1 makes the whole text count double.
const bytes = (text) => text.length * (/[^\x00-\xff]/.test(text) ? 2 : 1);
const withRoom = (room, run) => {
  const { setItem } = localStorage;
  localStorage.setItem = (k, v) => {
    const others = [...box].filter(([key]) => key !== k).reduce((sum, [, text]) => sum + bytes(text), 0);
    if (others + bytes(v) > room) throw new Error('full');
    setItem(k, v);
  };
  try { run(); } finally { localStorage.setItem = setItem; }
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

test('curly quotes and emoji come back the same and do not cost double', () => {
  box.clear();
  const s = Object.assign(withSessions(50), { lines: ['Don\u2019t rush \u2014 breathe \u{1F422} caf\u00e9'] });
  assert.equal(save(s), true);
  assert.deepEqual(load().lines, s.lines);
  assert.equal(bytes(box.get('wobble')), box.get('wobble').length);
});

test('when the phone is full the second copy goes, not the session', () => {
  box.clear(); load();
  const size = JSON.stringify(withSessions(100)).length;
  withRoom(size * 1.5, () => {
    assert.equal(save(withSessions(99)), true);
    assert.equal(save(withSessions(100)), true);
    assert.equal(load().sessions.length, 100);
    assert.equal(save(withSessions(900)), false);          // really full: it says so
    assert.equal(load().sessions.length, 100);             // and keeps what it had
  });
});

test('when the phone is full and the main copy is broken, the good copy stays', () => {
  box.clear();
  box.set('wobble', '{"app":"wobble","sess');
  box.set('wobble-previous', JSON.stringify(withSessions(7)));
  const s = load();
  assert.equal(s.sessions.length, 7);
  withRoom(10, () => assert.equal(save(s), false));
  assert.equal(load().sessions.length, 7);
});
