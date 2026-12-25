// app.js: the screens. The rules live in engine.js, the numbers in plan.js.

import * as E from './engine.js';
import { SETTINGS, WEEKS } from './plan.js';
import { KINDS } from './deck.js';
import { load, save, share, exportText } from './store.js';
import { FINDS } from './finds.js';
import { paper, homeView, stageView, walkView, findView, himView, smallHim, HIM, plainView, footprints, calm, REVEAL_AT } from './scene.js';
import { poseFor, tallOf, FALL_AT, UP_AT } from './sprites.js';
import * as F from './future.js';
import * as P from './post.js';
import { wallView, openWall, proof, poster, fileLater, fileNow } from './wall.js';

const wrong = E.planMistake();
if (wrong) throw new Error(`plan.js: ${wrong}`);     // index.html goes back to the version before

const app = document.getElementById('app');
let state = load();
let where = '';          // which screen is up
let waiting = false;     // reopened mid-session, "Carry on" not tapped yet
let useHere = false;     // "use here anyway"
let shownAt = 0;
let saving = true;
let mistake = '';         // what is wrong with the newest version, when this is the one before it

function keep() {
  if (where === 'session' && !waiting && state.active) state.active.savedAt = Date.now();
  tellHim();
  saving = save(state);
}

// Whatever changed, me at 80 hears about it: his messages, and the 1 on the icon. The mailbox gets them on the side.
let badge = null;
function tellHim() {
  const now = Date.now();
  F.replan(state, now);
  if (state.future.texts) P.bring(F.mail(state, now));
  const stays = F.badgeStays(state, now);
  if (stays !== badge && !stays) P.clearBadge();
  badge = stays;
}

// ================================================================ small helpers

function el(tag, props, ...kids) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name);
  if (classes.length) node.className = classes.join(' ');
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  return node;
}

// Every button goes through here: a tap may unlock the sound and the wake lock.
// A tap within a third of a second of a new screen was meant for the old one.
function button(look, label, act) {
  const node = el(`button${look ? `.${look}` : ''}`, { type: 'button' }, label);
  node.addEventListener('click', () => {
    if (performance.now() - shownAt < 350) return;
    unlockSound();
    act();
    stayAwake();
  });
  return node;
}

function show(name, mood, ...kids) {
  where = name;
  shownAt = performance.now();
  document.documentElement.dataset.mood = mood;
  app.className = name;
  app.replaceChildren(...kids.flat(Infinity).filter(Boolean));
  if (mood === 'home' && name !== 'home') paper(plainView());
}

