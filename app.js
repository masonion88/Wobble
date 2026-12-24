// app.js: the screens. The rules live in engine.js, the numbers in plan.js.

import * as E from './engine.js';
import { SETTINGS, WEEKS } from './plan.js';
import { KINDS } from './deck.js';
import { load, save, share, exportText } from './store.js';
import { scene, tryTurtle } from './sprites.js';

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
  saving = save(state);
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
};

function play(name) {
  if (!audio) return;
  if (audio.state === 'running') return ring(name);
  const asked = Date.now();          // still waking up: play it if that takes no time
  audio.resume().then(() => { if (Date.now() - asked < 400) ring(name); }).catch(() => {});
}

function ring(name) {
  for (const [pitch, start, length] of SOUNDS[name]) {
    const t = audio.currentTime + start;
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    wave.type = 'square';
    wave.frequency.value = pitch;
    volume.gain.setValueAtTime(0, t);
    volume.gain.linearRampToValueAtTime(0.3, t + 0.005);
    volume.gain.setValueAtTime(0.3, t + length - 0.02);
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

const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

function route() {
  if (!installed() && !useHere) return showInstall();
  const now = Date.now();
  if (state.after?.day === E.dayOf(now)) return state.after.stage === 'pain' ? showPain() : showLast();
  if (E.openedAgain(state, now)) { waiting = true; return showSession(); }
  E.newDay(state, now);
  where = 'home';
  keep();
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
  const flat = sideways.matches;
  const height = Math.round(app.clientHeight * (flat ? 1 : 0.45));
  const width = Math.round(app.clientWidth * (flat ? 0.45 : 1));
  const top = el('div.scene', { style: `height:${height}px;width:${width}px` },
    scene(width, height, view.pose),
    el('div.total', null, digits(`${view.total}`), el('span', null, view.total === 1 ? 'try' : 'tries')));
  show('home', 'home', top, el('div.below', null, homeButtons(view, now)));
}

function homeButtons(view, now) {
  const question = E.questionDue(state, now);
  if (question) {
    const answer = (yes) => () => {
      const message = E.answerQuestion(state, question.id, yes, Date.now());
      keep();
      if (message) showMessage(message); else showHome();
    };
    return [el('h1', null, question.text), el('div.row', null, button('large', 'Yes', answer(true)), button('large', 'No', answer(false)))];
  }
  const { dare, title, big, small, link } = view;
  const go = (kind) => () => begin(kind);
  const whole = (text) => text.replace(/About (\d+) min/, 'About\u00a0$1\u00a0min');
  return [
    !saving && el('p', null, 'This phone is not saving. Export from More.'),
    mistake && el('p.mistake', null, 'The last edit has a mistake, so this is the version before it.', el('br'), mistake),
    dare && el('div.dare', null, el('p', null, dare.text),
      button('', 'Did it', () => { E.didDare(state, Date.now()); keep(); showHome(); })),
    title && el('h1.fill', null, title),
    big && button('start', [el('strong', null, big.label), el('span', null, whole(big.line))], go(big.kind)),
    small && button('large', whole(small.label), go(small.kind)),
    link && button('link', link.label, go(link.kind)),
    button('link', 'More', showMore),
  ];
}

function showMessage(text) {
  show('message', 'home', el('h1', null, text), button('large', 'OK', route));
}

function begin(kind) {
  const now = Date.now();
  if (kind === 'carry-on') E.resume(state, now);
  else E.start(state, kind, now);
  waiting = false;
  where = 'session';
  keep();
  showSession();
  play(state.active.mode === 'ready' ? 'ready' : 'go');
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

  const [middle, controls] = a.mode === 'rest' ? restParts(a, s) : stepParts(a, s);
  const skip = s.skip && a.mode !== 'over' && button('large', s.skip, () => tap((t) => E.leaveOut(state, t)));
  const bottom = waiting
    ? button('start', el('strong', null, 'Carry on'), () => begin('carry-on'))
    : [skip, controls];
  show('session', moodOf(a), bar, el('div.middle', null, middle), el('div.controls', null, bottom));
  paintClocks(now);
  if (cardIsUp) fitCard();
}

function restParts(a, s) {
  const controls = el('div.row', null,
    button('large', '+30 s', () => { E.moreRest(state); keep(); showSession(); }),
    button('large', 'Skip', () => tap((t) => E.skipRest(state, t))));
  if (breathes) {
    clock = digits('0');
    return [[clock, el('h1', null, 'Breathe')], controls];
  }
  if (a.card) {
    const say = (had) => () => tap((t) => E.answerFact(state, had, t));
    const answers = a.card.open && !a.card.answered && el('div.row', null,
      button('large.main', 'Had it', say(true)), button('large.main', 'Lost it', say(false)));
    return [cardOf(a), [answers, controls]];
  }
  clock = digits('0');
  const isTry = s.type === 'tries';
  const next = el('div.next', null,
    el('p', null, 'Next'),
    el('h2', null, s.name),
    el('p', null, isTry ? [`Try ${a.n + 1}`, tryRange(s)].join(' ') : setLine(s)),
    !(isTry && a.n > 0) && el('p.cue', null, s.cue));
  const justKicked = isTry && a.n > 0 && s.ex === 'kick-ups';
  return [[el('p.state', null, 'Rest'), clock,
    justKicked ? tryTurtle(E.turtlePose(E.bestKickUp(state)), app.clientHeight > 750 ? 3 : 2) : null, next], controls];
}

// Tapping a card swaps it, once. Tapping a Remember card shows the fact.
function cardOf(a) {
  const { card } = a;
  const { title, how } = KINDS[card.kind];
  const asks = card.kind === 'remember';
  const hint = asks ? !card.open && 'Tap to check' : !card.swapped && 'Tap to swap';
  const whole = (text) => text.replace(/(\d) s\b/g, '$1\u00a0s');       // never "45" on one line and "s" on the next
  const lines = (card.open ? card.fact : card.text).split(' / ');
  if (E.cardClock(a, Date.now())) moveClock = el('span.move-clock', null, digits('0'), el('span'));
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

// The biggest letters that still fit. Upright, 22 px is the smallest one ever needed.
function fitCard() {
  const card = app.querySelector('.card');
  if (!card) return;
  const text = card.querySelector('.text');
  for (const size of [72, 56, 44, 40, 36, 33, 30, 28, 26, 24, 22, 20, 18]) {
    if (size > 44 && card.dataset.kind !== 'freestyle') continue;
    text.style.fontSize = `${size}px`;
    if (card.offsetHeight <= card.parentElement.clientHeight && text.scrollWidth <= text.clientWidth) return;
  }
}

function stepParts(a, s) {
  const doneButton = button('start', el('strong', null, 'Done'), () => tap((t) => E.done(state, t)));
  const name = el('h1', null, s.name);
  const cue = el('p.cue', null, s.cue);

  if (s.type === 'tries') {
    const line = a.timeUp ? el('p.cue', null, 'Time. Log the last one.') : cue;
    return [[name, s.dose && el('p.line', null, s.dose),
      el('div.try', null, el('p', null, 'try'), digits(`${a.n + 1}`, 'mid'), el('p', null, tryRange(s))), line], pad(a)];
  }
  const line = setLine(s);
  if (a.mode === 'over') return [[name, el('h1', null, 'Time'), cue], doneButton];
  if (s.type === 'reps') return [[name, digits(s.reps), line && el('p.line', null, line), cue], doneButton];
  if (s.type === 'check' && !s.timer) return [[name, cue], doneButton];
  clock = digits('0');
  if (a.mode === 'ready') return [[name, clock, el('p.line', null, 'Get ready'), el('p.line', null, line), cue], null];
  return [[name, clock, el('p.line', null, line), cue], doneButton];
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
  const answer = (what) => () => { E.answerPain(state, what, Date.now()); keep(); showLast(); };
  show('pain', 'done',
    el('div.middle', null,
      el('h1.huge', null, !finished ? 'Saved.' : kind === 'floor' ? 'That counts.' : 'Done.')),
    el('div.controls', null,
      el('h2', null, 'Any joint pain?'),
      button('large.main', 'No', answer('no')),
      el('div.row', null, button('large', 'Sharp wrist', answer('wrist')), button('large', 'Inside of elbow', answer('elbow'))),
      el('div.row', null, button('large', 'Finger', answer('finger')), button('large', 'Something else aches', answer('other')))));
}

function showLast() {
  const session = state.sessions.find((s) => s.id === state.after.id);
  const today = E.triesOn(state, session?.day ?? E.dayOf(Date.now()));
  const { dare } = state;
  const backup = E.offerBackup(state) && button('large', 'Save a backup', () => exportNow(showLast));
  show('last', 'done',
    el('div.middle', null,
      digits(`${today}`),
      el('p.line', null, `${today === 1 ? 'try' : 'tries'} today`),
      el('p.line', null, `${E.totalTries(state)} in all`),
      dare && el('div.take', null, el('p', null, 'Take this with you'), el('h2', null, dare.text))),
    el('div.controls', null,
      backup,
      el('div.row', null,
        dare && !dare.swapped && button('large', 'Another', () => { E.anotherDare(state); keep(); showLast(); }),
        button('large.main', 'Done', () => { E.leaveLast(state); keep(); route(); }))));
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
      toggle('loud', 'Beep in silent mode', 'May pause your music.'),
      toggle('cards', 'Rest rounds'),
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

// ================================================================ start

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const now = Date.now();
  wakeSound();
  if (where === 'session' && !waiting) {
    // Left open since yesterday: file it and start the new day.
    if (state.active.day !== E.dayOf(now) && !E.openedAgain(state, now)) return route();
    beat();
    stayAwake();
  } else if (['home', 'pain', 'last'].includes(where)) route();
});
addEventListener('resize', () => { if (where === 'home') showHome(); else fitCard(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());   // no pinch zoom
document.addEventListener('touchstart', () => {}, { passive: true });   // lets iOS show pressed buttons

if (location.search === '?good') {
  try { mistake = sessionStorage.getItem('mistake') ?? ''; } catch { /* no note then */ }
  history.replaceState(null, '', './');
}
setInterval(beat, 100);
route();
window.wobbleRuns = true;
navigator.serviceWorker?.controller?.postMessage('started');
navigator.storage?.persist?.().catch(() => {});
navigator.serviceWorker?.register('sw.js').catch(() => {});
