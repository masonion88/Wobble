// scene.js: everything behind the words. One canvas fills the screen, painted in big pixels.
// Poster ink: flat colors, dots and broken lines at the edges, never a smooth gradient.

import { FINDS } from './finds.js';
import { STAND, STEP_BACK, STEP_FRONT, ELDER, ELDER2, ELDER_BLINK, draw, picture, stepOf, tumble, TUMBLE_MS, actOut, UP_AT, MOVES } from './sprites.js';

export const INK = {
  pink: '#FF4FA3', light: '#FF8FC4', coral: '#FF6B5E', yellow: '#FFD93B', gold: '#FFC23B',
  blue: '#3D5AFE', sky: '#8FD0F5', deep: '#25257A', ink: '#1F1A33', cream: '#FFF6E0',
};

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- the canvas

const canvas = document.getElementById('paper');
const ctx = canvas.getContext('2d');
let view = null;
let last = null;
let timer = 0;

// A view is { scale, ms, key(t), draw(ctx, w, h, t) }. Every ms it looks at the key, and paints only when that changed.
// Without ms it is a still picture.
export function paper(next) {
  view = next;
  last = null;
  const w = Math.ceil(innerWidth / view.scale);
  const h = Math.ceil(innerHeight / view.scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  canvas.style.width = `${w * view.scale}px`;
  canvas.style.height = `${h * view.scale}px`;
  clearInterval(timer);
  if (view.ms) timer = setInterval(frame, view.ms);
  frame();
}

function frame() {
  if (!view || document.hidden) return;
  const t = Date.now();
  const key = view.key(t);
  if (key === last) return;
  last = key;
  view.draw(ctx, canvas.width, canvas.height, t);
}

// ---------------------------------------------------------------- dots, lines, rays

// Always the same "random" number for the same place, so a picture never changes.
export const noise = (a, b = 0) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// Poster dots on the slant, "size" pixels apart. level 0 is empty, 1 is full, between them the dots grow.
const DOTS = {};
export function dot(x, y, level, size = 3) {
  if (level <= 0) return false;
  if (level >= 1) return true;
  const n = size * 2;
  DOTS[size] ??= Array.from({ length: n * n }, (_, i) => {
    const [a, b] = [i % n, Math.floor(i / n)];
    return 0.5 + (Math.cos((Math.PI * (a + b)) / size) + Math.cos((Math.PI * (a - b)) / size)) / 4;
  });
  return DOTS[size][(((y % n) + n) % n) * n + (((x % n) + n) % n)] > 1 - level;
}

// Colors as the four bytes of a pixel.
const bytes = {};
const four = (hex) => bytes[hex] ??= (255 << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;

// Paints every pixel of a picture that stays. colorAt gives back a color, or null for see-through.
let sheet = null;
function print(g, w, h, colorAt) {
  if (sheet?.width !== w || sheet.height !== h) sheet = g.createImageData(w, h);
  const out = new Uint32Array(sheet.data.buffer);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const color = colorAt(x, y); out[i] = color ? four(color) : 0; }
  g.putImageData(sheet, 0, 0);
}
export function plate(w, h, colorAt) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  print(c.getContext('2d'), w, h, colorAt);
  return c;
}

// Rays around (cx, cy) in two colors. One pair of rays is 40 small turns wide.
const RAYS = 14;
const TURNS = 40;
const angleAt = (x, y, cx, cy) => Math.floor((Math.atan2(y - cy, x - cx) / (2 * Math.PI) + 1) * RAYS * TURNS);
export const rays = (cx, cy, one, two) => (x, y) => (angleAt(x, y, cx, cy) % TURNS < TURNS / 2 ? one : two);