const clockText = (sec, long) => (long ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec}`);

// Big digits. Every digit gets the same width, so the clock does not shake.
function digits(text, size = '') {
  const node = el(`div.digits${size && `.${size}`}`, { role: 'text' });
  setDigits(node, text);
  return node;
}
function setDigits(node, text) {
  if (node.dataset.text === text) return;
  node.dataset.text = text;
  node.dataset.length = Math.min(5, text.length);
  node.setAttribute('aria-label', text);
  node.replaceChildren(...[...text].map((c) => el(/\d/.test(c) ? 'b' : 'i', null, c)));
}

// Cut-out letters, for big moments only. A word never breaks: fitCut() makes them smaller instead.
const TILES = ['yellow', 'sky', 'ink', 'white', 'sky', 'yellow', 'white', 'ink'];
const TILTS = [-6, 4, -3, 7, -5, 3, 6, -4, 5, -7];
function cutout(text) {
  let n = -1;
  const words = text.split(' ').map((word) => el('span.word', null, [...word].map((c) => {
    if (c === '\u00a0') return el('i');         // a gap inside a word
    n += 1;
    return el(`b.${TILES[n % TILES.length]}`, { style: `rotate:${TILTS[n % TILTS.length]}deg;translate:0 ${[0, 3, -2, 2, -3][n % 5]}%` }, c);
  })));
  return el('h1.cut', { 'aria-label': text }, words);
}
function fitCut(node, room, high) {
  for (let size = 88; size >= 24; size -= 4) {
    node.style.fontSize = `${size}px`;
    if ([...node.children].every((word) => word.offsetWidth <= room) && node.offsetHeight <= high) return;
  }
}

// Shows something a moment later. Late already: at once.
function later(node, ms) {
  if (ms <= 0) return node;
  node.classList.add('later');
  setTimeout(() => node.classList.replace('later', 'pop'), ms);
  return node;
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const tries = (n) => count(n, 'try', 'tries');
const niceDay = (day, year) => new Date(`${day}T12:00:00`)
  .toLocaleDateString('en-GB', { ...(year ? { year: 'numeric' } : { weekday: 'short' }), day: 'numeric', month: 'short' });

// ================================================================ sound

let audio = null;
let stuck = false;      // iOS sometimes never wakes a sound context. Then the next tap makes a new one.

function setSoundType() {
  if (!navigator.audioSession) return;
  try { navigator.audioSession.type = state.settings.loud ? 'playback' : 'ambient'; } catch { /* old iOS */ }
}

function wakeSound() {
  if (!audio || audio.state === 'running') { stuck = false; return; }
  const mine = audio;
  mine.resume().catch(() => {});
  setTimeout(() => { if (mine === audio) stuck = mine.state !== 'running'; }, 500);
}

function unlockSound() {
  try {
    setSoundType();
    if (audio && stuck) { audio.close().catch(() => {}); audio = null; stuck = false; }
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    wakeSound();
  } catch { audio = null; }
}

// [pitch, start, length] in Hz and seconds
const SOUNDS = {
  count: [[660, 0, 0.1]],
  least: [[880, 0, 0.1], [880, 0.16, 0.1]],
  ready: [[880, 0, 0.25]],
  go: [[1175, 0, 0.4]],
  end: [[784, 0, 0.16], [523, 0.18, 0.4]],
  done: [[523, 0, 0.12], [659, 0.14, 0.12], [784, 0.28, 0.12], [1047, 0.42, 0.45]],
  step: [[147, 0, 0.04]],
  step2: [[131, 0, 0.04]],
  thud: [[131, 0, 0.06], [82, 0.06, 0.14]],
  slap: [[330, 0, 0.025], [165, 0.025, 0.06]],
  best: [[523, 0, 0.07], [659, 0.08, 0.07], [784, 0.16, 0.07], [1047, 0.24, 0.07], [1319, 0.32, 0.22]],
  blip: [[196, 0, 0.03]],
  reveal: [[392, 0, 0.09], [587, 0.1, 0.09], [784, 0.2, 0.09], [1175, 0.3, 0.3]],
};
const BEEP = 0.3;                // how loud. The turtle's sounds stay well below the timer.
const QUIET = { step: 0.05, step2: 0.05, thud: 0.13, slap: 0.12, best: 0.12, reveal: 0.1, blip: 0.04 };

function play(name) {
  if (!audio) return;
  if (audio.state === 'running') return ring(name);
  const asked = Date.now();          // still waking up: play it if that takes no time
  audio.resume().then(() => { if (Date.now() - asked < 400) ring(name); }).catch(() => {});
}

function ring(name) {
  const loud = QUIET[name] ?? BEEP;
  for (const [pitch, start, length] of SOUNDS[name]) {
    const t = audio.currentTime + start;
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    wave.type = 'square';
    wave.frequency.value = pitch;
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(loud, t + 0.005);
    volume.gain.setValueAtTime(loud, t + length - 0.02);
    volume.gain.linearRampToValueAtTime(0, t + length);
    wave.connect(volume).connect(audio.destination);
    wave.start(t);
    wave.stop(t + length);
  }
}

// ================================================================ wake lock

let lock = null;
async function stayAwake() {
  try {
    if (!state.active || where !== 'session' || waiting) { await lock?.release(); lock = null; return; }
    if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
    lock = await navigator.wakeLock.request('screen');
  } catch { lock = null; }   // refused: carry on
}

// ================================================================ which screen

let tapped = new URLSearchParams(location.search).get('him');      // which of his messages I tapped, until he has come in

const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function route() {
  if (!installed() && !useHere) return showInstall();
  const now = Date.now();
  if (state.after || state.active) tapped = null;
  if (state.after?.day === E.dayOf(now)) return ({ pain: showPain, walk: showWalk, find: showFind, wall: showWall }[state.after.stage] ?? showLast)();
  if (E.openedAgain(state, now)) { waiting = true; return showSession(); }
  E.newDay(state, now);
  where = 'home';
  keep();
  if (E.waitingFinds(state).length) return showFind();      // found, but not on the wall yet
  if (state.future.met && !state.active && !E.questionDue(state, now) && (tapped || F.visitDue(state, now))) return comeIn();
  tapped = null;
  showHome();
}

function showInstall() {
  show('install', 'home',
    el('h1', null, 'Wobble'),
    el('p.big', null, 'Install me first: Share, then Add to Home Screen'),
    button('link', 'use here anyway', () => { useHere = true; route(); }));
}

// ================================================================ Home

const sideways = matchMedia('(orientation: landscape) and (max-height: 500px)');   // the same line is in style.css

function showHome() {
  const now = Date.now();
  const view = E.home(state, now);
  const scene = button('scene', el('span.total', null, digits(`${view.total}`), el('span.tape', null, view.total === 1 ? 'try' : 'tries')), () => showWall());
  scene.setAttribute('aria-label', `${tries(view.total)}. Open the wall`);
  const below = el('div.below', null, homeButtons(view, now));
  show('home', 'home', scene, below);
  const box = below.getBoundingClientRect();
  const flat = sideways.matches;
  paper(homeView({
    pose: view.pose, ahead: view.ahead?.id, clear: scene.firstChild.getBoundingClientRect().bottom,
    top: flat ? innerHeight - 24 : box.top, right: flat ? box.left : innerWidth,
  }));
}

function homeButtons(view, now) {
  const question = E.questionDue(state, now);
  if (question) {
    const answer = (yes) => () => {
      const message = E.answerQuestion(state, question.id, yes, Date.now());
      keep();
      if (message) showMessage(message); else route();
    };
    return [el('h1', null, question.text), el('div.row', null, button('large', 'Yes', answer(true)), button('large', 'No', answer(false)))];
  }
  const { dare, title, big, small, link, tape } = view;
  const go = (kind) => () => begin(kind);
  const him = state.active ? null : lost && state.future.on && state.future.texts ? button('knock', 'He lost your number.', giveNumber)
    : F.knocks(state, now) && button('knock', 'Somebody wants to talk to you.', showMeeting);
  if (him) save(state);
  return [
    !saving && el('p', null, 'This phone is not saving. Export from More.'),
    mistake && el('p.mistake', null, 'The last edit has a mistake, so this is the version before it.', el('br'), mistake),
    dare && el('div.dare', null, el('p', null, dare.text),
      button('', 'Did it', () => { E.didDare(state, Date.now()); keep(); showHome(); })),
    title && el('h1', null, title),
    him || (tape && el('p.tape.ahead', null, tape)),
    startButtons(view),
    link && button('link', link.label, go(link.kind)),
    button('link', 'More', showMore),
  ];
}

const whole = (text) => text.replace(/About (\d+) min/, 'About\u00a0$1\u00a0min');
const startButtons = ({ big, small }) => [
  big && button('start', [el('strong', null, big.label), el('span', null, whole(big.line))], () => begin(big.kind)),
  small && button('large', whole(small.label), () => begin(small.kind)),
];

function showMessage(text) {
  show('message', 'home', el('h1', null, text), button('large', 'OK', route));
}

function begin(kind) {
  const now = Date.now();
  hush();
  if (kind === 'carry-on') E.resume(state, now);
  else E.start(state, kind, now);
  waiting = false;
  where = 'session';
  keep();
  showSession();
  play(state.active.mode === 'ready' ? 'ready' : 'go');
}

// ================================================================ me, at 80

let visit = null;        // what he says right now: { line, letter }. With over, only an OK is left, and then() comes after it
let typing = 0;
const hush = () => clearInterval(typing);

function comeIn() {
  visit = F.comeIn(state, Date.now(), tapped);
  tapped = null;
  keep();
  showVisit();
}

// He stands there with the line from his message. Start is one tap, as always.
function showVisit() {
  const now = Date.now();
  const { line, letter, over, then = showHome } = visit;
  const home = () => { hush(); visit = null; told = {}; then(); };
  show('visit', 'him',
    el('div.middle', null, bubble(line), letter && el('div.letter', null, el('p', null, 'You wrote me this.'), el('p.mine', null, letter)), el('div.stage')),
    el('div.controls', null,
      over ? button('large.main', 'OK', home) : [
        startButtons(E.home(state, now)),
        F.waitsOn(state, E.dayOf(now)) ? button('link', 'Not today', () => {
          visit = { line: F.notToday(state, Date.now()), over: true };
          keep();
          showVisit();
        }) : button('link', 'Back', home)]));
  standHim();
}

// His words in a speech bubble. They type themselves out, a tap shows them all.
let told = {};           // { text, from }: what he is saying, and since when. Laying the screen out again goes on from there
function bubble(text) {
  const out = el('span', null, '');
  const rest = el('span.untold', null, text);
  const node = el('p.bubble', { role: 'text', 'aria-label': text }, out, rest);
  const tell = (n) => { out.textContent = text.slice(0, n); rest.textContent = text.slice(n); };
  hush();
  if (told.text !== text) told = { text, from: Date.now() };
  const { from } = told;
  let n = 0;
  const type = () => {
    const now = calm() ? text.length : Math.min(text.length, Math.floor((Date.now() - from) / 34));
    if (now === n) return;
    if (n && Math.floor(now / 3) > Math.floor(n / 3) && /\S/.test(text[now - 1])) play('blip');
    n = now;
    tell(n);
    if (n === text.length) hush();
  };
  type();
  if (n < text.length) typing = setInterval(() => (node.isConnected ? type() : hush()), 34);
  node.finish = () => { hush(); told.from = 0; tell(text.length); };
  return node;
}

// He gets the room the words leave, twice his usual size where that fits. The words never go below 26 px.
function standHim() {
  const middle = app.querySelector('.middle');
  const box = app.querySelector('.stage');
  const words = app.querySelector('.bubble');
  const letter = app.querySelector('.letter');
  middle.addEventListener('click', words.finish);
  if (letter) letter.style.minHeight = `${Math.min(letter.scrollHeight + 6, 150)}px`;
  let size = 0;
  for (const [him, text, squeeze] of [[6, 34], [6, 30], [6, 26], [4, 30], [4, 26], [3, 26], [2, 26], [2, 26, true]]) {
    size = him;
    if (squeeze && letter) letter.style.minHeight = 0;       // it scrolls
    words.style.fontSize = `${text}px`;
    box.style.minHeight = `${him * HIM.tall}px`;
    if (middle.scrollHeight <= middle.clientHeight && box.clientWidth >= him * HIM.wide) break;
  }
  const { left, width, bottom } = box.getBoundingClientRect();
  const at = left + width / 2;
  words.style.setProperty('--tail', `${at + HIM.head * size - words.getBoundingClientRect().left}px`);
  paper(himView({ size, floor: bottom, middle: at }));
}

// ---------------------------------------------------------------- meeting him: three questions, one per screen, then the letter

const DAYTIMES = ['07:00', '08:00', '09:00', '17:00'];
let ownTime = false;

// The hours to choose from, and one of my own. Also in More.
function timeChoices(again) {
  const f = state.future;
  const now = F.firstTime(state);
  const mine = ownTime || !DAYTIMES.some((t) => E.minuteOf(t) === now);
  const pick = (t) => () => { f.time = t; ownTime = false; keep(); again(); };
  const field = mine && el('input', { type: 'time', value: `${String(Math.floor(now / 60)).padStart(2, '0')}:${String(now % 60).padStart(2, '0')}`, 'aria-label': 'My own time' });
  field && field.addEventListener('change', () => { if (E.minuteOf(field.value) !== null) { f.time = field.value; keep(); } });
  return el('div.times', null,
    DAYTIMES.map((t) => button(!mine && E.minuteOf(t) === now ? 'choice.on' : 'choice', F.niceTime(E.minuteOf(t)), pick(t))),
    button(mine ? 'choice.on' : 'choice', 'My own', () => { ownTime = true; again(); }),
    field);
}

function showMeeting() {
  const f = state.future;
  const next = () => { f.step += 1; keep(); showMeeting(); };
  if (f.met) return showLetter();
  if (f.step >= 2 && (!installed() || !P.canText())) { F.meet(state, Date.now()); keep(); return showLetter(); }
  if (f.step === 0) {
    const field = el('input', { type: 'text', value: f.name, maxLength: F.LONGEST_NAME, placeholder: 'Your name', autocomplete: 'off', enterKeyHint: 'next', 'aria-label': 'Your name' });
    field.addEventListener('input', () => { f.name = field.value; });
    const named = () => { f.name = field.value.trim().replace(/\s+/g, ' '); next(); };
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') named(); });
    return meetScreen('What do I call you?', field, button('start', el('strong', null, 'Next'), named));
  }
  if (f.step === 1) return meetScreen('When do you want me?', timeChoices(showMeeting), button('start', el('strong', null, 'Next'), next));
  P.getReady();
  const ask = button('start', el('strong', null, 'Text me'), async () => {
    ask.disabled = true;
    F.meet(state, Date.now());
    F.replan(state, Date.now());
    const how = await textMe();
    if (how === 'sent') showLetter(); else heSays(how, showLetter);
  });
  meetScreen('Can I text you?', el('p.small', null, LEAVES), ask);
}
const LEAVES = 'What leaves this phone: my messages with their times, where to send them, and a random key. Nothing else.';

function meetScreen(question, answer, go) {
  show('meet', 'him', el('div.middle', null, bubble(question), answer, el('div.stage')), el('div.controls', null, go));
  standHim();
}

// Asks iOS, gets an address and sends the test, all from one tap.
async function textMe() {
  const f = state.future;
  const how = await P.textMe(F.mail(state, Date.now()), { title: F.signed(state), text: F.testLine(state) });
  if (how !== 'no') f.texts = true;
  lost = how === 'taken';
  keep();
  return how;
}

const ANSWERS = {
  no: "All right. If you change your mind: iPhone Settings, Notifications, Wobble. I'll be standing here either way.",
  away: "The mailbox doesn't answer yet. I'll try again every time you open the app.",
  taken: 'My mailbox belongs to another phone. More says how to empty it.',
  refused: "That one didn't get through. Try \"Text me now\" in More.",
};
function heSays(how, then) {
  visit = { line: ANSWERS[how], over: true, then };
  showVisit();
}

// "He lost your number." One tap, and he has it again.
let lost = false;
async function giveNumber() {
  const how = await textMe();
  if (how === 'sent') showHome(); else heSays(how, showHome);
}
async function lookUp() {
  if (!state.future.on || !state.future.texts || !installed() || !P.canText()) return;
  const was = lost;
  lost = await P.lookUp() !== 'fine';
  if (lost !== was && where === 'home') showHome();
}

// The letter stays on this phone. He reads it back one sentence at a time, and More opens it again.
function showLetter(back = route) {
  told = {};
  const f = state.future;
  const field = el('textarea', { value: f.draft || f.letter, 'aria-label': 'My letter' });
  field.addEventListener('input', () => { f.draft = field.value; save(state); });
  const leave = () => { hush(); back(); };
  show('letterscreen', 'him',
    el('div.middle', null, bubble('Write to me. Two minutes. What are you working on, and why do you want it?'), field),
    el('div.controls', null, el('div.row', null,
      button('large', f.letter ? 'Back' : 'Later', leave),
      button('large.main', 'Keep it', () => {
        if (f.letter !== field.value) Object.assign(f, { letter: field.value, read: 0 });
        f.draft = '';
        keep();
        leave();
      }))));
  field.addEventListener('focus', app.querySelector('.bubble').finish);
  paper(plainView(true));
}

// ================================================================ a session

let clock = null;        // the big digits, when they are a clock
let floorClock = null;
let moveClock = null;    // the small countdown on a posture card
let breathes = false;
let lastBeep = null;
let stepper = null;      // the seconds in the 10+ stepper, or null

const moodOf = (a) => (a.timeUp ? 'done' : { rest: 'rest', ready: 'rest', work: 'work', over: 'done' }[a.mode]);

// One tap: change something, save, show it, and make the sound of the new state.
function tap(change) {
  const before = state.active && moodOf(state.active);
  change(Date.now());
  stepper = null;
  keep();
  if (!state.active) { play('done'); return showPain(); }
  const after = moodOf(state.active);
  if (after !== before) play(after === 'rest' ? 'end' : 'go');
  showSession();
}

function beat() {
  if (where !== 'session' || waiting || !state.active) return;
  const now = Date.now();
  const sounds = E.tick(state, now);
  if (sounds.length) {
    stepper = null;
    lastBeep = null;
    keep();
    play(sounds.at(-1));
    if (state.active) showSession(); else showPain();
    return;
  }
  const beep = E.beep(state.active, now);
  if (beep !== lastBeep && beep) play(beep === 'least' || beep.startsWith('card-end') ? 'least' : 'count');
  lastBeep = beep;
  if (E.breathing(state.active, now) !== breathes) showSession();
  paintClocks(now);
}

const longClock = (a, s) => (a.mode === 'rest' ? a.until - a.at >= 60000 : s.type === 'check');

function paintClocks(now) {
  const a = state.active;
  const s = a.steps[a.i];
  if (clock) {
    const left = waiting && a.mode === 'work' && s.type === 'hold' ? s.seconds : E.secondsLeft(a, now);
    setDigits(clock, clockText(left, longClock(a, s)));
  }
  if (moveClock) {
    const { word, left } = E.cardClock(a, now);
    setDigits(moveClock.firstChild, `${left}`);
    moveClock.lastChild.textContent = word;
  }
  if (floorClock) floorClock.textContent = clockText(E.floorClock(a, waiting ? a.savedAt : now), true);
}

const setLine = (s) => [s.part, s.of > 1 && `Set ${s.set} of ${s.of}`, s.dose].filter(Boolean).join(', ');
const tryRange = (s) => (s.min ? `of ${s.min === s.max ? s.min : `${s.min} to ${s.max}`}` : '');

function showSession() {
  const now = Date.now();
  const a = state.active;
  const s = a.steps[a.i];
  clock = null;
  moveClock = null;
  floorClock = E.floorClock(a, now) === null ? null : el('span.floor-clock');
  breathes = E.breathing(a, now);
  // A card gets the whole middle, so the rest clock moves up into the bar.
  const cardIsUp = a.mode === 'rest' && a.card && !breathes;
  if (cardIsUp) clock = digits('0', 'bar-clock');

  const bar = el('div.bar', null,
    a.undo && !waiting ? button('link', a.undo.s === null ? 'Undo' : `Undo ${a.undo.s} s`, () => tap((t) => E.undo(state, t))) : el('span'),
    cardIsUp ? clock : floorClock,
    button('link', 'End here', () => tap((t) => E.endHere(state, t))));

  const [middle, controls] = a.mode === 'rest' ? restParts(a, s, now) : stepParts(a, s);
  const skip = s.skip && a.mode !== 'over' && button('large', s.skip, () => tap((t) => E.leaveOut(state, t)));
  const bottom = waiting
    ? button('start', el('strong', null, 'Carry on'), () => begin('carry-on'))
    : [skip, controls];
  show('session', moodOf(a), bar, el('div.middle', null, middle), el('div.controls', null, bottom), footprints(E.triesIn(a), innerWidth - 32 - edge.offsetWidth));
  paintClocks(now);
  setStage(stageOf(a, s));
}

// What the turtle is doing on this step.
function stageOf(a, s) {
  const mood = moodOf(a);
  if (waiting) return { mood, pose: 'stand' };
  if (a.mode === 'rest') return { mood, pose: 'sit', act: breathes ? null : a.act };
  if (a.mode === 'ready') return { mood, pose: 'stand' };
  if (a.mode === 'over') return { mood, pose: 'cheer' };
  return { mood, pose: poseFor(s.ex), hold: s.type === 'hold' ? { from: a.at, until: a.at + s.seconds * 1000 } : null };
}

// Everything behind the words. The turtle gets the room the words leave, at a whole-number scale.
// The words come first: a big clock gives way only until the turtle is twice its size.
function setStage({ mood, pose, act = null, hold = null, least = 1 }) {
  const box = app.querySelector('.stage');
  const tall = tallOf(pose, act) + 5;
  const room = () => Math.max(0, Math.min(4, Math.floor(Math.min(box.clientHeight / tall, box.clientWidth / 48))));
  if (app.querySelector('.card')) fitCard(box, tall);
  else for (const big of [1, 0.92, 0.84, 0.76, 0.68, 0.6]) { app.style.setProperty('--big', big); if (room() >= 2) break; }
  const say = box.querySelector('.say');
  if (say?.matches('.cut')) fitCut(say, box.clientWidth * 0.46, box.clientHeight * 0.8);
  const scale = room();
  const { left, width, bottom } = box.getBoundingClientRect();
  paper(stageView({
    scale: scale || 3, mood, hold, act, pose: scale >= least ? pose : null,
    floor: bottom, middle: left + width * (say ? 0.26 : 0.5), moment,
  }));
}

// The moment the turtle lands, or is up for longer than ever.
function moment(what) {
  if (where !== 'session') return;
  if (what === 'best') play('best');
  if (what !== 'fall') return;
  play('thud');
  if (!calm()) app.parentElement.animate([[5, 3], [-5, -2], [3, -3], [-2, 2], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)`, easing: 'steps(1)' })), 260);
}

