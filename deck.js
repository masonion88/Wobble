// deck.js: every rest card and every dare.
//
// To add a card, copy a line, change the words, and give it a new id.
// The id only has to be different from the others. Never reuse an old one.

// The small line under each card. Leave '' for none.
export const KINDS = {
  posture:   { title: 'Posture',   how: '' },
  aura:      { title: 'Aura',      how: '' },
  quote:     { title: 'Quote',     how: 'Say it your way, or argue with it out loud.' },
  fact:      { title: 'Fact',      how: 'Say it back out loud.' },
  remember:  { title: 'Remember',  how: 'Answer out loud.' },
  freestyle: { title: 'Freestyle', how: 'Rap on this word.' },
  say:       { title: 'Say it',    how: 'Tell it out loud in 60 seconds.' },
};

export const DECK = {

  // Light moves only. "move" is the id of the same exercise in plan.js:
  // if you do it here, the posture block at the end skips it.
  posture: [
    { id: 'p-chin-tucks', move: 'chin-tucks', text: '10 chin tucks. Slide the chin straight back, hold 3 s.' },
    { id: 'p-wall-angels', move: 'wall-angels', text: '10 slow wall angels. Low back and wrists stay on the wall.' },
  ],

  aura: [
    { id: 'a-silent-set', text: 'Land the next set without a sound.' },
    { id: 'a-stand-still', text: 'Stand tall, hands still, eyes on one spot, for ten slow breaths.' },
  ],

  // "from" is where the quote comes from.
  quote: [
    { id: 'q-seven-eight', text: 'Fall seven times, stand up eight.', from: 'Japanese proverb' },
    { id: 'q-thousand-li', text: 'A journey of a thousand li begins beneath your feet.', from: 'Tao Te Ching, chapter 64' },
  ],

  // "ask" is the question that comes back on a later day as a Remember card.
  fact: [
    { id: 'f-yushan', text: 'Yushan, the highest mountain in Taiwan, is 3,952 metres high.', ask: 'How high is Yushan?' },
    { id: 'f-shell', text: "A turtle's shell is part of its skeleton. The ribs and the spine have grown into it.", ask: "Which bones are part of a turtle's shell?" },
  ],

  // One plain word each.
  freestyle: `
    ladder soup receipt bucket window pencil elevator sandwich umbrella candle
    bridge hammer pillow ticket garage mirror blanket kettle basket staircase
    lemon mattress whistle ladle suitcase curtain helmet anchor noodle zipper
    parachute doorbell magnet shovel backpack cactus calendar compass drawer envelope
    faucet guitar honey iceberg jacket keyboard lantern mailbox napkin onion
    padlock quilt radio sidewalk telescope vacuum wallet yogurt accordion balcony
    cardboard dentist engine fence glove harbor igloo jukebox ketchup lighthouse
    mustache needle orchard pancake raincoat saddle toaster trampoline violin wheelbarrow
    apron bicycle chimney dumpling elbow feather goldfish hinge ink jigsaw
    kite lobster microwave notebook oven peanut rocket scissors tractor tunnel
    vest waffle x-ray yo-yo zebra asphalt broom cork dice eraser
    freezer gravel hose ivy jar kneecap lamp mop nail oar
    pickle rope sponge tent thermos tire vase wagon washcloth bandage
    battery bench brick button carpet clock couch crayon drum escalator
    flashlight fork fridge gutter hallway matchbox pebble puddle sock teapot
  `.trim().split(/\s+/),
};

// One of these shows on the last screen of a session.
// It should make someone's day lighter, mine or theirs.
// It never embarrasses or tricks anyone.
export const DARES = [
  { id: 'd-specific-thanks', text: 'Thank someone for one exact thing they did this week.' },
  { id: 'd-best-seat', text: 'Leave the best seat for somebody else.' },
];
