// The rest cards and the dares, with the real deck.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { EXERCISES, SETTINGS } from '../plan.js';
import { DECK, DARES, KINDS } from '../deck.js';
import { zone, at, newState, days, dice, play } from './help.mjs';

beforeEach(() => zone('America/Los_Angeles'));

const ORDER = ['remember', 'posture', 'aura', 'quote', 'fact', 'posture', 'freestyle', 'say'];
const WED = '2026-12-23';   // floor week: planche
const THU = '2026-12-24';   // floor week: HSPU, two long rests
const known = (due, had = 0) => ({ due, had, in: 'an earlier session' });

// Plays a session and lists the cards it dealt, in order.
function cardsOf(s, day, options = {}) {
  const cards = [];
  play(s, 'full', at(day), {
    ...options,
    watch: (a, now) => {
      if (a.card && cards.at(-1)?.at !== a.card.at) cards.push(a.card);
      options.watch?.(a, now);
    },
  });
  return cards;
}
const kinds = (cards) => cards.map((c) => c.kind);

// A session standing in a long rest, with exactly this card up.
function resting(card, { seconds = 120, day = WED, state = newState() } = {}) {
  const now = at(day);
  E.start(state, 'full', now);
  const a = state.active;
  a.i = a.steps.findIndex((x) => x.ex === 'tuck-planche');
  Object.assign(a, { mode: 'rest', at: now, until: now + seconds * 1000, long: true, card: { ...card, at: now } });
  return [state, a, now];
}
const posture = (id) => ({ ...DECK.posture.find((c) => c.id === id), kind: 'posture' });
const inBlock = (a, ex) => a.steps.filter((x) => x.block === 'posture' && x.ex === ex);

test('the deck is all there and well formed', () => {
  const size = Object.fromEntries(Object.entries(DECK).map(([k, list]) => [k, list.length]));
  assert.deepEqual(size, { posture: 6, aura: 12, quote: 46, fact: 18, freestyle: 150 });
  assert.equal(DARES.length, 38);
  const all = [...DECK.posture, ...DECK.aura, ...DECK.quote, ...DECK.fact, ...DARES];
  assert.equal(new Set([...all.map((c) => c.id), ...DECK.freestyle]).size, all.length + 150, 'every id is different');
  for (const c of all) assert.ok(c.id && c.text && c.text === c.text.trim(), c.id);
  for (const c of DECK.quote) assert.ok(c.from, c.id);
  for (const c of DECK.fact) assert.ok(c.ask && c.source, c.id);
  for (const c of DECK.posture) assert.ok(c.dose && (!c.block || EXERCISES[c.block]), c.id);
  assert.deepEqual(Object.keys(KINDS).sort(), [...new Set(ORDER)].sort());
});

test('one card in every long rest and none in short ones, on every day', () => {
  const s = newState();
  s.lines = ['a line of mine'];
  for (const [i, d] of days('2026-12-22', 60).entries()) {
    if (!E.fullSteps(s, d).length) continue;
    let long = 0;
    let rest = null;
    play(s, 'full', at(d), {
      rng: dice(i + 1),
      watch: (a, now) => {
        if (a.mode !== 'rest') { assert.equal(a.card, null); return; }
        const seconds = (a.until - a.at) / 1000;
        assert.equal(!!a.card, seconds >= 90, `${d} ${seconds}`);
        if (!a.card) return;
        assert.notEqual(rest, a.at, 'one per rest');
        rest = a.at;
        long += 1;
        assert.equal(E.breathing(a, a.until - 30001), false);
        assert.equal(E.breathing(a, a.until - 30000), true);
      },
    });
    const blocks = E.blocksOn(s, d);
    // 8 tuck planche tries and 3 push-up sets have 7 + 2 long rests. 3 HSPU sets have 2.
    assert.equal(long, (blocks.includes('planche') ? 9 : 0) + (blocks.includes('hspu') ? 2 : 0), d);
  }
});

test('the rest-round switch turns cards off', () => {
  const s = newState();
  s.settings.cards = false;
  play(s, 'full', at(WED), { watch: (a, now) => { assert.equal(a.card, null); assert.equal(E.breathing(a, now), false); } });
});

