// wall.js: the wall with the stickers, and the two pictures of it.
// The wall on the screen and the pictures are painted by the same code, so a picture is the wall as I left it.

import * as E from './engine.js';
import { FINDS } from './finds.js';
import { INK, dot, noise, plate, rays } from './scene.js';
import { picture, draw, MOVES } from './sprites.js';

const gridOf = (id) => FINDS.find((f) => f.id === id).grid;

// How big one pixel of a sticker is, in screen points. Smaller once there are many, so 36 stay readable.
export const unitFor = (n, width) => Math.max(1, Math.round((n > 14 ? 2 : 3) * Math.max(1, width / 390)));

// ---------------------------------------------------------------- the wall itself: a dark photocopy with pink specks

const toner = (x, y) => {
  const speck = noise(x, y);
  if (speck > 0.996) return INK.pink;
  if (noise(x >> 1, (y >> 1) + 90) > 0.9985) return INK.light;
  if (noise(x, 7) > 0.97 && noise(x, y >> 4) > 0.35) return INK.ink;                // streaks from the copy machine
  const fold = Math.sin(x / 31 + noise(y >> 4) * 0.4) + Math.sin(y / 43 + x / 90);  // darker and lighter patches
  if (dot(x, y, 0.16 + fold * 0.13)) return INK.ink;
  return speck < 0.05 ? '#423866' : '#2F2750';
};
export const wallView = () => ({
  scale: 3,
  key: () => '',
  draw: (c, w, h) => c.drawImage(plate(w, h, toner), 0, 0),
});

// One sticker with its middle at x, y. A solid ink copy below it, a little down and to the right.
function sticker(g, find, x, y, unit, grow = 1) {
  const grid = gridOf(find.id);
  const [w, h] = [grid[0].length * unit * grow, grid.length * unit * grow];
  g.imageSmoothingEnabled = false;
  for (const [by, flat] of [[1.4 * unit * grow, INK.ink], [0, '']]) {
    g.save();
    g.translate(x + by, y + by);
    g.rotate((find.turn * Math.PI) / 180);
    g.drawImage(picture(grid, flat), -w / 2, -h / 2, w, h);
    g.restore();
  }
}

// Which sticker is under the finger: the top one with ink there, or close to it.
function under(state, px, py, w, h, unit) {
  for (const near of [0, 2, 5]) {
    for (const find of [...E.onWall(state)].reverse()) {
      const grid = gridOf(find.id);
      const angle = (-find.turn * Math.PI) / 180;
      const [dx, dy] = [px - find.x * w, py - find.y * h];
      const x = Math.floor((dx * Math.cos(angle) - dy * Math.sin(angle)) / unit + grid[0].length / 2);
      const y = Math.floor((dx * Math.sin(angle) + dy * Math.cos(angle)) / unit + grid.length / 2);
      for (let a = -near; a <= near; a += near || 1) {
        for (let b = -near; b <= near; b += near || 1) if ((grid[y + b]?.[x + a] ?? '.') !== '.') return find;
      }
    }
  }
  return null;
}

// Puts the stickers on a canvas that fills "holder", and lets me move and turn them.
export function openWall(holder, state, { fresh = null, calm = false, dropped, changed }) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `The wall: ${E.onWall(state).map((f) => FINDS.find((x) => x.id === f.id).name).join(', ')}`);
  holder.append(canvas);
  const { width: w, height: h } = holder.getBoundingClientRect();
  const sharp = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(w * sharp);
  canvas.height = Math.round(h * sharp);
  const g = canvas.getContext('2d');
  const unit = unitFor(E.onWall(state).length, w);

  const paint = (grown = null) => {
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const f of E.onWall(state)) sticker(g, f, f.x * w, f.y * h, unit, f.id === grown ? 1.3 : 1);
  };
  paint(calm ? null : fresh);
  if (fresh && !calm) setTimeout(() => { if (canvas.isConnected && !held) paint(); }, 140);

  let held = null;
  const place = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    if (held) return;                         // a second finger does nothing
    const [x, y] = place(e);
    const find = under(state, x, y, w, h, unit);
    if (!find) return;
    e.preventDefault();
    held = { finger: e.pointerId, id: find.id, x, y, dx: find.x * w - x, dy: find.y * h - y, moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
    E.moveFind(state, find.id, find.x, find.y);        // on top from now on
    paint(calm ? null : find.id);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== held?.finger) return;
    const [x, y] = place(e);
    held.moved ||= Math.hypot(x - held.x, y - held.y) > 6;
    if (!held.moved) return;
    E.moveFind(state, held.id, (x + held.dx) / w, (y + held.dy) / h);
    paint(calm ? null : held.id);
  });
  const drop = (e) => {
    if (e.pointerId !== held?.finger) return;
    const { id, moved } = held;
    held = null;
    if (!moved && e.type === 'pointerup') E.turnFind(state, id);
    paint();
    if (moved) dropped?.();
    changed();
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  return { w, h, unit };
}

// ---------------------------------------------------------------- pictures

const HEAVY = 'system-ui, -apple-system, sans-serif';

