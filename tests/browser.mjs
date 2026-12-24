// Plays the real app in a real browser at two phone sizes.
// Run with: node tests/browser.mjs [folder for screenshots]
// Needs Playwright on this computer. The app itself never needs it.

import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { DECK, DARES } from '../deck.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('..', import.meta.url));
const shots = process.argv[2];
if (shots) await mkdir(shots, { recursive: true });

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try {
    const body = await readFile(root + path);
    res.setHeader('content-type', TYPES[path.split('.').pop()] ?? 'text/plain');
    res.end(body);
  } catch { res.statusCode = 404; res.end(); }
});
await new Promise((ready) => server.listen(0, ready));
const url = `http://localhost:${server.address().port}/`;

// width, height, and the space the notch and the home bar take
const SIZES = [[390, 844, 47, 34], [375, 667, 20, 0]];
const browser = await chromium.launch();
const problems = [];

async function phone([width, height, top, bottom], { time, installed = true, worker = false } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    timezoneId: 'America/Los_Angeles', serviceWorkers: worker ? 'allow' : 'block',
  });
  await context.addInitScript(([on, t, b, sw]) => {
    if (on) Object.defineProperty(navigator, 'standalone', { value: true });
    if (!sw) delete Navigator.prototype.serviceWorker;
    // Listen in on the phone: every note played, every wake lock asked for.
    window.notes = [];
    window.locks = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { window.notes.push(this.frequency.value); return start.apply(this, a); };
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
    Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.locks += 1; return { released: false, release: async () => {} }; } } });
    addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = `:root { --top: ${t}px !important; --bottom: ${b}px !important; }`;
      document.head.append(style);
    });
  }, [installed, top, bottom, worker]);

  const open = async (when = time) => {
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on('pageerror', (e) => problems.push(`${width}: ${e.message}`));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`${width}: ${m.text()}`); });
    if (when) await page.clock.install({ time: new Date(when) });
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('app').childElementCount > 0);
    await page.evaluate(() => document.fonts.ready);

    const look = async (name) => {
      const bad = await page.evaluate(() => {
        const out = [];
        for (const e of document.querySelectorAll('#app *')) {
          if (e.closest('.scene, .scroll')) continue;
          const r = e.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(`${e.tagName}.${e.className} is off the screen`);
          if (e.matches('button') && !e.matches('.link, .choice') && r.height < 63.5) out.push(`${e.textContent} is only ${r.height} px tall`);
        }
        const middle = document.querySelector('.middle');
        const box = middle?.getBoundingClientRect();
        for (const e of middle?.children ?? []) {
          const r = e.getBoundingClientRect();
          if (r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push(`${e.tagName}.${e.className} runs out of the middle`);
        }
        const smallest = document.querySelector('.card') ? 22 : 17;      // cards are read from the floor
        const texts = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const e = texts.currentNode.parentElement;
          if (parseFloat(getComputedStyle(e).fontSize) < smallest) out.push(`"${e.textContent}" is smaller than ${smallest} px`);
        }
        for (const e of document.querySelectorAll('.card, .card *, .bar *, .controls *')) {
          if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${e.tagName}.${e.className} "${e.textContent}" is wider than its box`);
        }
        return out;
      });
      for (const b of bad) problems.push(`${width}x${height} ${name}: ${b}`);
      if (shots) await page.screenshot({ path: `${shots}/${width}-${name}.png` });
    };
    const tap = async (name) => {
      await page.clock.runFor(400);
      await page.getByRole('button', { name, exact: typeof name === 'string' }).first().click();
      await page.clock.runFor(150);
    };
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('wobble')));
    const now = async () => {
      const a = (await saved()).active;
      const s = a?.steps[a.i];
      return a && { ex: s.ex, type: s.type, seconds: s.seconds, minutes: s.minutes, mode: a.mode, n: a.n, i: a.i, card: a.card?.kind, length: a.until - a.at };
    };
    return { page, look, tap, saved, now };
  };
  return { context, open };
}

// Taps through a session. Every kind of screen gets checked once.
async function play(p, prefix, { stop = () => false, seconds = '3', pause = 0 } = {}) {
  const seen = new Set();
  const once = async (key) => { if (!seen.has(key)) { seen.add(key); if (prefix) await p.look(`${prefix}-${key}`); } };
  for (let guard = 0; guard < 250; guard++) {
    const s = await p.now();
    if (!s || stop(s)) return seen;
    if (s.mode === 'rest') {
      await once(s.card ? `card-${s.card}` : s.n ? 'rest-after-try' : 'rest');
      if (s.card && !seen.has('breathe')) {
        await p.page.clock.runFor(s.length - 28000);
        assert.ok(await p.page.getByText('Breathe').isVisible());
        await once('breathe');
        await p.page.clock.runFor(30000);
        continue;
      }
      if (s.card && !seen.has('swapped')) {
        await p.page.clock.runFor(400);
        await p.page.locator('.card').click();
        await p.page.clock.runFor(100);
        await once('swapped');
      }
      await p.tap('Skip');
    } else if (s.mode === 'ready') {
      await once('ready');
      await p.page.clock.runFor(5100);
    } else if (s.type === 'tries') {
      if (pause) await p.page.clock.fastForward(pause);      // the floor only ends by its clock
      const enough = p.page.getByRole('button', { name: 'Enough' });
      await once((await enough.count()) ? 'pad-enough' : `pad-${s.ex}`);
      if (!seen.has('stepper')) { await p.tap('10+'); await p.tap('+'); await once('stepper'); await p.tap('Back'); }
      await p.tap((await enough.count()) ? 'Enough' : seconds);
    } else {
      await once(s.type === 'hold' ? `hold-${s.ex}` : `${s.type}-${s.ex}`);
      if (s.type === 'hold' && s.i % 2) await p.page.clock.runFor(s.seconds * 1000 + 100);
      else await p.tap('Done');
    }
  }
  throw new Error('the session never ended');
}

// Puts any card on the screen, in a session that is really running.
async function withCard(p, card, seconds = 120) {
  const now = await p.page.evaluate(() => Date.now());
  const state = Object.assign(E.fresh(), { firstOpen: '2026-12-22', facts: { [card.of]: { due: '2026-12-23', had: 0 } } });
  E.start(state, 'full', now);
  const a = state.active;
  a.i = a.steps.findIndex((s) => s.ex === 'tuck-planche');
  Object.assign(a, { mode: 'rest', n: 3, until: now + seconds * 1000, long: true, card: { ...card, at: now } });
  a.undo = { i: a.i, n: 2, done: 2, s: 10 };
  await p.page.evaluate((text) => localStorage.setItem('wobble', text), JSON.stringify(state));
  await p.page.reload();
  await p.tap('Carry on');
  return p.page.locator('.card');
}

// Every card there is. Three phones share the work.
const EVERY = [
  ...['posture', 'aura', 'quote', 'fact'].flatMap((kind) => DECK[kind].map((c) => ({ ...c, kind }))),
  ...DECK.fact.map((f) => ({ id: `remember:${f.id}`, of: f.id, kind: 'remember', text: f.ask, fact: f.text })),
  ...[...DECK.freestyle].sort((x, y) => y.length - x.length).slice(0, 5).map((text) => ({ id: text, kind: 'freestyle', text })),
  { id: 'say', kind: 'say', text: 'The time I took the wrong night bus with a birthday cake on my knees and had to share it with everyone.' },
];
const plain = (text) => text.replaceAll(' / ', '').replaceAll('\u00a0', ' ');
const everyCard = (part) => async (size) => {
  const { context, open } = await phone(size, { time: '2026-12-23T18:00:00-08:00' });
  const p = await open();
  for (const card of EVERY.filter((_, i) => i % 3 === part)) {
    const name = `card-${card.kind}-${card.id.replace(/\W+/g, '-')}`;
    const node = await withCard(p, card);
    const shows = async (text) => assert.equal(plain(await node.locator('.text').textContent()), plain(text));
    await shows(card.text);
    assert.equal(await p.page.locator('.card').count(), 1);
    if (card.dose) assert.equal(plain(await node.locator('.dose').textContent()), card.dose);
    if (card.from) assert.equal(await node.locator('.from').textContent(), card.from);
    assert.equal(await p.page.locator('.move-clock').count(), card.seconds ? 1 : 0);
    await p.look(name);
    if (card.kind !== 'remember') continue;
    assert.equal(await p.page.getByRole('button', { name: 'Had it', exact: true }).count(), 0);
    assert.ok(!(await p.page.locator('#app').textContent()).includes(card.fact), 'only the question');
    await p.tap(/Tap to check/);
    await shows(card.fact);
    await p.look(`${name}-open`);
    await p.tap(card.id.length % 2 ? 'Had it' : 'Lost it');
    assert.equal(await p.page.getByRole('button', { name: 'Had it', exact: true }).count(), 0);
    await shows(card.fact);
    assert.equal((await p.saved()).facts[card.of].due, card.id.length % 2 ? '2026-12-30' : '2026-12-23');
  }
  await context.close();
};

const checks = {
  'every card, 1 of 3': everyCard(0),
  'every card, 2 of 3': everyCard(1),
  'every card, 3 of 3': everyCard(2),

  async 'the countdown on a posture card, and the sources in More'(size) {
    const { context, open } = await phone(size, { time: '2026-12-23T18:00:00-08:00' });
    const p = await open();
    const card = await withCard(p, { ...DECK.posture.find((c) => c.id === 'pec-stretch'), kind: 'posture' }, 90);
    const clock = async () => (await p.page.locator('.move-clock').innerText()).replace(/\s/g, '');
    const start = (await p.saved()).active.card.at;
    const until = async (sec) => p.page.clock.runFor(start + sec * 1000 - await p.page.evaluate(() => Date.now()));
    await p.page.evaluate(() => { window.notes.length = 0; });
    await until(4.5); assert.equal(await clock(), '1Getready');
    await until(20.5); assert.equal(await clock(), '10Hold');
    assert.deepEqual(await p.page.evaluate(() => window.notes), [660]);
    await until(31.5); assert.equal(await clock(), '4Otherside');
    await p.look('countdown-other-side');
    assert.deepEqual(await p.page.evaluate(() => window.notes), [660, 880, 880]);
    await until(59.5); assert.equal(await clock(), '1Hold');
    await until(60.5);
    assert.equal(await card.count(), 0);
    assert.ok(await p.page.getByText('Breathe').isVisible());
    await p.tap('End here');
    await p.tap('No');
    await p.tap('Done');
    await p.tap('More');
    assert.equal(await p.page.getByText('Fact sources').count(), 0, 'no fact yet, so no list');
    await p.page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('wobble'));
      for (const id of ['f-twelve-fifths', 'f-hokusai']) s.facts[id] = { due: '2026-12-24', had: 0 };
      localStorage.setItem('wobble', JSON.stringify(s));
    });
    await p.page.reload();
    await p.tap('More');
    await p.page.getByText('Fact sources').click();
    const links = await p.page.locator('details a').evaluateAll((list) => list.map((a) => [a.href, a.target]));
    assert.deepEqual(links, [[DECK.fact.find((f) => f.id === 'f-hokusai').source, '_blank']]);
    assert.ok(await p.page.getByText('worked out by hand').isVisible());
    await p.page.locator('details').scrollIntoViewIfNeeded();
    await p.look('sources');
    await context.close();
  },

  async 'a whole session'(size) {
    const { context, open } = await phone(size, { time: '2026-12-23T18:00:00-08:00' });
    const p = await open();
    await p.look('home');
    await p.tap(/^Start/);
    await p.page.waitForFunction(() => window.notes.length === 1);
    await p.page.clock.runFor(5200);
    assert.deepEqual(await p.page.evaluate(() => [window.notes, window.locks, navigator.audioSession.type]), [[880, 660, 660, 660, 1175], 1, 'ambient']);
    const seen = await play(p, 'session');
    for (const key of ['ready', 'rest', 'breathe', 'swapped', 'rest-after-try', 'pad-enough', 'stepper']) assert.ok(seen.has(key), key);
    await p.look('pain');
    await p.tap('No');
    await p.look('last');
    await p.tap('Another');
    await p.tap('Done');
    await p.look('home-after');
    const before = (await p.saved()).didDares.length;
    await p.tap('Did it');
    assert.equal((await p.saved()).didDares.length, before + 1);
    await p.tap('More');
    await p.look('more');
    const s = await p.saved();
    assert.equal(s.sessions[0].finished, true);
    assert.deepEqual(s.sessions[0].done, ['warm-up', 'handstand', 'planche', 'posture']);
    await context.close();
  },

  async 'a core day, no bar'(size) {
    const { context, open } = await phone(size, { time: '2026-12-24T18:00:00-08:00' });
    const p = await open();
    await p.tap('More');
    await p.tap('Off');
    assert.equal(await p.page.evaluate(() => navigator.audioSession.type), 'playback');
    await p.tap('Back');
    await p.tap(/^Start/);
    await play(p, null, { stop: (s) => s.ex === 'dead-hang' });
    await p.look('no-bar-rest');
    await p.tap('Skip');
    await p.look('no-bar');
    await p.tap('No bar');
    assert.equal((await p.now()).ex, 'ytw-raises');
    await p.tap('End here');
    await p.page.getByText('Saved.').waitFor();
    await context.close();
  },

  async 'a floor day'(size) {
    const { context, open } = await phone(size, { time: '2027-01-04T09:00:00-08:00' });
    const p = await open();
    await p.look('travel-home');
    await p.tap(/^Just the floor/);
    await play(p, 'floor', { seconds: '6', pause: 25000 });
    assert.ok(await p.page.getByText('That counts.').isVisible());
    await p.look('floor-pain');
    await p.tap('Sharp wrist');
    await p.tap('Done');
    await p.look('no-hands-home');
    assert.ok(await p.page.getByText('No hands. 10 min').isVisible());
    await context.close();
  },

  async 'a gym day and a rest day'(size) {
    const { context, open } = await phone(size, { time: '2027-01-14T18:00:00-08:00' });
    const p = await open();
    await p.look('gym-home');
    await p.tap(/^Start/);
    await play(p, 'climb', { seconds: '9' });
    await p.tap('Something else aches');
    await p.tap('Done');
    await context.pages()[0].close();
    const next = await open('2027-01-15T08:00:00-08:00');
    await next.look('question');
    await next.tap('Yes');
    assert.ok(await next.page.getByText('Rest day').isVisible());
    await next.look('rest-day');
    await context.close();
  },

  async 'a killed session comes back'(size) {
    const { context, open } = await phone(size);
    const p = await open('2026-12-23T18:00:00-08:00');
    await p.tap(/^Start/);
    await play(p, null, { stop: (s) => s.ex === 'tuck-planche' && s.n === 2 && s.mode === 'work' });
    const step = async (x) => { const { length, ...rest } = await x.now(); return rest; };
    const before = await step(p);
    await p.page.close();
    const again = await open('2026-12-23T18:20:00-08:00');           // a moment ago: straight back in
    assert.ok(await again.page.getByText('Tuck planche').isVisible());
    await again.look('reopened');
    await again.tap('Carry on');
    assert.deepEqual(await step(again), before);
    await again.page.close();
    const later = await open('2026-12-23T21:00:00-08:00');           // hours ago: Home, "Carry on"
    await later.look('carry-on-home');
    await later.tap(/^Carry on/);
    assert.deepEqual(await step(later), before);
    await later.page.close();
    const tomorrow = await open('2026-12-24T09:00:00-08:00');
    const s = await tomorrow.saved();
    assert.equal(s.active, null);
    assert.equal(s.sessions.length, 1);
    await context.close();
  },

  async 'the phone was locked during a rest'(size) {
    const { context, open } = await phone(size, { time: '2026-12-23T18:00:00-08:00' });
    const p = await open();
    await p.tap(/^Start/);
    await play(p, null, { stop: (s) => s.ex === 'tuck-planche' && s.mode === 'work' });
    for (const key of ['10+', '+', '+', 'Log it']) await p.tap(key);
    assert.ok(await p.page.getByText('Undo 12 s').isVisible());
    await p.look('undo-two-digits');
    const left = () => p.page.locator('.digits').first().getAttribute('data-text');
    const start = await left();
    await p.page.clock.pauseAt(new Date(await p.page.evaluate(() => Date.now() + 40000)));   // no ticks in between
    await p.page.clock.runFor(120);
    const sec = (t) => t.split(':').reduce((m, x) => m * 60 + Number(x), 0);
    const passed = sec(start) - sec(await left());
    assert.ok(passed >= 39 && passed <= 41, `${passed} s passed`);
    await context.close();
  },

  async 'the longest dares fit'(size) {
    const { context, open } = await phone(size, { time: '2026-12-23T18:00:00-08:00' });
    const p = await open();
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-22' });
    const now = await p.page.evaluate(() => Date.now());
    for (let i = 0; i < 10; i++) { E.start(state, 'floor', now - 60000 + i); E.endHere(state, now - 1000); }   // ten, so a backup is offered too
    for (const dare of [...DARES].sort((x, y) => y.text.length - x.text.length).slice(0, 3)) {
      state.dare = { id: dare.id, text: dare.text, day: '2026-12-23', swapped: false };
      for (const after of [{ ...state.after, stage: 'last' }, null]) {
        await p.page.evaluate((text) => localStorage.setItem('wobble', text), JSON.stringify({ ...state, after }));
        await p.page.reload();
        await p.page.getByText(dare.text).waitFor();
        await p.look(`dare-${dare.id}-${after ? 'last' : 'home'}`);
      }
    }
    await context.close();
  },

  async 'offline, and the install screen'(size) {
    const { context, open } = await phone(size, { worker: true, installed: false });
    const p = await open();
    await p.look('install');
    await p.page.waitForTimeout(400);
    await p.page.getByRole('button', { name: 'use here anyway' }).click();
    await p.page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller);
    await context.setOffline(true);
    await p.page.reload();
    await p.page.waitForTimeout(500);
    await p.page.getByRole('button', { name: 'use here anyway' }).click();
    assert.ok(await p.page.locator('.scene canvas').isVisible());
    assert.ok(await p.page.evaluate(() => document.fonts.check('700 40px "Pixelify Sans"')));
    await context.close();
  },

  async 'export and import'(size) {
    const { context, open } = await phone(size, { time: '2026-12-24T18:00:00-08:00' });
    const p = await open();
    await p.tap('More');
    await p.page.locator('textarea').fill('one line\n\n two \none line');
    assert.deepEqual((await p.saved()).lines, ['one line', 'two']);
    await p.tap('Export');
    await p.look('export');
    const file = await p.page.locator('textarea').inputValue();
    await p.tap('Back');
    const other = JSON.parse(file);
    other.sessions.push({ id: 'x', day: '2026-12-23', startedAt: '2026-12-23T18:00:00Z', log: [{ ex: 'kick-ups', s: 16, t: 1 }] });
    const send = (text) => p.page.locator('input[type=file]').setInputFiles({ name: 'w.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await send('{"nope":1}');
    await p.page.getByText('This is not a Wobble file.').waitFor();
    await p.tap('Back');
    await send(JSON.stringify(other));
    await p.page.getByText('This file holds:').waitFor();
    await p.look('import');
    assert.equal((await p.saved()).sessions.length, 0, 'nothing replaced yet');
    await p.tap('Replace');
    assert.equal((await p.saved()).sessions.length, 1);
    await p.tap('Back');
    await p.look('walking-turtle');
    await context.close();
  },
};

let failed = 0;
await Promise.all(SIZES.flatMap((size) => Object.entries(checks).map(async ([name, run]) => {
  try { await run(size); console.log(`ok      ${size[0]}  ${name}`); } catch (e) { failed += 1; console.log(`NOT OK  ${size[0]}  ${name}\n${e.stack}`); }
})));
await browser.close();
server.close();
for (const p of new Set(problems)) console.log(`problem: ${p}`);
console.log(failed || problems.length ? 'Something needs a look.' : 'All good.');
process.exitCode = failed || problems.length ? 1 : 0;
