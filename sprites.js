// sprites.js: the turtle, all its poses, me at 80, and the code that draws a grid.
// Every letter in a grid is one pixel. "." is see-through.

export const COLORS = {
  W: '#FFFFFF', K: '#1F1A33', G: '#5DB277', D: '#3F8F58', E: '#2F6F45', L: '#9ED87E',
  P: '#FF9DB8', R: '#FF4FA3', Y: '#FFD93B', O: '#FF8A3D', C: '#FF6B5E', B: '#8FD0F5',
  N: '#3D5AFE', M: '#8A5A3B', T: '#D9A066', S: '#C9C3D6', A: '#8D86A8', I: '#FFF6E0',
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

export const LEAN = grid(`
.....................................WWWWWWWW...
..................WWWWWWWWW.........WWKKKKKKWW..
................WWWKKKKKKKWWW......WWKLLLLLLKWW.
...............WWKKGGGGGGGKKWW....WWKLLLLLLLLKWW
..............WWKGGGGGGGGGGGKWW...WKLLLLLLLLLLKW
.............WWKGGGGGGGGGGGGGKWW..WKLLLLLLLLLLKW
............WWKGGGGGGGGGGGGGGGKWW.WKLLKKLLKKLLKW
...........WWKDDDDEEEEEEEEEDDDDKWWWKLLLLLLLLLLKW
..........WWKDDDDEGGGGGGGGGEDDDDKWWKLLPLKKLPLLKW
..........WKDDDDDEGGGGGGGGGEDDDDDKWKLLLLKKLLLLKW
.........WWKDDDDEDGGGGGGGGGDEDDDDKWWKLLLLLLLLKWW
.........WKDDDDDEDGGGGGGGGGDEDDDDDKKKKLLLLLLKWW.
.........WKEEEEEDDGGGGGGGGGDDEEEEELLLLKKKKKKWW..
........WWKDDDDDEDGGGGGGGGGDEDDDDDLLLLKWWWWWW...
........WKDDDDDDDEGGGGGGGGGEDDDDDDDLLLKW........
........WKDDDDDDDEGGGGGGGGGEDDDDDDDLLLKW........
........WKDDDDDDDDEGGGGGGGEDDDDDDDDLLLKW........
.......WWKEEEEEEEEEEEEEEEEEEEEEEEEELLLKW........
.....WWWKKEEEEEEEEEEEEEEEEEEEEEEEEELLLKW........
.WWWWWKKLLLLLLLKKKKKKKKKKKKKLLLLKLLLLLKW........
WWKKKKLLLLLLLLLKWWWWWWWWWWWKLLLLKLLLLLKW........
WKLLLLLLLLLLLLKWW.........WKLLLLKLLLLLKW........
WKLLLLLLLLLLKKWW..........WKLLLLKLLLLLKW........
WKLLLLLLLLKKWWW...........WKLLLLKLLLLLKW........
WKLLLLLLKKWWW.............WKLLLLKLLLLLKW........
WKLLLLLKWWW...............WKLLLLKLLLLLKW........
WKLLLLLKW.................WKLLLLKLLLLLKW........
WKLLLLLKW.................WKLLLLKLLLLLKW........
WKLLLLLKW.................WWKKKKKLLLLLKW........
WWKKKKKWW..................WWWWWWKKKKKWW........
.WWWWWWW........................WWWWWWW.........
`);

export const TUCK = grid(`
............WWWWWWWWW..........WWWWWWWW...
..........WWWKKKKKKKWWW.......WWKKKKKKWW..
.........WWKKGGGGGGGKKWW.....WWKLLLLLLKWW.
........WWKGGGGGGGGGGGKWW...WWKLLLLLLLLKWW
.......WWKGGGGGGGGGGGGGKWW..WKLLLLLLLLLLKW
......WWKGGGGGGGGGGGGGGGKWW.WKLLLLLLLLLLKW
.....WWKDDDDEEEEEEEEEDDDDKWWWKLLKKLLKKLLKW
....WWKDDDDEGGGGGGGGGEDDDDKWWKLLLLLLLLLLKW
....WKDDDDDEGGGGGGGGGEDDDDDKWKLLPLKKLPLLKW
...WWKDDDDEDGGGGGGGGGDEDDDDKWKLLLLKKLLLLKW
...WKDDDDDEDGGGGGGGGGDEDDDDDKWKLLLLLLLLKWW
...WKEEEEEDDGGGGGGGGGDDEEEEEKWWKLLLLLLKWW.
..WWKDDDDDEDGGGGGGGGGDEDDDDDKWWWKKKKKKWW..
.WWKDDDDDDDEGGGGGGGGGEDDDDDDDKKKWWWWWWW...
WWKKDDDDDDDEGGGGGGGGGEDDDDDDDLLLKW........
WKLLDDDDDDDDEGGGGGGGEDDDDDDDDLLLKW........
WKLLEEEEEEEEEEEEEEEEEEEEEEEEELLLKW........
WKLLEEEEEEEEEEEEEEEEEEEEEEEEELLLKW........
WKLLLLLLLLLKKKKKKKKKKLLLLLKLLLLLKW........
WKLLLLLLLLLKWWWWWWWWKLLLLLKLLLLLKW........
WWKKKKKKKKKWW......WKLLLLLKLLLLLKW........
.WWWWWWWWWWW.......WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WKLLLLLKLLLLLKW........
...................WWKKKKKWKKKKKWW........
....................WWWWWWWWWWWWW.........
`);

export const SPLAT = grid(`
.....WWWWWWW......WWWWWWW..................
....WWKKKKKWW....WWKKKKKWW.................
....WKLLLLLKW....WKLLLLLKW.........WWW.....
....WKLLLLLKW....WKLLLLLKW........WWKWW....
....WKLLLLLKW....WKLLLLLKW.......WWKYKWW...
....WKLLLLLKW....WKLLLLLKW.....WWWKYYYKW...
....WKLLLLLKW....WKLLLLLKW....WWKWWKYKWW...
....WKLLLLLKW....WKLLLLLKW...WWKYKWWKWWWW..
....WKLLLLLKW....WKLLLLLKW...WKYYYKWWWWKWW.
....WKLLLLLKW....WKLLLLLKW...WWKYKWWWWKYKWW
.WWWWKLLLLLKWWWWWWKLLLLLKWWW..WWKWW.WKYYYKW
WWKKKKLLLLLKKKKKKKKLLLLLKKKWW..WWW..WWKYKWW
WKEEEELLLLLEEEEEEEELLLLLEEEKW........WWKWW.
WKEEEEEEEEEEEEEEEEEEEEEEEEEKW.........WWW..
WKDDDDDDDDEGGGGGGGEDDDDDDDDKWWWWWWWWW......
WKDDDDDDDEGGGGGGGGGEDDDDDDDKWWKKKKKKWW.....
WKDDDDDDDEGGGGGGGGGEDDDDDDDKWKLLLLLLKWW....
WWKDDDDDEDGGGGGGGGGDEDDDDDKWKLLLLLLLLKWW...
.WKEEEEEDDGGGGGGGGGDDEEEEEKKLLLLLLLLLLKW...
.WKDDDDDEDGGGGGGGGGDEDDDDDKKLLLLLLLLLLKW...
.WWKDDDDEDGGGGGGGGGDEDDDDKWKLKLKLLKLKLKW...
..WKDDDDDEGGGGGGGGGEDDDDDKWKLLKLLLLKLLKW...
..WWKDDDDEGGGGGGGGGEDDDDKWWKLKLKLLKLKLKW...
...WWKDDDDEEEEEEEEEDDDDKWWWKLLLLKKLLLLKW...
....WWKGGGGGGGGGGGGGGGKWW.WWKLLLLLLLLKWW...
.....WWKGGGGGGGGGGGGGKWW...WWKLLLLLLKWW....
......WWKGGGGGGGGGGGKWW.....WWKKKKKKWW.....
.......WWKKGGGGGGGKKWW.......WWWWWWWW......
........WWWKKKKKKKWWW......................
..........WWWWWWWWW........................
`);

export const CHEER = grid(`
.........................WWWWWW............
........................WWKKKKWW...........
........................WKLLLLKW...........
........................WKLLLLKW...........
........................WKLLLLKWWWWWWWWW...
........................WKLLLLKWWKKKKKKWW..
........................WKLLLLKWKLLLLLLKWW.
........................WKLLLLKKLLLLLLLLKWW
........................WKLLLLKLLLLLLLLLLKW
........................WKLLLLKLLLLLLLLLLKW
.............WWWWWWWWW..WKLLLLKLLLLLLLLLLKW
...........WWWKKKKKKKWWWWKLLLLKLLLKLLKLLLKW
..........WWKKGGGGGGGKKWWKLLLLKLLPLKKLPLLKW
.........WWKGGGGGGGGGGGKWKLLLLKLLLLLLLLLLKW
.WWWWWWWWWKGGGGGGGGGGGGGKKLLLLKKLLLLLLLLKWW
WWKKKKKWWKGGGGGGGGGGGGGGGKKKKKWWKLLLLLLKWW.
WKLLLLLKKDDDDEEEEEEEEEDDDDKWWWWWWKKKKKKWW..
WKLLLLLKDDDDEGGGGGGGGGEDDDDKWW..WWWWWWWW...
WKLLLLLDDDDDEGGGGGGGGGEDDDDDKW.............
WKLLLLLDDDDEDGGGGGGGGGDEDDDDKWW............
WWKKKKDDDDDEDGGGGGGGGGDEDDDDDKW............
.WWWWKEEEEEDDGGGGGGGGGDDEEEEEKW............
...WWKDDDDDEDGGGGGGGGGDEDDDDDKWW...........
...WKDDDDDDDEGGGGGGGGGEDDDDDDDKW...........
...WKDDDDDDDEGGGGGGGGGEDDDDDDDKW...........
...WKDDDDDDDDEGGGGGGGEDDDDDDDDKW...........
...WKEEEELLLLLEEEEEEEELLLLLEEEKW...........
...WKEEEELLLLLEEEEEEEELLLLLEEEKW...........
...WWKKKKLLLLLKKKKKKKKLLLLLKKKWW...........
....WWWWKLLLLLKWWWWWWKLLLLLKWWW............
.......WKLLLLLKW....WKLLLLLKW..............
.......WKLLLLLKW....WKLLLLLKW..............
.......WKLLLLLKW....WKLLLLLKW..............
.......WKLLLLLKW....WKLLLLLKW..............
.......WWKKKKKWW....WWKKKKKWW..............
........WWWWWWW......WWWWWWW...............
`);

// Me, at 80. He stands there, breathes and sometimes blinks. He never does tricks.
export const ELDER = grid(`
...............WWRWW.................................
...........WWWWWRYRW.................................
.........WWWKLKKKRKWWW...............................
........WWKKLLLGGGGKKWW..............................
.......WWKGGGGGGGGGGGKWW.............................
......WWKGGGGGGGGGGGGGKWW.....WWWWWWWWW..............
.....WWKGGGGGGGGGGGGGGGKWW..WWWKKKKKKKWWW............
....WWKDDDDEEEEEEEEEDDDDKWWWWKKLLLLLLLKKWW...........
...WWKDDDDEGGGGGGGGGEDDDDKWWKLLLLLLLLLLLKW...........
...WKDDDDDEGGGGGGGGGLLDDDDKWIIIILLLLLIIIIWW.WWWWWW...
..WWKDDDLLDGGGGGGGGGDLDDDDKIIIIIILLLIIIIIIWWWKKKKWW..
..WKDDDDLEDGGGGGGGGGDEDDDDWKLLYYYLLLYYYLLKWWKMMMMKWW.
..WKEEEEEDDGGGGGGGGGDDEEEEDKLYLLLYYYLLLYLKWKMMKKMMKW.
.WWKDDDDDEDGGGGGGGGGDEDDDDDKLYKKKYLYKKKYLKWKMKWKMMKW.
.WKDDDDDDDEGGGGGGGGGEDDDDDDKLLYYYLLLYYYLLKWWKWWKMMKW.
.WKDDDDDDDEGGGGGGGGGEDDDDDDKPPLLLLLLLLLPPKWWWWWKMMKW.
.WKDDDDDDDDEGGGGGGGEDDDDDDDKIIIIKIIIKIIIIKW...WKMMKW.
.WKEEEEEEEEEEEEEEEEEEEEEEEEKIIIIIKKKIIIIIKW...WKMMKW.
.WKEEEEEEEEEEEEEEEEEEEEEEEEKIIIIIIIIIIIIIKW...WKMMKW.
.WWKKKKKKLLLKKKKKKKKLLLLLLLLKIISIIIIISIIKWW...WKMMKW.
..WWWWWKLLLLLKWWWWKLLLLLKKKKKIIISIIISIIIKW....WKMMKW.
......WKLLLLLKW..WKLLLLLKWWWWKIIISISIIIKWW....WKMMKW.
......WKLLLLLKW..WKLLLLLKW..WKIIIISIIIIKW.....WKMMKW.
......WKLLLLLKW..WKLLLLLKW..WWKIIISIIIKWW.....WKMMKW.
......WKLLLLLKW..WKLLLLLKW...WWKIIIIIKWW......WKMMKW.
......WWKLLLKWW..WWKLLLKWW....WWKIIIKWW.......WKMMKW.
.......WWKKKWW....WWKKKWW......WWKKKWW........WKMMKW.
........WWWWW......WWWWW........WWWWW.........WKKKKW.
..............................................WWWWWW.
`);

// ---------------------------------------------------------------- made from the grids above

const EMPTY = (g) => '.'.repeat(g[0].length);
const swap = (g, row, from, to) => g.map((r, y) => (y === row ? r.replace(from, to) : r));

// The body 1 pixel lower: one row less of leg, the feet stay where they are.
const sink = (g, leg) => [EMPTY(g), ...g.filter((_, y) => y !== leg)];
export const LEAN2 = sink(LEAN, 26);
export const TUCK2 = sink(TUCK, 27);

// A blink, and lying down: the standing turtle without its legs.
export const BLINK = swap(STAND, 14, 'LLKLLKLL', 'LKKLKKLL');
const down = (g) => [
  ...g.slice(0, 18),
  'WWKKKKKKKKKKKKKKKKKKKKKKKKKLLLLLKKWW.',
  '.WWWWWWWWWWWWWWWWWWWWWWWWWWKKKKKWWW..',
  '..........................WWWWWWW....',
];
export const LIE = down(BLINK);
export const LIE2 = sink(LIE, 13);
export const SIT = down(STAND);          // catching its breath: up, then 1 pixel down
export const SIT2 = sink(SIT, 13);

// One foot or one hand is up, then the other.
const lift = (g, from, to, by) => g.map((row, y) => {
  if (y < g.length - 5) return row;
  const above = g[y + by] ?? EMPTY(g);
  return row.slice(0, from) + above.slice(from, to) + row.slice(to);
});
export const WALK_LEFT = lift(HANDSTAND, 0, 8, 2);
export const WALK_RIGHT = lift(HANDSTAND, 15, 23, 2);
export const STEP_BACK = lift(STAND, 5, 14, 2);
export const STEP_FRONT = lift(STAND, 16, 25, 2);

// A handstand push-up: everything comes down between the hands, and the hands stay.
const press = (by) => Array.from({ length: 51 }, (_, y) => {
  const body = HANDSTAND[y - by] ?? EMPTY(HANDSTAND);
  if (y < 36) return body;
  const hands = HANDSTAND[y] ?? EMPTY(HANDSTAND);
  const middle = (y - by < 46 ? body : hands).slice(7, 16);
  return hands.slice(0, 7) + middle + hands.slice(16);
});
export const PRESS = [press(0), press(2), press(5), press(2)];

// Me at 80, breathing out: head and beard 1 pixel lower. HEAD is where his head begins in each row, up to his stick.
const HEAD = { 5: 30, 6: 28, 19: 28, 20: 28, 21: 28 };
const isHead = (x, y) => y >= 5 && x >= (HEAD[y] ?? (y > 21 ? 28 : 27)) && x <= 42;
export const ELDER2 = ELDER.map((row, y) => [...row].map((c, x) => {
  const above = isHead(x, y - 1) ? ELDER[y - 1][x] : '.';
  return above !== '.' ? above : isHead(x, y) ? '.' : c;
}).join(''));
export const ELDER_BLINK = swap(ELDER, 13, 'YKKKYLYKKKY', 'YDDDYLYDDDY');

// ---------------------------------------------------------------- drawing

// Every grid is painted once and kept, in its own colors or as a shape in one color, with or without its own edge.
const painted = new Map();
export function picture(sprite, flat = '', edge = flat) {
  if (!painted.has(sprite)) painted.set(sprite, {});
  const mine = painted.get(sprite);
  const name = `${flat} ${edge}`;
  if (mine[name]) return mine[name];
  const outside = (x, y) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => (sprite[y + b]?.[x + a] ?? '.') === '.'));
  const canvas = document.createElement('canvas');
  canvas.width = sprite[0].length;
  canvas.height = sprite.length;
  const ctx = canvas.getContext('2d');
  sprite.forEach((row, y) => [...row].forEach((c, x) => {
    if (!COLORS[c]) return;
    ctx.fillStyle = !flat ? COLORS[c] : c === 'W' && outside(x, y) ? edge : flat;
    ctx.fillRect(x, y, 1, 1);
  }));
  mine[name] = canvas;
  return canvas;
}

