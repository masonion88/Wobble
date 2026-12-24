// sprites.js: the turtle, the scene, and the code that draws them.
// Every letter in a grid is one pixel. "." is see-through.

const COLORS = {
  W: '#FFFFFF', K: '#1F1A33', G: '#5DB277', D: '#3F8F58',
  E: '#2F6F45', L: '#9ED87E', P: '#FF9DB8',
};

const grid = (text) => text.trim().split('\n');

export const STAND = grid(`
..........WWWWWWWWW..................
........WWWKKKKKKKWWW................
.......WWKKGGGGGGGKKWW...............
......WWKGGGGGGGGGGGKWW..............
.....WWKGGGGGGGGGGGGGKWW.............
....WWKGGGGGGGGGGGGGGGKWW............
...WWKDDDDEEEEEEEEEDDDDKWW...........
..WWKDDDDEGGGGGGGGGEDDDDKWWWWWWWW....
..WKDDDDDEGGGGGGGGGEDDDDDKWKKKKKWW...
.WWKDDDDEDGGGGGGGGGDEDDDDKKLLLLLKWW..
.WKDDDDDEDGGGGGGGGGDEDDDDDLLLLLLLKWW.
.WKEEEEEDDGGGGGGGGGDDEEEEELLLLLLLLKWW
WWKDDDDDEDGGGGGGGGGDEDDDDDLLLLLLLLLKW
WKDDDDDDDEGGGGGGGGGEDDDDDDDLLLLLLLLKW
WKDDDDDDDEGGGGGGGGGEDDDDDDDLLKLLKLLKW
WKDDDDDDDDEGGGGGGGEDDDDDDDDLPLKKLPLKW
WKEEEEEEEEEEEEEEEEEEEEEEEEELLLLLLLLKW
WKEEEEEEEEEEEEEEEEEEEEEEEEELLLLLLLKWW
WWKKKKKKLLLKKKKKKKKLLLLLLLLLLLLLLKWW.
.WWWWWKLLLLLKWWWWKLLLLLKKKKLLLLLKWW..
.....WKLLLLLKW..WKLLLLLKWWWKKKKKWW...
.....WKLLLLLKW..WKLLLLLKW.WWWWWWW....
.....WKLLLLLKW..WKLLLLLKW............
.....WKLLLLLKW..WKLLLLLKW............
.....WWKLLLKWW..WWKLLLKWW............
......WWKKKWW....WWKKKWW.............
.......WWWWW......WWWWW..............
`);

export const KICK = grid(`
.............WWWWW.....
............WWKKKWW....
...........WWKLLLKWW...
...........WKLLLLLKW...
...........WKLLLLLKW...
...WWWWW...WKLLLLLKW...
..WWKKKWW..WKLLLLLKW...
.WWKLLLKWW.WKLLLLLKW...
.WKLLLLLKW.WKLLLLLKW...
.WKLLLLLKWWWKLLLLLKW...
.WKLEEDDDKKKKLLLLLKW...
.WKLEEDDDDEDKLLLLLKW...
.WKLEEDDDDEDDDLLLLKW...
.WKLEEDDDDEDDDDKKKWW...
.WKLEEDDDDEDDDDDKWW....
.WWKEEDDDDEDDDDDGKWW...
..WKEEDDDEDEEDDDGGKWW..
..WKEEDEEDDDDEEDGGGKW..
..WKEEEGGGGGGGGEGGGKWW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEEGGGGGGGGEGGGKWW.
..WKEEDEEDDDDEEDGGGKW..
..WKEEDDDEDEEDDDGGKWW..
.WWKEEDDDDEDDDDDGKWWWW.
WWKKEEDDDDEDDDDDKKKKKWW
WKLLEEDDDDEDDDDKKLLLLKW
WKLLEEDDDDEDDDKWKLLLLKW
WKLLEEDDDDEDKKKWKLLLLKW
WKLLEEDDDLLLLLLKKLLLLKW
WKLLLLKKLLLLLLLLKLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKLLPLKKLPLLLLLLKW
WKLLLLKLLLKLLKLLLLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKKLLLLLLLLKLLLLKW
WKLLLLKWKLLLLLLKKLLLLKW
WKLLLLKWWKKKKKKWKLLLLKW
WKLLLLKWWWWWWWWWKLLLLKW
WKLLLLKW.......WKLLLLKW
WWKLLKWW.......WWKLLKWW
.WWKKWW.........WWKKWW.
..WWWW...........WWWW..
`);

