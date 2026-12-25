// A phone, a store and a push service that only exist here. For mailbox.test.mjs and browser.mjs.
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import ece from 'http_ece';

// A phone that can read what it is sent, as an iPhone would.
export function fakePhone(host = 'web.push.apple.com') {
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

export function world({ now, place = 'production', replies = [] } = {}) {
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
