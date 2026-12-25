// The parts that go wrong only in Safari's engine: updates, a mistake in plan.js, no internet, a full phone.
// It is WebKit on Linux, not an iPhone, but it caught a bug that Chrome never shows.
// Needs: apt install webkit2gtk-driver xvfb dbus-daemon
// Run: node tests/safari.mjs [folder for screenshots]
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { DECK } from '../deck.js';
import { serve } from './serve.mjs';

const shots = process.argv[2];
if (shots) await mkdir(shots, { recursive: true });
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const longest = (kind) => [...DECK[kind]].sort((a, b) => b.text.length - a.text.length)[0];

async function phone(number, [width, height, top, bottom], run) {
  // Windows cannot be this small, so the app runs in a frame of the right size.
  const site = { edits: {}, pages: { '/frame': `<body style="margin:0"><iframe src="/" style="border:0;display:block;width:${width}px;height:${height}px">` } };
  const { url, close } = await serve(site);
  const home = (text) => text.replace('<head>', '<head><script>Object.defineProperty(navigator, "standalone", { value: true })</script>'
    + `<style>:root { --top: ${top}px !important; --bottom: ${bottom}px !important; }</style>`);
  site.edits['/index.html'] = home;

  const env = { ...process.env, DISPLAY: `:${90 + number}`, GDK_BACKEND: 'x11', LIBGL_ALWAYS_SOFTWARE: '1',
    WEBKIT_DISABLE_COMPOSITING_MODE: '1', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', no_proxy: '*', http_proxy: '', https_proxy: '', HTTP_PROXY: '', HTTPS_PROXY: '' };
  const programs = [spawn('Xvfb', [env.DISPLAY, '-screen', '0', '1000x1100x24'], { stdio: 'ignore', detached: true })];
  await wait(700);
  programs.push(spawn('dbus-run-session', ['--', 'WebKitWebDriver', `--port=${4600 + number}`], { env, stdio: 'ignore', detached: true }));
  const call = async (method, path, body) => {
    const answer = await fetch(`http://127.0.0.1:${4600 + number}${path}`, { method, body: body && JSON.stringify(body) });
    const { value } = await answer.json();
    if (value?.error) throw new Error(`${value.error}: ${value.message}`);
    return value;
  };
  try {
    for (let i = 0; ; i++) try { await call('GET', '/status'); break; } catch (e) { if (i > 60) throw e; await wait(100); }
    const { sessionId } = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': {
      binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } });
    const js = (script, ...args) => call('POST', `/session/${sessionId}/execute/sync`, { args: [script, args],
      script: "return document.querySelector('iframe').contentWindow.eval('(function(){' + arguments[0] + '\\n})').apply(null, arguments[1])" });
    const started = async () => {
      for (let i = 0; i < 400; i++) { try { if (await js('return !window.old && !!window.wobbleRuns')) break; } catch { /* between two pages */ } await wait(25); }
      await wait(250);                                     // the worker writes down that it started
    };
    const again = async () => {
      try { await js('window.old = true; location.href = "/"'); } catch { /* gone already */ }
      await started();
      return js('return document.getElementById("app").innerText');
    };
    const look = async (name) => {
      const bad = await js(`return [...document.querySelectorAll('#app *')].filter((e) => {
        const r = e.getBoundingClientRect(), box = (e.closest('.middle') ?? document.body).getBoundingClientRect();
        return !e.closest('.scroll') && r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1);
      }).map((e) => e.tagName + '.' + e.className)`);
      assert.deepEqual(bad, [], `${name} does not fit`);
      if (shots) await writeFile(`${shots}/safari-${width}-${name}.png`, Buffer.from(await call('GET', `/session/${sessionId}/screenshot`), 'base64'));
    };
    const tap = async (label) => {
      await wait(400);
      assert.ok(await js("const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(arguments[0])); b?.click(); return !!b", label), label);
      await wait(60);
    };
    await call('POST', `/session/${sessionId}/url`, { url: `${url}frame` });
    await call('POST', `/session/${sessionId}/window/rect`, { width: 900, height: 1050 });
    await started();
    for (let i = 0; i < 100 && !await js('return !!navigator.serviceWorker.controller'); i++) await wait(50);
    await run({ site, js, again, look, tap });
  } finally {
    for (const p of programs) try { process.kill(-p.pid); } catch { /* already gone */ }
    close();
  }
}