// What the rest says about the last try: a line on tape after 0 seconds, big letters for a new best.
function reaction({ act }) {
  if (!act || !(act.line || act.best)) return null;
  const node = act.line ? el('p.tape', null, act.line) : cutout(`${act.s}\u00a0s`);
  node.classList.add('say');
  return later(node, (calm() ? 0 : act.line ? FALL_AT : UP_AT) - (Date.now() - act.at));
}
const stage = (...kids) => el('div.stage', null, kids);

function restParts(a, s, now) {
  const controls = el('div.row', null,
    button('large', '+30 s', () => { E.moreRest(state); keep(); showSession(); }),
    button('large', 'Skip', () => tap((t) => E.skipRest(state, t))));
  if (breathes) {
    clock = digits('0');
    return [[clock, el('h1', null, 'Breathe'), stage()], controls];
  }
  if (a.card) {
    const say = (had) => () => tap((t) => E.answerFact(state, had, t));
    const answers = a.card.open && !a.card.answered && el('div.row', null,
      button('large.main', 'Had it', say(true)), button('large.main', 'Lost it', say(false)));
    return [[cardOf(a, now), stage(reaction(a))], [answers, controls]];
  }
  clock = digits('0');
  const isTry = s.type === 'tries';
  const next = el('div.next', null,
    el('p', null, 'Next'),
    el('h2', null, s.name),
    el('p', null, isTry ? [`Try ${a.n + 1}`, tryRange(s)].join(' ') : setLine(s)),
    !(isTry && a.n > 0) && el('p.cue', null, s.cue));
  return [[el('p.state', null, 'Rest'), clock, next, stage(reaction(a))], controls];
}

