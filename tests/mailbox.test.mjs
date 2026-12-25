// The two functions in api/, with a store and a push service that only exist in this file.
// They need their packages: npm ci
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import ece from 'http_ece';
import * as M from '../api/_mailbox.js';
import * as F from '../future.js';
import * as api from '../api/mailbox.js';
import { POST as ringBell } from '../api/ring.js';
import { MIN, HOUR } from './help.mjs';

const SITE = 'https://wobble.example';
const EIGHT = Date.parse('2026-12-28T16:00:00Z');         // 8:00 AM in Los Angeles
const KEY = 'k'.repeat(43);

// A phone that can read what it is sent, as an iPhone would.
function phone(host = 'web.push.apple.com') {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = randomBytes(16);
  return {
    address: { endpoint: `https://${host}/${randomBytes(12).toString('hex')}`, keys: { p256dh: ecdh.getPublicKey('base64url'), auth: auth.toString('base64url') } },
    open: (body) => JSON.parse(ece.decrypt(body, { version: 'aes128gcm', privateKey: ecdh, authSecret: auth.toString('base64url') })),
  };
}

// A store like Vercel Blob: a write with an old etag, or a new file over an old one, does not go through.
function fakeStore() {
  const files = new Map();
  let n = 0;
  return {
    files, reads: 0, writes: 0,
    async read(name) { this.reads += 1; const f = files.get(name); return f ? { data: JSON.parse(f.text), etag: f.etag } : null; },
    async write(name, data, etag = null) {
      await null;
      if ((files.get(name)?.etag ?? null) !== etag) return false;
      this.writes += 1;
      files.set(name, { text: JSON.stringify(data), etag: `"${n += 1}"` });
      return true;
    },
    get box() { return JSON.parse(files.get('mailbox-production.json').text); },
  };
}

