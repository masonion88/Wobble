// The mailbox: it holds the messages of one phone and sends the ones that are due. It knows nothing else.
// mailbox.js takes the list from the phone, ring.js runs every 15 minutes. The phone does all the thinking (future.js).
// The name starts with _ so that this file gets no address of its own.
//
// Two private files in the Blob store, for the real app and for previews apart:
//   mailbox-….json   { owner, site, address, gone, messages, sent }. owner is a hash of the phone's key
//   push-keys-….json the push keys, made here the first time. They never go into the repo or a log

import { createHash } from 'node:crypto';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { generateRequestDetails, generateVAPIDKeys } from 'web-push';

const MIN = 60000;
export const LATE = 45 * MIN;            // later than this, a message is never sent. future.js says the same
const REMEMBER = 2 * 24 * 60 * MIN;      // how long a sent message stays marked
const FURTHEST = 40 * 24 * 60 * MIN;
const LIMITS = { messages: 45, title: 60, text: 160, body: 32000 };

const hash = (text) => createHash('sha256').update(text).digest('hex');
const isText = (value, most) => typeof value === 'string' && value.length > 0 && value.length <= most;
const answer = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// ================================================================ the real store and the real push service

export const connected = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
export const place = () => (process.env.VERCEL_ENV === 'preview' || process.env.VERCEL_ENV === 'development' ? 'preview' : 'production');

// read: { data, etag }, or null when there is no such file. Never from the cache.
// write: false when somebody else wrote first. Without an etag it only makes a new file.
export const blobStore = {
  async read(name) {
    const found = await get(name, { access: 'private', useCache: false });
    return found && { data: await new Response(found.stream).json(), etag: found.blob.etag.replace(/^W\//, '') };
  },
  async write(name, data, etag = null) {
    try {
      await put(name, JSON.stringify(data), { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag } : { allowOverwrite: false }) });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || (!etag && await this.read(name))) return false;
      throw e;
    }
  },
};

// What never changes is remembered for a while, so a stranger who keeps knocking does not use up the store's free reads.
const memory = {};
const remember = (deps, what, value) => { deps.memory[`${what} ${deps.place}`] = { value, until: deps.now() + 10 * MIN }; return value; };
const known = (deps, what) => { const m = deps.memory[`${what} ${deps.place}`]; return m && m.until > deps.now() ? m.value : null; };

export const real = () => ({ store: blobStore, send: fetch, now: Date.now, place: place(), memory, wait: (ms) => new Promise((go) => setTimeout(go, ms)) });

// ================================================================ the push keys

export async function pushKeys({ store, place: where }) {
  const name = `push-keys-${where}.json`;
  for (let guard = 0; guard < 3; guard++) {
    const found = await store.read(name);
    if (found) return found.data;
    const made = generateVAPIDKeys();
    if (await store.write(name, made)) return made;
  }
  throw new Error('no push keys');
}

// ================================================================ sending one message

// The format WebKit calls Declarative Web Push: the phone shows it without running any code of ours.
// The 1 on the icon stands in two places. WebKit's page says inside notification, and its first versions read it there.
// Since September 2025 its code (NotificationJSONParser.cpp) only reads the one outside. Each ignores the other.
export const messageFor = (site, { title, text }, id) => ({
  web_push: 8030,
  app_badge: '1',
  notification: { title, lang: 'en-US', dir: 'ltr', body: text, navigate: `${site}/?him=${id}`, silent: false, app_badge: '1' },
});

// 'sent', 'gone' when the address no longer works, or 'refused'.
async function post(box, message, id, deps) {
  const keys = await pushKeys(deps);
  const late = id === 'now' ? 0 : deps.now() - message.at;
  const { endpoint, headers, body } = generateRequestDetails(box.address, JSON.stringify(messageFor(box.site, message, id)), {
    vapidDetails: { subject: box.site, publicKey: keys.publicKey, privateKey: keys.privateKey },
    TTL: Math.max(60, Math.round((LATE - late) / 1000)),       // a phone that is off for longer never gets it
    urgency: 'high',
  });
  delete headers['Content-Length'];
  for (let guard = 0; ; guard++) {
    const { status, why } = await deliver(deps.send, endpoint, headers, body);
    if (status >= 200 && status < 300) return 'sent';
    if (status === 404 || status === 410 || why === 'VapidPkHashMismatch') return 'gone';
    console.warn(`The push service said ${status} ${why}`);
    if (guard === 2 || (status !== 429 && status < 500)) return 'refused';
    await deps.wait(1500);
  }
}

