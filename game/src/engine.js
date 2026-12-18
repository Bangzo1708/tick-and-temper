// engine.js — duel state and rules for Tick & Temper.
// Two clocksmiths, 30 clock-health each, three workbenches (lanes) apiece.
// On your turn you spend Tension to wind creations onto empty benches.
// Playing two cards of the same suit in a row is a Resonance: the second
// creation gains +2 Power, and OVERWIND creations gain +3 more. When you
// end the turn every creation strikes the bench opposite it — or the enemy
// clock itself if that bench stands empty. Then Master Voss takes his turn.

import { buildDeck, cardValue } from './cards.js';

export const MAX_HP = 30;
export const LANES = 3;
export const HAND_LIMIT = 7;

export function seededRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makeDuelist(name, rng) {
  return {
    name,
    hp: MAX_HP,
    deck: buildDeck(rng),
    hand: [],
    benches: [null, null, null],
    fatigue: 0,
  };
}

export function newDuel(seed = (Math.random() * 1e9) | 0) {
  const rng = seededRng(seed);
  const state = {
    rng,
    you: makeDuelist('You', rng),
    foe: makeDuelist('Master Voss', rng),
    round: 1,
    tension: 3,
    maxTension: 3,
    foeTension: 3,
    lastSuit: null,
    chain: 0,
    phase: 'you', // 'you' | 'foe' | 'over'
    winner: null,
    log: [],
    stats: { played: 0, resonances: 0, strikes: 0, biggestHit: 0 },
  };
  drawCards(state, state.you, 4);
  drawCards(state, state.foe, 4);
  pushLog(state, 'The workshop falls silent. Wind well, apprentice.');
  return state;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCards(state, who, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (who.deck.length === 0) {
      who.fatigue += 1;
      who.hp -= who.fatigue;
      pushLog(state, `${who.name}'s deck is empty — fatigue ticks for ${who.fatigue}.`);
      continue;
    }
    const card = who.deck.pop();
    if (who.hand.length < HAND_LIMIT) {
      who.hand.push(card);
      drawn.push(card);
    } else {
      pushLog(state, `${who.name}'s hand is full — ${card.name} is scrapped.`);
    }
  }
  return drawn;
}

export function emptyLanes(who) {
  const lanes = [];
  who.benches.forEach((card, lane) => { if (!card) lanes.push(lane); });
  return lanes;
}

export function canPlay(state, who, card, tension) {
  return card.cost <= tension && emptyLanes(who).length > 0;
}

// Wind a card from hand onto a bench. Returns an event list the renderer
// turns into banners, floating numbers and sounds.
export function playCard(state, side, cardUid, lane) {
  const who = state[side];
  const rival = side === 'you' ? state.foe : state.you;
  const handIndex = who.hand.findIndex((c) => c.uid === cardUid);
  if (handIndex < 0 || who.benches[lane]) return [];
  const card = who.hand[handIndex];
  const tension = side === 'you' ? state.tension : state.foeTension;
  if (card.cost > tension) return [];

  who.hand.splice(handIndex, 1);
  if (side === 'you') state.tension -= card.cost; else state.foeTension -= card.cost;
  who.benches[lane] = card;
  card.justWound = true;

  const events = [{ type: 'play', side, lane, card }];
  const resonant = state.lastSuit === card.suit && state.chainSide === side;
  if (resonant) {
    state.chain += 1;
    card.resonant = true;
    card.power += 2;
    if (side === 'you') state.stats.resonances += 1;
    events.push({ type: 'resonance', side, lane, card, chain: state.chain });
    pushLog(state, `Resonance ×${state.chain}! ${card.name} hums at +2 Power.`);
  } else {
    state.chain = 1;
  }
  state.lastSuit = card.suit;
  state.chainSide = side;
  if (side === 'you') state.stats.played += 1;
  pushLog(state, `${who.name} winds ${card.name} (${card.power}/${card.guard}).`);

  applyKeyword(state, side, who, rival, card, resonant, events);
  checkWinner(state);
  return events;
}

function applyKeyword(state, side, who, rival, card, resonant, events) {
  switch (card.keyword) {
    case 'chime': {
      const healed = Math.min(3, MAX_HP - who.hp);
      who.hp += healed;
      events.push({ type: 'heal', side, amount: healed, card });
      pushLog(state, `${card.name} chimes — ${who.name} mends ${healed} clock-health.`);
      break;
    }
    case 'rust': {
      let target = null;
      rival.benches.forEach((c) => { if (c && (!target || cardValue(c) > cardValue(target))) target = c; });
      if (target) {
        target.power = Math.max(0, target.power - 2);
        events.push({ type: 'rust', side, card, target });
        pushLog(state, `Rust creeps over ${target.name} — Power now ${target.power}.`);
      }
      break;
    }
    case 'rewind': {
      drawCards(state, who, 1);
      events.push({ type: 'draw', side, card });
      pushLog(state, `${card.name} rewinds a moment — ${who.name} draws.`);
      break;
    }
    case 'overwind': {
      if (resonant) {
        card.power += 3;
        events.push({ type: 'overwind', side, card });
        pushLog(state, `Overwind! ${card.name} surges to ${card.power} Power.`);
      }
      break;
    }
    case 'toll': {
      rival.hp -= 2;
      events.push({ type: 'toll', side, amount: 2, card });
      pushLog(state, `${card.name} tolls — ${rival.name}'s clock takes 2.`);
      break;
    }
    case 'ward': {
      events.push({ type: 'ward', side, card });
      pushLog(state, `${card.name} raises a ward.`);
      break;
    }
    default:
      break;
  }
}

