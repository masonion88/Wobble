// deck.js: every rest card and every dare.
//
// HOW TO ADD ONE
//   1. Copy a line, change the words, give it a new id.
//   2. The id has to be different from all the others. Never change or reuse
//      an old one: the phone uses it to know what you have seen.
//   3. Text with an ' in it goes inside " ". Text with both goes inside ` `.
//
// QUOTES AND FACTS ARE CHECKED AGAINST A SOURCE
//   Never write one from memory. Find the source, look at it, then add it.
//
// Nothing here repeats until its pile has run out.

// The heading of each card, and the small line under it. '' means none.
export const KINDS = {
  posture:   { title: 'Posture',   how: "Easy. This isn't a set." },
  aura:      { title: 'Aura',      how: '' },
  quote:     { title: 'Quote',     how: 'Say it your way, or argue with it.' },
  fact:      { title: 'Fact',      how: "Now say it back like you're telling a friend." },
  remember:  { title: 'Remember',  how: '' },
  freestyle: { title: 'Freestyle', how: 'Rap on this word.' },
  say:       { title: 'Say it',    how: 'Tell it out loud in 60 seconds.' },
};

export const DECK = {

  // Light moves only. They must never tire the next set.
  //   seconds: 45      shows a countdown. sides: 2 does it once for each side
  //   block            the same move in plan.js. Done here, the posture block skips it
  //   leaves           what is still left to do there, when this is only a part of it
  //   onHands: true    left out while a wrist is sore
  posture: [
    { id: 'chin-tuck', text: 'Chin tucks', dose: '10 slow, hold each 3 s', block: 'chin-tucks' },
    { id: 'wall-angel', text: 'Wall angels', dose: '10 slow, ribs down', block: 'wall-angels' },
    { id: 'wall-stand', text: 'Stand against the wall', dose: '45 s: heels, hips, upper back and head touching', seconds: 45 },
    { id: 'pec-stretch', text: 'Chest stretch on a door frame', dose: '25 s each side', seconds: 25, sides: 2, onHands: true },
    { id: 'chair-ext', text: 'Upper back over a chair', dose: '45 s, hands behind the head', seconds: 45, block: 'back-extension' },
    { id: 'prone-w', text: 'Face-down W raises', dose: '10 light, squeeze and lower', block: 'ytw-raises', leaves: 'each: Y, T' },
  ],

  // Control, not showing off. No score and no points.
  aura: [
    { id: 'a-silent-landing', text: 'Next set: come down without a sound.' },
    { id: 'a-half-speed', text: 'Walk to your spot at half speed. One still breath. Then go.' },
    { id: 'a-hands-off-face', text: "Finish the next set, stand up, and don't touch your face or hair until the one after." },
    { id: 'a-mirror', text: "Face a mirror, relaxed face, 20 seconds. Smile only if something's funny." },
    { id: 'a-name-and-silence', text: "Say your name and one sentence you mean. Then three full seconds of silence. Don't fill them." },
    { id: 'a-low-voice', text: 'Say one sentence from low in your chest. Say it again, slower than feels normal.' },
    { id: 'a-stand-tall', text: 'Stand tall with your hands at your sides for 30 seconds. Notice what wants to fidget. Let it pass.' },
    { id: 'a-last-line', text: 'Say the last line of a story. Let your voice drop at the end, not rise.' },
    { id: 'a-breathe-out', text: 'Breathe all the way out. Start the next set in the quiet part.' },
    { id: 'a-look-easy', text: 'Make the next set look easy. Tell nobody.' },
    { id: 'a-miss-well', text: 'Miss the next one well: no face, no sigh, just reset.' },
    { id: 'a-one-thing', text: "Look at one thing across the room for 20 seconds as if it's the most interesting thing here." },
  ],

  // from is the source. " / " is a line break.
  quote: [
    { id: 'q-lovely-thoughts', text: 'You just think lovely wonderful thoughts, and they lift you up in the air.', from: 'J. M. Barrie, Peter and Wendy' },
    { id: 'q-six-impossible', text: 'Why, sometimes I’ve believed as many as six impossible things before breakfast.', from: 'Lewis Carroll, Through the Looking-Glass' },
    { id: 'q-angels-fly', text: 'Angels can fly because they can take themselves lightly.', from: 'G. K. Chesterton, Orthodoxy' },
    { id: 'q-adventure', text: 'An adventure is only an inconvenience rightly considered. An inconvenience is only an adventure wrongly considered.', from: 'G. K. Chesterton, On Running After One’s Hat' },
    { id: 'q-distant-friends', text: 'Is it not delightful to have friends coming from distant quarters?', from: 'Confucius, Analects I (tr. Legge)' },
    { id: 'q-two-others', text: 'When I walk along with two others, they may serve me as my teachers. I will select their good qualities and follow them, their bad qualities and avoid them.', from: 'Confucius, Analects VII (tr. Legge)' },
    { id: 'q-love-moves', text: 'The Love which moves the sun and the other stars.', from: 'Dante, Paradiso XXXIII (tr. Longfellow)' },
    { id: 'q-forest-dark', text: 'Midway upon the journey of our life / I found myself within a forest dark, / For the straightforward pathway had been lost.', from: 'Dante, Inferno I (tr. Longfellow)' },
    { id: 'q-rebehold-stars', text: 'Thence we came forth to rebehold the stars.', from: 'Dante, Inferno XXXIV (tr. Longfellow)' },
    { id: 'q-no-struggle', text: 'If there is no struggle, there is no progress.', from: 'Frederick Douglass, West India Emancipation address, 1857' },
    { id: 'q-enthusiasm', text: 'Nothing great was ever achieved without enthusiasm.', from: 'Ralph Waldo Emerson, Circles' },
    { id: 'q-be-a-friend', text: 'The only reward of virtue is virtue; the only way to have a friend is to be one.', from: 'Ralph Waldo Emerson, Friendship' },
    { id: 'q-never-imitate', text: 'Insist on yourself; never imitate.', from: 'Ralph Waldo Emerson, Self-Reliance' },
    { id: 'q-good-hours', text: 'To finish the moment, to find the journey’s end in every step of the road, to live the greatest number of good hours, is wisdom.', from: 'Ralph Waldo Emerson, Experience' },
    { id: 'q-peace-yourself', text: 'Nothing can bring you peace but yourself.', from: 'Ralph Waldo Emerson, Self-Reliance' },
    { id: 'q-think-aloud', text: 'A friend is a person with whom I may be sincere. Before him I may think aloud.', from: 'Ralph Waldo Emerson, Friendship' },
    { id: 'q-iron-string', text: 'Trust thyself: every heart vibrates to that iron string.', from: 'Ralph Waldo Emerson, Self-Reliance' },
    { id: 'q-opinions', text: 'Men are disturbed not by the things which happen, but by the opinions about the things.', from: 'Epictetus, Enchiridion 5 (tr. Long)' },
    { id: 'q-dew', text: 'And in the sweetness of friendship let there be laughter, and sharing of pleasures. For in the dew of little things the heart finds its morning and is refreshed.', from: 'Kahlil Gibran, The Prophet' },
    { id: 'q-hours-to-live', text: 'For what is your friend that you should seek him with hours to kill? Seek him always with hours to live.', from: 'Kahlil Gibran, The Prophet' },
    { id: 'q-winds-dance', text: 'But let there be spaces in your togetherness, / And let the winds of the heavens dance between you.', from: 'Kahlil Gibran, The Prophet' },
    { id: 'q-knows-himself', text: 'He who knows other men is discerning; he who knows himself is intelligent. He who overcomes others is strong; he who overcomes himself is mighty.', from: 'Laozi, Tao Te Ching 33 (tr. Legge)' },
    { id: 'q-crooked-straight', text: 'The partial becomes complete; the crooked, straight; the empty, full; the worn out, new.', from: 'Laozi, Tao Te Ching 22 (tr. Legge)' },
    { id: 'q-sincere-words', text: 'Sincere words are not fine; fine words are not sincere.', from: 'Laozi, Tao Te Ching 81 (tr. Legge)' },
    { id: 'q-soft-water', text: 'There is nothing in the world more soft and weak than water, and yet for attacking things that are firm and strong there is nothing that can take precedence of it.', from: 'Laozi, Tao Te Ching 78 (tr. Legge)' },
    { id: 'q-thousand-li', text: 'The tree which fills the arms grew from the tiniest sprout; the tower of nine storeys rose from a (small) heap of earth; the journey of a thousand li commenced with a single step.', from: 'Laozi, Tao Te Ching 64 (tr. Legge)' },
    { id: 'q-like-water', text: 'The highest excellence is like (that of) water. The excellence of water appears in its benefiting all things, and in its occupying, without striving (to the contrary), the low place which all men dislike.', from: 'Laozi, Tao Te Ching 8 (tr. Legge)' },
    { id: 'q-be-such', text: 'No longer talk at all about the kind of man that a good man ought to be, but be such.', from: 'Marcus Aurelius, Meditations X (tr. Long)' },
    { id: 'q-very-little', text: 'Very little indeed is necessary for living a happy life.', from: 'Marcus Aurelius, Meditations VII (tr. Long)' },
    { id: 'q-rising-to-work', text: 'In the morning when thou risest unwillingly, let this thought be present—I am rising to the work of a human being.', from: 'Marcus Aurelius, Meditations V (tr. Long)' },
    { id: 'q-return-to-thyself', text: 'When thou hast been compelled by circumstances to be disturbed in a manner, quickly return to thyself and do not continue out of tune longer than the compulsion lasts.', from: 'Marcus Aurelius, Meditations VI (tr. Long)' },
    { id: 'q-ten-thousand-years', text: 'Do not act as if thou wert going to live ten thousand years. Death hangs over thee. While thou livest, while it is in thy power, be good.', from: 'Marcus Aurelius, Meditations IV (tr. Long)' },
    { id: 'q-look-within', text: 'Look within. Within is the fountain of good, and it will ever bubble up, if thou wilt ever dig.', from: 'Marcus Aurelius, Meditations VII (tr. Long)' },
    { id: 'q-hitched', text: 'When we try to pick out anything by itself, we find it hitched to everything else in the universe.', from: 'John Muir, My First Summer in the Sierra' },
    { id: 'q-long-enough', text: 'Life is long enough, if you know how to use it.', from: 'Seneca, On the Shortness of Life II (tr. Stewart)' },
    { id: 'q-postponement', text: 'Postponement is the greatest waste of life: it wrings day after day from us, and takes away the present by promising something hereafter.', from: 'Seneca, On the Shortness of Life IX (tr. Stewart)' },
    { id: 'q-not-poor-in-days', text: 'We do not receive a short life, but we make it a short one, and we are not poor in days, but wasteful of them.', from: 'Seneca, On the Shortness of Life I (tr. Stewart)' },
    { id: 'q-travel-hopefully', text: 'Little do ye know your own blessedness; for to travel hopefully is a better thing than to arrive, and the true success is to labor.', from: 'Robert Louis Stevenson, El Dorado' },
    { id: 'q-castles', text: 'If you have built castles in the air, your work need not be lost; that is where they should be. Now put the foundations under them.', from: 'Henry David Thoreau, Walden' },
    { id: 'q-drummer', text: 'If a man does not keep pace with his companions, perhaps it is because he hears a different drummer. Let him step to the music which he hears, however measured or far away.', from: 'Henry David Thoreau, Walden' },
    { id: 'q-simplify', text: 'Simplify, simplify.', from: 'Henry David Thoreau, Walden' },
    { id: 'q-time-stream', text: 'Time is but the stream I go a-fishing in.', from: 'Henry David Thoreau, Walden' },
    { id: 'q-to-the-woods', text: 'I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.', from: 'Henry David Thoreau, Walden' },
    { id: 'q-multitudes', text: 'Do I contradict myself? / Very well then I contradict myself, / (I am large, I contain multitudes.)', from: 'Walt Whitman, Song of Myself 51' },
    { id: 'q-open-road', text: 'Afoot and light-hearted I take to the open road, / Healthy, free, the world before me, / The long brown path before me leading wherever I choose.', from: 'Walt Whitman, Song of the Open Road' },
    { id: 'q-gutter-stars', text: 'We are all in the gutter, but some of us are looking at the stars.', from: 'Oscar Wilde, Lady Windermere’s Fan' },
  ],

  // ask is the question that comes back later as a Remember card.
  // source shows up in More once you have had the fact.
  fact: [
    { id: 'f-wrists-balance',
      text: 'Standing up, you balance mostly from your ankles. Upside down, your wrists take that job. In one lab study, that wrist strategy ran more than 75% of the time people were balancing in a handstand.',
      ask: 'Which joint keeps you up in a handstand, and whose job is it doing?',
      source: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5541526' },
    { id: 'f-sprezzatura',
      text: "In 1528 Castiglione coined a word for making hard things look easy: sprezzatura. The catch is that once people see you working at looking effortless, it's ruined.",
      ask: 'What is sprezzatura, and what kills it?',
      source: 'https://courses.washington.edu/hsteu401/Courtier%20sprezzatura.htm' },
    { id: 'f-cook-ding',
      text: 'Zhuangzi tells of a cook who used one knife for 19 years on thousands of oxen, and it stayed sharp. He never forced it. He found the gaps in the joints and slid the blade through.',
      ask: "Why was Cook Ding's knife still sharp after 19 years?",
      source: 'https://ctext.org/pre-qin-and-han/ens?filter=p12' },
    { id: 'f-testing-beats-rereading',
      text: 'Two groups learned the same passage. One kept rereading it. The other kept testing themselves from memory. A week later the testers remembered 61% and the rereaders 40%.',
      ask: 'What beat rereading, and by how much after a week?',
      source: 'https://source.washu.edu/2006/03/repeated-testtaking-better-for-retention-than-repeated-studying/' },
    { id: 'f-aura-word',
      text: 'Aura comes from the Latin and Greek for a breeze or a breath. In the 1930s Walter Benjamin used it for what a copy can never have: the original, there in one time and place.',
      ask: 'What did aura first mean, and what does a copy lose?',
      source: 'https://csmt.uchicago.edu/glossary2004/aura.htm' },
    { id: 'f-jumping-genes',
      text: 'Barbara McClintock earned her PhD at Cornell in 1927 studying corn, then found that genes can move around. She met so much doubt that she stopped publishing the data in 1953. The Nobel came in 1983.',
      ask: 'Who found jumping genes, in what plant, and how long was the wait?',
      source: 'https://en.wikipedia.org/wiki/Barbara_McClintock' },
    { id: 'f-semmelweis',
      text: "In 1840s Vienna, the doctors' maternity ward lost about 98 mothers per 1,000 births and the midwives' ward about 36. The doctors came straight from autopsies. After Semmelweis made them disinfect their hands in 1847, both wards were near 13.",
      ask: "Why was the doctors' ward deadlier, and what fixed it?",
      source: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3807776' },
    { id: 'f-clever-hans',
      text: "Around 1904 a Berlin horse named Hans seemed to do math with his hoof. In 1907 a psychologist showed that Hans failed whenever the person asking didn't know the answer. He was reading signals people didn't know they were giving.",
      ask: 'How did Clever Hans do math?',
      source: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3921203' },
    { id: 'f-negative-capability',
      text: 'In December 1817 Keats, aged 22, wrote to his brothers about what made Shakespeare great: he could stay in doubt without grabbing for an answer. Keats called it Negative Capability.',
      ask: 'What is Negative Capability, and who had it?',
      source: 'https://mason.gmu.edu/~rnanian/Keats-NegativeCapability.html' },
    { id: 'f-cage-433',
      text: 'In 1952, in Woodstock, New York, a pianist sat down and played nothing for 4 minutes and 33 seconds. For John Cage, who wrote it, the music was whatever the room heard: wind, rain on the roof, people talking as they left.',
      ask: `What was the music in 4'33"?`,
      source: 'https://www.moma.org/slideshows/24/389' },
    { id: 'f-demosthenes',
      text: "Plutarch says Demosthenes began with a weak, stumbling voice. He practiced with pebbles in his mouth, in an underground room, with half his head shaved so he'd be too embarrassed to go out. Plutarch wrote this about 400 years later, so call it a legend.",
      ask: 'What did Demosthenes do about his voice, and why the half-shaved head?',
      source: 'https://en.wikipedia.org/wiki/Demosthenes' },
    { id: 'f-compliments',
      text: 'Across five studies, people who gave compliments guessed wrong. They expected the other person to feel less good, and more awkward, than that person really did. One of the two researchers, Vanessa Bohns, is at Cornell.',
      ask: 'What do people get wrong about giving compliments?',
      source: 'https://evidencebasedliving.human.cornell.edu/2021/10/07/the-psychology-of-compliments-a-nice-word-goes-a-long-way' },
    { id: 'f-hokusai',
      text: 'Hokusai made The Great Wave at about 71. In 1834 he wrote that nothing he drew before 70 was worth much, and that at 110 every dot and line would be alive.',
      ask: 'What did Hokusai think of his work before 70, and what was he waiting for at 110?',
      source: 'https://www.britishmuseum.org/blog/hokusai-old-master' },
    { id: 'f-twelve-fifths',
      text: 'Stack twelve perfect fifths and you should land on the note you started from, seven octaves up. You overshoot by about a quarter of a semitone. Standard tuning squeezes every fifth a little to hide it.',
      ask: 'Why is every fifth on a piano slightly off?',
      source: 'worked out by hand: (3/2)^12 / 2^7 = 23.5 cents' },
    { id: 'f-power-poses',
      text: "A 2010 study said power poses change your hormones. A 2015 study with about 200 people found no change, though posers still said they felt more powerful. In 2016 the first study's lead author said she no longer believed the effect was real.",
      ask: "What held up about power posing, and what didn't?",
      source: 'https://en.wikipedia.org/wiki/Power_posing' },
    { id: 'f-birthdays',
      text: 'Put 23 people in a room and the odds that two share a birthday pass 50%. It feels wrong because you think of your own birthday. The room has 253 pairs.',
      ask: 'How many people for a coin-flip chance of a shared birthday, and why so few?',
      source: 'worked out by hand: 23 x 22 / 2 = 253, odds 50.7%' },
    { id: 'f-lolita-ithaca',
      text: 'Vladimir Nabokov taught at Cornell from 1948 to 1959 and finished Lolita in Ithaca. His wife Véra once saved a draft of it from a backyard incinerator.',
      ask: 'Which famous novel nearly burned in Ithaca, and who saved it?',
      source: 'https://news.cornell.edu/node/271293' },
    { id: 'f-forward-head',
      text: 'Exercise can reduce forward head posture, and programs of 8 weeks or more may work better. But a 2026 review of people with neck pain rated the evidence only low to moderate.',
      ask: 'How long should you give posture work before judging it, and how sure is the science?',
      source: 'https://www.dovepress.com/article/download/117157' },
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

// One of these shows on the last screen of every session.
// It should make someone's day lighter, mine or theirs.
// It never embarrasses or tricks anyone.
// afterDays: 32 keeps a dare out until 32 days after the app was first opened.
// (No dates here. This file is public.)
export const DARES = [
  { id: 'd-serious-memo', text: 'Send a friend a very serious voice memo about a very small problem.' },
  { id: 'd-true-compliment', text: 'Text someone one true compliment. No setup, no follow-up.' },
  { id: 'd-would-you-rather', text: 'Ask someone a would-you-rather and defend the wrong answer for two minutes.' },
  { id: 'd-oldest-at-18', text: 'Ask the oldest person near you what they were like at 18.' },
  { id: 'd-introduce-object', text: 'Name an object in the room. Introduce it to someone.' },
  { id: 'd-museum-label', text: 'Send a photo of something ordinary with a museum label.' },
  { id: 'd-throwaway-poem', text: 'Write two lines of a poem on something that will be thrown away.' },
  { id: 'd-handshake', text: 'Make up a handshake with someone. Use it again tomorrow.' },
  { id: 'd-long-way-story', text: 'Take the long way and come back with one story.' },
  { id: 'd-eight-seconds', text: 'Record eight seconds of a sound nobody notices. Make someone guess it.' },
  { id: 'd-never-pick', text: "Order the thing on the menu you'd never pick." },
  { id: 'd-kind-note', text: 'Leave a kind note where one particular person will find it.' },
  { id: 'd-year-ago-thanks', text: 'Thank someone for something they did more than a year ago.' },
  { id: 'd-sing-one-line', text: 'Sing one line in a room where nobody asked.' },
  { id: 'd-minute-contest', text: 'Challenge someone to a contest that takes under a minute.' },
  { id: 'd-laugh-or-snacks', text: "Compliment someone's laugh, handwriting or taste in snacks." },
  { id: 'd-wrong-hand', text: 'Draw someone in 60 seconds with your wrong hand. Give it to them.' },
  { id: 'd-slow-clap', text: 'Start a slow clap for something small that deserves more.' },
  { id: 'd-holiday', text: "Invent a holiday for today. Tell one person how it's celebrated." },
  { id: 'd-let-them-pick', text: 'Let someone else pick the food, the music or the route, and commit.' },
  { id: 'd-dumb-question', text: 'Ask the question you think is too dumb to ask.' },
  { id: 'd-teach-tiny-skill', text: 'Teach someone a tiny skill you have.' },
  { id: 'd-phone-away-meal', text: 'Eat one meal with your phone in another room.' },
  { id: 'd-three-minute-call', text: 'Call someone for exactly three minutes, for no reason.' },
  { id: 'd-chore-final', text: 'Narrate a chore like a sports final.' },
  { id: 'd-ugly-then-pretty', text: 'Play something ugly on an instrument, then make it pretty.' },
  { id: 'd-watch-the-sky', text: 'Watch the sky until it changes.' },
  { id: 'd-better-seat', text: "Give someone the better seat, spot or turn. Don't mention it." },
  { id: 'd-untold-story', text: "Tell someone a story you've never told them." },
  { id: 'd-just-fun', text: 'Do one thing purely for fun that produces nothing.' },

  { id: 'd-unpolished-question', text: "Ask one question in class before you've finished polishing it.", afterDays: 32 },
  { id: 'd-seen-three-times', text: "Introduce yourself to someone you've seen at least three times.", afterDays: 32 },
  { id: 'd-new-route', text: "Walk a route on campus you've never taken.", afterDays: 32 },
  { id: 'd-kind-disagree', text: 'Disagree out loud, kindly, once today.', afterDays: 32 },
  { id: 'd-half-idea', text: 'Share one half-formed idea in a group and let others build on it.', afterDays: 32 },
  { id: 'd-reach-speaker', text: 'At a talk, reach the speaker before the line forms.', afterDays: 32 },
  { id: 'd-sit-somewhere-new', text: "Sit somewhere new and talk to whoever's next to you.", afterDays: 32 },
  { id: 'd-thank-professor', text: 'Thank a professor or TA for one specific thing.', afterDays: 32 },
];
