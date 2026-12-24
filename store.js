// store.js: saving, loading, export and import. One JSON object in
// localStorage, and the previous good copy under a second key.

import { fresh, upgrade, checkFile, dayOf } from './engine.js';

const KEY = 'wobble';
const BACKUP = 'wobble-previous';

function read(key) {
  try {
    const found = checkFile(localStorage.getItem(key) ?? '');
    if (found.ok) return found.data;
    // A newer save than this code (an old cached app): use it, never throw it away.
    const d = JSON.parse(localStorage.getItem(key));
    return d?.app === 'wobble' && Array.isArray(d.sessions) ? upgrade(d) : null;
  } catch { return null; }
}

let mainIsGood = false;   // a broken save must never be copied over the good one

export function load() {
  const main = read(KEY);
  mainIsGood = main !== null;
  return main ?? read(BACKUP) ?? fresh();
}

// Returns false when the phone refuses to save.
export function save(state) {
  try {
    if (mainIsGood) localStorage.setItem(BACKUP, localStorage.getItem(KEY));
    localStorage.setItem(KEY, JSON.stringify(state));
    mainIsGood = true;
    return true;
  } catch { return false; }
}

export const exportText = (state) => JSON.stringify(state, null, 1);

// Opens the share sheet. Returns 'shared', 'closed', or 'copy' when the
// screen should show a copy button instead.
export async function share(state, now = Date.now()) {
  const name = `wobble-${dayOf(now)}.json`;
  for (const type of ['application/json', 'text/plain']) {
    const file = new File([exportText(state)], name, { type });
    if (!navigator.canShare?.({ files: [file] })) continue;
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if (err.name === 'AbortError') return 'closed';
    }
  }
  return 'copy';
}
