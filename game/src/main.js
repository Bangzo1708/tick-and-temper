// main.js — input, turn flow and screens for Tick & Temper.
// Mouse: click a hand card to lift it, click a glowing bench to wind it.
// Keyboard: 1–5 pick a card, Q/W/E choose a bench, Space ends the turn,
// R starts a fresh duel, Enter begins from the title screen.
// The ?scene= parameter opens a staged moment (cover, title, win, loss)
// so the game's own screenshots can be taken of real rendered states.

import { newDuel, playCard, strikePhase, beginRound, foeChoosePlay, pushLog } from './engine.js';
import { makeCard } from './cards.js';
import { renderTable, showBanner, floatText, benchElement, portraitElement, cardFace, gearPath } from './render.js';
import { sfx, unlockAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let state = newDuel();
const ui = { selectedUid: null, busy: false, started: false };

function render() {
  renderTable(state, ui);
}

function bannerForEvents(events, side) {
  for (const ev of events) {
    if (ev.type === 'resonance') {
      showBanner(`● RESONANCE ×${ev.chain}! ${ev.card.name} +2 POWER ●`, 'resonance');
      sfx.resonance(ev.chain);
      floatText(benchElement(side, ev.lane), 'RESONANCE +2', 'info');
    } else if (ev.type === 'overwind') {
      showBanner(`● OVERWIND! ${ev.card.name} SURGES TO ${ev.card.power} ●`, 'resonance');
      floatText(benchElement(side, ev.lane), 'OVERWIND +3', 'info');
    } else if (ev.type === 'heal' && ev.amount > 0) {
      sfx.chime();
      floatText(portraitElement(side), `+${ev.amount} ♥`, 'heal');
    } else if (ev.type === 'toll') {
      sfx.toll();
      floatText(portraitElement(side === 'you' ? 'foe' : 'you'), `−${ev.amount} ♥`);
    } else if (ev.type === 'rust') {
      sfx.rust();
      showBanner(`RUST! ${ev.target.name} −2 POWER`, side === 'you' ? 'good' : 'danger');
    } else if (ev.type === 'draw') {
      sfx.draw();
    } else if (ev.type === 'ward') {
      showBanner(`${ev.card.name} RAISES A WARD`, side === 'you' ? 'good' : '');
    }
  }
}

function playFromHand(cardUid, lane) {
  if (ui.busy || state.phase !== 'you') return;
  const card = state.you.hand.find((c) => c.uid === cardUid);
  if (!card || state.you.benches[lane]) return;
  if (card.cost > state.tension) {
    showBanner(`${card.name} NEEDS ${card.cost} TENSION — YOU HAVE ${state.tension}`, 'danger');
    return;
  }
  unlockAudio();
  sfx.wind();
  const events = playCard(state, 'you', cardUid, lane);
  ui.selectedUid = null;
  render();
  bannerForEvents(events, 'you');
  if (!events.some((e) => e.type === 'resonance' || e.type === 'overwind')) {
    showBanner(`● ${card.name} WOUNDED — ATK ${card.power} / ♥ ${card.guard}`);
  }
  if (state.phase === 'over') showEndScreen();
}

async function animateStrikes(side) {
  const events = strikePhase(state, side);
  for (const ev of events) {
    render();
    const target = ev.type === 'face'
      ? portraitElement(side === 'you' ? 'foe' : 'you')
      : benchElement(side === 'you' ? 'foe' : 'you', ev.lane);
    if (ev.type === 'hit') {
      sfx.strike();
      floatText(target, `−${ev.amount}`);
      target?.classList.add('shake');
    } else if (ev.type === 'face') {
      sfx.faceHit();
      floatText(target, `−${ev.amount} ♥`);
      target?.classList.add('shake');
      showBanner(`${ev.attacker.name} SMASHES THE ${side === 'you' ? 'MASTER' : 'YOUR'} CLOCK FOR ${ev.amount}!`,
        side === 'you' ? 'good' : 'danger');
    } else if (ev.type === 'blocked') {
      sfx.blocked();
      floatText(target, 'WARD SHATTERS', 'info');
    } else if (ev.type === 'destroyed') {
      sfx.breakApart();
      floatText(benchElement(side === 'you' ? 'foe' : 'you', ev.lane), 'BROKEN!', 'info');
      showBanner(`${ev.card.name} BREAKS APART!`, side === 'you' ? 'good' : 'danger');
    }
    await wait(560);
    target?.classList.remove('shake');
  }
  render();
}

async function endTurn() {
  if (ui.busy || state.phase !== 'you' || !ui.started) return;
  unlockAudio();
  ui.busy = true;
  ui.selectedUid = null;
  showBanner('● YOUR CREATIONS STRIKE! ●', 'good');
  await wait(420);
  await animateStrikes('you');
  if (state.phase === 'over') { ui.busy = false; showEndScreen(); return; }

  state.phase = 'foe';
  state.lastSuit = null;
  state.chain = 0;
  state.chainSide = null;
  render();
  showBanner('MASTER VOSS WINDS HIS CREATIONS…', 'danger');
  await wait(650);

  let guard = 0;
  while (guard++ < 8) {
    const choice = foeChoosePlay(state);
    if (!choice) break;
    sfx.wind();
    const events = playCard(state, 'foe', choice.card.uid, choice.lane);
    render();
    bannerForEvents(events, 'foe');
    if (!events.some((e) => e.type === 'resonance' || e.type === 'overwind')) {
      showBanner(`VOSS WINDS ${choice.card.name} — ATK ${choice.card.power} / ♥ ${choice.card.guard}`, 'danger');
    }
    await wait(780);
    if (state.phase === 'over') { ui.busy = false; showEndScreen(); return; }
  }

  showBanner('VOSS’S CREATIONS STRIKE!', 'danger');
  await wait(420);
  await animateStrikes('foe');
  if (state.phase === 'over') { ui.busy = false; showEndScreen(); return; }

  const events = beginRound(state);
  state.phase = 'you';
  render();
  if (events.some((e) => e.type === 'hourbell')) {
    sfx.hourBell();
    showBanner('♪ THE HOUR BELL TOLLS — BOTH CLOCKS MEND 2 ♪', 'good');
  } else {
    showBanner(`● ROUND ${state.round} — TENSION ${state.maxTension}, WIND WELL ●`);
  }
  ui.busy = false;
  render();
}

function startDuel(seed) {
  state = newDuel(seed);
  ui.selectedUid = null;
  ui.busy = false;
  ui.started = true;
  $('overlay').hidden = true;
  render();
  showBanner('● ROUND 1 — WIND YOUR CREATIONS, APPRENTICE ●');
}

function statCells() {
  return `<div class="end-stats">
    <div class="end-stat"><b>${state.round}</b><span>ROUNDS</span></div>
    <div class="end-stat"><b>${state.stats.resonances}</b><span>RESONANCES</span></div>
    <div class="end-stat"><b>${state.stats.biggestHit}</b><span>BIGGEST HIT</span></div>
    <div class="end-stat"><b>${Math.max(0, state.you.hp)} ♥</b><span>YOUR CLOCK</span></div>
  </div>`;
}

function showEndScreen() {
  render();
  const won = state.winner === 'you';
  if (won) sfx.win(); else sfx.lose();
  $('overlay-card').innerHTML = won
    ? `<svg class="end-emblem spin-slow" viewBox="0 0 120 120"><path d="${gearPath(60, 60, 56, 44, 10)}" fill="#f5a623"/><circle cx="60" cy="60" r="19" fill="#171233"/><circle cx="60" cy="60" r="10" fill="#ffd97a"/></svg>
       <div class="end-title win">MASTER<br>CLOCKSMITH!</div>
       <p class="end-blurb">Master Voss’s great clock shudders, sighs — and stops.
       He bows over his bench and hands you the golden winding key.
       <b>The workshop, and every hour in it, is yours.</b></p>
       ${statCells()}
       <button class="big-button" id="overlay-play" type="button">WIND ANOTHER DUEL</button>
       <p class="title-keys">Press <kbd>Enter</kbd> or <kbd>R</kbd> to duel again</p>`
    : `<svg class="end-emblem" viewBox="0 0 120 120"><path d="${gearPath(52, 66, 44, 34, 9)}" fill="#8d84b8"/><circle cx="52" cy="66" r="15" fill="#171233"/><text x="86" y="42" font-size="30" font-weight="900" fill="#b9abe8" font-family="Georgia, serif">z</text><text x="98" y="26" font-size="22" font-weight="900" fill="#b9abe8" font-family="Georgia, serif">z</text></svg>
       <div class="end-title lose">YOUR CLOCK<br>STOPS…</div>
       <p class="end-blurb">The last tick echoes off the workshop walls.
       Master Voss winds his creations down, one by one, and smiles:
       <b>“Again, apprentice. Time favours the stubborn.”</b></p>
       ${statCells()}
       <button class="big-button" id="overlay-play" type="button">REWIND &amp; TRY AGAIN</button>
       <p class="title-keys">Press <kbd>Enter</kbd> or <kbd>R</kbd> to duel again</p>`;
  $('overlay').hidden = false;
  $('overlay-play').addEventListener('click', () => { unlockAudio(); startDuel(); });
}

function showTitleScreen() {
  ui.started = false;
  render();
  const fan = [4, 9, 14, 19].map((design) => cardFace(makeCard(design), { inHand: true }));
  $('overlay-card').innerHTML =
    `<svg class="title-gear" viewBox="0 0 120 120"><path d="${gearPath(60, 60, 56, 44, 10)}" fill="#f5a623"/><circle cx="60" cy="60" r="19" fill="#171233"/><circle cx="60" cy="60" r="10" fill="#ffd97a"/></svg>
     <div class="game-title">TICK &amp; TEMPER</div>
     <p class="game-subtitle">● Duel of the Clocksmiths ●</p>
     <p class="title-blurb">Wind clockwork creations onto three workbenches and smash
     <b>Master Voss’s clock</b> before he stops yours. Chain two cards of a suit for
     <b>RESONANCE +2 Power</b> — but every open bench lets a creation strike the clock itself.</p>
     <div class="suit-fan" id="suit-fan"></div>
     <div class="how-row">
       <div class="how-cell"><b>● SPEND TENSION</b>Each card costs Tension. Your Tension grows every round — save for grand creations.</div>
       <div class="how-cell"><b>● CHAIN RESONANCE</b>Gear, Spring, Key, Bell: match the suit you just played for +2 Power, Overwind for +5.</div>
       <div class="how-cell"><b>♥ STRIKE THE CLOCK</b>End your turn and every creation strikes across its bench. Empty bench? It hits the clock!</div>
     </div>
     <button class="big-button" id="overlay-play" type="button">WIND UP &amp; DUEL »</button>
     <p class="title-keys">Mouse: click a card, then a bench · Keys <kbd>1</kbd>–<kbd>5</kbd> pick, <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> bench, <kbd>Space</kbd> end turn</p>`;
  $('suit-fan').replaceChildren(...fan);
  $('overlay').hidden = false;
  $('overlay-play').addEventListener('click', () => { unlockAudio(); sfx.wind(); startDuel(); });
}

// --- staged scenes for the game's own screenshots ----------------------
// Each scene builds a real mid-duel state through the same engine and
// renderer a player sees; nothing here is drawn only for the camera.

function stageCard(design, power, guard, resonant = false) {
  const card = makeCard(design);
  if (power != null) card.power = power;
  if (guard != null) { card.guard = guard; card.maxGuard = Math.max(card.maxGuard, guard); }
  card.resonant = resonant;
  return card;
}

function stageCoverScene() {
  state = newDuel(20261219);
  ui.started = true;
  state.round = 6;
  state.maxTension = 8;
  state.tension = 7;
  state.you.hp = 21;
  state.foe.hp = 17;
  state.foe.benches = [stageCard(17, 4, 3), stageCard(12, 4, 2), stageCard(8, 4, 5)];
  state.you.benches = [stageCard(2, 9, 3, true), stageCard(16, 2, 4), stageCard(6, 3, 2)];
  state.you.hand = [stageCard(4), stageCard(9), stageCard(13), stageCard(1), stageCard(18)];
  state.foe.hand = state.foe.hand.slice(0, 4);
  state.lastSuit = 'gear';
  state.chain = 2;
  state.chainSide = 'you';
  state.stats = { played: 11, resonances: 3, strikes: 14, biggestHit: 9 };
  state.log = [
    'Master Voss winds Belfry Bat (4/3).',
    'You wind Brass Beetle (3/3).',
    'Resonance ×2! Escapement Fox hums at +2 Power.',
    'Overwind! Escapement Fox surges to 9 Power.',
    'Tolling Toad tolls — Master Voss’s clock takes 2.',
    'Your move: Grand Flywheel keeps the GEAR chain alive!',
  ];
  ui.selectedUid = state.you.hand[0].uid;
  $('overlay').hidden = true;
  render();
  showBanner('● RESONANCE ×2! ESCAPEMENT FOX OVERWOUND TO 9 POWER ●', 'resonance');
}

function stageEndScene(won) {
  state = newDuel(won ? 777 : 888);
  ui.started = true;
  state.round = won ? 9 : 8;
  state.you.hp = won ? 14 : 0;
  state.foe.hp = won ? 0 : 11;
  state.winner = won ? 'you' : 'foe';
  state.phase = 'over';
  state.stats = { played: 17, resonances: 5, strikes: 23, biggestHit: 11 };
  state.you.benches = [stageCard(4, 8, 5), null, stageCard(19, 7, 6)];
  state.foe.benches = [null, stageCard(13, 6, 2), null];
  state.you.hand = [stageCard(0), stageCard(10), stageCard(15)];
  render();
  showEndScreen();
}

// --- input --------------------------------------------------------------

document.addEventListener('click', (event) => {
  unlockAudio();
  const bench = event.target.closest('#you-benches .bench');
  if (bench && ui.selectedUid != null) {
    playFromHand(ui.selectedUid, Number(bench.dataset.lane));
    return;
  }
  const handCard = event.target.closest('#you-hand .card');
  if (handCard) {
    const uid = Number(handCard.dataset.uid);
    const card = state.you.hand.find((c) => c.uid === uid);
    if (!card || ui.busy || state.phase !== 'you') return;
    if (ui.selectedUid === uid) {
      const lane = state.you.benches.findIndex((b) => !b);
      if (lane >= 0) playFromHand(uid, lane);
    } else {
      ui.selectedUid = uid;
      sfx.pick();
      render();
      showBanner(card.cost <= state.tension
        ? `● ${card.name} — CLICK A GLOWING BENCH TO WIND IT`
        : `${card.name} NEEDS ${card.cost} TENSION — YOU HAVE ${state.tension}`,
        card.cost <= state.tension ? '' : 'danger');
    }
  }
});

document.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (!$('overlay').hidden && (key === 'enter' || key === 'r')) {
    event.preventDefault();
    startDuel();
    return;
  }
  if (key === 'r') { startDuel(); return; }
  if (ui.busy || state.phase !== 'you' || !ui.started) return;
  if (key === ' ' || key === 'enter') {
    event.preventDefault();
    endTurn();
    return;
  }
  const pick = ['1', '2', '3', '4', '5', '6', '7'].indexOf(key);
  if (pick >= 0 && state.you.hand[pick]) {
    ui.selectedUid = state.you.hand[pick].uid;
    sfx.pick();
    render();
    return;
  }
  const lane = ['q', 'w', 'e'].indexOf(key);
  if (lane >= 0 && ui.selectedUid != null) playFromHand(ui.selectedUid, lane);
});

$('end-turn').addEventListener('click', endTurn);
$('new-duel').addEventListener('click', () => { unlockAudio(); startDuel(); });

const scene = new URLSearchParams(location.search).get('scene');
if (scene === 'cover') stageCoverScene();
else if (scene === 'win') stageEndScene(true);
else if (scene === 'loss') stageEndScene(false);
else if (scene === 'play') startDuel(424242);
else showTitleScreen();
