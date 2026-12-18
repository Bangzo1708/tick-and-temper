// render.js — paints the duel table from engine state.
// Cards are DOM with inline SVG art: each suit has its own silhouette
// language (gear teeth, spring coils, key bows, bell curves) and colour,
// so a card reads at thumbnail size by shape first and text second.
// Floating damage numbers and banner flashes live here too.

import { SUITS, KEYWORDS } from './cards.js';

const $ = (id) => document.getElementById(id);

export function gearPath(cx, cy, rOut, rIn, teeth) {
  let d = '';
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts = [
      [cx + rIn * Math.cos(a), cy + rIn * Math.sin(a)],
      [cx + rOut * Math.cos(a + step * 0.22), cy + rOut * Math.sin(a + step * 0.22)],
      [cx + rOut * Math.cos(a + step * 0.5), cy + rOut * Math.sin(a + step * 0.5)],
      [cx + rIn * Math.cos(a + step * 0.72), cy + rIn * Math.sin(a + step * 0.72)],
    ];
    d += (i === 0 ? 'M' : 'L') + pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join(' L') + ' ';
  }
  return d + 'Z';
}

function artSvg(card) {
  const suit = SUITS[card.suit];
  // Deep suit colour for the creature's body, bright hue for its accents:
  // dark silhouettes on the pale art window read at any size.
  const c = suit.deep;
  const g = suit.hue;
  const eyes = (x, y, gap = 13) =>
    `<circle cx="${x - gap}" cy="${y}" r="4.6" fill="#14100a"/><circle cx="${x + gap}" cy="${y}" r="4.6" fill="#14100a"/>` +
    `<circle cx="${x - gap + 1.6}" cy="${y - 1.6}" r="1.7" fill="#fff"/><circle cx="${x + gap + 1.6}" cy="${y - 1.6}" r="1.7" fill="#fff"/>`;
  const gear = (cx, cy, r, teeth, fill) =>
    `<path d="${gearPath(cx, cy, r, r * 0.78, teeth)}" fill="${fill}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.34}" fill="#14100a"/><circle cx="${cx}" cy="${cy}" r="${r * 0.2}" fill="${g}"/>`;
  const coil = (x, y, w, turns, stroke) =>
    `<path d="M ${x - w} ${y} ${Array.from({ length: turns }, () => `q ${w} -11 ${w * 2} 0 q ${-w} 11 ${-w * 2} 0 m 0 9`).join(' ')}" fill="none" stroke="${stroke}" stroke-width="6" stroke-linecap="round"/>`;
  const bellShape = (cx, cy, s, fill) =>
    `<path d="M ${cx} ${cy - s} c ${s * 0.55} 0 ${s * 0.7} ${s * 0.5} ${s * 0.72} ${s * 1.05} l ${s * 0.22} ${s * 0.34} h ${-s * 1.88} l ${s * 0.22} ${-s * 0.34} c ${s * 0.02} ${-s * 0.55} ${s * 0.17} ${-s * 1.05} ${s * 0.72} ${-s * 1.05} Z" fill="${fill}"/>` +
    `<circle cx="${cx}" cy="${cy + s * 0.62}" r="${s * 0.17}" fill="#14100a"/>`;
  const keyShape = (cx, cy, s, fill) =>
    `<circle cx="${cx - s * 0.42}" cy="${cy}" r="${s * 0.4}" fill="none" stroke="${fill}" stroke-width="${s * 0.17}"/>` +
    `<path d="M ${cx - s * 0.05} ${cy} H ${cx + s * 0.85} M ${cx + s * 0.55} ${cy} v ${s * 0.38} M ${cx + s * 0.85} ${cy} v ${s * 0.5}" stroke="${fill}" stroke-width="${s * 0.17}" stroke-linecap="round"/>`;

  let body = '';
  switch (card.art) {
    case 'cog': body = gear(60, 46, 34, 9, c) + eyes(60, 44); break;
    case 'beetle':
      body = `<ellipse cx="60" cy="52" rx="30" ry="24" fill="${c}"/><path d="M60 30 V76" stroke="#14100a" stroke-width="4"/>` +
        gear(60, 30, 13, 8, g) + eyes(60, 48, 11) +
        `<path d="M32 44 L14 34 M32 58 L12 58 M34 70 L16 80 M88 44 L106 34 M88 58 L108 58 M86 70 L104 80" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
      break;
    case 'fox':
      body = `<path d="M28 18 L48 40 H72 L92 18 L96 62 Q60 92 24 62 Z" fill="${c}"/>` +
        `<path d="M38 62 Q60 84 82 62 Q60 72 38 62" fill="${g}"/>` + eyes(60, 50, 15) + gear(60, 26, 10, 8, g);
      break;
    case 'golem':
      body = `<rect x="30" y="34" width="60" height="46" rx="9" fill="${c}"/>` + gear(60, 26, 17, 9, g) +
        eyes(60, 54, 14) + `<rect x="44" y="66" width="32" height="6" rx="3" fill="#14100a"/>` +
        `<rect x="12" y="42" width="15" height="34" rx="7" fill="${c}"/><rect x="93" y="42" width="15" height="34" rx="7" fill="${c}"/>`;
      break;
    case 'wheel':
      body = gear(60, 48, 42, 12, c) + gear(26, 74, 15, 8, g) + gear(96, 20, 13, 8, g); break;
    case 'coil': body = coil(60, 26, 26, 3, c) + eyes(60, 14, 11); break;
    case 'cat':
      body = `<path d="M60 6 V34" stroke="${g}" stroke-width="4"/><circle cx="60" cy="58" r="27" fill="${c}"/>` +
        `<path d="M40 40 L34 20 L54 32 M80 40 L86 20 L66 32" fill="${c}"/>` + eyes(60, 56, 12) +
        `<path d="M52 68 Q60 74 68 68" stroke="#14100a" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
      break;
    case 'viper':
      body = coil(56, 34, 30, 2, c) + `<path d="M84 30 Q104 22 100 8 Q88 2 80 14 Q76 24 84 30" fill="${c}"/>` +
        eyes(90, 15, 6) + `<path d="M100 10 l12 -4 M112 6 l-4 6 M112 6 l-7 -1" stroke="#ff5470" stroke-width="3" stroke-linecap="round"/>`;
      break;
    case 'owl':
      body = `<ellipse cx="60" cy="52" rx="29" ry="33" fill="${c}"/><circle cx="47" cy="44" r="11" fill="${g}"/><circle cx="73" cy="44" r="11" fill="${g}"/>` +
        eyes(60, 44, 13) + `<path d="M54 58 L66 58 L60 67 Z" fill="#14100a"/><path d="M60 74 v10 M48 82 h24" stroke="${g}" stroke-width="4" stroke-linecap="round"/>`;
      break;
    case 'heart':
      body = `<path d="M60 86 C22 58 26 20 48 16 C58 14 60 24 60 28 C60 24 62 14 72 16 C94 20 98 58 60 86 Z" fill="${c}"/>` +
        gear(60, 46, 16, 9, g) + `<path d="M14 50 h22 l6 -12 l8 22 l6 -10 h50" stroke="${g}" stroke-width="4" fill="none" stroke-linejoin="round"/>`;
      break;
    case 'key': body = keyShape(58, 48, 46, c) + eyes(39, 46, 8); break;
    case 'warden':
      body = `<path d="M34 88 V40 Q34 14 60 14 Q86 14 86 40 V88 Z" fill="${c}"/><rect x="48" y="40" width="24" height="30" rx="12" fill="#14100a"/>` +
        keyShape(60, 55, 22, g) + eyes(60, 30, 12);
      break;
    case 'raven':
      body = `<path d="M26 78 Q20 34 58 20 Q92 10 98 34 L112 42 L94 50 Q92 80 58 86 Q36 88 26 78" fill="${c}"/>` +
        `<circle cx="82" cy="36" r="5" fill="#14100a"/><circle cx="83.6" cy="34.4" r="1.8" fill="#fff"/>` +
        keyShape(52, 66, 26, g);
      break;
    case 'jailer':
      body = `<rect x="26" y="16" width="68" height="70" rx="8" fill="none" stroke="${c}" stroke-width="6"/>` +
        `<path d="M43 16 V86 M60 16 V86 M77 16 V86" stroke="${c}" stroke-width="5"/>` + gear(60, 46, 15, 9, g) + eyes(60, 44, 8);
      break;
    case 'lastkey':
      body = keyShape(56, 44, 54, c) + gear(96, 74, 16, 9, g) + `<path d="M20 84 Q60 66 104 84" stroke="${g}" stroke-width="4" fill="none"/>`;
      break;
    case 'mouse':
      body = `<circle cx="38" cy="30" r="14" fill="${c}"/><circle cx="82" cy="30" r="14" fill="${c}"/>` +
        `<circle cx="38" cy="30" r="7" fill="${g}"/><circle cx="82" cy="30" r="7" fill="${g}"/>` +
        `<ellipse cx="60" cy="58" rx="27" ry="24" fill="${c}"/>` + eyes(60, 54, 12) +
        `<circle cx="60" cy="66" r="4" fill="#14100a"/>` + bellShape(96, 66, 13, g);
      break;
    case 'toad':
      body = `<ellipse cx="60" cy="62" rx="36" ry="24" fill="${c}"/><circle cx="40" cy="40" r="11" fill="${c}"/><circle cx="80" cy="40" r="11" fill="${c}"/>` +
        eyes(60, 40, 20) + `<path d="M38 68 Q60 80 82 68" stroke="#14100a" stroke-width="4" fill="none" stroke-linecap="round"/>` + bellShape(60, 52, 12, g);
      break;
    case 'bat':
      body = `<path d="M60 40 Q30 8 8 30 Q24 36 18 52 Q34 48 40 66 Q50 52 60 56 Q70 52 80 66 Q86 48 102 52 Q96 36 112 30 Q90 8 60 40" fill="${c}"/>` +
        eyes(60, 46, 10) + bellShape(60, 62, 11, g);
      break;
    case 'knight':
      body = `<path d="M38 88 V44 Q38 16 60 12 Q82 16 82 44 V88 Z" fill="${c}"/><rect x="44" y="38" width="32" height="7" rx="3.5" fill="#14100a"/>` +
        bellShape(60, 58, 17, g) + `<path d="M60 12 Q78 2 92 12" stroke="${g}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      break;
    case 'cathedral':
      body = `<path d="M22 90 V52 L60 18 L98 52 V90 Z" fill="${c}"/><path d="M60 18 V6 M52 11 h16" stroke="${g}" stroke-width="5" stroke-linecap="round"/>` +
        bellShape(60, 52, 21, g);
      break;
    default:
      body = gear(60, 48, 32, 9, c) + eyes(60, 46);
  }
  return `<svg viewBox="0 0 120 96" class="card-art" role="img" aria-label="${card.name}">${body}</svg>`;
}

export function cardFace(card, { playable = false, selected = false, inHand = false } = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card' + (inHand ? ' in-hand' : ' on-bench') +
    (playable ? ' playable' : '') + (selected ? ' selected' : '') +
    (card.resonant ? ' resonant' : '') + (card.justWound ? ' just-wound' : '');
  el.style.setProperty('--suit', suit.hue);
  el.style.setProperty('--suit-deep', suit.deep);
  el.style.setProperty('--suit-glow', suit.glow);
  el.dataset.uid = card.uid;
  const keyword = card.keyword
    ? `<div class="card-keyword"><b>${KEYWORDS[card.keyword].name}</b> ${KEYWORDS[card.keyword].text}</div>`
    : `<div class="card-keyword plain">“${card.flavour}”</div>`;
  el.innerHTML =
    `<div class="card-top"><span class="cost-gem" title="Tension cost"><span>${card.cost}</span></span>` +
    `<span class="card-name">${card.name}</span>` +
    `<span class="suit-badge" title="${suit.name}">${suit.glyph}</span></div>` +
    `<div class="art-window">${artSvg(card)}${card.shield ? '<span class="shield-mark" title="Ward shield">WARD</span>' : ''}</div>` +
    `<div class="suit-strip">${suit.glyph} ${suit.name}${card.resonant ? ' · RESONANT +2' : ''}</div>` +
    keyword +
    `<div class="card-stats"><span class="stat power" title="Power">ATK ${card.power}</span>` +
    `<span class="stat guard${card.guard < card.maxGuard ? ' hurt' : ''}" title="Guard">♥ ${card.guard}</span></div>`;
  return el;
}

export function cardBack() {
  const el = document.createElement('div');
  el.className = 'card card-back';
  el.innerHTML = `<svg viewBox="0 0 120 160" class="back-art"><path d="${gearPath(60, 66, 40, 31, 10)}" fill="#f5a623" opacity="0.9"/><circle cx="60" cy="66" r="15" fill="#1b1430"/><circle cx="60" cy="66" r="8" fill="#ffd97a"/><text x="60" y="132" text-anchor="middle" class="back-word">TICK</text><text x="60" y="148" text-anchor="middle" class="back-word small">&amp; TEMPER</text></svg>`;
  return el;
}

function benchSlot(card, lane, side, ui) {
  const slot = document.createElement('div');
  slot.className = 'bench' + (card ? ' filled' : ' empty') +
    (side === 'you' && !card && ui.selectedUid != null ? ' targetable' : '');
  slot.dataset.lane = lane;
  slot.dataset.side = side;
  const label = ['LEFT BENCH', 'CENTRE BENCH', 'RIGHT BENCH'][lane];
  if (card) {
    slot.appendChild(cardFace(card));
  } else {
    slot.innerHTML = `<div class="bench-ghost"><svg viewBox="0 0 120 96" class="bench-gear"><path d="${gearPath(60, 48, 34, 26, 9)}" fill="currentColor"/><circle cx="60" cy="48" r="11" fill="#171233"/></svg><span>${side === 'you' && ui.selectedUid != null ? 'WIND HERE' : label}</span></div>`;
  }
  return slot;
}

export function renderTable(state, ui) {
  $('foe-hp').textContent = Math.max(0, state.foe.hp);
  $('you-hp').textContent = Math.max(0, state.you.hp);
  $('foe-hp-bar').style.width = `${Math.max(0, state.foe.hp / 30) * 100}%`;
  $('you-hp-bar').style.width = `${Math.max(0, state.you.hp / 30) * 100}%`;
  $('round-no').textContent = state.round;
  $('phase-label').textContent =
    state.phase === 'over' ? 'Duel over' : state.phase === 'you' ? 'Your move' : 'Voss winds…';
  $('tension-num').textContent = `${state.tension}/${state.maxTension}`;
  $('tension-pips').innerHTML = Array.from({ length: state.maxTension }, (_, i) =>
    `<span class="pip${i < state.tension ? ' lit' : ''}">●</span>`).join('');
  $('resonance-state').textContent = state.lastSuit && state.chainSide === 'you'
    ? `${SUITS[state.lastSuit].glyph} ${SUITS[state.lastSuit].name} ×${state.chain} — match it for +2!`
    : '— play two of a suit —';
  $('end-turn').disabled = state.phase !== 'you';

  const foeHand = $('foe-hand');
  foeHand.replaceChildren(...state.foe.hand.map(() => cardBack()));
  document.querySelector('#foe-deck .deck-count').textContent = state.foe.deck.length;
  document.querySelector('#you-deck .deck-count').textContent = state.you.deck.length;

  $('foe-benches').replaceChildren(...state.foe.benches.map((c, lane) => benchSlot(c, lane, 'foe', ui)));
  $('you-benches').replaceChildren(...state.you.benches.map((c, lane) => benchSlot(c, lane, 'you', ui)));

  const hand = $('you-hand');
  hand.replaceChildren(...state.you.hand.map((card, i) => {
    const playable = state.phase === 'you' && card.cost <= state.tension &&
      state.you.benches.some((b) => !b);
    const el = cardFace(card, { playable, selected: ui.selectedUid === card.uid, inHand: true });
    el.style.setProperty('--fan', `${(i - (state.you.hand.length - 1) / 2) * 2.2}deg`);
    el.style.zIndex = ui.selectedUid === card.uid ? 30 : i + 1;
    const key = document.createElement('span');
    key.className = 'hand-key';
    key.textContent = i + 1;
    el.appendChild(key);
    return el;
  }));

  const log = $('log');
  log.replaceChildren(...state.log.slice(-7).map((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    return li;
  }));
  log.scrollTop = log.scrollHeight;
}

let bannerTimer = null;
export function showBanner(text, tone = '') {
  const banner = $('banner');
  banner.textContent = text;
  banner.className = tone;
  banner.classList.remove('pop');
  void banner.offsetWidth;
  banner.classList.add('pop');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { banner.className = ''; }, 2600);
}

export function floatText(anchorEl, text, className = '') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const stage = $('stage').getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-text ' + className;
  el.textContent = text;
  el.style.left = `${rect.left - stage.left + rect.width / 2}px`;
  el.style.top = `${rect.top - stage.top + 6}px`;
  $('fx-layer').appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

export function benchElement(side, lane) {
  return document.querySelector(`#${side}-benches .bench[data-lane="${lane}"]`);
}

export function portraitElement(side) {
  return document.querySelector(side === 'you' ? '.you-portrait' : '.foe-portrait');
}