// ---------------------------------------------------------------- the order

test('a planche day goes Remember, Posture, Aura, Quote, Fact, Posture, Freestyle, Say it', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = newState();
    s.lines = ['a line of mine'];
    s.facts = { 'f-hokusai': known('2026-12-20') };
    // 8 tries and 3 push-up sets: 9 long rests, one more than the order has
    const got = kinds(cardsOf(s, WED, { rng: dice(seed) }));
    assert.deepEqual(got.slice(0, 8), ORDER);
    assert.equal(got.length, 9);
    assert.ok(!['quote', 'fact'].includes(got[8]));
  }
});

test('the order stops when the rests run out', () => {
  const s = newState();
  s.lines = ['a line of mine'];
  s.facts = { 'f-hokusai': known('2026-12-20') };
  const got = cardsOf(s, WED, { stopWhen: (a) => a.steps[a.i].ex === 'tuck-planche' && a.n === 5 && a.mode === 'work' });
  assert.deepEqual(kinds(got), ORDER.slice(0, 5));
});

test('a kind with nothing to show is passed over', () => {
  const got = kinds(cardsOf(newState(), WED));             // first day: no lines of mine, no fact yet
  assert.deepEqual(got.slice(0, 6), ['posture', 'aura', 'quote', 'fact', 'posture', 'freestyle']);
  assert.ok(got.length === 9 && !got.includes('say') && !got.includes('remember'));
});

test('on days with few long rests: Posture first, then the kind I have gone longest without', () => {
  const s = newState();
  s.lines = ['a line of mine'];
  s.facts = { 'f-hokusai': known('2026-12-20') };
  s.last = { remember: 50, posture: 1, aura: 40, quote: 60, fact: 30, freestyle: 20, say: 70 };
  const second = [];
  for (const [i, d] of ['2026-12-24', '2026-12-26', '2026-12-29', '2026-12-31', '2027-01-02'].entries()) {
    const got = kinds(cardsOf(s, d, { rng: dice(i + 1) }));
    assert.equal(got.length, 2);
    assert.equal(got[0], 'posture');
    second.push(got[1]);
  }
  assert.deepEqual(second, ['freestyle', 'fact', 'aura', 'remember', 'quote']);
});

// ---------------------------------------------------------------- caps and piles

test('at most one quote and one new fact in a session, even with swaps and undos', () => {
  const s = newState();
  s.lines = ['a line of mine'];
  let swaps = 0;
  for (const [i, d] of days('2026-12-22', 90).entries()) {
    if (!E.fullSteps(s, d).length) continue;
    const rng = dice(i + 1);
    let last = null;
    play(s, 'full', at(d), {
      rng,
      watch: (a, now) => {
        if (a.card && a.card !== last && rng() < 0.5) { E.swapCard(s, now, rng); swaps += 1; }
        last = a.card;
        for (const kind of ['quote', 'fact']) assert.ok(a.kinds.filter((k) => k === kind).length <= 1, `${d} ${a.kinds}`);
        assert.equal(new Set(a.cards).size, a.cards.length, 'and no card twice');
      },
    });
  }
  assert.ok(swaps > 50);
});

test('nothing repeats until its pile has run out', () => {
  const s = newState();
  s.lines = ['one', 'two', 'three'];
  const shown = { quote: [], fact: [], posture: [], aura: [], freestyle: [], say: [], remember: [] };
  const told = [];       // every fact, as a Fact or as a question
  let i = 0;
  for (const d of days('2027-01-25', 700)) {
    if (!E.blocksOn(s, d).includes('planche')) continue;
    for (const c of cardsOf(s, d, { rng: dice(++i) })) {
      shown[c.kind].push(c.id);
      if (c.kind === 'fact' || c.of) told.push([c.kind, c.of ?? c.id]);
    }
    s.sessions.length = 0;      // only the cards matter here
  }
  const sizes = { quote: 46, posture: 6, aura: 12, freestyle: 150, say: 3 };
  for (const [kind, size] of Object.entries(sizes)) {
    const list = shown[kind];
    assert.ok(list.length > 2 * size, `${kind}: only ${list.length}`);
    for (let from = 0; from + size <= list.length; from += size) {
      assert.equal(new Set(list.slice(from, from + size)).size, size, `${kind}, from card ${from}`);
      assert.notEqual(list[from], list[from - 1], `${kind} twice in a row`);
    }
  }
  // Facts: a question that was asked counts as its fact having come up. I never answer one here.
  assert.ok(shown.fact.length > 200, `${shown.fact.length} facts`);
  const round = new Set();
  for (const [kind, id] of told) {
    if (round.size === 18) round.clear();
    if (kind === 'fact') assert.ok(!round.has(id), id);
    round.add(id);
  }
});

