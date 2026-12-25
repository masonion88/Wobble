// plan.js: all the training numbers. This is the file to edit.
//
// HOW TO CHANGE A NUMBER (from the phone is fine)
//   1. Find the exercise in the list called EXERCISES below.
//   2. Change only the number. Leave commas, quotes and brackets as they are.
//   3. Commit to main. The app picks it up the next time it opens with internet.
//   A slip is no disaster: the app keeps running the version before, and Home says what is wrong.
//
// WHAT THE WORDS MEAN
//   sets: 3            how many times
//   seconds: 30        how long. [30, 45] means "30 to 45": it beeps at 30, stops at 45
//   reps: 10           how many. [6, 8] means "6 to 8"
//   tries: [10, 15]    at least 10. "Enough" shows up after 10. It moves on after 15
//   minutes: 20        how long a drill takes. timer: true shows a clock for it
//   rest: 60           seconds of rest between sets. A rest of 90 or more shows a card
//   cue                the one line you read before the set
//   parts              does the set once for each part
//
// THE FOUR TYPES
//   'hold'   5 s to get ready, then a countdown, then a beep
//   'reps'   a big number and "Done"
//   'tries'  you count out loud, then tap the seconds
//   'check'  a drill, with a clock or without, and "Done"
//
// SMALL SWITCHES
//   counts: true       each set goes into the total tries
//   onHands: true      left out while a wrist is sharp
//   gentle: true       allowed again in the 7 easy days after that
//   on: false          switched off. Change it to true to use it
//   setup: 15          seconds to get into place before the first set

// ---------------------------------------------------------------- numbers

export const SETTINGS = {
  getReady: 5,             // seconds before every hold
  changeover: 15,          // seconds between two exercises when one of them runs on the clock
  cardFrom: 90,            // a rest this long (or longer) shows a card
  breathe: 30,             // the last seconds of that rest only say "Breathe"
  factDays: [7, 21, 60],   // "Had it": the days until a fact is asked again, longer each time
  secondsPerRep: 3,        // used only to work out "About 45 min"
  secondsPerStep: 10,      // used only to work out "About 45 min"
  keepsDayMinutes: 10,     // training this long keeps the day
  easyWristDays: 7,        // days of leans and wall holds only, after a sharp wrist
  fingerHours: 48,         // hours before it asks "Still sore?"
};

// ---------------------------------------------------------------- dates
// Each line runs until the next one starts. The last line runs for good.
// week is one of: 'floor', 'travel', 'gym'

export const PHASES = [
  { from: '2026-12-22', week: 'floor' },   // floor weeks, to Jan 2
  { from: '2027-01-03', week: 'travel' },  // travel, Jan 3 to 5
  { from: '2027-01-06', week: 'floor' },   // floor, no gym, Jan 6 to 10
  { from: '2027-01-11', week: 'gym' },     // gym weeks, first gym, to Jan 24
  { from: '2027-01-25', week: 'gym' },     // gym weeks, second gym, to May 11, then it stays here
];

// The first season on the wall. When the last day is trained or over, the wall offers "Print it".
export const SEASON = { from: '2026-12-25', to: '2027-01-23' };

// ---------------------------------------------------------------- future me
// When he texts on a training day. Write a time like '8:00 AM'.
// More > Future me can set another first time. The words he uses are there too.

export const FUTURE = {
  first: '8:00 AM',
  second: '5:00 PM',   // left out when it is less than 3 hours after the first
  last: '8:30 PM',     // always about the 10-minute floor. Left out when it is less than 2 hours after the one before it
};

// ---------------------------------------------------------------- weeks
// The names come from BLOCKS below. An empty list [] is a rest day.