// The same for a whole screen that turns: the angles are worked out once, so turning costs next to nothing.
// from is the first row in the second pair of colors.
function turning(cx, cy) {
  let angles = null;
  return (g, w, h, turn, [one, two], from = h, [up, upToo] = [one, two]) => {
    if (angles?.length !== w * h) angles = Uint16Array.from({ length: w * h }, (_, i) => angleAt(i % w, Math.floor(i / w), cx, cy));
    if (sheet?.width !== w || sheet.height !== h) sheet = g.createImageData(w, h);
    const out = new Uint32Array(sheet.data.buffer);
    const [a, b, c, d] = [one, two, up, upToo].map(four);
    const second = Math.max(0, from) * w;
    for (let i = 0; i < out.length; i++) {
      const first = (angles[i] + turn) % TURNS < TURNS / 2;
      out[i] = i < second ? (first ? a : b) : first ? c : d;
    }
    // The rising ink begins with dots.
    if (from < h) {
      for (let y = Math.max(0, from - 8); y < from; y++) {
        for (let x = 0, i = y * w; x < w; x++, i++) if (dot(x, y, 0.8 - (from - y) * 0.1)) out[i] = (angles[i] + turn) % TURNS < TURNS / 2 ? c : d;
      }
    }
    g.putImageData(sheet, 0, 0);
  };
}

// ---------------------------------------------------------------- the land on Home and on the walk

const WIDE = 240;       // the hills repeat after this many pixels
const wrap = (d) => Math.abs(((d + WIDE * 1.5) % WIDE) - WIDE / 2);

// How high a row of hills is at x. Hills are [middle, height, half as wide].
const ridge = (hills, x, sharp) => Math.max(0, ...hills.map(([at, high, half]) => {
  const d = wrap(x - at) / half;
  return d >= 1 ? 0 : high * (sharp ? 1 - d : Math.sqrt(1 - d * d));
}));
const CORAL = [[14, 46, 40], [66, 60, 46], [112, 38, 34], [156, 57, 44], [206, 50, 42]];
const BLUE = [[34, 27, 36], [92, 34, 40], [140, 24, 30], [184, 33, 38], [228, 25, 28]];
const DEEP = [[8, 15, 30], [62, 9, 30], [116, 15, 34], [166, 10, 28], [212, 13, 26]];

// The land, once for each size and height of the ground. Three layers that move on their own.
const lands = {};
function land(w, h, ground, sunX) {
  const key = `${w} ${h} ${ground} ${sunX}`;
  if (lands.key === key) return lands;
  const sunY = ground - 62;
  const sunR = Math.round(Math.min(w * 0.33, 34));
  const back = plate(w, h, (x, y) => {
    const d = Math.hypot(x - sunX, y - sunY) / sunR;
    if (d <= 1) {
      const low = (y - sunY) / sunR;             // lines get broader further down, like a print running out of ink
      if (low > 0 && (y - sunY) % 6 < low * 4 - 0.4 && noise(x >> 3, y) > 0.12) return INK.gold;
      return dot(x, y, d - 0.62) ? INK.gold : INK.yellow;
    }
    if (dot(x, y, 0.72 - (d - 1) * 1.15)) return INK.yellow;
    const top = 0.52 - (y / Math.max(1, ground)) * 0.95;
    if (dot(x, y, top)) return INK.pink;
    return INK.light;
  });
  const far = plate(WIDE, h, (x, y) => {
    const deep = y - (ground - Math.round(ridge(CORAL, x, true) + noise(x >> 1, 3) * 2));
    if (deep < 0 || y >= ground) return null;
    if (deep > 14 && y % 5 === 0 && noise(x >> 2, y) > 0.45) return INK.pink;
    return dot(x, y, 0.66 - deep * 0.045) ? INK.pink : INK.coral;
  });
  const near = plate(WIDE, h, (x, y) => {
    if (y >= ground) return null;
    const front = y - (ground - Math.round(ridge(DEEP, x) + noise(x >> 1, 9)));
    if (front >= 0) return dot(x, y, 0.6 - front * 0.07) ? INK.blue : INK.deep;
    const deep = y - (ground - Math.round(ridge(BLUE, x) + noise(x >> 2, 5)));
    if (deep < 0) return null;
    if (deep > 12 && y % 4 === 0 && noise(x >> 2, y) > 0.5) return INK.deep;
    return dot(x, y, 0.62 - deep * 0.055) ? INK.sky : INK.blue;
  });
  const path = plate(WIDE, h, (x, y) => {
    const deep = y - ground;
    if (deep < 0) return null;
    if (deep === 0) return INK.ink;
    if (deep < 9) {                              // the path itself, with a few stones
      const stone = noise(x >> 1, y >> 1);
      return stone > 0.965 ? INK.ink : dot(x, y, 0.42 - deep * 0.05) ? INK.cream : INK.yellow;
    }
    if (deep === 9 || deep === 11) return noise(x >> 2, y) > 0.3 ? INK.ink : INK.gold;
    return dot(x, y, Math.min(0.3, (deep - 11) * 0.008)) ? INK.coral : INK.gold;
  });
  return Object.assign(lands, { key, back, far, near, path });
}

