// Me, at 80: when he texts, what he says, and when he stands there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../engine.js';
import * as F from '../future.js';
import { FUTURE } from '../plan.js';
import { at, days, dice, newState, past, play, zone } from './help.mjs';

zone('America/Los_Angeles');

// 2026-12-28 is a Monday in the floor weeks. Travel is January 3 to 5.
const MONDAY = '2026-12-28';
const met = (more = {}) => {
  const s = newState();
  F.meet(s, at('2026-12-26'));
  Object.assign(s.future, more);
  return s;
};
const plan = (s, now) => { F.replan(s, now); return s.future.list; };
const on = (list, day) => list.filter((m) => m.day === day);
const time = (m) => new Date(m.at).toTimeString().slice(0, 5);
const times = (s, day, now = at(day, '06:00')) => on(plan(s, now), day).map(time);

// ================================================================ when

test('three texts on a training day, at my time, 5 PM and 8:30 PM', () => {
  assert.deepEqual(times(met(), MONDAY), ['08:00', '17:00', '20:30']);
  assert.deepEqual(times(met({ time: '07:00' }), MONDAY), ['07:00', '17:00', '20:30']);
  assert.deepEqual(times(met({ often: 'once' }), MONDAY), ['08:00']);
});

test('a text too close to the one before it is left out', () => {
  assert.deepEqual(times(met({ time: '14:00' }), MONDAY), ['14:00', '17:00', '20:30']);      // exactly 3 hours
  assert.deepEqual(times(met({ time: '14:01' }), MONDAY), ['14:01', '20:30']);
  assert.deepEqual(times(met({ time: '17:00' }), MONDAY), ['17:00', '20:30']);
  assert.deepEqual(times(met({ time: '18:30' }), MONDAY), ['18:30', '20:30']);               // exactly 2 hours
  assert.deepEqual(times(met({ time: '18:31' }), MONDAY), ['18:31']);
  assert.deepEqual(times(met({ time: '23:00' }), MONDAY), ['23:00']);
});

test('a time after midnight belongs to the day before, because a day starts at 4 AM', () => {
  const [only, ...more] = on(plan(met({ time: '01:00' }), at(MONDAY, '06:00')), MONDAY);
  assert.deepEqual([new Date(only.at).getDate(), time(only), more], [29, '01:00', []]);
});

test('training days only: not on Sundays, not while traveling, not on a day I said it still aches', () => {
  const s = met();
  s.restDays.push('2026-12-30');
  const list = plan(s, at('2026-12-27', '09:00')).filter((m) => m.slot !== 'bye');
  assert.deepEqual([...new Set(list.map((m) => m.day))], [
    '2026-12-28', '2026-12-29', '2026-12-31', '2027-01-01', '2027-01-02',
    '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09',
  ]);
});

test('no texts while a sharp wrist takes the day, and again once it is quiet', () => {
  const s = met();
  s.sessions.push(past(MONDAY, { id: 'a' }));
  s.after = { id: 'a', day: MONDAY, stage: 'pain' };
  E.answerPain(s, 'wrist', at(MONDAY));
  assert.deepEqual(plan(s, at(MONDAY)), []);
  E.answerQuestion(s, 'wrist', true, at('2026-12-30', '07:00'));
  assert.deepEqual(times(s, '2026-12-30', at('2026-12-30', '07:00')), ['08:00', '17:00', '20:30']);
});

test('nothing before we have met, and nothing when he is off', () => {
  assert.deepEqual(plan(newState(), at(MONDAY)), []);
  const s = met();
  assert.ok(plan(s, at(MONDAY, '06:00')).length > 10);
  s.future.on = false;
  assert.equal(F.replan(s, at(MONDAY, '06:00')), true, 'the empty list is news for the mailbox');
  assert.deepEqual([s.future.list, F.mail(s, at(MONDAY, '06:00'))], [[], []]);
});

test('the list never holds more than the mailbox takes', () => {
  const s = met({ time: '05:00' });
  for (const day of days(MONDAY, 60)) assert.ok(plan(s, at(day, '04:00')).length <= 43);
});

// ================================================================ stopping, and coming back