// Tapping a card swaps it, once. Tapping a Remember card shows the fact.
function cardOf(a, now) {
  const { card } = a;
  const { title, how } = KINDS[card.kind];
  const asks = card.kind === 'remember';
  const hint = asks ? !card.open && 'Tap to check' : !card.swapped && 'Tap to swap';
  const whole = (text) => text.replace(/(\d) s\b/g, '$1\u00a0s');       // never "45" on one line and "s" on the next
  const lines = (card.open ? card.fact : card.text).split(' / ');
  if (E.cardClock(a, now)) moveClock = el('span.move-clock', null, digits('0'), el('span'));
  const node = button('card', [
    el('span.top', null, el('span.kind', null, title), hint && el('span.hint', null, hint)),
    el('span.text', null, lines.length > 1 ? lines.map((l) => el('span.verse', null, l)) : whole(lines[0])),
    card.dose && el('span.dose', null, whole(card.dose)),
    card.from && el('span.from', null, card.from),
    moveClock,
    how && el('span.how', null, how),
  ], () => tap((t) => (asks ? E.showFact(state, t) : E.swapCard(state, t))));
  node.dataset.kind = card.kind;
  node.disabled = !hint;
  return node;
}

// The biggest letters that still fit, with the turtle below. Upright, 22 px is the smallest one ever needed.
function fitCard(box, tall) {
  const card = app.querySelector('.card');
  const text = card.querySelector('.text');
  const largest = (turtle) => {
    for (const size of [72, 56, 44, 40, 36, 33, 30, 28, 26, 24, 22, 20, 18]) {
      if (size > 44 && card.dataset.kind !== 'freestyle') continue;
      text.style.fontSize = `${size}px`;
      if (card.offsetHeight + 12 + turtle <= card.parentElement.clientHeight && text.scrollWidth <= text.clientWidth) return size;
    }
    return 0;
  };
  for (const [scale, letters] of [[3, 33], [2, 26], [1, 22], [0, 0]]) {
    box.style.minHeight = `${tall * scale}px`;
    if (largest(tall * scale) >= letters) return;
  }
}

