// The app on this computer, for browser.mjs and safari.mjs.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

// edits: { '/plan.js': (text) => new text, or null for a lost connection }. wait: ms before every answer.
// pages: { '/frame': 'some html' }. off: true is no internet at all.
export async function serve(site = {}) {
  const server = http.createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
    if (site.wait) await new Promise((go) => setTimeout(go, site.wait));
    const edit = site.edits?.[path];
    if (site.off || edit === null) return res.destroy();
    try {
      const page = site.pages?.[path];
      const body = page ?? await readFile(root + path);
      res.setHeader('content-type', page ? 'text/html' : TYPES[path.split('.').pop()] ?? 'text/plain');
      res.setHeader('cache-control', 'public, max-age=0, must-revalidate');      // as Vercel sends it
      res.end(edit ? edit(`${body}`) : body);
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise((ready) => server.listen(0, ready));
  return { url: `http://localhost:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } };
}
