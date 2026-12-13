// audio.js — tiny synthesized sound effects (WebAudio, no audio files).
// Everything is oscillators and filtered noise, created on first use so the
// browser's autoplay rules are respected.

let ctx = null;
let enabled = true;

function ensureCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (!enabled) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  step() { tone(140 + Math.random() * 40, 0.05, "triangle", 0.015); },
  bump() { tone(90, 0.09, "square", 0.03, 60); },
  shard() { tone(880, 0.14, "sine", 0.1); tone(1318, 0.2, "sine", 0.08, null, 0.07); },
  flask() { tone(420, 0.22, "sine", 0.1, 760); },
  key() { tone(1046, 0.12, "triangle", 0.12); tone(1568, 0.24, "triangle", 0.1, null, 0.09); },
  unlock() { tone(523, 0.14, "triangle", 0.12); tone(784, 0.14, "triangle", 0.12, null, 0.11); tone(1046, 0.3, "triangle", 0.12, null, 0.22); },
  locked() { tone(196, 0.16, "square", 0.05); tone(185, 0.2, "square", 0.05, null, 0.13); },
  wraithHit() { tone(660, 0.45, "sawtooth", 0.07, 180); },
  chalk() { tone(2400, 0.05, "sine", 0.02, 1800); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.12, null, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "triangle", 0.1, null, i * 0.17)); },
};
