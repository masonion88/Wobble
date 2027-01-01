// The things that would break the app offline or on the screen without a sound.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { FINDS } from '../finds.js';
import * as sprites from '../sprites.js';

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
  for (const f of readdirSync(root).filter((x) => /\.(js|css|html)$/.test(x))) {
    const text = read(f).replace(/^ +source: '[^']*' },$/gm, '');     // links under facts in deck.js, only opened by a tap
    assert.ok(!/https?:\/\//.test(text), f);
  }
});

// Safari keeps a preloaded module for as long as the app is in memory, even when the file
// has changed. The new app.js then runs with the old plan.js. Chrome does not do this.
test('no module is preloaded', () => assert.ok(!read('index.html').includes('modulepreload')));

test('no date sits next to a dare', () => assert.ok(!/\b20\d\d-\d\d/.test(read('deck.js'))));

test('the sprites are clean rectangles', () => {
  const drawn = Object.entries(sprites).flatMap(([name, g]) => (!Array.isArray(g) ? [] : typeof g[0] === 'string' ? [[name, g]] : g.map((one, i) => [`${name} ${i}`, one])));
  assert.ok(drawn.length >= 20);
  for (const [name, g] of drawn) {
    assert.deepEqual([...new Set(g.map((row) => row.length))], [g[0].length], name);
    assert.ok(/^[.WKGDELPYORIMS]+$/.test(g.join('')), name);
    assert.ok([...new Set(g.join(''))].every((c) => c === '.' || sprites.COLORS[c]), name);
  }
});

test('the finds are clean rectangles with ink around the color and white around the ink', () => {
  for (const { id, name, line, grid } of FINDS) {
    assert.ok(id && name && line, id);
    const [w, h] = [grid[0].length, grid.length];
    assert.ok(grid.every((row) => row.length === w), id);
    assert.ok(w <= 36 && h <= 36, `${id} ${w} x ${h}`);
    assert.ok(/^[.WKGDELPRYOCBNMTSAI]+$/.test(grid.join('')), id);
    const at = (x, y) => grid[y]?.[x] ?? '.';
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = at(x, y);
        const beside = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)];
        if (c !== '.' && c !== 'W') assert.ok(!beside.includes('.'), `${id}: no white at ${x},${y}`);
        if (c === 'W' && beside.includes('.')) assert.ok(beside.every((b) => '.WK'.includes(b)), `${id}: no ink at ${x},${y}`);
      }
    }
  }
});