test('Start takes the rest of today out. Ended early, the ones still to come go back in', () => {
  const s = met();
  plan(s, at(MONDAY, '06:00'));
  E.start(s, 'full', at(MONDAY, '07:30'));
  assert.deepEqual(times(s, MONDAY, at(MONDAY, '07:30')), []);
  assert.ok(on(s.future.list, '2026-12-29').length, 'the days after it stay');
  E.endHere(s, at(MONDAY, '07:33'));
  assert.equal(E.kept(s, MONDAY), false);
  assert.deepEqual(times(s, MONDAY, at(MONDAY, '07:33')), ['08:00', '17:00', '20:30']);
  E.start(s, 'full', at(MONDAY, '16:00'));
  F.replan(s, at(MONDAY, '16:00'));
  E.endHere(s, at(MONDAY, '18:00'));       // a forgotten phone: 5 minutes at most
  assert.deepEqual(times(s, MONDAY, at(MONDAY, '18:00')), ['20:30']);
});

test('a kept day stops him, whichever way it was kept', () => {
  for (const kind of ['floor', 'full']) {
    const s = met();
    const end = play(s, kind, at(MONDAY, '09:00'), { rng: dice(3) });
    assert.ok(E.kept(s, MONDAY));
    assert.deepEqual(times(s, MONDAY, end), []);
  }
});

test('pain stops him for the day', () => {
  const s = met();
  const end = play(s, 'full', at(MONDAY, '09:00'), { stopWhen: (a) => a.i === 2 });
  assert.deepEqual(times(s, MONDAY, end), ['17:00', '20:30']);
  E.answerPain(s, 'other', end);
  assert.deepEqual(times(s, MONDAY, end), []);
});

test('"Not today" stops him, names the next day, and is gone tomorrow', () => {
  const s = met();
  plan(s, at(MONDAY, '06:00'));
  assert.equal(F.notToday(s, at(MONDAY, '09:00')), 'All right. Same time tomorrow.');
  assert.deepEqual(times(s, MONDAY, at(MONDAY, '09:00')), []);
  assert.deepEqual(times(s, '2026-12-29'), ['08:00', '17:00', '20:30']);
  assert.ok(!JSON.stringify(s).includes(`"notToday":"${MONDAY}"`), 'nothing remembers it');

  assert.equal(F.notToday(met(), at('2026-12-26')), 'All right. Same time Monday.');       // tomorrow is a Sunday
  assert.equal(F.notToday(met(), at('2027-01-02')), 'All right. Same time Wednesday.');    // Sunday, then travel
  const away = met();
  E.setWeek(away, 'travel', at(MONDAY));
  assert.equal(F.notToday(away, at(MONDAY)), 'All right.');
});

test('after 14 days without opening the app: one goodbye, on a training day, and then silence', () => {
  const s = met();
  const list = plan(s, at(MONDAY, '06:00'));
  const bye = list.at(-1);
  assert.deepEqual([bye.day, time(bye), bye.text], ['2027-01-11', '08:00', F.GOODBYE]);
  assert.equal(list.filter((m) => m.slot === 'bye').length, 1);
  assert.equal(list.filter((m) => m.day >= '2027-01-11').length, 1);
  assert.equal(plan(met(), at('2026-12-27', '06:00')).at(-1).day, '2027-01-11', 'day 14 is a Sunday, so it waits');
  // Opening the app later starts all over.
  assert.equal(times(s, '2027-01-13').length, 3);
  assert.equal(s.future.list.at(-1).day, '2027-01-27');
});

test('in another time zone the times are the local ones, and nothing is said twice in a day', () => {
  const s = met();
  const before = on(plan(s, at(MONDAY, '06:00')), MONDAY)[0].at;
  const noon = at(MONDAY, '12:00');
  F.replan(s, noon);
  try {
    zone('Pacific/Honolulu');          // two hours behind: it is 10 AM again
    assert.equal(F.replan(s, noon), true);
    assert.deepEqual(on(s.future.list, MONDAY).map(time), ['17:00', '20:30']);
    assert.deepEqual(on(s.future.list, '2026-12-29').map(time), ['08:00', '17:00', '20:30']);
    assert.equal(on(s.future.list, '2026-12-29')[0].at - before, 26 * 3600000);
    zone('Asia/Tokyo');                // already tomorrow there
    F.replan(s, noon);
    assert.deepEqual(on(s.future.list, '2026-12-29').map(time), ['08:00', '17:00', '20:30']);
    assert.equal(on(s.future.list, '2026-12-29')[0].at - before, 7 * 3600000);
  } finally { zone('America/Los_Angeles'); }
});

test('the clocks change, his times do not', () => {
  const list = plan(met(), at('2027-03-12', '06:00'));       // the United States change on March 14
  assert.deepEqual([...new Set(list.map(time))].sort(), ['08:00', '17:00', '20:30']);
});