test('a swap shows the next kind, once, and is written down', () => {
  const s = newState();
  E.start(s, 'full', at(WED));
  const a = s.active;
  a.i = a.steps.findIndex((x) => x.ex === 'tuck-planche');
  a.mode = 'work';
  E.logTry(s, 5, a.mark, dice(1));
  assert.equal(a.card.kind, 'posture');
  E.swapCard(s, a.at + 1000, dice(1));
  assert.equal(a.card.kind, 'aura');
  E.swapCard(s, a.at + 2000, dice(1));
  assert.equal(a.card.kind, 'aura', 'only one swap');
  assert.deepEqual(a.swaps, ['posture']);
});

test('Undo keeps the card for the next long rest', () => {
  const s = newState();
  E.start(s, 'full', at(WED));
  const a = s.active;
  a.i = a.steps.findIndex((x) => x.ex === 'tuck-planche');
  a.mode = 'work';
  E.logTry(s, 5, a.mark, dice(1));
  const { id } = a.card;
  for (let n = 0; n < 5; n++) {
    E.undo(s, a.at + 2000);
    assert.equal(a.card, null);
    E.logTry(s, 6, a.at + 4000, dice(n + 2));
    assert.equal(a.card.id, id);
    assert.equal(a.card.at, a.at, 'its countdown starts again');
  }
  assert.deepEqual(a.cards, [id]);
  E.skipRest(s, a.at + 1000);
  E.logTry(s, 5, a.at + 5000, dice(9));
  assert.equal(a.card.kind, 'aura');
});

// ---------------------------------------------------------------- posture

test('a posture move done in a rest is skipped in the posture block at the end', () => {
  const met = new Set();
  for (const d of [WED, '2027-01-13']) {                    // one set of each, and two sets of each
    for (let seed = 1; seed <= 40; seed++) {
      const inRest = [];
      const block = [];
      play(newState(), 'full', at(d), {
        rng: dice(seed),
        watch: (a) => {
          const step = a.steps[a.i];
          if (a.card?.kind === 'posture') inRest.push(a.card);
          if (a.mode === 'work' && step.block === 'posture') block.push(step);
        },
      });
      const all = ['ytw-raises', 'wall-angels', 'chin-tucks', 'back-extension'];
      const gone = inRest.filter((c) => c.block && !c.leaves).map((c) => c.block);
      assert.deepEqual([...new Set(block.map((x) => x.ex))], all.filter((ex) => !gone.includes(ex)), `seed ${seed}`);
      // Only the W of Y-T-W was done, so Y and T are still to do.
      const w = inRest.some((c) => c.id === 'prone-w');
      for (const x of block.filter((b) => b.ex === 'ytw-raises')) assert.equal(x.dose, w ? 'each: Y, T' : 'each: Y, T, W');
      inRest.forEach((c) => met.add(c.id));
    }
  }
  assert.equal(met.size, 6, 'every posture card came up');
});

test('a posture card that I swap away, skip at once or cut short stays in the posture block', () => {
  let [s, a, t] = resting(posture('chin-tuck'));
  E.skipRest(s, t + 3000);
  assert.equal(inBlock(a, 'chin-tucks').length, 1);
  [s, a, t] = resting(posture('chin-tuck'));
  E.swapCard(s, t + 1000, dice(5));
  E.skipRest(s, t + 80000);
  assert.equal(inBlock(a, 'chin-tucks').length, 1);
  [s, a, t] = resting(posture('chin-tuck'));
  E.skipRest(s, t + 25000);
  assert.equal(inBlock(a, 'chin-tucks').length, 0);
  [s, a, t] = resting(posture('chair-ext'));                // 5 s to get there and 45 s of work
  E.skipRest(s, t + 40000);
  assert.equal(inBlock(a, 'back-extension').length, 1);
  [s, a, t] = resting(posture('chair-ext'));
  E.skipRest(s, t + 51000);
  assert.equal(inBlock(a, 'back-extension').length, 0);
});