function world({ now = EIGHT - HOUR, place = 'production', replies = [] } = {}) {
  const w = {
    clock: now, posts: [], store: fakeStore(), place, memory: {}, waited: 0,
    now: () => w.clock,
    wait: async (ms) => { w.waited += ms; },
    async send(endpoint, { method, headers, body }) {
      assert.equal(method, 'POST');
      w.posts.push({ endpoint, headers, body, box: w.store.files.get(`mailbox-${place}.json`)?.text });
      const reply = replies.shift() ?? 201;
      if (reply === 'lost') throw new TypeError('fetch failed');
      return typeof reply === 'number' ? new Response(null, { status: reply }) : new Response(JSON.stringify({ reason: reply.why }), { status: reply.status });
    },
  };
  return w;
}
const say = (at, text = 'Go kick up once for me.', title = 'You, at 80') => ({ at, title, text });
const letter = (body, { origin = SITE } = {}) => new Request(`${SITE}/api/mailbox`, { method: 'POST', headers: { origin }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const bring = async (w, body, options) => { const r = await M.take(letter(body, options), w); return { status: r.status, ...await r.json() }; };

// ================================================================ the first claim, and other keys

test('the first phone claims the mailbox, and only a hash of its key is kept', async () => {
  const w = world();
  const me = phone();
  assert.deepEqual(await bring(w, { key: KEY, address: me.address, messages: [say(EIGHT)] }), { status: 200, gone: false, test: null });
  const { owner, ...box } = w.store.box;
  assert.deepEqual(box, { site: SITE, gone: null, address: me.address, messages: [say(EIGHT)], sent: [] });
  assert.match(owner, /^[0-9a-f]{64}$/);
  assert.ok(![...w.store.files.values()].some((f) => f.text.includes(KEY)));
  assert.equal(w.posts.length, 0, 'nothing is sent yet');
});

test('every other key is refused and changes nothing', async () => {
  const w = world();
  await bring(w, { key: KEY, address: phone().address, messages: [say(EIGHT)] });
  const before = JSON.stringify(w.store.box);
  const other = { key: 'x'.repeat(43), address: phone().address, messages: [say(EIGHT + HOUR)], test: { title: 'a', text: 'b' } };
  assert.equal((await bring(w, other)).status, 403);
  const { reads } = w.store;
  for (let i = 0; i < 20; i++) assert.equal((await bring(w, other)).status, 403);
  assert.equal(w.store.reads, reads, 'knocking again costs no read');
  w.memory = {};                       // a fresh server knows nothing, and looks
  assert.equal((await bring(w, other)).status, 403);
  assert.deepEqual([JSON.stringify(w.store.box), w.posts.length], [before, 0]);
});

test('two phones at the same moment: only one gets it', async () => {
  const w = world();
  const both = await Promise.all(['a', 'b'].map((c) => bring(w, { key: c.repeat(43), address: phone().address, messages: [] })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 403]);
});

test('the list replaces the old one', async () => {
  const w = world();
  const { address } = phone();
  await bring(w, { key: KEY, address, messages: [say(EIGHT), say(EIGHT + HOUR)] });
  await bring(w, { key: KEY, address, messages: [say(EIGHT + 2 * HOUR)] });
  assert.deepEqual(w.store.box.messages, [say(EIGHT + 2 * HOUR)]);
  await bring(w, { key: KEY, address: null, messages: [] });
  assert.deepEqual([w.store.box.address, w.store.box.messages], [null, []], 'turned off: the address goes too');
});

test('only a proper list of short messages for an Apple address is taken', async () => {
  const { address } = phone();
  const good = { key: KEY, address, messages: [say(EIGHT)] };
  const at = (host) => ({ ...good, address: phone(host).address });
  const bad = {
    'no JSON': 'hello',
    'nothing': 'null',
    'a short key': { ...good, key: 'abc' },
    'no address': { ...good, address: undefined },
    'another push service': at('fcm.googleapis.com'),
    'a lookalike': at('web.push.apple.com.evil.example'),
    'another lookalike': at('evilpush.apple.com.example'),
    'glued on': at('evilpush.apple.com'),
    'not https': { ...good, address: { ...address, endpoint: address.endpoint.replace('https', 'http') } },
    'another port': at('web.push.apple.com:444'),
    'with a password': at('a:b@web.push.apple.com'),
    '46 messages': { ...good, messages: Array.from({ length: 46 }, (_, i) => say(EIGHT + i)) },
    'a long text': { ...good, messages: [say(EIGHT, 'x'.repeat(161))] },
    'a long title': { ...good, messages: [say(EIGHT, 'x', 'x'.repeat(61))] },
    'an empty text': { ...good, messages: [say(EIGHT, '')] },
    'a time that is none': { ...good, messages: [say('8:00')] },
    'a year from now': { ...good, messages: [say(EIGHT + 365 * 24 * HOUR)] },
    'something else in a message': { ...good, messages: [{ ...say(EIGHT), pain: 'wrist' }] },
    'something else in the letter': { ...good, tries: 12 },
    'much too much': { ...good, messages: [say(EIGHT)], test: { title: 'x', text: 'x'.repeat(40000) } },
  };
  for (const [name, body] of Object.entries(bad)) {
    const w = world();
    assert.equal((await bring(w, body)).status, 400, name);
    assert.equal(w.store.files.size, 0, name);
  }
  assert.equal((await bring(world(), good, { origin: 'https://evil.example' })).status, 400, 'from another site');
  assert.equal((await bring(world(), { ...good, messages: Array.from({ length: 45 }, (_, i) => say(EIGHT + i, 'x'.repeat(160), 'x'.repeat(60))) })).status, 200);
  assert.equal((await bring(world({ place: 'preview' }), at('fcm.googleapis.com'))).status, 200, 'a preview takes other push services');
});

test('previews and the real app have a mailbox each', async () => {
  const w = world({ place: 'preview' });
  await bring(w, { key: KEY, address: phone().address, messages: [] });
  assert.deepEqual([...w.store.files.keys()], ['mailbox-preview.json']);
});

test('what the phone works out fits into the mailbox, however long the lines are', async () => {
  const longest = 'x'.repeat(F.LONGEST);
  assert.equal(F.LATE, M.LATE);
  const w = world();
  const messages = Array.from({ length: 43 }, (_, i) => say(EIGHT + i * HOUR, longest, `Future ${'n'.repeat(F.LONGEST_NAME)}`));
  assert.equal((await bring(w, { key: KEY, address: phone().address, messages })).status, 200);
});

// ================================================================ the push keys

test('the push keys are made once and kept in the store', async () => {
  const w = world();
  const [a, b] = await Promise.all([M.giveKey(w), M.giveKey(w)].map(async (r) => (await r).json()));
  assert.deepEqual(a, b);
  assert.equal(Buffer.from(a.key, 'base64url').length, 65);
  assert.deepEqual(Object.keys(a), ['key'], 'the private one never leaves');
  w.memory = {};
  assert.deepEqual(await (await M.giveKey(w)).json(), a);
  assert.equal(w.store.writes, 1);
});

// ================================================================ sending

const ready = async (options, messages = [say(EIGHT)]) => {
  const w = world(options);
  const me = phone();
  await bring(w, { key: KEY, address: me.address, messages });
  w.clock = EIGHT + MIN;
  return { w, me };
};

test('a due message goes out as Declarative Web Push, signed with the site and readable by this phone only', async () => {
  const { w, me } = await ready({}, [say(EIGHT), say(EIGHT + 9 * HOUR, 'later')]);
  assert.equal(await M.ring(EIGHT - 15 * MIN, w), 0);
  assert.equal(await M.ring(EIGHT, w), 1);
  const [{ endpoint, headers, body, box }] = w.posts;
  assert.equal(endpoint, me.address.endpoint);
  assert.deepEqual(me.open(body), {
    web_push: 8030,
    notification: { title: 'You, at 80', lang: 'en-US', dir: 'ltr', body: 'Go kick up once for me.', navigate: `${SITE}/?him=${EIGHT}`, silent: false, app_badge: '1' },
  });
  assert.deepEqual([headers['Content-Encoding'], headers.Urgency, headers.TTL], ['aes128gcm', 'high', 44 * 60]);
  assert.deepEqual([JSON.parse(box).sent, JSON.parse(box).messages.length], [[EIGHT], 1], 'marked before it was sent');

  const [, token, publicKey] = /^vapid t=([^,]+), ?k=(.+)$/.exec(headers.Authorization);
  const [head, claims, signature] = token.split('.');
  const { aud, sub, exp } = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.deepEqual([aud, sub], ['https://web.push.apple.com', SITE]);
  assert.ok(exp * 1000 - Date.now() < 24 * HOUR);
  const raw = Buffer.from(publicKey, 'base64url');
  const jwk = { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') };
  assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key: createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  assert.equal(publicKey, (await (await M.giveKey(w)).json()).key);
});

test('the same run twice, or two at once, sends it once', async () => {
  const { w } = await ready();
  assert.deepEqual((await Promise.all([M.ring(EIGHT, w), M.ring(EIGHT, w), M.ring(EIGHT, w)])).sort(), [0, 0, 1]);
  assert.equal(await M.ring(EIGHT, w), 0);
  assert.equal(w.posts.length, 1);
});

test('the phone bringing a sent message again does not send it again', async () => {
  const { w, me } = await ready();
  await M.ring(EIGHT, w);
  await bring(w, { key: KEY, address: me.address, messages: [say(EIGHT), say(EIGHT + 9 * HOUR)] });
  assert.equal(await M.ring(EIGHT + 15 * MIN, w), 0);
  assert.equal(w.posts.length, 1);
});

test('the phone and a run at the same moment: the answer of the phone counts, and nothing is lost', async () => {
  const { w, me } = await ready();
  await Promise.all([M.ring(EIGHT, w), bring(w, { key: KEY, address: me.address, messages: [say(EIGHT + 9 * HOUR)] })]);
  assert.ok(w.posts.length <= 1);
  assert.deepEqual(w.store.box.messages.map((m) => m.at), [EIGHT + 9 * HOUR]);
});

test('a message more than 45 minutes late is skipped, also when only the run itself was late', async () => {
  const early = await ready();
  early.w.clock = EIGHT + 45 * MIN;
  assert.equal(await M.ring(EIGHT + 45 * MIN, early.w), 1);
  assert.equal(early.w.posts[0].headers.TTL, 60);
  for (const [run, clock] of [[46, 46], [0, 50], [60, 60]]) {
    const { w } = await ready();
    w.clock = EIGHT + clock * MIN;
    assert.equal(await M.ring(EIGHT + run * MIN, w), 0);
    assert.deepEqual([w.posts.length, w.store.box.messages], [0, []]);
  }
});

test('an address that is gone is forgotten, and the phone is told', async () => {
  for (const reply of [410, 404, { status: 400, why: 'VapidPkHashMismatch' }]) {
    const { w, me } = await ready({ replies: [reply] }, [say(EIGHT), say(EIGHT + 9 * HOUR)]);
    assert.equal(await M.ring(EIGHT, w), 0);
    assert.equal(w.store.box.address, null);
    assert.ok(!JSON.stringify(w.store.box).includes(me.address.endpoint));
    assert.equal(await M.ring(EIGHT + 9 * HOUR, w), 0);
    assert.equal(w.posts.length, 1, 'nobody is bothered again');
    const body = { key: KEY, address: me.address, messages: [say(EIGHT + 9 * HOUR)] };
    assert.deepEqual(await bring(w, body), { status: 200, gone: true, test: null });
    assert.equal(w.store.box.address, null);
    const moved = phone();
    assert.deepEqual(await bring(w, { ...body, address: moved.address }), { status: 200, gone: false, test: null });
    w.clock = EIGHT + 9 * HOUR;
    assert.equal(await M.ring(EIGHT + 9 * HOUR, w), 1);
  }
});

test('a push service that is busy is asked three times, one that gives no answer only once', async () => {
  const busy = await ready({ replies: [503, 429] });
  assert.equal(await M.ring(EIGHT, busy.w), 1);
  assert.deepEqual([busy.w.posts.length, busy.w.waited], [3, 3000]);
  const lost = await ready({ replies: ['lost'] });
  assert.equal(await M.ring(EIGHT, lost.w), 0);
  assert.deepEqual([lost.w.posts.length, lost.w.store.box.address], [1, lost.me.address]);
  const no = await ready({ replies: [{ status: 403, why: 'BadJwtToken' }] });
  assert.equal(await M.ring(EIGHT, no.w), 0);
  assert.equal(no.w.posts.length, 1);
});

test('the test message arrives at once', async () => {
  const w = world();
  const me = phone();
  const body = { key: KEY, address: me.address, messages: [say(EIGHT)], test: { title: 'You, at 80', text: 'It works. See you at 8.' } };
  assert.deepEqual(await bring(w, body), { status: 200, gone: false, test: 'sent' });
  const { notification } = me.open(w.posts[0].body);
  assert.deepEqual([notification.body, notification.navigate], ['It works. See you at 8.', `${SITE}/?him=now`]);
  assert.deepEqual(w.store.box.messages, [say(EIGHT)]);
  const dead = world({ replies: [410] });
  assert.deepEqual(await bring(dead, body), { status: 200, gone: true, test: 'gone' });
  assert.equal(dead.store.box.address, null);
});

test('most runs cost one read and no write, far below what Hobby allows', async () => {
  const { w } = await ready();
  const { reads, writes } = w.store;
  for (let i = 1; i <= 10; i++) await M.ring(EIGHT - i * 15 * MIN, w);
  assert.deepEqual([w.store.reads - reads, w.store.writes - writes], [10, 0]);
  assert.equal(await M.ring(EIGHT, world()), 0, 'an empty store is fine too');
});

// ================================================================ the functions themselves

test('without a Blob store the functions say so and nothing breaks', async (t) => {
  t.mock.method(console, 'log', () => {});
  assert.equal((await api.GET(new Request(`${SITE}/api/mailbox`))).status, 503);
  assert.equal((await api.POST(letter({ key: KEY }))).status, 503);
  const headers = { 'ce-specversion': '1.0', 'ce-type': 'com.vercel.schedule.v1beta', 'ce-source': 'x', 'ce-id': '1', 'ce-vssscheduledat': new Date(EIGHT).toISOString(),
    'ce-vssscheduleid': 's', 'ce-vssschedulename': 'ring', 'ce-vssnamespace': 'n', 'ce-vssschedulesource': 'static', 'ce-vssexpression': '*/15 * * * *' };
  const run = await ringBell(new Request('https://x.example/', { method: 'POST', headers }));
  assert.equal(run.status, 200, await run.text());
  assert.equal((await ringBell(new Request('https://x.example/', { method: 'POST' }))).status, 400, 'not a run of the schedule');
});

test('the real store is private, never read from the cache, and never overwrites what it has not seen', async (t) => {
  const asked = [];
  let there = null;
  t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = new URL(input.url ?? input);
    const headers = new Headers(init.headers);
    asked.push({ url, method: init.method, headers });
    if (init.method === 'GET') return there ? new Response(there.text, { headers: { etag: `W/${there.etag}`, 'content-type': 'application/json' } }) : new Response(null, { status: 404 });
    const old = headers.get('x-if-match');
    if (old ? old !== there?.etag : there) return Response.json({ error: { code: old ? 'precondition_failed' : 'bad_request', message: 'no' } }, { status: old ? 412 : 400 });
    there = { text: init.body, etag: `"${asked.length}"` };
    return Response.json({ url: 'https://x', downloadUrl: 'https://x', pathname: 'a.json', contentType: 'application/json', contentDisposition: '', etag: there.etag });
  });
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_fakestore_notarealtoken';
  try {
    assert.equal(await M.blobStore.read('a.json'), null);
    assert.equal(await M.blobStore.write('a.json', { n: 1 }), true);
    assert.equal(await M.blobStore.write('a.json', { n: 2 }), false);
    const { data, etag } = await M.blobStore.read('a.json');
    assert.deepEqual(data, { n: 1 });
    assert.equal(await M.blobStore.write('a.json', { n: 3 }, etag), true);
    assert.equal(await M.blobStore.write('a.json', { n: 4 }, etag), false);
    assert.deepEqual((await M.blobStore.read('a.json')).data, { n: 3 });
  } finally { delete process.env.BLOB_READ_WRITE_TOKEN; }
  for (const { url, method, headers } of asked) {
    if (method === 'GET') assert.ok(url.hostname.includes('private') && url.searchParams.get('cache') === '0', url.href);
    else assert.equal(headers.get('x-vercel-blob-access'), 'private');
  }
});

test('the schedule runs every 15 minutes, and the function behind it has no address', () => {
  const { functions, schedules, ...rest } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(schedules, { ring: { schedule: '*/15 * * * *', function: 'api/ring' } });
  assert.deepEqual(functions, { 'api/ring.js': { experimentalTriggers: [{ type: 'schedule/v1beta' }] } });
  assert.deepEqual(Object.keys(rest), ['$schema']);
});
