// Plays the real app in a real browser at two phone sizes.
// Run with: node tests/browser.mjs [folder for screenshots]
// Needs Playwright on this computer. The app itself never needs it.

import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { DECK, DARES } from '../deck.js';
import { FINDS } from '../finds.js';
import * as F from '../future.js';
import * as M from '../api/_mailbox.js';
import { fakePhone, world } from './fake-mailbox.mjs';
import { play as playOn, at, dice } from './help.mjs';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
process.env.TZ = 'America/Los_Angeles';       // as on the phones below
const shots = process.argv[2];
if (shots) await mkdir(shots, { recursive: true });

const home = await serve({ pages: { '/api/mailbox': '{}' } });

// width, height, and the space the notch and the home bar take
const SIZES = [[390, 844, 47, 34], [375, 667, 20, 0]];
const browser = await chromium.launch();
const problems = [];

async function phone([width, height, top, bottom, side = 0], { time, installed = true, worker = false, url = home.url, breaks = false, calm = false, state = null, push = null, query = '' } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    timezoneId: 'America/Los_Angeles', serviceWorkers: worker ? 'allow' : 'block', reducedMotion: calm ? 'reduce' : 'no-preference',
  });
  await context.addInitScript(([on, t, b, s, sw, old]) => {
    if (old && !localStorage.getItem('wobble')) localStorage.setItem('wobble', old);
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
      style.textContent = `:root { --top: ${t}px !important; --bottom: ${b}px !important; --left: ${s}px !important; --right: ${s}px !important; }`;
      document.head.append(style);
    });
  }, [installed, top, bottom, side, worker, state && JSON.stringify(state)]);

  // The parts of an iPhone that take texts. The mailbox is the real one, with a fake store and a fake push service.
  if (push) {
    push.box = world({ now: new Date(time).getTime(), replies: push.replies });
    push.me = fakePhone();
    push.brought = 0;
    await context.addInitScript(([answer, address]) => {
      let mine = localStorage.getItem('has an address') && {};
      const make = (applicationServerKey) => Object.assign(mine = {}, { endpoint: address.endpoint, options: { applicationServerKey }, toJSON: () => address, unsubscribe: async () => { mine = null; localStorage.removeItem('has an address'); } });
      if (mine) make(Uint8Array.from(atob(localStorage.getItem('has an address')), (c) => c.charCodeAt(0)).buffer);
      const pushManager = {
        getSubscription: async () => mine,
        subscribe: async (o) => { localStorage.setItem('has an address', btoa(String.fromCharCode(...o.applicationServerKey))); return mine ?? make(o.applicationServerKey.buffer); },
      };
      Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve({ pushManager }), register: async () => {}, controller: null } });
      window.PushManager = class {};
      window.asked = [];
      window.badge = null;
      navigator.clearAppBadge = async () => { window.badge = 0; };
      const permission = () => localStorage.getItem('permission') ?? 'default';
      window.Notification = class {
        static get permission() { return permission(); }
        static async requestPermission() { window.asked.push(navigator.userActivation.isActive); localStorage.setItem('permission', answer); return answer; }
      };
    }, [push.answer ?? 'granted', push.me.address]);
    await context.route('**/api/mailbox', async (route) => {
      if (push.down) return route.fulfill({ status: 503, body: '{}' });
      const request = route.request();
      if (request.method() === 'POST') push.brought += 1;
      const reply = request.method() === 'GET' ? await M.giveKey(push.box)
        : await M.take(new Request('https://wobble.example/api/mailbox', { method: 'POST', headers: { origin: 'https://wobble.example' }, body: request.postData() }), push.box);
      await route.fulfill({ status: reply.status, contentType: 'application/json', body: await reply.text() });
    });
  }

  const open = async (when = time) => {
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    if (!breaks) {
      page.on('pageerror', (e) => problems.push(`${width}: ${e.message}`));
      page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`${width}: ${m.text()}`); });
    }
    if (push) push.box.clock = new Date(when).getTime();
    if (when) {      // Time stands still and only moves when a check says so. Otherwise a busy computer adds to it.
      await page.clock.install({ time: new Date(when).getTime() - 60000 });
      await page.clock.pauseAt(new Date(when));
    }
    await page.goto(url + query);
    await page.waitForFunction(() => document.getElementById('app').childElementCount > 0);
    await page.evaluate(() => document.fonts.ready);

    const look = async (name) => {
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));      // letters that pop
      const bad = await page.evaluate(() => {
        const out = [];
        for (const e of document.querySelectorAll('#app *')) {
          if (e.closest('.scroll') || e.parentElement.closest('.letter')) continue;
          const r = e.getBoundingClientRect();
          if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)) out.push(`${e.tagName}.${e.className} is off the screen`);
          if (e.matches('button') && !e.matches('.link, .choice') && r.height < 63.5) out.push(`${e.textContent} is only ${r.height} px tall`);
          const holder = e.parentElement.closest('button')?.getBoundingClientRect();
          if (holder && r.height && (r.top < holder.top - 1 || r.bottom > holder.bottom + 1)) out.push(`"${e.textContent}" is cut off by its button`);
        }
        const middle = document.querySelector('.middle');
        const box = middle?.getBoundingClientRect();
        for (const e of middle?.children ?? []) {
          const r = e.getBoundingClientRect();
          if (r.height && (r.top < box.top - 1 || r.bottom > box.bottom + 1)) out.push(`${e.tagName}.${e.className} runs out of the middle`);
        }
        const smallest = document.querySelector('.card') && innerHeight > innerWidth ? 22 : 17;      // cards are read from the floor
        const texts = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
          const e = texts.currentNode.parentElement;
          if (parseFloat(getComputedStyle(e).fontSize) < smallest) out.push(`"${e.textContent}" is smaller than ${smallest} px`);
        }
        for (const e of document.querySelectorAll('.card, .card *, .bar *, .controls *, .tape, .knock, .bubble, .choice')) {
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

// Everything after the last set: the pain question, the walk, what it found, the wall. Stops at the dare.
async function afterwards(p, prefix, answer = 'No') {
  const stage = async () => (await p.saved()).after?.stage;
  const look = async (name) => { if (prefix) await p.look(`${prefix}-${name}`); };
  await p.tap(answer);
  const seen = [];
  if (await stage() === 'walk') {
    seen.push('walk');
    let ms = 150;                                          // the end of the tap
    for (; await stage() === 'walk' && ms < 9000; ms += 50) { if (ms === 2000) await look('walk'); await p.page.clock.runFor(50); }
    assert.ok(ms >= 2900 && ms <= 6200, `the walk took ${ms} ms`);
  }
  while (await stage() === 'find') {
    seen.push('find');
    await p.page.clock.runFor(900);
    await look(`find-${seen.length}`);
    await p.tap('Stick it');
  }
  if (await stage() === 'wall') { seen.push('wall'); await p.page.clock.runFor(400); await look('wall'); await p.tap('Done'); }
  assert.equal(await stage(), 'last');
  return seen;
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
    if (await p.page.locator('.stage').evaluate((e) => e.clientHeight < 26)) console.log(`no room for the turtle: ${size[0]} ${name}`);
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
    assert.deepEqual(await afterwards(p, 'session'), ['walk', 'find', 'wall']);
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
    assert.equal(await p.page.locator('.cut').getAttribute('aria-label'), 'That counts.');
    await p.look('floor-pain');
    assert.deepEqual(await afterwards(p, 'floor', 'Sharp wrist'), ['walk', 'find', 'wall'], 'the same as on a full day');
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
    await afterwards(p, null, 'Something else aches');
    await p.tap('Done');
    await context.pages()[0].close();
    const next = await open('2027-01-15T08:00:00-08:00');
    await next.look('question');
    await next.tap('Yes');
    assert.ok(await next.page.getByText('Rest day').isVisible());
    assert.ok(await next.page.getByRole('button', { name: 'Somebody wants to talk to you.' }).isVisible(), 'the label can hang on a rest day too');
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

  async 'an edit with a mistake, half an update, a slow network'(size) {
    const site = { edits: {} };
    const { url, close } = await serve(site);
    const { context, open } = await phone(size, { worker: true, url, breaks: true });
    const p = await open();
    const again = async () => {
      await p.page.goto(url);
      await p.page.waitForFunction(() => window.wobbleRuns);
      await p.page.waitForTimeout(150);                    // the worker writes down that it started
      return p.page.locator('.below').innerText();
    };
    const version = () => p.page.evaluate(() => window.version);
    const say = (n) => (text) => `${text}\nwindow.version = ${n};`;
    await p.page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller);
    site.edits['/app.js'] = say(1);
    assert.ok(!(await again()).includes('mistake'));
    assert.equal(await version(), 1);

    site.edits['/app.js'] = say(2);                         // a typo while editing plan.js on the phone
    site.edits['/plan.js'] = (text) => text.replace("rest: 120,", 'rest: 120');
    let text = await again();
    assert.match(text, /The last edit has a mistake, so this is the version before it\.\s*plan\.js, line \d+: /);
    assert.equal(await version(), 1, 'everything is from the version before');
    assert.equal(new URL(p.page.url()).search, '');
    await p.look('mistake');
    await context.setOffline(true);
    assert.ok(!(await again()).includes('mistake'));
    assert.equal(await version(), 1);
    await context.setOffline(false);

    site.edits['/plan.js'] = (t) => t.replace("sat: ['warm-up', 'handstand', 'hspu'", "sat: ['warm-up', 'handstnd', 'hspu'");
    assert.match(await again(), /plan\.js: "handstnd" on sat in the floor week is not in BLOCKS\./);
    delete site.edits['/plan.js'];                          // put right: the new version comes at once
    assert.ok(!(await again()).includes('mistake'));
    assert.equal(await version(), 2);

    site.edits['/app.js'] = say(3);                         // the connection drops half way
    site.edits['/engine.js'] = null;
    await again();
    assert.equal(await version(), 2);
    await context.setOffline(true);
    await again();
    assert.equal(await version(), 2);
    await context.setOffline(false);
    delete site.edits['/engine.js'];

    site.wait = 1800;                                       // slow, 19 files in 4 turns of 6, 7.2 s in all: opens with what it has, takes the new one next time
    const start = Date.now();
    await again();
    assert.ok(Date.now() - start < 5500, `${Date.now() - start} ms`);
    assert.equal(await version(), 2);
    await p.page.waitForTimeout(5000);
    await context.setOffline(true);
    await again();
    assert.equal(await version(), 3);
    await context.close();
    close();
  },

  async 'the phone on its side'([width, height]) {
    const { context, open } = await phone([height, width, 0, height > 700 ? 21 : 0, height > 700 ? 47 : 0], { time: '2026-12-23T18:00:00-08:00' });
    const p = await open();
    await p.look('side-home');
    await p.tap(/^Start/);
    await play(p, 'side', { stop: (s) => s.ex === 'pseudo-planche-push-ups' && s.i % 2 });
    const longest = (kind, key) => ({ ...[...DECK[kind]].sort((x, y) => y[key].length - x[key].length)[0], kind });
    const fact = longest('fact', 'text');
    for (const card of [longest('quote', 'text'), longest('quote', 'from'), fact, longest('posture', 'dose'), longest('aura', 'text')]) {
      await withCard(p, card);
      await p.look(`side-${card.id}`);
    }
    await withCard(p, { id: `remember:${fact.id}`, of: fact.id, kind: 'remember', text: fact.ask, fact: fact.text });
    await p.tap(/Tap to check/);
    await p.look('side-remember-open');
    await p.tap('End here');
    await p.look('side-pain');
    await p.tap('No');
    await p.look('side-last');
    await p.tap('Done');
    await p.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('wobble')); s.finds = [{ id: 'fireflies', day: '2026-12-22', x: null, y: null, turn: 0 }]; localStorage.setItem('wobble', JSON.stringify(s)); });
    await p.page.reload();
    await p.page.clock.runFor(900);
    await p.look('side-find');
    await p.tap('Stick it');
    await p.look('side-wall');
    await p.tap('Done');
    await p.tap('More');
    await p.look('side-more');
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

  async 'every find fits, with its name and its line'(size) {
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-01', finds: FINDS.map((f) => ({ id: f.id, day: '2026-12-02', x: null, y: null, turn: 0 })) });
    const { context, open } = await phone(size, { time: '2026-12-23T18:00:00-08:00', state });
    const p = await open();
    for (const f of FINDS) {
      assert.equal(await p.page.getByText(f.line).isVisible(), false, 'not before it is uncovered');
      await p.page.clock.runFor(700);
      assert.ok(await p.page.getByText(f.line).isVisible());
      assert.equal(await p.page.locator('.cut').getAttribute('aria-label'), f.name);
      await p.look(`find-${f.id}`);
      await p.tap('Stick it');
    }
    await p.look('wall-full');
    await p.tap('Done');
    assert.equal(await p.page.getByText('up ahead').count(), 0, 'all found, so nothing is ahead');
    await p.look('home-all-found');
    await context.close();
  },

  async 'the wall: drag, tap, on top, saved, sent'(size) {
    const spots = [['rock', 0.3, 0.3], ['door', 0.7, 0.3], ['bun', 0.5, 0.7]];
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-01', finds: spots.map(([id, x, y], i) => ({ id, day: `2026-12-0${i + 2}`, x, y, turn: 0 })) });
    const { context, open } = await phone(size, { time: '2027-01-24T09:00:00-08:00', state });
    const p = await open();
    await p.tap(/Open the wall/);
    const box = await p.page.locator('.wall canvas').boundingBox();
    const spot = (x, y) => [box.x + x * box.width, box.y + y * box.height];
    const list = async () => (await p.saved()).finds.map((f) => [f.id, Math.round(f.x * 100) / 100, Math.round(f.y * 100) / 100, f.turn]);
    await p.page.mouse.click(...spot(0.3, 0.3));
    assert.deepEqual(await list(), [['door', 0.7, 0.3, 0], ['bun', 0.5, 0.7, 0], ['rock', 0.3, 0.3, 15]], 'a tap turns it and puts it on top');
    await p.page.mouse.move(...spot(0.7, 0.3));
    await p.page.mouse.down();
    await p.page.mouse.move(...spot(0.5, 0.5), { steps: 4 });
    await p.page.mouse.move(...spot(0.5, 0.68), { steps: 4 });
    await p.page.mouse.up();
    assert.deepEqual(await list(), [['bun', 0.5, 0.7, 0], ['rock', 0.3, 0.3, 15], ['door', 0.5, 0.68, 0]]);
    await p.page.mouse.click(...spot(0.5, 0.69));
    assert.deepEqual((await list()).at(-1), ['door', 0.5, 0.68, 15], 'the top one gets the tap');
    await p.page.mouse.click(...spot(0.9, 0.9));                // nothing there
    assert.equal((await list()).at(-1)[0], 'door');
    await p.look('wall-moved');

    // The share sheet gets a finished picture straight from the tap.
    await p.page.evaluate(() => {
      window.sent = [];
      navigator.canShare = () => true;
      navigator.share = async ({ files }) => { const b = await createImageBitmap(files[0]); window.sent.push([files[0].name, files[0].type, b.width, b.height]); };
    });
    await p.page.clock.runFor(400);
    await p.page.waitForTimeout(500);
    await p.tap('Send proof');
    await p.tap('Print it');
    await p.page.waitForFunction(() => window.sent.length === 2);
    assert.deepEqual(await p.page.evaluate(() => window.sent), [['wobble-2027-01-24.png', 'image/png', 1080, 1350], ['wobble-season.png', 'image/png', 1080, 1920]]);
    // No share sheet: the picture itself.
    await p.page.evaluate(() => { navigator.canShare = () => false; });
    await p.tap('Print it');
    await p.page.getByText('Press and hold').waitFor();
    await p.page.locator('img').evaluate((i) => i.decode());
    await p.look('picture');
    await p.tap('Back');
    await p.tap('Done');
    await p.page.reload();
    assert.equal((await list()).at(-1)[0], 'door');
    assert.ok(await p.page.getByRole('button', { name: /Open the wall/ }).isVisible(), 'and back on Home');
    await context.close();
  },

  async 'a save from version 2: the finds of the days before, then Home'(size) {
    const state = JSON.parse(await readFile(new URL('./save-v2.json', import.meta.url), 'utf8'));
    state.active = null;
    const { context, open } = await phone(size, { time: '2026-12-26T09:00:00-08:00', state });
    const p = await open();
    for (const name of ['Capybara', 'Lantern']) {
      await p.page.clock.runFor(700);
      assert.equal(await p.page.locator('.cut').getAttribute('aria-label'), name);
      await p.tap('Stick it');
    }
    await p.tap('Done');
    assert.ok(await p.page.getByRole('button', { name: 'Somebody wants to talk to you.' }).isVisible());
    const s = await p.saved();
    assert.equal(s.version, 4);
    assert.deepEqual(s.sessions, state.sessions);
    await context.close();
  },

  async 'the turtle acts out a try, and nothing waits for it'(size) {
    const { context, open } = await phone(size, { time: '2026-12-28T18:00:00-08:00' });
    const p = await open();
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-22' });
    const now = await p.page.evaluate(() => Date.now());
    E.start(state, 'full', now);
    state.active.i = state.active.steps.findIndex((s) => s.ex === 'tuck-planche');
    state.active.mode = 'work';
    await p.page.evaluate((text) => localStorage.setItem('wobble', text), JSON.stringify(state));
    await p.page.reload();
    await p.tap('Carry on');
    const notes = () => p.page.evaluate(() => window.notes.splice(0));
    await notes();
    await p.tap('0');
    const { until, act } = (await p.saved()).active;
    assert.equal(until - act.at, 120000);
    await p.page.clock.runFor(1200);
    await p.look('act-fall');
    assert.ok(await p.page.getByText('Thud. Counts.').isVisible());
    assert.deepEqual(await notes(), [784, 523, 131, 82]);
    assert.equal((await p.saved()).active.until, until, 'the rest runs on');
    await p.tap('Skip');
    await notes();
    await p.tap('6');
    await p.tap('Skip');                                      // straight on, half a second after the try
    assert.equal((await p.now()).mode, 'work');
    await p.page.clock.runFor(3000);
    assert.deepEqual(await notes(), [784, 523, 1175], 'no sound from the turtle during a set');
    await p.tap('9');
    await p.page.clock.runFor(1200);
    await p.look('act-best');
    assert.equal(await p.page.locator('.say').getAttribute('aria-label'), '9\u00a0s');
    assert.deepEqual(await notes(), [784, 523, 523, 659, 784, 1047, 1319]);
    await p.page.clock.runFor(6000);
    await p.look('act-best-later');
    await context.close();
  },

  async 'with less motion nothing moves, and every step still works'(size) {
    const { context, open } = await phone(size, { time: '2026-12-28T18:00:00-08:00', calm: true });
    const p = await open();
    const picture = () => p.page.evaluate(() => document.getElementById('paper').toDataURL());
    const still = async (name) => {
      const before = await picture();
      for (let i = 0; i < 12; i++) { await p.page.clock.runFor(730); assert.equal(await picture(), before, `${name} moved`); }
      assert.equal(await p.page.evaluate(() => document.getAnimations().length), 0, name);
    };
    await still('Home');
    await p.tap('Somebody wants to talk to you.');
    assert.equal(await p.page.locator('.untold').textContent(), '', 'his words are there at once');
    await still('the first question');
    await p.look('calm-meet');
    await p.tap('Next');
    await p.tap('Next');
    await p.tap('Later');
    await p.tap(/^Start/);
    const state = await p.saved();
    state.active.i = state.active.steps.findIndex((s) => s.ex === 'tuck-planche');
    Object.assign(state.active, { mode: 'work', n: 0 });
    await p.page.evaluate((text) => localStorage.setItem('wobble', text), JSON.stringify(state));
    await p.page.reload();
    await p.tap('Carry on');
    await still('a set');
    await p.tap('0');
    await p.look('calm-fall');
    assert.equal(await p.page.evaluate(() => document.getAnimations().length), 0);
    await p.page.clock.runFor(6000);
    await still('a rest');
    await p.tap('Skip');
    await p.tap('5');
    await p.look('calm-best');
    const late = await p.saved();
    late.active.startedAt = new Date(new Date(late.active.startedAt) - 15 * 60000).toISOString();
    late.active.ms = 15 * 60000;
    await p.page.evaluate((text) => localStorage.setItem('wobble', text), JSON.stringify(late));
    await p.page.reload();
    await p.tap('Carry on');
    await p.tap('End here');
    await still('the pain question');
    await p.tap('No');
    assert.equal((await p.saved()).after.stage, 'find', 'no walk');
    assert.ok(await p.page.getByText('Unbothered. Study him.').isVisible());
    await still('the find');
    await p.tap('Stick it');
    await still('the wall');
    await p.tap('Done');
    await p.tap('Done');
    assert.ok(await p.page.getByText("Something's up ahead.").isVisible());
    await context.close();
  },

  async 'meeting him: three questions, a test message, the letter'(size) {
    const push = {};
    const { context, open } = await phone(size, { time: '2026-12-28T07:00:00-08:00', push });
    const p = await open();
    await p.look('knock');
    await p.tap('Somebody wants to talk to you.');
    await p.page.clock.runFor(300);
    assert.equal(await p.page.locator('.bubble > span').first().textContent(), 'What do I cal', 'it types itself out');
    assert.ok((await p.page.evaluate(() => window.notes)).includes(196), 'with a soft blip');
    await p.page.locator('.middle').click({ position: { x: 20, y: 20 } });
    await p.look('meet-name');
    assert.equal(await p.page.locator('.untold').textContent(), '', 'a tap shows all of it');
    await p.page.locator('input').fill('  Turtle ');
    await p.tap('Next');
    await p.page.clock.runFor(2000);
    await p.look('meet-time');
    assert.equal(await p.page.locator('.choice.on').textContent(), '8:00 AM');
    await p.tap('My own');
    await p.page.locator('input[type=time]').fill('06:45');
    await p.look('meet-own-time');
    await p.tap('9:00 AM');
    await p.tap('Next');
    await p.page.clock.runFor(2000);
    await p.look('meet-text');
    assert.ok(await p.page.getByText(/^What leaves this phone: .* Nothing else\.$/).isVisible());
    assert.equal(await p.page.getByRole('button').count(), 1);
    assert.deepEqual([await p.page.evaluate(() => window.asked), push.brought], [[], 0], 'nothing is asked and nothing is sent before the tap');
    await p.tap('Text me');
    await p.page.getByText(/^Write to me/).first().waitFor();
    assert.deepEqual(await p.page.evaluate(() => window.asked), [true], 'asked straight from the tap');
    const { notification } = push.me.open(push.box.posts[0].body);
    assert.deepEqual([notification.title, notification.body], ['Future Turtle', 'It works. See you at 9.']);
    const box = push.box.store.box;
    assert.deepEqual([box.messages.length > 20, box.messages[0].title, new Date(box.messages[0].at).toISOString()], [true, 'Future Turtle', '2026-12-28T17:00:00.000Z']);
    await p.page.clock.runFor(3000);
    await p.look('letter');
    await p.page.locator('textarea').fill('I want the full planche. Because it looks like flying.');
    await p.page.reload();
    assert.equal((await p.saved()).future.draft, 'I want the full planche. Because it looks like flying.', 'a killed app keeps the draft');
    await p.tap('More');
    await p.look('more-met');
    await p.tap('Future me');
    await p.look('him');
    assert.ok(await p.page.getByText(/^The mailbox has his texts until Mon.11.Jan\.$/).isVisible());
    await p.tap('Write it');
    await p.tap('Keep it');
    assert.equal((await p.saved()).future.letter, 'I want the full planche. Because it looks like flying.');

    // His lines: read as I typed them, brought when I am done, and never more than times and words.
    const before = push.brought;
    const lines = p.page.locator('textarea');
    await lines.fill('MORNING\nup you get\nDATES\n12/29 a special one');
    assert.equal(push.brought, before);
    await lines.blur();
    assert.ok(await p.page.getByText('Line 4: write it like 1/12 | First climbing day.').isVisible());
    await p.look('him-mistake');
    await lines.fill('MORNING\nup you get\nDATES\n12/29 | a special one');
    await lines.blur();
    await p.page.clock.runFor(100);
    await p.page.waitForFunction((n) => JSON.parse(localStorage.getItem('wobble-mailbox')).brought?.includes(n), 'a special one');
    assert.deepEqual(push.box.store.box.messages.slice(0, 4).map((m) => m.text), ['up you get', "Still here. I've got time.", F.LINES.last[0], 'a special one']);
    assert.ok(!push.box.store.files.get('mailbox-production.json').text.includes('planche'), 'the letter stays here');
    await p.tap('Text me now');
    await p.page.getByRole('button', { name: 'Sent' }).waitFor();
    assert.equal(push.box.posts.length, 2);
    await p.page.locator('.scroll').evaluate((e) => { e.scrollTop = 9999; });
    await p.look('him-end');
    await p.tap('Once');
    await p.page.clock.runFor(100);
    await p.tap('On');
    await p.page.waitForFunction(() => JSON.parse(localStorage.getItem('wobble-mailbox')).brought === '[null,[]]');
    assert.deepEqual([push.box.store.box.messages, push.box.store.box.address], [[], null], 'off is off');
    await p.tap('Back');
    await p.tap('Export');
    const file = await p.page.locator('textarea').inputValue();
    const { key, address } = JSON.parse(await p.page.evaluate(() => localStorage.getItem('wobble-mailbox')));
    assert.ok(file.includes('looks like flying') && file.includes('a special one'));
    assert.ok(![key, address.endpoint, address.keys.auth, address.keys.p256dh].some((x) => file.includes(x)), 'no key and no address');
    await context.close();
  },

  async 'when I say no, or the mailbox is down, he stays anyway'(size) {
    for (const [push, says, texts] of [[{ answer: 'denied' }, /iPhone Settings, Notifications, Wobble/, false], [{ down: true }, /The mailbox doesn't answer yet/, true]]) {
      const { context, open } = await phone(size, { time: '2026-12-28T09:00:00-08:00', push, breaks: true });
      const p = await open();
      await p.tap('Somebody wants to talk to you.');
      await p.tap('Next');
      await p.tap('Next');
      await p.tap('Text me');
      await p.page.waitForFunction(() => /^(All right|The mailbox)/.test(document.querySelector('.bubble').getAttribute('aria-label')));
      await p.page.clock.runFor(5000);
      assert.match(await p.page.locator('.bubble').getAttribute('aria-label'), says);
      await p.look(texts ? 'mailbox-down' : 'said-no');
      await p.tap('OK');
      await p.tap('Later');
      await p.tap(/^Start|^Just the floor/);
      assert.equal((await p.saved()).future.texts, texts);
      await context.close();
      if (!texts) continue;
    }
    // Down on the day we met. The next time it answers, the phone gets its address without a word.
    const push = { down: true };
    const { context, open } = await phone(size, { time: '2026-12-28T09:00:00-08:00', push, breaks: true });
    const p = await open();
    await p.tap('Somebody wants to talk to you.');
    await p.tap('Next');
    await p.tap('Next');
    await p.tap('Text me');
    await p.page.waitForFunction(() => document.querySelector('.bubble').getAttribute('aria-label').startsWith('The mailbox'));
    push.down = false;
    await p.page.reload();
    await p.page.waitForFunction(() => localStorage.getItem('wobble-mailbox')?.includes('"brought":"['));
    assert.ok(push.box.store.box.messages.length > 20);
    assert.equal(await p.page.getByText('He lost your number.').count(), 0);
    await context.close();
  },

  async 'the label moves to More after three days, and is only there from the Home Screen or not'(size) {
    const { context, open } = await phone(size, { time: '2026-12-22T09:00:00-08:00' });
    const label = (p) => p.page.getByRole('button', { name: 'Somebody wants to talk to you.' }).count();
    for (const day of [22, 22, 24, 26]) { const p = await open(`2026-12-${day}T09:00:00-08:00`); assert.equal(await label(p), 1, day); await p.page.close(); }
    const p = await open('2026-12-28T09:00:00-08:00');
    assert.equal(await label(p), 0);
    await p.tap('More');
    await p.look('more-label');
    await p.tap('Somebody wants to talk to you.');
    await p.tap('Next');
    await p.tap('Next');
    assert.ok(await p.page.getByText(/^Write to me/).first().isVisible(), 'a phone that takes no texts is not asked');
    await p.tap('Later');
    assert.ok(await p.page.getByRole('button', { name: /^Start|^Just the floor/ }).first().isVisible());
    await context.close();
  },

  async 'the visit'(size) {
    const letter = 'I want the full planche. Because it looks like flying.';
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-22' });
    F.meet(state, at('2026-12-26'));
    Object.assign(state.future, { visits: 4, letter, texts: false });
    F.replan(state, at('2026-12-28', '06:00'));
    const { context, open } = await phone(size, { time: '2026-12-28T09:00:00-08:00', state });
    let p = await open();
    await p.page.clock.runFor(700);
    await p.look('visit-typing');
    const said = () => p.page.locator('.bubble').getAttribute('aria-label');
    assert.equal(await said(), F.LINES.first[0]);
    await p.page.clock.runFor(4000);
    await p.look('visit-letter');
    assert.equal(await p.page.locator('.mine').textContent(), 'I want the full planche.');
    assert.ok(await p.page.locator('.bubble').evaluate((e) => parseFloat(getComputedStyle(e).fontSize) >= 26));
    const here = await p.page.getByRole('button').allTextContents();
    await p.page.reload();
    assert.deepEqual((await p.page.getByRole('button').allTextContents()).filter((t) => here.includes(t)), here.filter((t) => t !== 'Not today'), 'the same buttons as on Home, and once a day only');
    await p.page.close();

    // Tapping his message: the line from that message, and one tap starts the session.
    p = await open('2026-12-28T17:20:00-08:00');
    await p.page.goto(`${home.url}?him=${at('2026-12-28', '17:00')}`);
    await p.page.clock.runFor(5000);
    assert.equal(await said(), F.LINES.second[0]);
    assert.equal(await p.page.evaluate(() => location.search), '');
    await p.look('visit');
    await p.tap('Not today');
    await p.page.clock.runFor(4000);
    assert.equal(await said(), 'All right. Same time tomorrow.');
    await p.look('not-today');
    assert.equal((await p.saved()).future.list[0].day, '2026-12-29');
    await p.tap('OK');
    assert.ok(await p.page.getByRole('button', { name: /^Start|^Just the floor/ }).first().isVisible());
    await p.page.close();

    p = await open('2026-12-29T08:30:00-08:00');
    assert.equal(await said(), F.LINES.first[1]);
    await p.tap(/^Start|^Just the floor/);
    assert.equal((await p.saved()).future.list[0].day, '2026-12-30', 'Start takes the rest of today out');
    await p.page.clock.runFor(100);
    await p.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('wobble')); s.active.savedAt -= 3600000; localStorage.setItem('wobble', JSON.stringify(s)); });
    await p.page.goto(`${home.url}?him=${at('2026-12-29', '08:00')}`);
    assert.ok(await p.page.getByRole('button', { name: /^Carry on/ }).isVisible(), 'he stays away while a session is unfinished');
    await p.tap(/^Carry on/);
    await p.tap('End here');
    assert.equal((await p.saved()).future.list[0].day, '2026-12-29', 'ended early: today comes back');
    await context.close();
  },

  async 'the longest line and a long letter still fit'(size) {
    const long = 'If you are reading this, you are already holding the phone. Put it down on the floor, kick up once for me, and then tell me how it went. I will be waiting, ok?';
    assert.ok(long.length <= F.LONGEST);
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-22' });
    F.meet(state, at('2026-12-26'));
    Object.assign(state.future, { visits: 4, letter: `${'I want this because it is the thing I think about '.repeat(8)}.` });
    state.sessions.push({ id: 'x', kind: 'floor', day: '2026-12-26', startedAt: '2026-12-26T18:00:00Z', blocks: [], finished: true, done: ['floor'], ms: 600000, log: [], pain: 'no' });
    E.newDay(state, at('2026-12-26'));
    while (E.waitingFinds(state).length) E.stick(state, 1.6);
    for (const lines of [`MORNING\n${long}`, `MORNING\n${long.slice(0, 90)}`]) {
      const mine = structuredClone(state);
      mine.future.lines = lines;
      F.replan(mine, at('2026-12-28', '06:00'));
      const { context, open } = await phone(size, { time: '2026-12-28T09:00:00-08:00', state: mine });
      const p = await open();
      await p.page.clock.runFor(8000);
      await p.look(lines.length > 120 ? 'visit-long' : 'visit-long-letter');
      assert.equal(await p.page.locator('.letter').count(), lines.length > 120 ? 0 : 1);
      await context.close();
    }
  },

  async 'he says thanks on the last screen, without another tap'(size) {
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-22' });
    F.meet(state, at('2026-12-26'));
    const end = playOn(state, 'floor', at('2026-12-28', '09:00'), { rng: dice(4) });
    const { context, open } = await phone(size, { time: end + 1000, state });
    const p = await open();
    await afterwards(p);
    await p.look('last-thanks');
    assert.ok(await p.page.getByText(F.THANKS[0]).isVisible());
    await p.tap('Another');
    assert.ok(await p.page.getByText(F.THANKS[0]).isVisible());
    await p.tap('Done');
    assert.ok(await p.page.getByRole('button', { name: /Open the wall/ }).isVisible());
    await context.close();
  },

  async 'he lost your number, and one tap fixes it'(size) {
    const push = {};
    const state = Object.assign(E.fresh(), { firstOpen: '2026-12-28' });
    const { context, open } = await phone(size, { time: '2026-12-28T07:00:00-08:00', state, push });
    let p = await open();
    await p.tap('Somebody wants to talk to you.');
    await p.tap('Next');
    await p.tap('Next');
    await p.tap('Text me');
    await p.page.getByText(/^Write to me/).first().waitFor();
    await p.tap('Later');
    assert.equal(await p.page.evaluate(() => window.badge), 0, 'no 1 on the icon yet');
    await p.page.close();
    p = await open('2026-12-28T08:20:00-08:00');
    assert.equal(await p.page.evaluate(() => window.badge), null, 'his first text is out, so the 1 stays');
    // Apple says nobody lives there anymore. The phone hears it the next time it brings something.
    await p.page.evaluate(() => localStorage.removeItem('has an address'));
    await p.page.reload();
    await p.page.getByText('He lost your number.').waitFor();
    await p.look('lost-number');
    await p.tap('He lost your number.');
    await p.page.getByText("Something's up ahead.").waitFor();
    assert.equal(push.box.posts.length, 2, 'and he says so with a test message');
    assert.equal(push.box.store.box.address.endpoint, push.me.address.endpoint);
    await p.tap(/^Start/);
    await p.tap('End here');
    await p.tap('Sharp wrist');
    await p.page.waitForFunction(() => window.badge === 0);
    await context.close();
  },

  async 'the service worker shows a text, and never stores the mailbox'(size) {
    const { context, open } = await phone(size, { worker: true });
    await context.grantPermissions(['notifications']);
    const p = await open();
    await p.page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller);
    await p.page.evaluate(() => fetch('api/mailbox').catch(() => {}));
    const [worker] = context.serviceWorkers();
    await worker.evaluate(() => {        // a computer without a screen cannot show one, so listen in
      self.shown = [];
      self.registration.showNotification = async (...a) => { self.shown.push(a); };
      self.navigator.setAppBadge = async (n) => { self.shown.push(n); };
    });
    const cdp = await context.newCDPSession(p.page);
    const id = new Promise((go) => cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => registrations[0] && go(registrations[0].registrationId)));
    await cdp.send('ServiceWorker.enable');
    const push = async (data) => cdp.send('ServiceWorker.deliverPushMessage', { origin: home.url.slice(0, -1), registrationId: await id, data });
    await push(JSON.stringify(M.messageFor(home.url.slice(0, -1), { title: 'Future Turtle', text: 'Up.' }, 5)));
    await push('not what we send');
    await p.page.waitForTimeout(500);
    // An iPhone that knows the format shows the text itself. Then the worker only puts the 1 on the icon.
    assert.deepEqual(await worker.evaluate(() => {
      const before = self.shown.length;
      self.dispatchEvent(Object.assign(new Event('push'), { notification: {}, waitUntil: () => {} }));
      return self.shown.splice(before);
    }), [1]);
    const [first, one, second] = await worker.evaluate(() => self.shown);
    assert.deepEqual([first, one, second[0]], [['Future Turtle', { body: 'Up.', lang: 'en-US', dir: 'ltr', data: `${home.url}?him=5` }], 1, 'You, at 80']);
    const stored = await p.page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (c) => (await (await caches.open(c)).keys()).map((r) => r.url)))).flat());
    assert.ok(stored.length > 15 && !stored.some((url) => url.includes('/api')));
    // The address a message opens works without internet too.
    await context.setOffline(true);
    await p.page.goto(`${home.url}?him=5`);
    assert.ok(await p.page.getByRole('button', { name: /^Start|^Just the floor|Play for/ }).first().isVisible());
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
    assert.ok(await p.page.locator('#paper').isVisible());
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

// A few phones at a time, so a slow computer does not look like a slow app.
let failed = 0;
const only = new RegExp(process.env.ONLY ?? '');            // ONLY='the wall' node tests/browser.mjs
const todo = Object.entries(checks).filter(([name]) => only.test(name)).flatMap(([name, run]) => SIZES.map((size) => [name, run, size]));
await Promise.all(Array.from({ length: 10 }, async () => {
  while (todo.length) {
    const [name, run, size] = todo.shift();
    const start = Date.now();
    try { await run(size); console.log(`ok      ${size[0]}  ${name}, ${Math.round((Date.now() - start) / 1000)} s`); } catch (e) { failed += 1; console.log(`NOT OK  ${size[0]}  ${name}\n${e.stack}`); }
  }
}));
await browser.close();
for (const p of new Set(problems)) console.log(`problem: ${p}`);
console.log(failed || problems.length ? 'Something needs a look.' : 'All good.');
process.exit(failed || problems.length ? 1 : 0);