test('the countdown on a posture card', () => {
  const [, a, t] = resting(posture('pec-stretch'), { seconds: 90 });
  const look = (sec) => { const { word, left } = E.cardClock(a, t + sec * 1000); return `${word} ${left}`; };
  assert.deepEqual([0, 4.9, 5, 29.9, 30, 35, 59.9, 60, 80].map(look),
    ['Get ready 5', 'Get ready 1', 'Hold 25', 'Hold 1', 'Other side 5', 'Hold 25', 'Hold 1', 'Done 0', 'Done 0']);
  const beeps = [];
  for (let ms = 0; ms < 90000; ms += 100) { const b = E.beep(a, t + ms); if (b !== beeps.at(-1)?.[1]) beeps.push([ms / 1000, b]); }
  assert.deepEqual(beeps.filter(([, b]) => b), [[5, 'card-go1'], [30, 'card-end2'], [35, 'card-go3'], [60, 'card-end4'],
    [87, 'rest3'], [88, 'rest2'], [89, 'rest1']]);
  assert.equal(E.cardClock(resting(posture('chin-tuck'))[1], t), null, 'none without seconds');
});

test('every countdown ends before "Breathe", also in a 90 s rest', () => {
  for (const c of DECK.posture.filter((x) => x.seconds)) {
    const [, a, t] = resting({ ...c, kind: 'posture' }, { seconds: 90 });
    assert.equal(E.cardClock(a, t + 60000).word, 'Done', c.id);
  }
  // Swapped in late, only cards that still fit may come.
  for (let seed = 1; seed <= 60; seed++) {
    const [s, a, t] = resting({ id: 'x', kind: 'fact', text: 'x' }, { seconds: 90 });
    a.turn = 5;
    E.swapCard(s, t + 45000, dice(seed));
    assert.equal(a.card.kind, 'posture');
    assert.equal(a.card.seconds, undefined);
  }
});

test('with a sore wrist nothing puts weight on my hands', () => {
  DECK.aura.push({ id: 'test-hands', text: 'x', onHands: true });
  try {
    const deal = (wrist, day) => {
      const seen = new Set();
      for (let seed = 1; seed <= 300; seed++) {
        const s = newState();
        s.pain.wrist = wrist;
        E.start(s, 'full', at(day));
        const a = s.active;
        Object.assign(a, { mode: 'rest', until: a.at + 120000, long: true });
        const rng = dice(seed);
        for (let n = 0; n < 9; n++) seen.add(E.pickCard(s, a.at, rng)?.id);
      }
      return DECK.posture.concat(DECK.aura).filter((c) => c.onHands && seen.has(c.id)).map((c) => c.id);
    };
    const sharp = { first: '2026-12-22', since: '2026-12-22', quietOn: null };
    assert.deepEqual(deal(null, WED), ['pec-stretch', 'test-hands']);
    assert.deepEqual(deal(sharp, WED), []);
    assert.deepEqual(deal({ ...sharp, quietOn: WED }, '2026-12-25'), [], 'the 7 easy days too');
    assert.deepEqual(deal({ ...sharp, quietOn: WED }, '2026-12-30'), ['pec-stretch', 'test-hands']);
  } finally { DECK.aura.pop(); }
});

// ---------------------------------------------------------------- Remember

const HOKUSAI = DECK.fact.find((f) => f.id === 'f-hokusai');
function asked(facts = { 'f-hokusai': known(WED) }, day = WED, time = '18:00') {
  const state = newState();
  state.facts = facts;
  E.start(state, 'full', at(day, time));
  const a = state.active;
  a.i = a.steps.findIndex((x) => x.ex === 'tuck-planche');
  a.mode = 'work';
  E.logTry(state, 5, a.mark, dice(1));
  return [state, a, a.at];
}