export const draw = (ctx, sprite, x, y, flat, edge) => ctx.drawImage(picture(sprite, flat, edge), Math.round(x), Math.round(y));

// ---------------------------------------------------------------- what the turtle does

// Steps of [sprite, sideways shift, shift down], and how long one step takes.
export const MOVES = {
  stand: { ms: 450, steps: [[STAND], [STAND], [STAND], [STAND], [STAND], [STAND], [STAND], [BLINK]] },
  lean: { ms: 700, steps: [[LEAN], [LEAN2]] },
  tuck: { ms: 700, steps: [[TUCK], [TUCK2]] },
  handstand: { ms: 700, steps: [[HANDSTAND], [HANDSTAND], [HANDSTAND], [HANDSTAND, 1]] },
  kick: { ms: 450, steps: [[STAND], [STAND], [KICK], [HANDSTAND], [HANDSTAND], [KICK]], still: KICK },
  press: { ms: 450, steps: PRESS.map((p) => [p, 0, 1]) },
  lie: { ms: 900, steps: [[SIT], [SIT2]] },
  sit: { ms: 900, steps: [[SIT], [SIT2]] },
  sun: { ms: 1200, steps: [[LIE], [LIE2]] },
  cheer: { ms: 350, steps: [[CHEER], [CHEER, 0, -2]] },
  hang: { ms: 900, steps: [[CHEER, 0, -4], [CHEER, 1, -4]] },
  climb: { ms: 700, steps: [[CHEER, 0, -4], [CHEER, 0, -6]] },
  // On Home, by the best kick-up hold.
  wobble: { ms: 420, still: KICK, steps: [[STAND], [STAND], [STAND], [KICK], [HANDSTAND], [KICK, 1], [HANDSTAND], [KICK, -1], [KICK], [STAND]] },
  hold: { ms: 420, steps: [[HANDSTAND], [HANDSTAND], [HANDSTAND], [HANDSTAND, 1]] },
  walk: { ms: 420, still: HANDSTAND, steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => [n % 2 ? WALK_LEFT : WALK_RIGHT, n * 3 - 12]) },
};