function stepParts(a, s) {
  const doneButton = button('start', el('strong', null, 'Done'), () => tap((t) => E.done(state, t)));
  const name = el('h1', null, s.name);
  const cue = el('p.cue', null, s.cue);

  if (s.type === 'tries') {
    const line = a.timeUp ? el('p.cue', null, 'Time. Log the last one.') : cue;
    return [[name, s.dose && el('p.line', null, s.dose), line,
      el('div.side', null, stage(), el('div.try', null, el('p', null, 'try'), digits(`${a.n + 1}`, 'mid'), el('p', null, tryRange(s))))], pad(a)];
  }
  const line = setLine(s);
  if (a.mode === 'over') return [[name, el('h1', null, 'Time'), cue, stage()], doneButton];
  if (s.type === 'reps') return [[name, digits(s.reps), line && el('p.line', null, line), cue, stage()], doneButton];
  if (s.type === 'check' && !s.timer) return [[name, cue, stage()], doneButton];
  clock = digits('0');
  if (a.mode === 'ready') return [[name, clock, el('p.line', null, 'Get ready'), el('p.line', null, line), cue, stage()], null];
  return [[name, clock, el('p.line', null, line), cue, stage()], doneButton];
}

function pad(a) {
  const log = (sec) => () => tap((t) => E.logTry(state, sec, t));
  if (stepper !== null) {
    const move = (by) => () => { stepper = Math.max(10, stepper + by); showSession(); shownAt = 0; };
    return [
      el('div.row', null, button('large.more-less', '\u2212', move(-1)), digits(`${stepper}`, 'small'), button('large.more-less', '+', move(1))),
      el('div.row', null, button('large', 'Back', () => { stepper = null; showSession(); }), button('large.main', 'Log it', log(stepper))),
    ];
  }
  return el('div.pad', null,
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => button('key', `${n}`, log(n))),
    button('key', '10+', () => { stepper = 10; showSession(); }),
    E.canStop(a) && button('key.word', 'Enough', () => tap((t) => E.enough(state, t))));
}