// The stickers just as they hang on the phone, as large as they go inside a box.
function hang(g, state, wall, box) {
  const list = E.onWall(state);
  if (!list.length) return;
  const edges = list.map((f) => {
    const grid = gridOf(f.id);
    const angle = (f.turn * Math.PI) / 180;
    const [c, s] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
    const [a, b] = [grid[0].length * wall.unit / 2, grid.length * wall.unit / 2];
    const [rx, ry] = [a * c + b * s, a * s + b * c];
    return [f.x * wall.w - rx, f.y * wall.h - ry, f.x * wall.w + rx, f.y * wall.h + ry];
  });
  const [left, top] = [0, 1].map((i) => Math.min(...edges.map((e) => e[i])));
  const [right, bottom] = [2, 3].map((i) => Math.max(...edges.map((e) => e[i])));
  const most = Math.min(box.w / (right - left), box.h / (bottom - top)) * wall.unit;
  const unit = Math.max(1, Math.min(14, Math.floor(most)));
  const by = unit / wall.unit;
  for (const f of list) {
    sticker(g, f, box.x + box.w / 2 + (f.x * wall.w - (left + right) / 2) * by,
      box.y + box.h / 2 + (f.y * wall.h - (top + bottom) / 2) * by, unit);
  }
}

// A cream label with an ink border and a hard shadow, tilted. x, y is its left middle.
function tape(g, text, x, y, size, tilt) {
  g.font = `800 ${size}px ${HEAVY}`;
  const w = g.measureText(text).width + size;
  const h = size * 1.55;
  g.save();
  g.translate(x, y);
  g.rotate((tilt * Math.PI) / 180);
  g.fillStyle = INK.ink; g.fillRect(12, -h / 2 + 12, w, h);
  g.fillStyle = INK.cream; g.fillRect(0, -h / 2, w, h);
  g.strokeStyle = INK.ink; g.lineWidth = 7; g.strokeRect(0, -h / 2, w, h);
  g.fillStyle = INK.ink; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(text, size / 2, size * 0.05);
  g.restore();
  return w;
}

// A big number, printed twice, the second time a little off.
function number(g, text, x, y, size, room, color, under) {
  g.font = `900 ${size}px ${HEAVY}`;
  const fits = Math.min(size, size * room / g.measureText(text).width);
  g.font = `900 ${fits}px ${HEAVY}`;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = under; g.fillText(text, x + 12, y + 12);
  g.fillStyle = color; g.fillText(text, x, y);
  return g.measureText(text).width;
}

const sheet = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
};
const day = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const words = (n) => (n === 1 ? 'try' : 'tries');

// "Send proof", 1080 x 1350: the wall, today's tries and the date.
export function proof(state, wall, now) {
  const [c, g] = sheet(1080, 1350);
  const today = E.dayOf(now);
  const tries = E.triesOn(state, today);
  g.drawImage(plate(216, 270, toner), 0, 0, 1080, 1350);
  if (tries) {
    const wide = number(g, `${tries}`, 56, 236, 230, 560, INK.yellow, INK.pink);
    tape(g, `${words(tries)} today`, 96 + wide, 120, 50, -2);
    tape(g, day(today), 118 + wide, 216, 38, 1.5);
  } else tape(g, day(today), 60, 140, 64, -2);
  hang(g, state, wall, { x: 40, y: 290, w: 1000, h: 1020 });
  return c;
}

// "Print it", 1080 x 1920: the whole wall, all tries, the best hold and the two dates of the season.
export function poster(state, wall) {
  const [c, g] = sheet(1080, 1920);
  const { from, to, tries, best } = E.season(state);
  const edge = 1360;
  g.drawImage(plate(216, 384, toner), 0, 0, 1080, 1920);
  const ray = rays(150, 56, INK.light, INK.pink);
  g.drawImage(plate(216, 112, (x, y) => {
    if (y < 4 + noise(x >> 1, 4) * 4) return null;                      // a torn edge
    if (y > 96) return y === 97 ? INK.ink : dot(x, y, 0.45 - (y - 97) * 0.03) ? INK.cream : INK.gold;
    const far = Math.hypot(x - 158, y - 62) / 44;
    if (far <= 1) return dot(x, y, far - 0.6) ? INK.gold : INK.yellow;
    return dot(x, y, 0.7 - (far - 1) * 1.4) ? INK.yellow : ray(x, y);
  }), 0, edge, 1080, 560);
  hang(g, state, wall, { x: 36, y: 50, w: 1008, h: edge - 70 });
  number(g, `${tries}`, 56, edge + 250, 250, 640, INK.ink, INK.yellow);
  tape(g, words(tries), 70, edge + 320, 50, -2);
  if (best) tape(g, `Best hold ${best} s`, 300, edge + 326, 50, 1.5);
  tape(g, `${day(from)} to ${day(to)}`, 60, edge + 425, 42, -1);
  const [turtle] = MOVES[best ? 'hold' : 'stand'].steps[0];
  g.save();
  g.translate(720, edge + 490 + 3 * 8 - turtle.length * 8);
  g.scale(8, 8);
  draw(g, turtle, (36 - turtle[0].length) / 2, 0);
  g.restore();
  return c;
}

// A picture as a file for the share sheet. "now" when the tap cannot wait.
const named = (blob, name) => new File([blob], name, { type: 'image/png' });
export const fileLater = (c, name) => new Promise((go, no) => { c.toBlob((b) => (b ? go(named(b, name)) : no()), 'image/png'); });
export function fileNow(c, name) {
  const raw = atob(c.toDataURL('image/png').split(',')[1]);
  return named(new Blob([Uint8Array.from(raw, (x) => x.charCodeAt(0))], { type: 'image/png' }), name);
}