test('Remember shows only the question. A tap shows the fact and the two buttons', () => {
  const [s, a, t] = asked();
  assert.equal(a.card.kind, 'remember');
  assert.equal(a.card.text, HOKUSAI.ask);
  assert.ok(!a.card.open);
  E.answerFact(s, true, t + 1000);
  assert.equal(s.facts['f-hokusai'].had, 0, 'no answer before the tap');
  E.swapCard(s, t + 1000, dice(1));
  assert.equal(a.card.kind, 'remember', 'a tap never swaps it');
  E.showFact(s, t + 2000);
  assert.equal(a.card.open, true);
  assert.equal(a.card.fact, HOKUSAI.text);
});

test('"Had it" comes back after 7 days, then 21, then 60. "Lost it" comes back next session', () => {
  let facts = { 'f-hokusai': known(WED) };
  let day = WED;
  const answer = (had, time) => {
    const [s, a, t] = asked(facts, day, time);
    E.showFact(s, t + 1000);
    E.answerFact(s, had, t + 2000);
    E.answerFact(s, !had, t + 3000);                        // the first answer counts
    assert.equal(a.card.answered, true);
    facts = s.facts;
    return facts['f-hokusai'].due;
  };
  const due = (d, time) => asked(structuredClone(facts), d, time)[1].card.kind === 'remember';
  const plancheDay = (d, step) => { while (!E.blocksOn(newState(), d).includes('planche')) d = E.addDays(d, step); return d; };
  for (const wait of [7, 21, 60, 60]) {
    const next = answer(true);
    assert.equal(next, E.addDays(day, wait));
    assert.equal(due(plancheDay(E.addDays(next, -1), -1)), false, 'not a day early');
    day = plancheDay(next, 1);
    assert.equal(due(day), true, day);
  }
  assert.equal(answer(false), day);
  assert.equal(due(day), false, 'not again in the same session');
  assert.equal(due(day, '21:00'), true, 'the next session, even on the same day');
  assert.equal(answer(true, '21:00'), E.addDays(day, 7), 'and it starts again at 7');
});

test('skipping a Remember card, or only looking, counts as neither', () => {
  for (const look of [false, true]) {
    const [s, , t] = asked();
    if (look) E.showFact(s, t + 1000);
    E.skipRest(s, t + 30000);
    const { due, had } = s.facts['f-hokusai'];
    assert.deepEqual([due, had], [WED, 0]);
  }
});

test('a fact is asked from the next session on, and never next to itself', () => {
  const s = newState();
  const first = cardsOf(s, WED);
  const fact = first.find((c) => c.kind === 'fact');
  assert.ok(!kinds(first).includes('remember'));
  const next = cardsOf(s, '2026-12-25', { rng: dice(4) });
  assert.equal(next[0].id, `remember:${fact.id}`);
  assert.notEqual(next.find((c) => c.kind === 'fact').id, fact.id);
  // In the second round of facts too: no fact shares a session with its own question.
  let round = 0;
  for (const [i, d] of days('2026-12-26', 150).entries()) {
    if (!E.fullSteps(s, d).length) continue;
    const ids = cardsOf(s, d, { rng: dice(i + 1) }).map((c) => c.of ?? c.id);
    assert.equal(new Set(ids).size, ids.length, d);
    round += 1;
  }
  assert.ok(round > 60);
});

test('a fact I skipped past or swapped away is not asked later', () => {
  let [s, , t] = resting({ ...HOKUSAI, kind: 'fact' });
  E.skipRest(s, t + 5000);
  assert.deepEqual(s.facts, {});
  [s, , t] = resting({ ...HOKUSAI, kind: 'fact' });
  E.swapCard(s, t + 5000, dice(1));
  E.skipRest(s, t + 90000);
  assert.deepEqual(s.facts, {});
  [s, , t] = resting({ ...HOKUSAI, kind: 'fact' });
  E.skipRest(s, t + 30000);
  assert.equal(s.facts['f-hokusai'].due, WED);
});