const slide = (c, plateOf, by) => {
  const from = -(((Math.round(by) % WIDE) + WIDE) % WIDE);
  for (let x = from; x < c.canvas.width; x += WIDE) c.drawImage(plateOf, x, 0);
};

// The next find as a shape: no colors, no name.
function shape(c, id, x, ground) {
  const { grid } = FINDS.find((f) => f.id === id);
  draw(c, grid, x, ground + 4 - grid.length, INK.deep, INK.cream);
}
const wide = (id) => FINDS.find((f) => f.id === id).grid[0].length;

const LEFT = 5;                 // where the turtle stands
const onGround = (c, [sprite, dx, dy], middle, ground) => draw(c, sprite, middle - sprite[0].length / 2 + (dx ?? 0), ground + 4 - sprite.length + (dy ?? 0));

export const homeScale = () => Math.max(2, Math.min(5, Math.floor(Math.min(innerWidth, innerHeight * 0.6) / 88)));

// Home, in screen points: top is where the buttons begin, right the edge of the free part, clear the end of the big number.
export function homeView({ pose, ahead, top, right, clear }) {
  const scale = Math.max(2, Math.min(homeScale(), Math.floor((top - clear) / 58)));     // a handstand stays below the number
  const ground = Math.round(top / scale) - 12;
  const free = Math.round(right / scale);
  const still = calm();
  // Now and then: up, over, and back on its feet. Never on a rest day.
  const falls = (t) => {
    const slot = Math.floor(t / 11000);
    const since = t % 11000 - 5000;
    return !still && pose !== 'sun' && noise(slot, 1) > 0.35 && since >= 0 && since < TUMBLE_MS ? since : null;
  };
  const move = (t) => { const f = falls(t); return f === null ? stepOf(pose, t, still) : tumble(f, pose !== 'stand'); };
  const twitch = (t) => (!still && (t % 4300 < 180 || (t % 4300 > 400 && t % 4300 < 560)) ? 1 : 0);
  return {
    scale,
    ms: still ? 0 : 100,
    key: (t) => { const f = falls(t); return `${f === null ? Math.floor(t / MOVES[pose].ms) : `f${Math.floor(f / 100)}`} ${twitch(t)}`; },
    draw(c, w, h, t) {
      const { back, far, near, path } = land(w, h, ground, Math.round(free * 0.66));
      c.drawImage(back, 0, 0);
      slide(c, far, 0); slide(c, near, 0); slide(c, path, 0);
      if (ahead) shape(c, ahead, free - Math.ceil(wide(ahead) * 0.55) - twitch(t), ground);
      onGround(c, move(t), LEFT + 21, ground);
    },
  };
}