export const WEEKS = {
  floor: {
    mon: ['warm-up', 'handstand', 'planche', 'posture'],
    tue: ['warm-up', 'handstand', 'hspu', 'core', 'posture'],
    wed: ['warm-up', 'handstand', 'planche', 'posture'],
    thu: ['warm-up', 'handstand', 'hspu', 'core', 'posture'],
    fri: ['warm-up', 'handstand', 'planche', 'posture'],
    sat: ['warm-up', 'handstand', 'hspu', 'core', 'posture'],
    sun: [],
  },
  gym: {
    mon: ['warm-up', 'handstand', 'planche', 'hspu', 'posture'],
    tue: ['warm-up', 'handstand-short', 'climb-technique'],
    wed: ['warm-up', 'handstand', 'planche', 'hspu', 'posture'],
    thu: ['warm-up', 'handstand-short', 'climb-projecting'],
    fri: ['warm-up', 'handstand', 'planche', 'posture'],
    sat: ['warm-up', 'handstand-short', 'climb-dynamic'],
    sun: [],
  },
  // On travel days only the floor is offered, and no day is ever a miss.
  travel: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] },
};

// ---------------------------------------------------------------- blocks
// What each block does, in order. label is the word on the Start button.
// To change one exercise inside one block only, write it like this:
//   { id: 'wall-hold', dose: { sets: 1, seconds: 30 } }

export const BLOCKS = {
  'warm-up': {
    label: '',
    items: [
      'wrist-circles', 'finger-stretches', 'palm-rocks', 'wrist-push-ups',
      'scapula-push-ups', 'pike-shrugs', 'wall-slides', 'easy-wall-hold',
      { id: 'traverse', climbDaysOnly: true },
    ],
  },
  'handstand': {
    label: 'Handstand',
    items: [
      'wall-hold', 'heel-pulls',
      { id: 'cartwheel-bails', firstSessions: 5 },   // only in the first 5 sessions
      'kick-ups',
    ],
  },
  'handstand-short': {
    label: 'Handstand',
    items: [
      { id: 'wall-hold', dose: { sets: 1, seconds: 30 } },
      { id: 'cartwheel-bails', firstSessions: 5 },
      { id: 'kick-ups', dose: { tries: 10, seconds: 3 } },
    ],
  },
  'hspu': { label: 'HSPU', items: ['wall-hspu'] },
  'planche': {
    label: 'Planche',
    items: ['planche-lean', 'tuck-planche', 'pseudo-planche-push-ups', 'hollow-hold'],
  },
  'core': { label: 'Core', items: ['hollow-hold', 'tuck-l-sit', 'dead-hang'] },
  'posture': {
    label: '',
    floorWeekSets: 1,      // in floor weeks: one set of each instead of two
    items: [
      'ytw-raises', 'wall-angels', 'chin-tucks', 'back-extension',
      { id: 'band-pull-aparts', on: false },
      { id: 'face-pulls', on: false },
      { id: 'dead-hang', dose: { sets: 2, seconds: 30 }, on: false },
    ],
  },
  'climb-technique': { label: 'Easy climbing', climb: true, items: ['quiet-drills', 'smooth-v2s'] },
  'climb-projecting': { label: 'Climbing projects', climb: true, items: ['v3-projects', 'v4-attempt'] },
  'climb-dynamic': { label: 'Dynamic climbing', climb: true, items: ['easy-dynos', 'one-v3'] },
};

// ---------------------------------------------------------------- the floor
// "Just the floor". It always ends when its clock says 10:00.

export const FLOOR = {
  minutes: 10,
  start: [
    { id: 'wrist-circles', dose: { sets: 1, seconds: 60 }, parts: null },
    { id: 'palm-rocks', type: 'hold', dose: { sets: 1, seconds: 60 }, parts: null, setup: 0 },
    { id: 'wall-hold', dose: { sets: 2, seconds: 30 }, rest: 30 },
    { id: 'cartwheel-bails', firstSessions: 5 },
  ],
  untilTheEnd: ['kick-ups'],                                  // repeats until 10:00
  noHands: ['hollow-hold', 'wall-angels', 'chin-tucks'],      // instead, while a wrist is sharp
};