test('lost facts are asked first, then the one that waited longest, and a skipped one lets the others by', () => {
  const facts = { 'f-hokusai': known('2026-12-20'), 'f-aura-word': known('2026-12-18'), 'f-cage-433': { ...known('2026-12-22'), lost: true } };
  assert.equal(asked(facts)[1].card.of, 'f-cage-433');
  delete facts['f-cage-433'];
  const [s, a, t] = asked(facts);
  assert.equal(a.card.of, 'f-aura-word');
  E.skipRest(s, t + 5000);
  assert.equal(asked(s.facts, '2026-12-25')[1].card.of, 'f-hokusai');
  assert.equal(asked(s.facts, '2026-12-28')[1].card.of, 'f-aura-word');
});

test('More lists sources only for facts I have had', () => {
  const s = newState();
  assert.deepEqual(E.factsSoFar(s), []);
  s.facts = { 'f-hokusai': known(WED), 'f-gone-from-the-deck': known(WED), 'f-birthdays': known(THU) };
  assert.deepEqual(E.factsSoFar(s).map((f) => f.id), ['f-birthdays', 'f-hokusai']);
});

// ---------------------------------------------------------------- dares

function dareOn(s, day, kind = 'floor', rng = dice(1)) {
  E.start(s, kind, at(day));
  E.endHere(s, at(day) + 60000);
  E.answerPain(s, 'no', at(day) + 60000, rng);
  return s.dare;
}

test('one dare after every session, floor days too, and none twice until all were shown', () => {
  const s = newState();
  const run = (from, n) => days(from, n).map((d, i) => dareOn(s, d, E.fullSteps(s, d).length && i % 2 ? 'full' : 'floor', dice(i + 1)).id);
  const before = run('2026-12-22', 30);
  assert.equal(new Set(before).size, 30);
  const late = DARES.filter((d) => d.afterDays).map((d) => d.id);
  assert.equal(late.length, 8);
  assert.ok(!before.some((id) => late.includes(id)));
});

test('the dares for later join 32 days after the first open, not a day before', () => {
  const met = (day) => {
    const s = newState();
    const seen = new Set();
    for (let i = 0; i < 38; i++) seen.add(dareOn(s, day, 'floor', dice(i + 1)).id);
    return DARES.filter((d) => d.afterDays && seen.has(d.id)).length;
  };
  assert.equal(met(E.addDays('2026-12-22', 31)), 0);
  assert.equal(met(E.addDays('2026-12-22', 32)), 8);
});

// ---------------------------------------------------------------- saves from version 1

test('a version 1 save keeps its sessions, its words and its facts', () => {
  const old = {
    ...newState(), version: 1, lines: ['mine'],
    seen: { 'word:ladder': 1, 'word:x-ray': 2, 'q-old': 1, 'say:mine': 1 },
    facts: { 'f-hokusai': '2026-12-22' },
    sessions: [{ id: 'a', day: '2026-12-22', startedAt: '2026-12-22T18:00:00.000Z', log: [{ ex: 'kick-ups', s: 6, t: 1 }] }],
  };
  for (const key of ['used', 'last']) delete old[key];
  const s = E.upgrade(old);
  assert.equal(s.version, E.VERSION);
  assert.equal(s.seen, undefined);
  assert.deepEqual(s.used, { freestyle: ['ladder', 'x-ray'] });
  assert.equal(E.totalTries(s), 1);
  assert.equal(cardsOf(s, WED)[0].id, 'remember:f-hokusai');
});

test('a version 1 session that was still running goes on in version 2', () => {
  const s = newState();
  E.start(s, 'full', at(WED));
  const { turn, held, ...active } = s.active;
  Object.assign(active, { moves: ['chin-tucks'], i: active.steps.findIndex((x) => x.ex === 'tuck-planche'),
    mode: 'rest', until: active.at + 120000, long: true, card: { id: 'p-wall-angels', kind: 'posture', text: 'x', move: 'wall-angels', at: active.at } });
  const old = JSON.parse(JSON.stringify({ ...s, version: 1, seen: {}, active }));
  delete old.used;
  const now = E.upgrade(old);
  assert.equal(now.active.card, null);
  E.skipRest(now, at(WED) + 5000);
  E.logTry(now, 5, at(WED) + 9000, dice(1));
  assert.equal(now.active.card.kind, 'posture');
});