// The walk after a session: one step for every try, 3 to 6 seconds however many there are.
export const walkTime = (steps) => Math.max(3000, Math.min(6000, 900 + steps * 260));
export function walkView({ steps, ahead, reaches, start }) {
  const scale = homeScale();
  const ground = Math.round((innerHeight * 0.78) / scale);
  const total = walkTime(steps);
  const lead = 350;
  const each = (total - lead - 550) / steps;
  const stride = Math.max(5, Math.round(48 / steps));
  // Every step has four pictures: foot up, forward, foot down, still.
  const quarter = (t) => Math.max(0, Math.min(steps * 4, Math.floor(((t - start - lead) / each) * 4)));
  const view = {
    scale,
    ms: 40,
    total,
    stepsAt: (t) => Math.min(steps, Math.floor((quarter(t) + 2) / 4)),
    key: (t) => `${quarter(t)}`,
    draw(c, w, h, t) {
      const q = quarter(t);
      const way = Math.round((q * stride) / 4);
      const left = steps * stride - way;
      const { back, far, near, path } = land(w, h, ground, Math.round(w * 0.66));
      c.drawImage(back, 0, 0);
      slide(c, far, way * 0.25); slide(c, near, way * 0.55); slide(c, path, way);
      if (ahead) shape(c, ahead, left + (reaches ? 52 : w - Math.ceil(wide(ahead) * 0.55)), ground);
      const foot = Math.floor(q / 4) % 2 ? STEP_BACK : STEP_FRONT;
      onGround(c, [q % 4 === 1 || q % 4 === 2 ? foot : STAND, 0, q % 4 === 2 ? -1 : 0], LEFT + 21, ground);
    },
  };
  return view;
}

// ---------------------------------------------------------------- a session

// The screen's color and a close second one for the rays. During a hold a second ink rises, also in two.
const MOODS = {
  work: [INK.coral, '#FF7E72'],
  rest: [INK.sky, '#A4DBF9'],
  done: [INK.yellow, '#FFE268'],
  best: [INK.pink, INK.yellow],
};
const RISING = [INK.gold, '#FFCD5E'];

let told = 0;        // the last try that made its sound

// Behind a step of a session. floor and middle are where the turtle stands, in screen points.
// hold: { from, until } fills the screen from the bottom up. act: the try the turtle acts out.
export function stageView({ scale, mood, pose, floor, middle, hold, act, moment }) {
  const still = calm();
  const ground = Math.floor(floor / scale) - 7;
  const cx = Math.round(middle / scale);
  const cy = ground - 22;
  const moves = mood !== 'work' && !still;            // still during a set
  const turn = (t) => (moves ? Math.floor(t / 280) % TURNS : 8);
  const back = turning(cx, cy);
  const acting = (t) => (act ? actOut(act, t - act.at, still) : null);
  const bright = (t) => !!act?.best && t - act.at >= (still ? 0 : UP_AT) && t - act.at < 5200;
  const level = (t, h) => (hold ? Math.round(Math.max(0, Math.min(1, (t - hold.from) / (hold.until - hold.from))) * (h + 8)) : 0);
  return {
    scale,
    ms: act ? 50 : 100,
    key(t) {
      const now = acting(t);
      if (now && told !== act.at && ((act.s === 0 && now.burst) || (act.s > 0 && t - act.at >= UP_AT))) {
        told = act.at;
        if (t - act.at < 1600) moment?.(act.s === 0 ? 'fall' : act.best ? 'best' : 'up');
      }
      const what = now ? `a${now.burst ? 'b' : Math.floor((t - act.at) / 50)}` : pose ? Math.floor(t / MOVES[pose].ms) : '';
      return `${what} ${turn(t)} ${bright(t)} ${level(t, canvas.height)}`;
    },
    draw(c, w, h, t) {
      back(c, w, h, turn(t), MOODS[bright(t) ? 'best' : mood], hold ? h - level(t, h) : h, RISING);
      if (!pose) return;
      // The strip of floor.
      c.fillStyle = INK.ink;
      c.fillRect(0, ground, w, 1);
      const strip = mood === 'work' ? INK.deep : mood === 'rest' ? INK.blue : INK.coral;
      c.fillStyle = strip;
      c.fillRect(0, ground + 1, w, 5);
      c.fillStyle = INK.ink;
      c.fillRect(0, ground + 6, w, 1);
      c.fillStyle = mood === 'work' ? INK.pink : INK.cream;
      for (let y = 1; y < 6; y++) for (let x = 0; x < w; x++) if (dot(x, y, 0.55 - y * 0.08, 2)) c.fillRect(x, ground + y, 1, 1);
      const now = acting(t);
      if (now?.burst) burst(c, cx, ground - 12);
      if (pose === 'hang') { c.fillStyle = INK.ink; c.fillRect(cx - 24, ground - 39, 52, 2); }
      if (pose === 'climb') holds(c, cx, ground);
      onGround(c, now ? [now.sprite, now.dx, now.dy] : stepOf(pose, t, still), cx, ground - 1);
      if (pose === 'sit' && !now && !still && Math.floor(t / 900) % 2) {      // a puff of breath
        c.fillStyle = INK.cream;
        c.fillRect(cx + 21, ground - 8, 3, 2);
        c.fillRect(cx + 25, ground - 11, 2, 2);
      }
    },
  };
}