// The pose for each exercise. Everything else is done standing.
const POSES = {
  lean: ['palm-rocks', 'wrist-push-ups', 'scapula-push-ups', 'pike-shrugs', 'planche-lean', 'pseudo-planche-push-ups'],
  tuck: ['tuck-planche', 'tuck-l-sit'],
  handstand: ['easy-wall-hold', 'wall-hold', 'heel-pulls'],
  kick: ['kick-ups', 'cartwheel-bails'],
  press: ['wall-hspu'],
  lie: ['hollow-hold', 'back-extension'],
  hang: ['dead-hang'],
  climb: ['traverse', 'quiet-drills', 'smooth-v2s', 'v3-projects', 'v4-attempt', 'easy-dynos', 'one-v3'],
};
export const poseFor = (ex) => Object.keys(POSES).find((pose) => POSES[pose].includes(ex)) ?? 'stand';

// How many pixels a pose needs above and below the floor line.
export const tallOf = (move, act) => (act ? (act.ex === 'tuck-planche' ? 44 : HANDSTAND.length)
  : Math.max(...MOVES[move].steps.map(([sprite, , dy = 0]) => sprite.length - Math.min(0, dy))));

// One step of a move at a time in ms. Standing still when the phone asks for less motion.
export function stepOf(move, t, calm) {
  const { ms, steps, still } = MOVES[move];
  if (calm) return [still ?? steps[0][0], 0, 0];
  const [sprite, dx = 0, dy = 0] = steps[Math.floor(t / ms) % steps.length];
  return [sprite, dx, dy];
}

