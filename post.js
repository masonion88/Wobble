// post.js: brings his messages to the mailbox, and gets this phone an address to send them to.
// The key and the address have their own place on the phone, apart from everything saved, so no export can hold them.
// Nothing here ever holds up a screen: it works on the side, and tries again at the next chance.

const PLACE = 'wobble-mailbox';      // { key, address, brought, lost, taken }
const MAILBOX = 'api/mailbox';
const AGAIN = 60000;                 // ms to leave the mailbox alone when it did not answer

let notes = null;
const known = () => { try { return notes ??= JSON.parse(localStorage.getItem(PLACE)) ?? {}; } catch { return notes = {}; } };
function note(change) {
  notes = { ...known(), ...change };
  try { localStorage.setItem(PLACE, JSON.stringify(notes)); } catch { /* the phone is full */ }
}

const text64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes64 = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

// ================================================================ the phone's side of texting

export const canText = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const said = () => (canText() ? Notification.permission : 'denied');      // 'granted', 'denied' or 'default'

const soon = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
const pushes = async () => (await soon(navigator.serviceWorker.ready, 10000)).pushManager;

let publicKey = null;                // fetched ahead, so the tap has less to wait for
export function getReady() {
  if (!canText()) return null;
  publicKey ??= fetch(MAILBOX, { signal: AbortSignal.timeout(10000) })
    .then((answer) => { if (!answer.ok) throw new Error('no key'); return answer.json(); })
    .then(({ key }) => key)
    .catch((e) => { publicKey = null; throw e; });
  publicKey.catch(() => {});
  return publicKey;
}

async function newAddress() {
  const key = await getReady();
  const manager = await pushes();
  const old = await manager.getSubscription();
  if (old && (known().lost || text64(new Uint8Array(old.options.applicationServerKey ?? [])) !== key)) await old.unsubscribe();
  const { endpoint, keys } = (await manager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes64(key) })).toJSON();
  note({ key: known().key ?? text64(crypto.getRandomValues(new Uint8Array(32))), address: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, brought: null, lost: false, taken: false });
}

// ================================================================ bringing the list

let list = null;         // the newest one
let busy = false;
let quietUntil = 0;

const asText = () => JSON.stringify([list.length ? known().address : null, list]);

async function hand(test) {
  const { key, address } = known();
  const mine = asText();
  const answer = await fetch(MAILBOX, {
    method: 'POST', headers: { 'content-type': 'application/json' }, keepalive: true, signal: AbortSignal.timeout(20000),
    body: JSON.stringify({ key, address: list.length || test ? address : null, messages: list, ...(test && { test }) }),
  });
  if (answer.status === 403) { note({ taken: true, brought: mine }); return 'taken'; }
  if (!answer.ok) throw new Error(`${answer.status}`);
  const { gone, test: how } = await answer.json();
  note({ brought: mine, lost: gone, taken: false });
  return gone ? 'lost' : how === 'refused' ? 'refused' : 'sent';
}

// Brings the list when it is not what the mailbox already has. An empty list is how he is turned off.
export async function bring(messages) {
  if (messages) list = messages;
  if (!list || busy || Date.now() < quietUntil || !known().address || known().brought === asText()) return;
  busy = true;
  try { await hand(); quietUntil = 0; } catch { quietUntil = Date.now() + AGAIN; }
  busy = false;
  if (!quietUntil) bring();          // it may have changed in between
}
addEventListener('online', () => { quietUntil = 0; bring(); });

// ================================================================ "Text me"

// Straight from a tap, because iOS only asks then. Says how it went:
// 'sent', 'no' (I said no), 'away' (the mailbox did not answer), 'taken' (it belongs to another phone), 'refused'.
export async function textMe(messages, test) {
  if (await Notification.requestPermission() !== 'granted') return 'no';
  list = messages;
  try {
    const { address, lost, taken } = known();
    if (!address || lost || taken || !await (await pushes()).getSubscription()) await newAddress();
    let how = await hand(test);
    if (how === 'lost') { await newAddress(); how = await hand(test); }
    return how === 'lost' ? 'refused' : how;
  } catch { return 'away'; }
}

// On every start: has this phone still got its address? 'fine', 'lost' or 'taken'.
export async function lookUp() {
  if (!canText()) return 'lost';
  const { address, lost, taken } = known();
  if (taken) return 'taken';
  if (lost || said() !== 'granted') return 'lost';
  try {
    const now = await (await pushes()).getSubscription();
    if (address && !now) return 'lost';
    // He said yes, but the mailbox did not answer that day. Or iOS gave the phone a new address.
    if (!address || now.endpoint !== address.endpoint) { await newAddress(); bring(); }
    return 'fine';
  } catch { return 'fine'; }         // no internet: nothing to say
}

// For the line in More.
export const brought = () => ({ taken: !!known().taken, upToDate: !!list && !!known().brought && known().brought === asText() });

// ================================================================ the 1 on the icon

export function clearBadge() {
  navigator.clearAppBadge?.().catch(() => {});
}