// ================================================================ after a session

function showPain() {
  stayAwake();
  const { kind, finished } = state.after;
  const answer = (what) => () => { E.answerPain(state, what, Date.now()); keep(); route(); };
  const word = !finished ? el('h1.huge', null, 'Saved.') : cutout(kind === 'floor' ? 'That counts.' : 'Done.');
  show('pain', 'done',
    el('div.middle', null, word, stage()),
    el('div.controls', null,
      el('h2', null, 'Any joint pain?'),
      button('large.main', 'No', answer('no')),
      el('div.row', null, button('large', 'Sharp wrist', answer('wrist')), button('large', 'Inside of elbow', answer('elbow'))),
      el('div.row', null, button('large', 'Finger', answer('finger')), button('large', 'Something else aches', answer('other')))));
  if (finished) fitCut(word, word.parentElement.clientWidth - 12, word.parentElement.clientHeight * 0.55);
  setStage({ mood: 'done', pose: 'cheer' });
}

// The turtle walks my tries, one step each. A tap skips to the end, and at the end it goes on by itself.
let walk = null;
function showWalk() {
  const session = state.sessions.find((s) => s.id === state.after.id);
  const steps = session ? E.triesIn(session) : 0;
  if (!steps || calm()) return walked();
  const total = E.totalTries(state);
  const number = digits(`${total - steps}`);
  walk = { view: walkView({ steps, ahead: (E.waitingFinds(state)[0] ?? E.nextFind(state))?.id, reaches: E.waitingFinds(state).length > 0, start: Date.now() }), start: Date.now(), number, from: total - steps, at: 0 };
  const screen = button('scene', el('span.total', null, number, el('span.tape', null, 'tries')), walked);
  screen.setAttribute('aria-label', 'Skip');
  show('walk', 'home', screen);
  paper(walk.view);
  walk.timer = setInterval(oneStep, 40);
}
function oneStep() {
  if (document.hidden) return;
  const now = Date.now();
  const at = walk.view.stepsAt(now);
  if (at !== walk.at) { walk.at = at; setDigits(walk.number, `${walk.from + at}`); play(at % 2 ? 'step' : 'step2'); }
  if (now - walk.start >= walk.view.total) walked();
}
function walked() {
  clearInterval(walk?.timer);
  walk = null;
  E.walked(state);
  keep();
  route();
}

function showFind() {
  const mine = E.waitingFinds(state)[0];
  if (!mine) { E.leaveWall(state); keep(); return route(); }
  const { name, line } = FINDS.find((f) => f.id === mine.id);
  const word = cutout(name);
  const room = el('div.reveal');
  const start = Date.now();
  const wait = calm() ? 0 : REVEAL_AT;
  show('find', 'find',
    el('div.middle', null, room, later(word, wait), later(el('p.tape', null, line), wait)),
    el('div.controls', null, button('start', el('strong', null, 'Stick it'), () => {
      E.stick(state, innerHeight / innerWidth * 0.8);
      keep();
      if (E.waitingFinds(state).length) return showFind();
      showWall(mine.id);
      play('slap');
    })));
  fitCut(word, word.parentElement.clientWidth - 12, word.parentElement.clientHeight * 0.4);
  // Upright it stands above its name, on its side above the button.
  const flat = innerWidth > innerHeight;
  const { left, width } = (flat ? app.querySelector('.controls') : room).getBoundingClientRect();
  const { top, height } = flat ? { top: 0, height: app.querySelector('.controls button').getBoundingClientRect().top } : room.getBoundingClientRect();
  paper(findView({ id: mine.id, center: left + width / 2, middle: top + height / 2, start, scale: Math.max(2, Math.min(7, Math.floor(Math.min(height, width) / 42))) }));
  setTimeout(() => { if (room.isConnected) play('reveal'); }, wait);
}