test('planning again changes nothing by itself, so the mailbox is left alone', () => {
  const s = met();
  assert.equal(F.replan(s, at(MONDAY, '06:00')), true);
  for (const t of ['06:01', '07:59', '08:00', '08:01', '12:00', '17:30', '23:00']) assert.equal(F.replan(s, at(MONDAY, t)), false, t);
  assert.equal(F.replan(s, at('2026-12-29', '06:00')), true, 'a new day, so one more day at the end');
});

// ================================================================ what

const MINE = `MORNING
one
two
three

AFTERNOON
four

NIGHT
five
six
DATES
12/29 | a special one
2/30 | no such day
1/12 First climbing day.`;

test('"His lines" are read word for word, and a mistake is said in plain words', () => {
  const r = F.readLines(MINE);
  assert.deepEqual([r.first, r.second, r.last, r.dates], [['one', 'two', 'three'], ['four'], ['five', 'six'], { '12-29': 'a special one' }]);
  assert.deepEqual(r.mistakes, ['Line 14: write it like 1/12 | First climbing day.', 'Line 15: write it like 1/12 | First climbing day.']);
  assert.deepEqual(F.readLines('hello\nMorning:\n  “It’s you.” \n').first, ['“It’s you.”']);
  assert.match(F.readLines('hello').mistakes[0], /^Line 1: put MORNING/);
  assert.match(F.readLines(`NIGHT\n${'x'.repeat(161)}`).mistakes[0], /^Line 2: it is longer than 160/);
  assert.deepEqual(F.readLines('').mistakes, []);
});

test('no line comes back until its list has run out', () => {
  const s = met({ lines: MINE });
  const said = { first: [], last: [] };
  for (const day of days(MONDAY, 40)) {
    F.replan(s, at(day, '06:00'));
    for (const m of on(s.future.list, day)) said[m.slot]?.push(m.text);
    F.replan(s, at(day, '23:00'));
  }
  const plain = said.first.filter((t) => t !== 'a special one');
  assert.ok(plain.length > 20);
  for (let i = 0; i + 3 <= plain.length; i += 3) assert.deepEqual(plain.slice(i, i + 3).sort(), ['one', 'three', 'two']);
  for (let i = 0; i + 2 <= said.last.length; i += 2) assert.deepEqual(said.last.slice(i, i + 2).sort(), ['five', 'six']);
  for (let i = 1; i < plain.length; i++) assert.notEqual(plain[i], plain[i - 1]);
});

test('a line that was never sent is not used up', () => {
  const s = met({ lines: MINE });
  assert.equal(plan(s, at(MONDAY, '06:00'))[0].text, 'one');
  F.notToday(s, at(MONDAY, '07:00'));
  F.replan(s, at(MONDAY, '07:00'));
  s.future.lines = MINE.replace(/DATES[^]*/, '');
  assert.equal(on(plan(s, at('2026-12-29', '06:00')), '2026-12-29')[0].text, 'one');
});

test('a dated line wins on the first text of its day, and uses up no other line', () => {
  const s = met({ lines: MINE });
  const list = plan(s, at(MONDAY, '06:00'));
  assert.deepEqual(list.filter((m) => m.slot === 'first').slice(0, 4).map((m) => m.text), ['one', 'a special one', 'two', 'three']);
  assert.deepEqual(on(list, '2026-12-29').slice(1).map((m) => m.text), ['four', 'six']);
  assert.ok(!plan(met({ lines: 'DATES\n12/27 | on a Sunday' }), at('2026-12-26', '06:00')).some((m) => m.text === 'on a Sunday'));
});

test('without lines of mine he uses his own, and a list I left empty too', () => {
  const list = on(plan(met(), at(MONDAY, '06:00')), MONDAY);
  assert.deepEqual(list.map((m) => m.text), [F.LINES.first[0], F.LINES.second[0], F.LINES.last[0]]);
  assert.equal(on(plan(met({ lines: 'MORNING\nmine' }), at(MONDAY, '06:00')), MONDAY).at(-1).text, F.LINES.last[0]);
});

test('the title is his name, and the test names my time', () => {
  const s = met();
  plan(s, at(MONDAY, '06:00'));
  assert.equal(F.mail(s, at(MONDAY, '06:00'))[0].title, 'You, at 80');
  s.future.name = 'Turtle';
  assert.equal(F.mail(s, at(MONDAY, '06:00'))[0].title, 'Future Turtle');
  assert.equal(F.testLine(s), 'It works. See you at 8.');
  s.future.time = '17:00';
  assert.equal(F.testLine(s), 'It works. See you at 5.');
  s.future.time = '06:45';
  assert.equal(F.testLine(s), 'It works. See you at 6:45.');
  assert.deepEqual([0, 720, 480, 1230].map(F.niceTime), ['12:00 AM', '12:00 PM', '8:00 AM', '8:30 PM']);
});