function burst(c, cx, cy) {
  c.fillStyle = INK.cream;
  const points = 22;
  for (let y = -26; y < 14; y++) {
    for (let x = -34; x <= 34; x++) {
      const angle = Math.atan2(y * 1.25, x) / (2 * Math.PI) + 1;
      const spike = Math.abs(((angle * points) % 1) - 0.5) * 2;
      if (Math.hypot(x, y * 1.25) < 20 + spike * (9 + noise(Math.floor(angle * points), 2) * 6)) c.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

function holds(c, cx, ground) {
  for (const [x, y, w, color] of [[-22, 40, 7, INK.pink], [6, 38, 8, INK.yellow], [20, 24, 7, INK.blue], [-28, 14, 6, INK.yellow], [26, 8, 7, INK.pink]]) {
    c.fillStyle = INK.ink;
    c.fillRect(cx + x - 1, ground - y, w + 2, 5);
    c.fillRect(cx + x, ground - y - 1, w, 7);
    c.fillStyle = color;
    c.fillRect(cx + x, ground - y, w, 5);
  }
}

// ---------------------------------------------------------------- the find, and plain screens

export const REVEAL_AT = 500;
export function findView({ id, center, middle, scale, start }) {
  const { grid } = FINDS.find((f) => f.id === id);
  const still = calm();
  const cy = Math.round(middle / scale);
  const open = (t) => still || t - start >= REVEAL_AT;
  const turn = (t) => (still ? 8 : Math.floor(t / 160) % TURNS);
  const cx = Math.round(center / scale);
  const back = turning(cx, cy);
  let glow = null;                  // the light behind it, once it is uncovered
  return {
    scale,
    ms: still ? 0 : 80,
    key: (t) => `${turn(t)} ${open(t)}`,
    draw(c, w, h, t) {
      back(c, w, h, turn(t), [INK.blue, '#5F78FF']);
      glow ??= plate(w, h, (x, y) => (dot(x, y, 1.05 - (Math.hypot(x - cx, y - cy) - 22) * 0.06) ? INK.sky : null));
      if (open(t)) c.drawImage(glow, 0, 0);
      draw(c, grid, cx - grid[0].length / 2, cy - grid.length / 2 + 1, open(t) ? '' : INK.deep);
    },
  };
}

// ---------------------------------------------------------------- me, at 80

// He stands on a strip of floor in front of the moon. size: how many screen points one of his pixels takes.
// floor and middle are where he stands, in screen points. head: how far his head is from the middle, in his pixels.
export const HIM = { wide: ELDER[0].length, tall: ELDER.length + 5, head: 8 };
const NIGHT = [INK.deep, '#323295'];
export function himView({ size, floor, middle }) {
  const twice = size % 2 ? 1 : 2;             // he is drawn in bigger pixels than the paper behind him
  const scale = size / twice;
  const still = calm();
  const ground = Math.floor(floor / scale) - 7;
  const cx = Math.round(middle / scale);
  const [mx, my, mr] = [cx + 4, ground - Math.round(27 * twice), Math.round(33 * twice)];
  const back = turning(mx, my);
  const turn = (t) => (still ? 8 : Math.floor(t / 400) % TURNS);
  const blinks = (t) => !still && t % 4700 < 170;
  const breath = (t) => (still ? 0 : Math.floor(t / 1100) % 2);
  let moon = null;
  return {
    scale,
    ms: still ? 0 : 80,
    key: (t) => `${turn(t)} ${breath(t)} ${blinks(t)}`,
    draw(c, w, h, t) {
      back(c, w, h, turn(t), NIGHT);
      moon ??= plate(w, h, (x, y) => {
        if (y > ground) return null;
        const d = Math.hypot(x - mx, y - my) / mr;
        if (d > 1) return dot(x, y, 0.62 - (d - 1) * 1.7, 2) ? INK.cream : null;
        const shade = Math.hypot(x - mx - mr * 0.34, y - my + mr * 0.3) / mr;          // the light comes from the upper right
        const hole = MOON.some(([a, b, r]) => Math.hypot((x - mx) / mr - a, (y - my) / mr - b) < r);
        return dot(x, y, hole ? 0.62 : (shade - 0.8) * 0.9, 2) ? INK.gold : INK.cream;
      });
      c.drawImage(moon, 0, 0);
      c.fillStyle = INK.ink;
      c.fillRect(0, ground, w, 7);
      c.fillStyle = INK.pink;
      c.fillRect(0, ground + 1, w, 5);
      c.fillStyle = INK.light;
      for (let y = 1; y < 6; y++) for (let x = 0; x < w; x++) if (dot(x, y, 0.6 - y * 0.09, 2)) c.fillRect(x, ground + y, 1, 1);
      const him = picture(breath(t) ? ELDER2 : blinks(t) ? ELDER_BLINK : ELDER);
      c.imageSmoothingEnabled = false;
      c.drawImage(him, cx - Math.round((HIM.wide * twice) / 2), ground + 3 - ELDER.length * twice, HIM.wide * twice, ELDER.length * twice);
    },
  };
}
const MOON = [[-0.5, -0.62, 0.13], [0.18, -0.76, 0.08], [-0.2, -0.4, 0.07], [0.62, -0.48, 0.15], [-0.78, -0.12, 0.09], [0.86, 0.1, 0.07]];

// Him alone, small, next to a line.
export function smallHim(size = 2) {
  const c = document.createElement('canvas');
  Object.assign(c, { width: HIM.wide, height: ELDER.length, className: 'him' });
  c.style.width = `${HIM.wide * size}px`;
  c.style.height = `${ELDER.length * size}px`;
  c.setAttribute('aria-hidden', 'true');
  draw(c.getContext('2d'), ELDER, 0, 0);
  return c;
}

// More, messages, install: pink paper with dots growing in from two corners. The letter gets the night.
export function plainView(night = false) {
  const [one, two] = night ? ['#323295', INK.deep] : [INK.pink, INK.light];
  return {
    scale: 3,
    key: () => '',
    draw(c, w, h) {
      print(c, w, h, (x, y) => (dot(x, y, 0.62 - Math.min(x + y, w - x + h - y) / w * 0.75) ? one : two));
    },
  };
}

// Footprints along the bottom edge, one for every try.
export function footprints(n, width) {
  const scale = 2;
  const w = Math.floor(width / scale);
  const h = 9;
  const c = document.createElement('canvas');
  Object.assign(c, { width: w, height: h, className: 'prints' });
  c.style.width = `${w * scale}px`;
  c.style.height = `${h * scale}px`;
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  g.fillStyle = INK.ink;
  const gap = Math.max(2, Math.min(7, Math.floor((w - 6) / Math.max(1, n))));
  for (let i = 0; i < n; i++) {
    const x = i * gap;
    const y = i % 2 ? 4 : 0;
    g.fillRect(x, y + 1, 4, 3);
    g.fillRect(x + 1, y, 1, 1);
    g.fillRect(x + 3, y, 1, 1);
    g.fillRect(x + 4, y + 2, 1, 1);
  }
  return c;
}
