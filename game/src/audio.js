// Tiny WebAudio synth for Aetherbound: no audio files, every sound is generated.
// A soft plucked-string arpeggio loops under the duel; card plays, hits and spells
// each get a short synthesized voice. Everything is created lazily on first user
// gesture so browsers never block it, and M (or the speaker button) mutes it.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let step = 0;

// A minor-ish pentatonic wander, played as gentle harp plucks over a low drone.
const SCALE = [220.0, 261.63, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99];
const PATTERN = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 2];

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);
  return true;
}

function tone(freq, { type = 'sine', dur = 0.3, gain = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.25, gain = 0.15, freq = 1200, q = 0.8, delay = 0, slideTo = 0 } = {}) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(master);
  src.start(t0);
}

export const sfx = {
  unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  get muted() { return muted; },

  draw() { noise({ dur: 0.12, gain: 0.06, freq: 2600, q: 1.4 }); },
  play() {
    tone(392, { type: 'triangle', dur: 0.22, gain: 0.16 });
    tone(587.33, { type: 'triangle', dur: 0.3, gain: 0.14, delay: 0.06 });
    noise({ dur: 0.18, gain: 0.05, freq: 1800 });
  },
  spell() {
    tone(880, { type: 'sine', dur: 0.45, gain: 0.14, slide: 660 });
    tone(1318.5, { type: 'sine', dur: 0.5, gain: 0.08, delay: 0.08, slide: 440 });
    noise({ dur: 0.4, gain: 0.05, freq: 3200, slideTo: 900 });
  },
  attack() {
    noise({ dur: 0.16, gain: 0.16, freq: 700, q: 0.6, slideTo: 180 });
    tone(140, { type: 'sawtooth', dur: 0.16, gain: 0.1, slide: -70 });
  },
  hit() {
    tone(98, { type: 'sine', dur: 0.28, gain: 0.3, slide: -40 });
    noise({ dur: 0.2, gain: 0.12, freq: 420, q: 0.7 });
  },
  death() {
    tone(330, { type: 'triangle', dur: 0.5, gain: 0.16, slide: -240 });
    noise({ dur: 0.45, gain: 0.08, freq: 900, slideTo: 160 });
  },
  heal() {
    [523.25, 659.25, 783.99].forEach((f, i) => tone(f, { type: 'sine', dur: 0.5, gain: 0.1, delay: i * 0.09 }));
  },
  shield() { tone(1046.5, { type: 'sine', dur: 0.4, gain: 0.1 }); tone(1568, { type: 'sine', dur: 0.45, gain: 0.06, delay: 0.05 }); },
  freeze() { noise({ dur: 0.5, gain: 0.1, freq: 5200, q: 2.5, slideTo: 2400 }); },
  error() { tone(185, { type: 'square', dur: 0.14, gain: 0.06 }); },
  turn() { tone(440, { type: 'triangle', dur: 0.25, gain: 0.12 }); tone(659.25, { type: 'triangle', dur: 0.35, gain: 0.1, delay: 0.07 }); },
  victory() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.9, gain: 0.16, delay: i * 0.13 }));
    noise({ dur: 1.1, gain: 0.04, freq: 6000, q: 1.2, delay: 0.2 });
  },
  defeat() {
    [392, 370, 311.1, 261.6].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 1.0, gain: 0.15, delay: i * 0.22 }));
  },
};

export function startMusic() {
  if (!ensure() || musicTimer) return;
  const tick = () => {
    if (!muted) {
      const idx = PATTERN[step % PATTERN.length];
      tone(SCALE[idx], { type: 'triangle', dur: 1.6, gain: 0.045 });
      if (step % 8 === 0) tone(110, { type: 'sine', dur: 3.4, gain: 0.07 });
      if (step % 16 === 8) tone(164.81, { type: 'sine', dur: 3.4, gain: 0.05 });
    }
    step++;
    musicTimer = setTimeout(tick, 640);
  };
  tick();
}
