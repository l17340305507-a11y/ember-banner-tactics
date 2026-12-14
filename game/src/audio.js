// Procedural WebAudio sound: every effect is synthesized, no audio files.
// A soft ember-pad loop underpins battles; M toggles mute.

let ctx = null;
let master = null;
let muted = false;
let padTimer = null;

export function audioReady() {
  return Boolean(ctx);
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.15, freq = 1200, q = 0.8, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// Slow minor-pad chords: A minor -> F -> C -> G, one every four seconds.
const CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
let chordIndex = 0;
function startPad() {
  if (padTimer || !ctx) return;
  const play = () => {
    const chord = CHORDS[chordIndex % CHORDS.length];
    chordIndex += 1;
    for (const f of chord) tone(f, 4.4, { type: 'triangle', gain: 0.028 });
    tone(chord[0] / 2, 4.4, { type: 'sine', gain: 0.035 });
  };
  play();
  padTimer = setInterval(play, 4000);
}

export const sfx = {
  select() { tone(660, 0.09, { type: 'triangle', gain: 0.12 }); },
  move() { noise(0.12, { gain: 0.05, freq: 500 }); },
  step() { noise(0.05, { gain: 0.04, freq: 380 }); },
  sword() { noise(0.16, { gain: 0.16, freq: 2600, q: 2 }); tone(180, 0.14, { type: 'square', gain: 0.05, slideTo: 90 }); },
  bow() { noise(0.2, { gain: 0.1, freq: 1800, q: 3 }); tone(880, 0.18, { type: 'sine', gain: 0.06, slideTo: 440 }); },
  zap() { tone(1400, 0.22, { type: 'sawtooth', gain: 0.08, slideTo: 220 }); noise(0.18, { gain: 0.1, freq: 3400, q: 1.5 }); },
  fire() { noise(0.45, { gain: 0.16, freq: 700, q: 0.6 }); tone(120, 0.4, { type: 'triangle', gain: 0.1, slideTo: 60 }); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.35, { type: 'sine', gain: 0.09, delay: i * 0.09 })); },
  shield() { tone(392, 0.3, { type: 'triangle', gain: 0.1 }); tone(587, 0.35, { type: 'triangle', gain: 0.08, delay: 0.07 }); },
  hit() { noise(0.14, { gain: 0.18, freq: 900 }); tone(140, 0.16, { type: 'square', gain: 0.08, slideTo: 70 }); },
  crit() { tone(1180, 0.2, { type: 'square', gain: 0.09, slideTo: 590 }); noise(0.2, { gain: 0.2, freq: 1500 }); },
  miss() { noise(0.18, { gain: 0.07, freq: 2200, q: 2.5 }); },
  death() { tone(320, 0.6, { type: 'triangle', gain: 0.14, slideTo: 55 }); noise(0.4, { gain: 0.08, freq: 400 }); },
  turn() { tone(440, 0.16, { type: 'triangle', gain: 0.1 }); tone(660, 0.22, { type: 'triangle', gain: 0.1, delay: 0.1 }); },
  foeTurn() { tone(233, 0.25, { type: 'triangle', gain: 0.11 }); tone(175, 0.32, { type: 'triangle', gain: 0.11, delay: 0.12 }); },
  kindle() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.09, delay: i * 0.08 })); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.13, delay: i * 0.14 })); },
  defeat() { [392, 370, 349, 311].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.12, delay: i * 0.2 })); },
  ui() { tone(520, 0.07, { type: 'triangle', gain: 0.08 }); },
  error() { tone(196, 0.16, { type: 'square', gain: 0.06 }); },
};
