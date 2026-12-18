// audio.js — tiny WebAudio synth for workshop sounds: ratchet clicks when
// a card is wound, a bell partial stack for chimes and tolls, a low thunk
// for strikes, and a rising gear-whirr arpeggio for Resonance chains.
// No audio files; everything is oscillators and filtered noise, created
// lazily on the first user gesture so the page stays silent until played.

let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.42; // headroom so stacked bell partials never clip
  master.connect(ctx.destination);
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, { gain = 0.15, freq = 1800, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(env).connect(master);
  source.start(t0);
}

// A bell is a stack of inharmonic partials with long decays.
function bell(base, gain = 0.22, delay = 0) {
  const partials = [[1, 1], [2.02, 0.55], [2.74, 0.32], [3.76, 0.18], [5.4, 0.08]];
  for (const [ratio, level] of partials) {
    tone(base * ratio, 1.4, { gain: gain * level, delay });
  }
}

export const sfx = {
  pick() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); },
  wind() {
    for (let i = 0; i < 4; i++) noiseBurst(0.03, { gain: 0.12, freq: 2600 - i * 300, delay: i * 0.045 });
    tone(196, 0.18, { type: 'triangle', gain: 0.14, slideTo: 294, delay: 0.16 });
  },
  resonance(chain = 1) {
    const steps = [523, 659, 784, 1046, 1318];
    for (let i = 0; i < Math.min(2 + chain, steps.length); i++) {
      tone(steps[i], 0.22, { type: 'triangle', gain: 0.14, delay: i * 0.07 });
    }
    bell(1046, 0.1, 0.1);
  },
  strike() {
    tone(110, 0.16, { type: 'sine', gain: 0.3, slideTo: 55 });
    noiseBurst(0.08, { gain: 0.16, freq: 900 });
  },
  faceHit() {
    tone(82, 0.3, { type: 'sine', gain: 0.36, slideTo: 41 });
    bell(392, 0.16);
  },
  blocked() {
    tone(1568, 0.25, { type: 'triangle', gain: 0.12 });
    noiseBurst(0.05, { gain: 0.1, freq: 3400 });
  },
  breakApart() {
    noiseBurst(0.3, { gain: 0.2, freq: 1400 });
    for (let i = 0; i < 5; i++) tone(900 + Math.random() * 1400, 0.09, { type: 'square', gain: 0.03, delay: i * 0.05 });
  },
  chime() { bell(880, 0.2); bell(1318, 0.12, 0.12); },
  toll() { bell(330, 0.3); },
  rust() { noiseBurst(0.35, { gain: 0.12, freq: 500 }); },
  draw() { noiseBurst(0.06, { gain: 0.07, freq: 2200 }); },
  hourBell() { bell(523, 0.26); bell(784, 0.16, 0.25); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.16, delay: i * 0.14 }));
    bell(1046, 0.24, 0.55);
    bell(1568, 0.16, 0.8);
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.15, delay: i * 0.18 }));
    bell(196, 0.22, 0.7);
  },
};