const checks = {
  async 'updates, a mistake, no internet'({ site, js, again, look }) {
    const FILES = ['app', 'engine', 'plan', 'deck', 'store', 'sprites', 'finds', 'scene', 'wall'];
    const publish = (n, plan = (text) => text) => {
      for (const f of FILES) site.edits[`/${f}.js`] = (text) => `${f === 'plan' ? plan(text) : text}\n(globalThis.v ??= {}).${f} = ${n};`;
      site.edits['/style.css'] = (text) => `${text}\n:root { --v: ${n}; }`;
    };
    const versions = async () => [...new Set([...Object.values(await js('return window.v')), Number(await js('return getComputedStyle(document.documentElement).getPropertyValue("--v")'))])];
    for (const n of [1, 2]) {
      publish(n);
      assert.doesNotMatch(await again(), /mistake/);
      assert.deepEqual(await versions(), [n], 'every file is from the same version');
    }
    publish(3, (text) => text.replace('rest: 120,', 'rest: 120'));
    assert.match(await again(), /The last edit has a mistake, so this is the version before it\.\s*plan\.js, line \d+: /);
    assert.deepEqual(await versions(), [2]);
    await look('mistake');
    publish(4, (text) => text.replace("sat: ['warm-up', 'handstand'", "sat: ['warm-up', 'handstnd'"));
    assert.match(await again(), /"handstnd" on sat in the floor week is not in BLOCKS\./);
    assert.deepEqual(await versions(), [2]);
    site.off = true;
    assert.doesNotMatch(await again(), /mistake/);
    assert.deepEqual(await versions(), [2]);
    site.off = false;
    publish(5);
    site.edits['/engine.js'] = null;                       // the connection drops half way
    await again();
    assert.deepEqual(await versions(), [2]);
    publish(6);
    assert.doesNotMatch(await again(), /mistake/);
    assert.deepEqual(await versions(), [6]);
  },

  async 'the screens'({ js, again, look, tap }) {
    const now = Date.now();
    const day = E.dayOf(now);
    const s = Object.assign(E.fresh(), { firstOpen: day });
    const store = (state) => js("localStorage.setItem('wobble', arguments[0])", JSON.stringify(state));
    await store(s);
    await again();
    await look('home');
    const wednesday = new Date(now);
    while (wednesday.getDay() !== 3) wednesday.setDate(wednesday.getDate() + 1);
    const fact = longest('fact');
    for (const card of [{ ...longest('quote'), kind: 'quote' }, { ...fact, kind: 'fact' }, { ...longest('aura'), kind: 'aura' },
      { id: `remember:${fact.id}`, of: fact.id, kind: 'remember', text: fact.ask, fact: fact.text }]) {
      const state = Object.assign(E.fresh(), { firstOpen: day, phases: [{ day, week: 'floor' }], facts: { [fact.id]: { due: day, had: 0 } } });
      E.start(state, 'full', wednesday.getTime());          // the planche day, whatever today is
      const a = state.active;
      Object.assign(a, { i: a.steps.findIndex((x) => x.ex === 'tuck-planche'), day, clock: now, mark: now, savedAt: now, mode: 'rest', at: now,
        n: 3, ms: 11 * 60000, log: [{ ex: 'tuck-planche', s: 5, t: 1 }, { ex: 'tuck-planche', s: 6, t: 2 }], until: now + 120000, long: true, card: { ...card, at: now } });
      await store(state);
      await again();
      await tap('Carry on');
      await look(card.kind);
    }
    await tap('Tap to check');
    await look('remember-open');
    await tap('End here');
    await look('pain');
    // The walk, what it found, the wall, and the picture. There is no share sheet here, so it shows the picture.
    await tap('No');
    await wait(1500);
    await look('walk');
    const stage = () => js("return JSON.parse(localStorage.getItem('wobble')).after?.stage");
    for (let i = 0; i < 60 && await stage() === 'walk'; i++) await wait(100);
    assert.equal(await stage(), 'find');
    await wait(1200);
    await look('find');
    await tap('Stick it');
    await look('wall');
    await wait(1500);
    await tap('Send proof');
    await wait(500);
    await look('picture');
    assert.deepEqual(await js("const i = document.querySelector('img'); return [i.complete, i.naturalWidth, i.naturalHeight]"), [true, 1080, 1350]);
    await tap('Back');
    await tap('Done');
    await look('last');
  },

  async 'room for years of sessions'({ js }) {
    const room = await js(`localStorage.clear(); let n = 0;
      for (let step = 4e6; step >= 1000; step = Math.floor(step / 2)) try { localStorage.setItem('x', 'a'.repeat(n + step)); n += step; step *= 2; } catch { /* too much */ }
      localStorage.clear(); return n`);
    assert.ok(room > 5e6, `${room} letters`);
  },
};

let failed = 0;
const SIZES = [[390, 844, 47, 34], [375, 667, 20, 0]];
await Promise.all(Object.entries(checks).flatMap(([name, run], i) => SIZES.map(async (size, j) => {
  if (name.startsWith('room') && j) return;
  try { await phone(i * 2 + j, size, run); console.log(`ok      ${size[0]}  ${name}`); } catch (e) { failed += 1; console.log(`NOT OK  ${size[0]}  ${name}\n${e.stack}`); }
})));
console.log(failed ? 'Something needs a look.' : 'All good.');
process.exit(failed ? 1 : 0);