// ---------------------------------------------------------------- exercises

export const EXERCISES = {

  // --- warm-up ---
  'wrist-circles': {
    name: 'Wrist circles', type: 'hold',
    dose: { sets: 1, seconds: 30 }, parts: ['One way', 'The other way'], rest: 0,
    cue: 'Slow and wide.',
  },
  'finger-stretches': {
    name: 'Finger stretches', type: 'hold',
    dose: { sets: 1, seconds: 30 }, parts: ['One way', 'The other way'], rest: 0, setup: 0,
    cue: 'Gentle pull, no pain.',
  },
  'palm-rocks': {
    name: 'Palm rocks', type: 'reps',
    dose: { sets: 1, reps: 10 }, parts: ['Fingers forward', 'Fingers back'], rest: 0,
    cue: 'Rock the weight slowly over the wrists.', onHands: true,
  },
  'wrist-push-ups': {
    name: 'Wrist push-ups', type: 'reps',
    dose: { sets: 1, reps: 10 }, rest: 0,
    cue: 'Fingers stay down, palms lift.', onHands: true,
  },
  'scapula-push-ups': {
    name: 'Scapula push-ups', type: 'reps',
    dose: { sets: 1, reps: 10 }, rest: 0,
    cue: 'Arms straight. Only the shoulder blades move.', onHands: true,
  },
  'pike-shrugs': {
    name: 'Pike shrugs', type: 'reps',
    dose: { sets: 1, reps: 10 }, rest: 0,
    cue: 'Arms straight. Push the floor away, then sink.', onHands: true,
  },
  'wall-slides': {
    name: 'Wall slides', type: 'hold',
    dose: { sets: 1, seconds: 30 }, rest: 0,
    cue: 'Forearms stay on the wall.',
  },
  'easy-wall-hold': {
    name: 'Easy wall handstand', type: 'hold',
    dose: { sets: 2, seconds: 20 }, rest: 20,
    cue: 'Chest to the wall. Breathe.', onHands: true, gentle: true,
  },
  'traverse': {
    name: 'Easy traversing', type: 'check',
    dose: { minutes: 10, timer: true }, rest: 0,
    cue: 'V0 to V1, sideways, quiet feet.', onHands: true,
  },

  // --- handstand ---
  'wall-hold': {
    name: 'Chest-to-wall hold', type: 'hold',
    dose: { sets: 2, seconds: [30, 45] }, rest: 60,
    cue: 'Press through the fingers, push the floor away.', onHands: true, gentle: true,
  },
  'heel-pulls': {
    name: 'Heel pulls off the wall', type: 'tries',
    dose: { tries: 5, seconds: 5 }, rest: 0,
    cue: 'Let the fingers pull the heels off. Count out loud.', onHands: true, counts: true,
  },
  'cartwheel-bails': {
    name: 'Cartwheel bails', type: 'reps',
    dose: { sets: 1, reps: 5 }, rest: 0,
    cue: 'Turn one hand and step out.', onHands: true,
  },
  'kick-ups': {                       // the turtle's pose comes from the best one of these
    name: 'Freestanding kick-ups', type: 'tries',
    dose: { tries: [10, 15], seconds: 3 }, rest: 20,
    cue: 'Scissor one leg, pause, then close. Count out loud.', onHands: true, counts: true,
  },

  // --- handstand push-ups ---
  'wall-hspu': {
    name: 'Chest-to-wall HSPU', type: 'reps',
    dose: { sets: 3, reps: 5 }, rest: 90,
    cue: 'Slow on the way down.', onHands: true, counts: true,
  },

  // --- planche ---
  'planche-lean': {
    name: 'Planche lean', type: 'hold',
    dose: { sets: 3, seconds: 20 }, rest: 60,
    cue: 'Shoulders past wrists, arms locked, upper back round.',
    onHands: true, gentle: true, counts: true,
  },
  'tuck-planche': {
    name: 'Tuck planche', type: 'tries',
    dose: { tries: [6, 8], seconds: [5, 8] }, rest: 120,
    cue: 'Stop when arms bend or back flattens.', onHands: true, counts: true,
  },
  'pseudo-planche-push-ups': {
    name: 'Pseudo planche push-ups', type: 'reps',
    dose: { sets: 3, reps: [6, 8] }, rest: 90,
    cue: 'Lean first, then bend. Keep the lean.', onHands: true, counts: true,
  },
  'hollow-hold': {
    name: 'Hollow hold', type: 'hold',
    dose: { sets: 3, seconds: 30 }, rest: 45,
    cue: 'Low back stays on the floor.',
  },

  // --- core ---
  'tuck-l-sit': {
    name: 'Tuck L-sit', type: 'hold',
    dose: { sets: 3, seconds: 15 }, rest: 45,
    cue: 'Arms locked, shoulders down.', onHands: true,
  },
  'dead-hang': {
    name: 'Dead hang', type: 'hold',
    dose: { sets: 3, seconds: 30 }, rest: 45, skip: 'No bar',
    cue: 'Let the shoulders open.', onHands: true,
  },

  // --- posture ---
  'ytw-raises': {
    name: 'Prone Y-T-W raises', type: 'reps',
    dose: { sets: 2, reps: 10, each: 'each: Y, T, W' }, rest: 0, repSeconds: 9,
    cue: 'Thumbs up, forehead down.',
  },
  'wall-angels': {
    name: 'Wall angels', type: 'reps',
    dose: { sets: 2, reps: 10 }, rest: 0,
    cue: 'Low back and wrists stay on the wall.',
  },
  'chin-tucks': {
    name: 'Chin tucks', type: 'reps',
    dose: { sets: 2, reps: 10, each: 'hold each 3 s' }, rest: 0, repSeconds: 5,
    cue: 'Slide the chin straight back.',
  },
  'back-extension': {
    name: 'Upper back extension', type: 'hold',
    dose: { sets: 1, seconds: 60 }, rest: 0,
    cue: 'Over a chair or roller. Open the upper back, not the low back.',
  },
  'band-pull-aparts': {
    name: 'Band pull-aparts', type: 'reps',
    dose: { sets: 2, reps: 15 }, rest: 0,
    cue: 'Arms straight, squeeze behind.',
  },
  'face-pulls': {
    name: 'Face pulls', type: 'reps',
    dose: { sets: 2, reps: 15 }, rest: 0,
    cue: 'Pull to the forehead, thumbs back.',
  },

  // --- climbing: plain checks for now. Without timer: true the minutes are only a guess ---
  'quiet-drills': {
    name: 'Drills on V0 to V2', type: 'check',
    dose: { minutes: 20, timer: true }, rest: 0,
    cue: 'Silent feet. Hover the hand before grabbing. Straight arms. Flag every problem.', onHands: true,
  },
  'smooth-v2s': {
    name: '6 to 8 smooth V2s', type: 'check',
    dose: { minutes: 20 }, rest: 0,
    cue: 'Climb each one as if it were easy.', onHands: true,
  },
  'v3-projects': {
    name: '3 or 4 V3s', type: 'check',
    dose: { minutes: 40 }, rest: 0,
    cue: 'A few tries each. Rest 3 min between tries.', onHands: true,
  },
  'v4-attempt': {
    name: 'One V4 attempt', type: 'check',
    dose: { minutes: 5 }, rest: 0,
    cue: 'Stop when feet get sloppy.', onHands: true,
  },
  'easy-dynos': {
    name: 'Easy dynos and catches', type: 'check',
    dose: { minutes: 20, timer: true }, rest: 0,
    cue: 'V0 to V2. Land still and quiet.', onHands: true,
  },
  'one-v3': {
    name: 'One V3', type: 'check',
    dose: { minutes: 30, timer: true }, rest: 0,
    cue: 'Stay on the same one.', onHands: true,
  },
};