export const HANDSTAND = grid(`
.......WWWWW..WWWWW....
......WWKKKWWWWKKKWW...
.....WWKLLLKWWKLLLKWW..
.....WKLLLLLKKLLLLLKW..
.....WKLLLLLKKLLLLLKW..
.....WKLLLLLKKLLLLLKW..
.....WKLLLLLKKLLLLLKW..
.....WKLLLLLKKLLLLLKW..
...WWWKLLLLLKKLLLLLKW..
..WWKKKLLLLLKKLLLLLKW..
..WKEEDDDLLLKKLLLLLKW..
..WKEEDDDDEDKKLLLLLKW..
..WKEEDDDDEDDDLLLLLKW..
..WKEEDDDDEDDDDKKKKWW..
..WKEEDDDDEDDDDDKWWW...
..WKEEDDDDEDDDDDGKWW...
..WKEEDDDEDEEDDDGGKWW..
..WKEEDEEDDDDEEDGGGKW..
..WKEEEGGGGGGGGEGGGKWW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEGGGGGGGGGEGGGGKW.
..WKEEEGGGGGGGGEGGGKWW.
..WKEEDEEDDDDEEDGGGKW..
..WKEEDDDEDEEDDDGGKWW..
.WWKEEDDDDEDDDDDGKWWWW.
WWKKEEDDDDEDDDDDKKKKKWW
WKLLEEDDDDEDDDDKKLLLLKW
WKLLEEDDDDEDDDKWKLLLLKW
WKLLEEDDDDEDKKKWKLLLLKW
WKLLEEDDDLLLLLLKKLLLLKW
WKLLLLKKLLLLLLLLKLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKLLPLKKLPLLLLLLKW
WKLLLLKLLLKLLKLLLLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKLLLLLLLLLLLLLLKW
WKLLLLKKLLLLLLLLKLLLLKW
WKLLLLKWKLLLLLLKKLLLLKW
WKLLLLKWWKKKKKKWKLLLLKW
WKLLLLKWWWWWWWWWKLLLLKW
WKLLLLKW.......WKLLLLKW
WWKLLKWW.......WWKLLKWW
.WWKKWW.........WWKKWW.
..WWWW...........WWWW..
`);

// ---------------------------------------------------------------- made from the grids above

// Lying in the sun: the standing turtle without its legs, eyes closed.
export const LIE = [
  ...STAND.slice(0, 14),
  STAND[14].replace('LLKLLKLL', 'LKKLKKLL'),
  ...STAND.slice(15, 18),
  'WWKKKKKKKKKKKKKKKKKKKKKKKKKLLLLLKKWW.',
  '.WWWWWWWWWWWWWWWWWWWWWWWWWWKKKKKWWW..',
  '..........................WWWWWWW....',
];

// Walking on hands: one hand is up, then the other.
const lift = (g, from, to, by) => g.map((row, y) => {
  if (y < g.length - 5) return row;
  const above = g[y + by] ?? '.'.repeat(row.length);
  return row.slice(0, from) + above.slice(from, to) + row.slice(to);
});
export const WALK_LEFT = lift(HANDSTAND, 0, 8, 2);
export const WALK_RIGHT = lift(HANDSTAND, 15, 23, 2);

// ---------------------------------------------------------------- drawing

export function draw(ctx, sprite, x, y, flip = false) {
  sprite.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const color = COLORS[row[c]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + (flip ? row.length - 1 - c : c), y + r, 1, 1);
    }
  });
}