test('only times and words go to the mailbox', () => {
  const s = E.checkFile(readFileSync(new URL('./save-v3.json', import.meta.url), 'utf8')).data;
  s.active = null;
  s.pain.other = null;
  F.meet(s, at(MONDAY, '06:00'));
  s.future.letter = s.future.draft = 'A secret. Another one.';
  F.replan(s, at(MONDAY, '06:00'));
  const box = F.mail(s, at(MONDAY, '06:00'));
  assert.ok(box.length > 20);
  for (const m of box) {
    assert.deepEqual(Object.keys(m), ['at', 'title', 'text']);
    assert.ok([...Object.values(F.LINES).flat(), F.GOODBYE].includes(m.text) && m.title === 'You, at 80');
  }
});

test('a text that is due stays in for as long as it can still be sent, unless I have answered', () => {
  const s = met();
  F.replan(s, at(MONDAY, '06:00'));
  const first = (t) => { F.replan(s, at(MONDAY, t)); return F.mail(s, at(MONDAY, t))[0].at === at(MONDAY, '08:00'); };
  assert.deepEqual(['08:05', '08:44', '08:45'].map(first), [true, true, false]);
  const quick = met();
  F.replan(quick, at(MONDAY, '06:00'));
  F.replan(quick, at(MONDAY, '08:01'));
  F.notToday(quick, at(MONDAY, '08:01'));
  F.replan(quick, at(MONDAY, '08:01'));
  assert.ok(F.mail(quick, at(MONDAY, '08:01'))[0].at > at(MONDAY, '23:00'));
});

test('the 1 on the icon stays until the day is done, and goes on a later day', () => {
  const s = met();
  F.replan(s, at(MONDAY, '06:00'));
  assert.equal(F.badgeStays(s, at(MONDAY, '06:00')), false);
  F.replan(s, at(MONDAY, '08:10'));
  assert.equal(F.badgeStays(s, at(MONDAY, '08:10')), true);
  F.replan(s, at('2026-12-29', '07:00'));
  assert.equal(F.badgeStays(s, at('2026-12-29', '07:00')), false);
  F.replan(s, at('2026-12-29', '09:00'));
  assert.equal(F.badgeStays(s, at('2026-12-29', '09:00')), true);
  F.notToday(s, at('2026-12-29', '09:00'));
  assert.equal(F.badgeStays(s, at('2026-12-29', '09:00')), false);
});

// ================================================================ meeting him, and the visit

test('the label is on Home for three different days, then it moves to More', () => {
  const s = newState();
  const seen = ['2026-12-24', '2026-12-24', '2026-12-26', '2026-12-29', '2026-12-29', '2026-12-30'].map((d) => F.knocks(s, at(d)));
  assert.deepEqual(seen, [true, true, true, true, true, false]);
  F.meet(s, at('2026-12-31'));
  assert.equal(F.knocks(s, at('2026-12-31')), false);
});

test('he stands there the first time I open the app on a training day, before I have trained', () => {
  const s = met();
  const due = (day, t = '09:00') => { F.replan(s, at(day, t)); return F.visitDue(s, at(day, t)); };
  assert.equal(due('2026-12-26'), false, 'we met today');
  assert.equal(due('2026-12-27'), false, 'a Sunday');
  assert.equal(due(MONDAY), true);
  F.comeIn(s, at(MONDAY, '09:00'));
  assert.equal(due(MONDAY, '10:00'), false, 'once a day');
  E.start(s, 'floor', at('2026-12-29', '09:00'));
  assert.equal(due('2026-12-29'), false, 'a session is unfinished');
  E.endHere(s, at('2026-12-29', '09:01'));
  assert.equal(due('2026-12-29'), false, 'I have trained');
  assert.equal(due('2027-01-04'), false, 'traveling');
  s.pain.other = { since: '2027-01-05', asked: null };
  assert.equal(due('2027-01-06'), false, 'the question about the pain comes first');
  s.pain.other = null;
  assert.equal(due('2027-01-06'), true);
  s.future.on = false;
  assert.equal(due('2027-01-06'), false);
});