async function deliver(send, endpoint, headers, body) {
  try {
    const reply = await send(endpoint, { method: 'POST', headers, body, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    const text = await reply.text().catch(() => '');
    return { status: reply.status, why: /"reason"\s*:\s*"(\w+)"/.exec(text)?.[1] ?? '' };
  } catch (e) { return { status: 0, why: e.name }; }        // no answer: it may have arrived, so it is not sent again
}

const boxName = (deps) => `mailbox-${deps.place}.json`;

// The push service says nobody lives there anymore. Only a hash stays, so the phone can be told.
async function forget(address, deps) {
  for (let guard = 0; guard < 4; guard++) {
    const found = await deps.store.read(boxName(deps));
    if (found?.data.address?.endpoint !== address.endpoint) return;
    if (await deps.store.write(boxName(deps), { ...found.data, address: null, gone: hash(address.endpoint) }, found.etag)) return;
  }
}

// ================================================================ the phone brings its list

function addressOf(address, where) {
  if (address === null) return null;
  const { endpoint, keys } = address ?? {};
  if (!isText(endpoint, 1000) || !/^[\w-]{80,100}=*$/.test(keys?.p256dh) || !/^[\w-]{20,30}=*$/.test(keys?.auth)) return undefined;
  let url;
  try { url = new URL(endpoint); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined;
  if (where !== 'preview' && url.hostname !== 'push.apple.com' && !url.hostname.endsWith('.push.apple.com')) return undefined;
  return { endpoint: url.href, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

// Takes only what it knows. Anything else in the letter is an error, so nothing more can ever end up here.
function read(text, { now, place: where }) {
  let body;
  try { body = JSON.parse(text); } catch { return null; }
  if (!body || typeof body !== 'object' || Object.keys(body).some((k) => !['key', 'address', 'messages', 'test'].includes(k))) return null;
  const { key, messages, test } = body;
  const address = addressOf(body.address, where);
  const fits = (m) => m && isText(m.title, LIMITS.title) && isText(m.text, LIMITS.text);
  if (!/^[\w-]{40,100}$/.test(key) || address === undefined) return null;
  if (!Array.isArray(messages) || messages.length > LIMITS.messages) return null;
  if (!messages.every((m) => fits(m) && Number.isInteger(m.at) && Math.abs(m.at - now()) < FURTHEST && Object.keys(m).length === 3)) return null;
  if (test !== undefined && !(fits(test) && address && Object.keys(test).length === 2)) return null;
  return { key, address, messages, test };
}

// The page that wrote is the page a message opens.
function siteOf(request) {
  const site = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host;
  return site === `https://${host}` ? site : null;
}

export async function take(request, deps) {
  const text = await request.text();
  const site = siteOf(request);
  const letter = site && text.length <= LIMITS.body ? read(text, deps) : null;
  if (!letter) return answer(400, { why: 'That is not a list of messages.' });
  const me = hash(letter.key);
  const refuse = () => answer(403, { why: 'This mailbox belongs to another phone.' });
  if ((known(deps, 'owner') ?? me) !== me) return refuse();

  const name = boxName(deps);
  let box = null;
  for (let guard = 0; !box; guard++) {
    if (guard === 5) return answer(503, { why: 'Busy.' });
    const found = await deps.store.read(name);
    if (found && remember(deps, 'owner', found.data.owner) !== me) return refuse();
    const { gone = null, sent = [] } = found?.data ?? {};
    const isGone = !!letter.address && gone === hash(letter.address.endpoint);
    const next = {
      owner: me, site, gone: isGone || !letter.address ? gone : null,
      address: isGone ? null : letter.address,
      messages: letter.messages.filter((m) => m.at > deps.now() - LATE).map(({ at, title, text: words }) => ({ at, title, text: words })),
      sent: sent.filter((at) => at > deps.now() - REMEMBER),
    };
    if (await deps.store.write(name, next, found?.etag)) box = next;
  }
  let gone = !!letter.address && !box.address;
  let test = null;
  if (letter.test && box.address) {
    test = await post(box, letter.test, 'now', deps);
    if (test === 'gone') { gone = true; await forget(box.address, deps); }
  }
  return answer(200, { gone, test });
}

export async function giveKey(deps) {
  return answer(200, { key: known(deps, 'key') ?? remember(deps, 'key', (await pushKeys(deps)).publicKey) });
}

// ================================================================ every 15 minutes

// scheduledAt is the time this run was meant for. Vercel may deliver a run twice, or two may overlap:
// a message is marked first, and only the run whose mark was written sends it. Returns how many it sent.
export async function ring(scheduledAt, deps) {
  for (let guard = 0; guard < 5; guard++) {
    const found = await deps.store.read(boxName(deps));
    const box = found?.data;
    if (!box?.address) return 0;
    const due = box.messages.filter((m) => m.at <= scheduledAt && !box.sent.includes(m.at));
    if (!due.length) return 0;
    const next = { ...box, messages: box.messages.filter((m) => !due.includes(m)), sent: [...box.sent, ...due.map((m) => m.at)] };
    if (!await deps.store.write(boxName(deps), next, found.etag)) continue;
    let sent = 0;
    for (const message of due.sort((a, b) => a.at - b.at)) {
      if (Math.max(scheduledAt, deps.now()) - message.at > LATE) continue;
      const how = await post(box, message, message.at, deps);
      if (how === 'sent') sent += 1;
      if (how === 'gone') { await forget(box.address, deps); break; }
    }
    return sent;
  }
  return 0;
}