// Pictures are painted one pixel per pixel and scaled up by a whole number.
function canvasOf(width, height, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width * scale}px`;
  canvas.style.height = `${height * scale}px`;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

// The poses, as steps of [sprite, sideways shift].
const LOOPS = {
  sun: [[LIE, 0]],
  stand: [[STAND, 0]],
  wobble: [
    [STAND, 0], [STAND, 0], [STAND, 0], [KICK, 0], [HANDSTAND, 0], [KICK, 1],
    [HANDSTAND, 0], [KICK, -1], [KICK, 0], [STAND, 0],
  ],
  hold: [[HANDSTAND, 0], [HANDSTAND, 0], [HANDSTAND, 0], [HANDSTAND, 1]],
  walk: [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n % 2 ? WALK_LEFT : WALK_RIGHT, n * 3 - 12]),
    ...[8, 7, 6, 5, 4, 3, 2, 1].map((n) => [n % 2 ? WALK_LEFT : WALK_RIGHT, n * 3 - 12]),
  ],
  // Right after a try. At 0 seconds it only gets one leg up.
  tryStand: [[STAND, 0], [KICK, 0], [KICK, 0], [STAND, 0]],
  tryWobble: [[STAND, 0], [KICK, 0], [HANDSTAND, 0], [KICK, 0], [STAND, 0]],
};
const STILL = { wobble: KICK, walk: HANDSTAND, tryStand: STAND, tryWobble: STAND };
const STEP_MS = 420;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Runs paint(step) now and then every step. Stops when the canvas is gone.
function animate(canvas, loop, paint, once) {
  let n = 0;
  const go = () => paint(loop[Math.min(n, loop.length - 1)], n);
  go();
  if (calm() || loop.length === 1) return;
  const timer = setInterval(() => {
    if (!canvas.isConnected) return clearInterval(timer);
    n += 1;
    if (n >= loop.length) {
      if (once) return clearInterval(timer);
      n = 0;
    }
    go();
  }, STEP_MS);
}

// The small turtle on the rest screen after a kick-up.
export function tryTurtle(pose, scale) {
  const loop = pose === 'stand' ? LOOPS.tryStand : pose === 'wobble' ? LOOPS.tryWobble : LOOPS[pose];
  const canvas = canvasOf(49, 51, scale);
  const ctx = canvas.getContext('2d');
  const name = pose === 'stand' ? 'tryStand' : pose === 'wobble' ? 'tryWobble' : pose;
  animate(canvas, loop, ([sprite, dx]) => {
    ctx.clearRect(0, 0, 49, 51);
    const s = calm() ? STILL[name] ?? sprite : sprite;
    draw(ctx, s, Math.floor((49 - s[0].length) / 2) + (calm() ? 0 : Math.max(-12, Math.min(12, dx))), 51 - s.length);
  }, pose === 'stand' || pose === 'wobble');
  return canvas;
}

// ---------------------------------------------------------------- the scene: Taiwan
// Pale sky, three layers of green mountains, mist between them, a path in front.

const SCENE = {
  sky: '#CBEAF8', cloud: '#FFFFFF', sun: '#FFD93B', mist: '#EAF7F5',
  far: ['#B4DCD2', '#9DCDC6'], mid: ['#7FC296', '#63AD85'], near: ['#55A36B', '#3F8F58'],
  tree: '#2F6F45', grass: '#6BBD7C', tuft: '#3F8F58', path: '#F2DDA8', edge: '#D3B57E', stone: '#C7A66C',
};

// Always the same "random" number for the same place, so the picture never changes.
const noise = (a, b = 0) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// Mountains as [where 0 to 1, height in pixels, how wide the slopes are].
function mountains(ctx, w, base, list, [light, dark], seed) {
  for (const [at, height, slope] of list) {
    const px = Math.round(at * w);
    let wide = 0;
    let spine = 0;
    for (let y = 0; y < height; y++) {
      wide += slope * (0.55 + noise(y, seed + px) * 0.9);
      spine += noise(y, seed) > 0.5 ? 1 : noise(y + 9, seed) > 0.6 ? -1 : 0;
      const left = px - Math.round(wide);
      const right = px + Math.round(wide * 1.05) + 1;
      const middle = Math.max(left, Math.min(right, px + spine));
      ctx.fillStyle = light;
      ctx.fillRect(left, base - height + y, middle - left, 1);
      ctx.fillStyle = dark;
      ctx.fillRect(middle, base - height + y, right - middle, 1);
    }
  }
}

function mist(ctx, w, y, rows, seed) {
  ctx.fillStyle = SCENE.mist;
  for (let r = 0; r < rows; r++) {
    const edge = Math.min(r, rows - 1 - r);        // ragged at the rim, solid inside
    for (let x = 0; x < w; x += 6) {
      const gone = [0.62, 0.3, 0][edge] ?? 0;
      if (noise(Math.floor(x / 6) + edge * 3, seed + r) < gone) continue;
      ctx.fillRect(x, y + r, 6, 1);
    }
  }
}

function trees(ctx, w, base, seed) {
  ctx.fillStyle = SCENE.tree;
  for (let x = 1; x < w; x += 5) {
    const tall = 3 + Math.floor(noise(x, seed) * 4);
    const cx = x + Math.floor(noise(x, seed + 1) * 3);
    for (let r = 0; r < tall; r++) {
      const half = Math.floor(r / 2);
      ctx.fillRect(cx - half, base - tall + r, half * 2 + 1, 1);
    }
  }
}

function cloud(ctx, x, y) {
  ctx.fillStyle = SCENE.cloud;
  ctx.fillRect(x + 4, y, 6, 1);
  ctx.fillRect(x + 2, y + 1, 11, 1);
  ctx.fillRect(x, y + 2, 17, 2);
}

function sun(ctx, x, y) {
  ctx.fillStyle = SCENE.sun;
  ctx.fillRect(x - 3, y - 5, 7, 11);
  ctx.fillRect(x - 5, y - 3, 11, 7);
  ctx.fillRect(x - 4, y - 4, 9, 9);
  for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8], [6, 6], [-6, 6], [6, -6], [-6, -6]]) {
    ctx.fillRect(x + dx, y + dy, 1, 1);
  }
}

function land(w, h, ground) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = SCENE.sky;
  ctx.fillRect(0, 0, w, h);
  const foot = ground - 5;                       // where the near hills meet the grass
  cloud(ctx, Math.round(w * 0.55), foot - 72);
  cloud(ctx, Math.round(w * 0.03), foot - 52);
  mountains(ctx, w, foot, [[0.2, 44, 0.75], [0.8, 48, 0.7], [0.5, 55, 0.72]], SCENE.far, 3);
  mist(ctx, w, foot - 33, 7, 11);
  mountains(ctx, w, foot, [[0.02, 33, 0.8], [0.66, 30, 0.9], [0.98, 36, 0.8], [0.34, 27, 1]], SCENE.mid, 7);
  mist(ctx, w, foot - 19, 7, 23);
  mountains(ctx, w, foot, [[0.84, 18, 1.5], [0.12, 20, 1.3], [0.5, 11, 2.6]], SCENE.near, 5);
  trees(ctx, w, foot + 1, 2);
  ctx.fillStyle = SCENE.grass;
  ctx.fillRect(0, foot, w, h - foot);
  ctx.fillStyle = SCENE.edge;
  ctx.fillRect(0, ground - 3, w, h);
  ctx.fillStyle = SCENE.path;
  ctx.fillRect(0, ground - 2, w, 8);
  ctx.fillStyle = SCENE.edge;
  ctx.fillRect(0, ground + 6, w, 1);
  ctx.fillStyle = SCENE.grass;
  ctx.fillRect(0, ground + 7, w, h);
  for (let x = 0; x < w; x += 7) {
    ctx.fillStyle = SCENE.stone;
    ctx.fillRect(x + Math.floor(noise(x, 4) * 6), ground - 1 + Math.floor(noise(x, 5) * 6), 2, 1);
    ctx.fillStyle = SCENE.tuft;
    const tx = x + Math.floor(noise(x, 6) * 6);
    ctx.fillRect(tx, ground + 9, 1, 2);
    ctx.fillRect(tx + 2, ground + 9, 1, 2);
    ctx.fillRect(tx + 1, ground + 10, 1, 1);
    if (noise(x, 8) > 0.5) ctx.fillRect(tx, foot + 1, 2, 1);
  }
  return canvas;
}

// The whole picture on Home. width and height are in screen points.
export function scene(width, height, pose) {
  const scale = Math.max(2, Math.min(4, Math.floor(height / 88)));
  const w = Math.ceil(width / scale);
  const h = Math.ceil(height / scale);
  const ground = h - 9;
  const back = land(w, h, ground);
  const canvas = canvasOf(w, h, scale);
  const ctx = canvas.getContext('2d');
  animate(canvas, LOOPS[pose], ([sprite, dx], n) => {
    ctx.drawImage(back, 0, 0);
    const s = calm() ? STILL[pose] ?? sprite : sprite;
    const step = calm() ? 0 : dx;
    if (pose === 'sun') sun(ctx, w - 16, ground - 68);
    const flip = pose === 'walk' && !calm() && n > 7;
    draw(ctx, s, Math.floor((w - s[0].length) / 2) + step, ground + 3 - s.length, flip);
  });
  return canvas;
}