test('the line on the screen is the line from the message', () => {
  const s = met({ lines: MINE });
  const say = (t, tapped) => { F.replan(s, at(MONDAY, t)); return F.comeIn(s, at(MONDAY, t), tapped).line; };
  assert.equal(say('07:00'), 'one', 'what he is about to text');
  assert.equal(say('09:00'), 'one');
  assert.equal(say('18:00'), 'four');
  assert.equal(say('21:00', `${at(MONDAY, '08:00')}`), 'one', 'an older message, tapped late');
  assert.equal(say('21:00', 'now'), 'It works. See you at 8.');
  assert.equal(say('21:00', 'nonsense'), 'five');
  F.replan(s, at('2027-01-11', '09:00'));
  assert.equal(F.comeIn(s, at('2027-01-11', '09:00'), `${at('2027-01-11', '08:00')}`).line, F.GOODBYE);
});

test('every fifth visit he reads one sentence of my letter back, word for word, in order', () => {
  const letter = 'I want the shoulders, e.g. for the planche.  Why? Because it’s fun!\nThat is all\n...\n';
  assert.deepEqual(F.sentences(letter), ['I want the shoulders, e.g. for the planche.', 'Why?', 'Because it’s fun!', 'That is all']);
  const s = met({ letter });
  const read = Array.from({ length: 25 }, () => F.comeIn(s, at(MONDAY)).letter);
  assert.deepEqual(read.map((x, i) => x && i + 1).filter(Boolean), [5, 10, 15, 20, 25]);
  assert.deepEqual(read.filter(Boolean), [...F.sentences(letter), F.sentences(letter)[0]]);
  assert.equal(F.comeIn(met({ visits: 4 }), at(MONDAY)).letter, null, 'no letter');
  const long = met({ letter, visits: 4, lines: `MORNING\n${'x '.repeat(50)}x` });
  assert.equal(F.comeIn(long, at(MONDAY)).letter, null, 'no room next to a long line');
  long.future.lines = '';
  assert.equal(F.comeIn(long, at('2026-12-29')).letter, F.sentences(letter)[0], 'so it comes the next time');
});

test('he says thanks at most every third kept day', () => {
  const s = met();
  const got = [];
  for (const day of days(MONDAY, 12)) {
    if (E.kindOfDay(s, day) !== 'train') continue;
    const end = play(s, 'floor', at(day), { rng: dice(2) });
    E.answerPain(s, 'no', end);
    got.push(F.thanksFor(s, end));
    assert.equal(F.thanksFor(s, end), got.at(-1), 'the same one when asked twice');
  }
  assert.deepEqual(got, [F.THANKS[0], null, null, F.THANKS[1], null, null, F.THANKS[2], null, null].slice(0, got.length));
  const sore = met();
  const end = play(sore, 'floor', at(MONDAY));
  E.answerPain(sore, 'other', end);
  assert.equal(F.thanksFor(sore, end), null);
  assert.equal(F.thanksFor(newState(), end), null);
});

// ================================================================ the plan, and older saves

test('a wrong time in FUTURE is said in plain words', () => {
  const was = FUTURE.second;
  for (const bad of ['17', '5 PM', '13:00 PM', '25:00', '', undefined]) {
    FUTURE.second = bad;
    assert.equal(E.planMistake(), `"${bad}" in FUTURE is not a time like 8:00 AM.`);
  }
  FUTURE.second = '17:00';
  assert.equal(E.planMistake(), null);
  FUTURE.second = was;
  assert.deepEqual(['12:00 AM', '12:30 PM', '8:00 am', '08:05', '23:59'].map(E.minuteOf), [0, 750, 480, 485, 1439]);
});

test('a version 3 save loads with everything in it, and he has not been here yet', () => {
  const text = readFileSync(new URL('./save-v3.json', import.meta.url), 'utf8');     // written by version 3 itself, with made-up training
  const old = JSON.parse(text);
  assert.equal(old.version, 3);
  const found = E.checkFile(text);
  assert.equal(found.ok, true);
  const s = found.data;
  assert.equal(s.version, 4);
  for (const key of Object.keys(old)) if (key !== 'version') assert.deepEqual(s[key], old[key], key);
  assert.deepEqual(s.future, E.fresh().future);
  assert.ok(s.sessions.length === 3 && s.finds.length === 3 && s.active);
  F.replan(s, s.active.savedAt);
  assert.deepEqual(E.upgrade(JSON.parse(JSON.stringify(s))), s);
  // And a broken one is put right.
  assert.deepEqual(E.upgrade({ ...old, version: 4, future: { list: 'x', said: null } }).future, E.fresh().future);
});