// Every creation on `side` strikes the bench opposite it. A shield eats
// the whole strike; overflow past a destroyed creation does not carry.
export function strikePhase(state, side) {
  const who = state[side];
  const rival = side === 'you' ? state.foe : state.you;
  const events = [];
  for (let lane = 0; lane < LANES; lane++) {
    const attacker = who.benches[lane];
    if (!attacker || attacker.power <= 0) continue;
    const defender = rival.benches[lane];
    state.stats.strikes += 1;
    if (defender) {
      if (defender.shield) {
        defender.shield = false;
        events.push({ type: 'blocked', side, lane, attacker, defender });
        pushLog(state, `${defender.name}'s ward shatters, eating ${attacker.name}'s strike.`);
      } else {
        defender.guard -= attacker.power;
        events.push({ type: 'hit', side, lane, attacker, defender, amount: attacker.power });
        pushLog(state, `${attacker.name} strikes ${defender.name} for ${attacker.power}.`);
        if (defender.guard <= 0) {
          rival.benches[lane] = null;
          events.push({ type: 'destroyed', side, lane, card: defender });
          pushLog(state, `${defender.name} breaks apart into springs and screws!`);
        }
      }
    } else {
      rival.hp -= attacker.power;
      if (side === 'you') state.stats.biggestHit = Math.max(state.stats.biggestHit, attacker.power);
      events.push({ type: 'face', side, lane, attacker, amount: attacker.power });
      pushLog(state, `${attacker.name} strikes ${rival.name}'s clock for ${attacker.power}!`);
    }
    if (checkWinner(state)) break;
  }
  return events;
}

export function checkWinner(state) {
  if (state.phase === 'over') return true;
  if (state.foe.hp <= 0 && state.you.hp > 0) state.winner = 'you';
  else if (state.you.hp <= 0 && state.foe.hp > 0) state.winner = 'foe';
  else if (state.you.hp <= 0 && state.foe.hp <= 0) state.winner = state.you.hp >= state.foe.hp ? 'you' : 'foe';
  if (state.winner) {
    state.phase = 'over';
    pushLog(state, state.winner === 'you' ? 'Master Voss bows. The workshop is yours.' : 'Your clock stops. Master Voss winds on.');
    return true;
  }
  return false;
}

// Start-of-round upkeep: tension grows by one (cap 9), both draw, and
// every third round the great hour bell mends both clocks a little.
export function beginRound(state) {
  state.round += 1;
  state.maxTension = Math.min(9, state.maxTension + 1);
  state.tension = state.maxTension;
  state.foeTension = state.maxTension;
  state.lastSuit = null;
  state.chain = 0;
  state.chainSide = null;
  drawCards(state, state.you, 1);
  drawCards(state, state.foe, 1);
  const events = [{ type: 'round', round: state.round }];
  if (state.round % 3 === 0) {
    state.you.hp = Math.min(MAX_HP, state.you.hp + 2);
    state.foe.hp = Math.min(MAX_HP, state.foe.hp + 2);
    events.push({ type: 'hourbell' });
    pushLog(state, 'The hour bell tolls — both clocks mend 2.');
  }
  state.you.benches.forEach((c) => { if (c) c.justWound = false; });
  state.foe.benches.forEach((c) => { if (c) c.justWound = false; });
  return events;
}

// --- Master Voss, the opponent AI -------------------------------------
// He reads the board like a readable rival should: he blocks lanes where
// your creation would hit his clock hardest, chases his own Resonance
// chains, saves grand creations for grand Tension, and takes lethal
// tolls when your clock is low. Slight randomness keeps him human.

function laneThreat(state, lane) {
  const yours = state.you.benches[lane];
  if (!yours) return 0;
  return state.foe.benches[lane] ? 0 : yours.power;
}

function scoreFoePlay(state, card, lane) {
  let score = cardValue(card) * 2 - card.cost * 0.8;
  score += laneThreat(state, lane) * 1.9;                 // block open lanes
  const opposite = state.you.benches[lane];
  if (opposite && card.power >= opposite.guard) score += 3.2; // clean trade
  if (state.lastSuit === card.suit && state.chainSide === 'foe') {
    score += 4.5;                                          // chase Resonance
    if (card.keyword === 'overwind') score += 3;
  }
  if (card.keyword === 'toll' && state.you.hp <= 6) score += 6;  // lethal toll
  if (card.keyword === 'chime' && state.foe.hp <= 12) score += 3.5;
  if (card.keyword === 'rust' && state.you.benches.some(Boolean)) score += 2;
  if (card.cost >= 7 && state.foeTension < 9 && state.round < 6) score -= 2.5; // patience
  score += state.rng() * 1.4;
  return score;
}

// One AI decision: the best (card, lane) he can afford, or null to stop.
export function foeChoosePlay(state) {
  const lanes = emptyLanes(state.foe);
  if (lanes.length === 0) return null;
  let best = null;
  for (const card of state.foe.hand) {
    if (card.cost > state.foeTension) continue;
    for (const lane of lanes) {
      const score = scoreFoePlay(state, card, lane);
      if (!best || score > best.score) best = { card, lane, score };
    }
  }
  return best && best.score > 1 ? best : null;
}