// The wall. The pictures are made before the tap, because iOS only shares straight from a tap.
function showWall(fresh = null) {
  const holder = el('div.wall');
  const pictures = {};
  let soon = 0;
  const wall = {};
  const today = E.dayOf(Date.now());
  const kinds = {
    proof: { label: 'Send proof', make: () => proof(state, wall, Date.now()), name: `wobble-${today}.png` },
    poster: { label: 'Print it', make: () => poster(state, wall), name: 'wobble-season.png' },
  };
  const offered = !E.onWall(state).length ? [] : E.posterReady(state, Date.now()) ? ['proof', 'poster'] : ['proof'];
  const prepare = () => {
    clearTimeout(soon);
    for (const key of offered) delete pictures[key];
    const mine = soon = setTimeout(async () => {
      for (const key of offered) {
        if (!holder.isConnected) return;
        const file = await fileLater(kinds[key].make(), kinds[key].name).catch(() => null);
        if (file && mine === soon) pictures[key] = file;
      }
    }, 300);
  };
  const send = (key) => async () => {
    const { make, name } = kinds[key];
    const file = pictures[key] ?? fileNow(make(), name);
    if (navigator.canShare?.({ files: [file] })) {
      try { return void await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    showPicture(make());
  };
  show('wallscreen', 'wall', holder, el('div.controls', null, el('div.row', null,
    offered.map((key) => button('large', kinds[key].label, send(key))),
    button('large.main', 'Done', () => { E.leaveWall(state); keep(); route(); }))));
  paper(wallView());
  if (!E.onWall(state).length) holder.append(el('p.tape', null, 'Empty, for now.'));
  Object.assign(wall, openWall(holder, state, { fresh, calm: calm(), dropped: () => play('slap'), changed: () => { keep(); prepare(); } }));
  prepare();
}

// No share sheet here: the picture itself, to press and hold.
function showPicture(canvas) {
  show('picture', 'home',
    el('img', { src: canvas.toDataURL('image/png'), alt: 'The wall' }),
    el('p.line', null, 'Press and hold the picture to save it.'),
    button('large', 'Back', () => showWall()));
}

function showLast() {
  const session = state.sessions.find((s) => s.id === state.after.id);
  const today = E.triesOn(state, session?.day ?? E.dayOf(Date.now()));
  const { dare } = state;
  const thanks = F.thanksFor(state, Date.now());
  if (thanks) save(state);
  const backup = E.offerBackup(state) && button('large', 'Save a backup', () => exportNow(showLast));
  show('last', 'done',
    el('div.middle', null,
      digits(`${today}`),
      el('p.line', null, `${today === 1 ? 'try' : 'tries'} today, ${E.totalTries(state)} in all`),
      dare && el('div.take', null, el('p', null, 'Take this with you'), el('h2', null, dare.text)),
      thanks ? el('div.thanks', null, el('p.bubble', null, thanks), smallHim()) : stage()),
    el('div.controls', null,
      backup,
      el('div.row', null,
        dare && !dare.swapped && button('large', 'Another', () => { E.anotherDare(state); keep(); showLast(); }),
        button('large.main', 'Done', () => { E.leaveLast(state); keep(); route(); }))));
  if (!thanks) return setStage({ mood: 'done', pose: 'sit' });
  paper(stageView({ scale: 3, mood: 'done', pose: null, floor: innerHeight * 0.8, middle: innerWidth / 2 }));
}

// ================================================================ More

async function exportNow(back) {
  if (await share(state) !== 'copy') return;
  const text = exportText(state);
  const label = button('large.main', 'Copy', async () => {
    try { await navigator.clipboard.writeText(text); } catch { box.select(); document.execCommand('copy'); }
    label.textContent = 'Copied';
  });
  const box = el('textarea', { readOnly: true, value: text });
  show('sheet', 'home', el('h1', null, 'Export'), el('p', null, 'Copy this and paste it into a note.'), box,
    el('div.row', null, button('large', 'Back', back), label));
}

async function importFile(file) {
  const found = E.checkFile(await file.text());
  if (!found.ok) return show('sheet', 'home', el('h1', null, 'Import'), el('p', null, found.why), button('large', 'Back', showMore));
  const holds = (h) => `${count(h.sessions, 'session', 'sessions')}, ${tries(h.tries)}${h.from ? `, ${[...new Set([h.from, h.to])].map((d) => niceDay(d, true)).join(' to ')}` : ''}`;
  show('sheet', 'home', el('h1', null, 'Import'),
    el('p', null, 'This file holds:'), el('p.big', null, holds(found.holds)),
    el('p', null, 'On this phone now:'), el('p.big', null, holds(E.summary(state))),
    el('p', null, 'Replacing cannot be undone.'),
    el('div.row', null,
      button('large', 'Cancel', showMore),
      button('large.main', 'Replace', () => { state = found.data; keep(); showMore(); })));
}

function showMore() {
  const now = Date.now();
  const { settings } = state;
  const again = () => { const y = app.firstChild.scrollTop; showMore(); app.firstChild.scrollTop = y; };
  const toggle = (key, title, note) => el('div.setting', null,
    el('div', null, el('strong', null, title), note && el('p', null, note)),
    button(settings[key] ? 'choice.on' : 'choice', settings[key] ? 'On' : 'Off', () => {
      settings[key] = !settings[key];
      setSoundType();
      keep();
      again();
    }));

  const mine = state.phases.at(-1)?.week ?? null;
  const week = (value, label) => button(mine === value ? 'choice.on' : 'choice', label, () => { E.setWeek(state, value, Date.now()); keep(); again(); });
  const lines = el('textarea', { value: state.lines.join('\n'), placeholder: 'One per line', rows: 4, 'aria-label': 'My rest lines' });
  lines.addEventListener('input', () => {
    state.lines = [...new Set(lines.value.split('\n').map((l) => l.trim()).filter(Boolean))];
    keep();
  });
  const file = el('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: true });
  file.addEventListener('change', () => { if (file.files[0]) importFile(file.files[0]); });

  const pain = E.painNow(state, now).map((p) => el('div.setting', null, el('strong', null, p.text),
    button('choice', "It's clear", () => { E.clearPain(state, p.id, Date.now()); keep(); again(); })));

  const past = [...state.sessions].reverse().map((s) => el('li', null,
    el('strong', null, niceDay(s.day)),
    el('span', null, [
      s.kind === 'floor' ? 'The floor' : E.labelOf(s.blocks.map((block) => ({ block }))),
      `${Math.round(s.ms / 60000)} min`, tries(E.triesIn(s)),
    ].filter(Boolean).join(', '))));

  // Only the facts I've had, so nothing is given away.
  const sources = E.factsSoFar(state).map((f) => el('li', null, el('span', null, f.ask, el('br'),
    f.source.startsWith('https:')
      ? el('a', { href: f.source, target: '_blank', rel: 'noopener' }, new URL(f.source).hostname)
      : f.source)));

  show('more', 'home',
    el('div.scroll', null,
      el('h1', null, 'More'),
      pain,
      F.waitsInMore(state, now) && button('knock', 'Somebody wants to talk to you.', showMeeting),
      toggle('loud', 'Beep in silent mode', 'May pause your music.'),
      toggle('cards', 'Rest rounds'),
      state.future.met && button('large', 'Future me', () => showHim()),
      el('h2', null, 'Weeks'),
      el('div.choices', null, week(null, 'By date'), Object.keys(WEEKS).map((w) => week(w, w[0].toUpperCase() + w.slice(1)))),
      el('h2', null, 'My rest lines'), lines,
      el('h2', null, 'Backup'),
      el('div.row', null, button('large', 'Export', () => exportNow(showMore)), button('large', 'Import', () => file.click())), file,
      sources.length > 0 && el('details', null, el('summary', null, 'Fact sources'), el('ul', null, sources)),
      el('h2', null, 'Past sessions'),
      past.length ? el('ul', null, past) : el('p', null, 'None yet.')),
    el('div.controls', null, button('large', 'Back', route)));
}

// ---------------------------------------------------------------- More > Future me

function showHim(sent = '') {
  const f = state.future;
  const again = () => { const y = app.firstChild.scrollTop; showHim(); app.firstChild.scrollTop = y; };
  const choose = (key, value, label) => button(f[key] === value ? 'choice.on' : 'choice', label, () => { f[key] = value; keep(); again(); });
  // What I type is saved at once. The mailbox hears about it when I am done typing.
  const typed = (node, key) => { node.addEventListener('input', () => { f[key] = node.value; save(state); }); node.addEventListener('change', () => { keep(); check(); }); return node; };
  const mistakes = el('p.mistake');
  const check = () => { const all = F.readLines(f.lines).mistakes; mistakes.hidden = !all.length; mistakes.textContent = all.join(' '); };
  const texts = installed() && P.canText();
  const { taken, upToDate } = P.brought();
  const last = f.list.at(-1);
  const status = !texts ? 'Texts only arrive when Wobble was opened from the Home Screen.'
    : !f.texts ? "He can't text me yet."
      : !f.on ? 'He is off, so he sends nothing.'
        : taken ? 'The mailbox belongs to another phone. To empty it: in Vercel open Storage, then the store, and delete mailbox-production.json. Then tap "Text me now".'
          : upToDate && last ? `The mailbox has his texts until ${niceDay(last.day).replaceAll(' ', '\u00a0')}.`
            : "The mailbox hasn't answered yet. It is tried again every time the app opens.";
  const now = button('large', sent || 'Text me now', async () => {
    now.disabled = true;
    now.textContent = 'One moment';
    const how = await textMe();
    if (where !== 'himscreen') return;
    if (how === 'sent') showHim('Sent'); else heSays(how, () => showHim());
    if (how === 'sent') app.firstChild.scrollTop = app.firstChild.scrollHeight;
  });
  show('himscreen', 'home',
    el('div.scroll', null,
      el('h1', null, 'Future me'),
      el('div.setting', null, el('div', null, el('strong', null, 'He comes by'), el('p', null, 'On training days.')),
        button(f.on ? 'choice.on' : 'choice', f.on ? 'On' : 'Off', () => { f.on = !f.on; keep(); again(); })),
      el('h2', null, 'My time'), timeChoices(again),
      el('h2', null, 'How often'),
      el('div.two', null, choose('often', 'once', 'Once'), choose('often', 'answer', 'Until I answer')),
      el('h2', null, 'His lines'),
      el('p', null, 'MORNING, AFTERNOON and NIGHT on their own line, then one message per line. DATES, then lines like 1/12 | First climbing day.'),
      typed(el('textarea', { value: f.lines, rows: 8, placeholder: 'MORNING', 'aria-label': 'His lines' }), 'lines'), mistakes,
      el('h2', null, 'What he calls me'),
      typed(el('input', { type: 'text', value: f.name, maxLength: F.LONGEST_NAME, autocomplete: 'off', 'aria-label': 'What he calls me' }), 'name'),
      el('h2', null, 'The letter'),
      button('large', f.letter ? 'Read it' : 'Write it', () => showLetter(() => showHim())),
      el('h2', null, 'Texts'),
      el('p', null, status), el('p', null, LEAVES),
      texts && now),
    el('div.controls', null, button('large', 'Back', () => { keep(); showMore(); })));
  check();
}

// ================================================================ start

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const now = Date.now();
  wakeSound();
  badge = null;
  tellHim();
  lookUp();
  if (where === 'session' && !waiting) {
    // Left open since yesterday: file it and start the new day.
    if (state.active.day !== E.dayOf(now) && !E.openedAgain(state, now)) return route();
    beat();
    stayAwake();
  } else if (['home', 'pain', 'last'].includes(where) || (where === 'visit' && !visit.over && state.future.visit !== E.dayOf(now)) || (['walk', 'find', 'wallscreen'].includes(where) && state.after && state.after.day !== E.dayOf(now))) route();
});
// The phone was turned, or the space around the notch became known a moment late.
const edge = el('i', { style: 'position:fixed;visibility:hidden;width:calc(var(--left) + var(--right));height:calc(var(--top) + var(--bottom))' });
document.body.append(edge);
const edges = () => `${edge.offsetWidth} ${edge.offsetHeight}`;
let known = edges();
new ResizeObserver(() => { if (edges() !== known) { known = edges(); layAgain(); } }).observe(edge);
addEventListener('resize', layAgain);
function layAgain() {
  const again = { home: showHome, session: showSession, pain: showPain, last: showLast, find: showFind, wallscreen: showWall, visit: showVisit, meet: showMeeting }[where];
  const since = shownAt;                 // the same screen, so a tap right now still counts
  if (document.activeElement?.matches('input, textarea')) return;      // that was the keyboard
  if (again) again(); else if (where !== 'walk') paper(plainView(where === 'letterscreen'));
  shownAt = since;
}
document.addEventListener('gesturestart', (e) => e.preventDefault());   // no pinch zoom
document.addEventListener('touchstart', () => {}, { passive: true });   // lets iOS show pressed buttons

if (location.search === '?good') {
  try { mistake = sessionStorage.getItem('mistake') ?? ''; } catch { /* no note then */ }
  history.replaceState(null, '', './');
}
if (tapped) history.replaceState(null, '', './');
setInterval(beat, 100);
route();
window.wobbleRuns = true;
tellHim();
lookUp();
navigator.serviceWorker?.controller?.postMessage('started');
navigator.storage?.persist?.().catch(() => {});
navigator.serviceWorker?.register('sw.js').catch(() => {});
