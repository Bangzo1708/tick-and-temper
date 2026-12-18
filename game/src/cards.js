// cards.js — the four suits of the clocksmith's bench and every card design.
// A card is a creation wound up on a workbench: it has a Tension cost, a
// Power (damage it strikes for) and a Guard (damage it can take). Keywords
// fire the moment the creation is wound: chime heals, rust weakens the
// enemy bench, rewind draws, overwind rewards a Resonance chain, and ward
// raises a shield that eats the first strike.

// Each suit is told apart by colour AND shape — circle, triangle, square,
// note — so a card reads correctly even in a tiny thumbnail or in greyscale.
export const SUITS = {
  gear:   { id: 'gear',   name: 'GEAR',   glyph: '●', hue: '#f5a623', deep: '#7a3c05', glow: '#ffd97a' },
  spring: { id: 'spring', name: 'SPRING', glyph: '▲', hue: '#19c2b8', deep: '#04554f', glow: '#8ff5ec' },
  key:    { id: 'key',    name: 'KEY',    glyph: '■', hue: '#a06bff', deep: '#3b1470', glow: '#d3b8ff' },
  bell:   { id: 'bell',   name: 'BELL',   glyph: '♪', hue: '#ff5470', deep: '#6e0f24', glow: '#ffb3c1' },
};

export const KEYWORDS = {
  chime:    { name: 'CHIME',    text: 'Heal your clock 3' },
  rust:     { name: 'RUST',     text: 'Strongest foe −2 Power' },
  rewind:   { name: 'REWIND',   text: 'Draw a card' },
  overwind: { name: 'OVERWIND', text: 'Resonance: +3 Power' },
  ward:     { name: 'WARD',     text: 'Shield eats 1st strike' },
  toll:     { name: 'TOLL',     text: 'Strike foe clock for 2' },
};

// [name, suit, cost, power, guard, keyword, art, flavour]
const DESIGNS = [
  ['Cog Pup',        'gear',   1, 2, 2, null,       'cog',    'It fetches dropped screws.'],
  ['Brass Beetle',   'gear',   2, 3, 3, null,       'beetle', 'Six legs, all of them punctual.'],
  ['Escapement Fox', 'gear',   3, 4, 3, 'overwind', 'fox',    'It ticks. Then it pounces.'],
  ['Anvil Golem',    'gear',   5, 5, 7, 'ward',     'golem',  'Forged at the hour of iron.'],
  ['Grand Flywheel', 'gear',   7, 8, 8, 'overwind', 'wheel',  'The whole shop turns with it.'],
  ['Coil Sprite',    'spring', 1, 2, 1, 'rewind',   'coil',   'Boing. Sorry. Boing again.'],
  ['Pendulum Cat',   'spring', 2, 3, 2, 'rewind',   'cat',    'Left, right, nap, left, right.'],
  ['Torsion Viper',  'spring', 3, 5, 2, null,       'viper',  'Wound tighter than its temper.'],
  ['Metronome Owl',  'spring', 4, 4, 5, 'chime',    'owl',    'It counts your mistakes aloud.'],
  ['Perpetual Heart','spring', 6, 6, 7, 'chime',    'heart',  'It has never once been late.'],
  ['Skeleton Key',   'key',    1, 1, 2, 'rewind',   'key',    'Opens doors and arguments.'],
  ['Vault Warden',   'key',    3, 3, 6, 'ward',     'warden', 'Nothing leaves without a tick.'],
  ['Lockpick Raven', 'key',    3, 4, 3, 'rust',     'raven',  'It steals minutes, mostly.'],
  ['Chrono Jailer',  'key',    5, 6, 5, 'rust',     'jailer', 'Your hour is up. All of them.'],
  ['The Last Key',   'key',    8, 9, 9, 'toll',     'lastkey','It turns, and time holds still.'],
  ['Chime Mouse',    'bell',   1, 2, 2, 'chime',    'mouse',  'Small bell, enormous opinions.'],
  ['Tolling Toad',   'bell',   2, 2, 4, 'toll',     'toad',   'Every croak is a deadline.'],
  ['Belfry Bat',     'bell',   3, 4, 3, 'toll',     'bat',    'It sleeps through the noon bell.'],
  ['Vesper Knight',  'bell',   5, 6, 6, 'ward',     'knight', 'Sworn to the evening hour.'],
  ['Cathedral Bell', 'bell',   7, 7, 9, 'chime',    'cathedral','When it speaks, clocks listen.'],
];

let nextCardUid = 1;

export function makeCard(designIndex) {
  const [name, suit, cost, power, guard, keyword, art, flavour] = DESIGNS[designIndex];
  return {
    uid: nextCardUid++,
    design: designIndex,
    name, suit, cost, keyword, art, flavour,
    power, guard, maxGuard: guard,
    shield: keyword === 'ward',
    resonant: false,
    justWound: false,
  };
}

// A duelist's deck: two copies of the cheap and mid designs, one of each
// grand creation — 34 cards, shuffled by the caller's seeded rng.
export function buildDeck(rng) {
  const deck = [];
  DESIGNS.forEach((design, index) => {
    const copies = design[2] >= 6 ? 1 : 2;
    for (let i = 0; i < copies; i++) deck.push(makeCard(index));
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function designCount() {
  return DESIGNS.length;
}

export function cardValue(card) {
  // Rough worth for the AI and for "strongest foe" keyword targeting.
  return card.power * 1.4 + card.guard + (card.keyword ? 1.6 : 0) - card.cost * 0.35;
}