// The turtle acts out the last try. t is the time since the try was logged.
// Gives back null when it is over, and the turtle sits down.
export const FALL_AT = 950;
export const UP_AT = 800;
export function actOut({ ex, s }, t, calm) {
  const tuck = ex === 'tuck-planche';
  const up = tuck ? TUCK : HANDSTAND;
  if (s === 0) {
    if (calm) return t < 5000 ? { sprite: SPLAT, burst: true } : null;
    if (t < 450) return { sprite: STAND };
    if (t < 750) return { sprite: tuck ? TUCK : KICK };
    if (t < FALL_AT) return { sprite: tuck ? TUCK2 : KICK, dx: 2 };
    if (t < 4600) return { sprite: SPLAT, burst: true };
    return t < 5200 ? { sprite: STAND } : null;
  }
  const end = UP_AT + Math.min(s, 8) * 1000;
  if (calm) return t < end ? { sprite: up } : null;
  if (t < 450) return { sprite: STAND };
  if (t < UP_AT) return { sprite: tuck ? TUCK2 : KICK };
  if (t < end) return { sprite: up, dx: [0, 1, 0, -1][Math.floor((t - UP_AT) / 250) % 4] };
  return t < end + 500 ? { sprite: tuck ? STAND : KICK } : null;
}

// On Home, now and then: up, over, and back on its feet. t is the time since it began.
export const TUMBLE_MS = 4200;
export function tumble(t, upright) {
  if (t < 400) return [KICK, 0];
  if (t < 700) return [upright ? HANDSTAND : KICK, 1];
  if (t < 900) return [KICK, 2];
  if (t < 3300) return [SPLAT, 0];
  return [t < 3600 ? BLINK : STAND, 0];
}
