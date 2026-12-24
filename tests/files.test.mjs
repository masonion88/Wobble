// The things that would break the app offline or on the screen without a sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { STAND, KICK, HANDSTAND, LIE, WALK_LEFT, WALK_RIGHT } from '../sprites.js';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');

test('the service worker saves every file the app needs', () => {
  const list = read('sw.js').match(/const FILES = \[([^\]]*)\]/)[1].match(/'([^']+)'/g).map((f) => f.slice(1, -1));
  for (const f of list) assert.ok(f === './' || existsSync(new URL(f, root)), `${f} is missing`);
  const needed = [
    ...readdirSync(root).filter((f) => /\.(js|css|html|webmanifest)$/.test(f) && f !== 'sw.js'),
    ...['icons', 'fonts'].flatMap((d) => readdirSync(new URL(d, root)).filter((f) => !f.endsWith('.txt')).map((f) => `${d}/${f}`)),
  ];
  for (const f of needed) assert.ok(list.includes(f), `${f} is not in the list in sw.js`);
});

test('nothing is loaded from another site', () => {
  for (const f of ['index.html', 'style.css', 'app.js', 'engine.js', 'store.js', 'sprites.js', 'plan.js', 'deck.js', 'sw.js']) {
    const text = read(f).replace(/^ +source: '[^']*' },$/gm, '');     // links under facts in deck.js, only opened by a tap
    assert.ok(!/https?:\/\//.test(text), f);
  }
});

// Safari keeps a preloaded module for as long as the app is in memory, even when the file
// has changed. The new app.js then runs with the old plan.js. Chrome does not do this.
test('no module is preloaded', () => assert.ok(!read('index.html').includes('modulepreload')));

test('no date sits next to a dare', () => assert.ok(!/\b20\d\d-\d\d/.test(read('deck.js'))));

test('the sprites are clean rectangles', () => {
  for (const [name, g] of Object.entries({ STAND, KICK, HANDSTAND, LIE, WALK_LEFT, WALK_RIGHT })) {
    assert.deepEqual([...new Set(g.map((row) => row.length))], [g[0].length], name);
    assert.ok(/^[.WKGDELP]+$/.test(g.join('')), name);
  }
});
