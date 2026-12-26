// Every sound in Sky Rush is synthesised at runtime with the Web Audio API.
// No audio files are shipped, so there is nothing to license: the sounds are original to this project.

import { settings } from './settings';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let suppressed = false;

/** Silence effects without changing the player's preference (kiosk attract demo). */
export function setAudioSuppressed(v: boolean): void {
  suppressed = v;
}

function ac(): AudioContext | null {
  if (!settings.sound || suppressed) return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture so mobile browsers allow audio. */
export function unlockAudio(): void {
  ac();
}

interface ToneOpts {
  freq: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
}

function tone({ freq, to, dur, type = 'sine', vol = 0.3, delay = 0 }: ToneOpts): void {
  const c = ac();
  if (!c || !master) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur: number, vol = 0.2, cutoff = 1800, delay = 0): void {
  const c = ac();
  if (!c || !master) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(filter).connect(g).connect(master);
  src.start(c.currentTime + delay);
}

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (semi: number, base = 523.25) => base * Math.pow(2, semi / 12);

export const sfx = {
  hit(combo: number) {
    const semi = PENTA[Math.min(PENTA.length - 1, Math.floor(combo / 2))];
    tone({ freq: note(semi), dur: 0.12, type: 'triangle', vol: 0.28 });
    noise(0.06, 0.12, 4000);
  },
  gust() {
    [0, 4, 7, 12].forEach((s, i) => tone({ freq: note(s, 659.25), dur: 0.18, type: 'triangle', vol: 0.22, delay: i * 0.05 }));
  },
  storm() {
    tone({ freq: 140, to: 60, dur: 0.35, type: 'sawtooth', vol: 0.25 });
    noise(0.3, 0.25, 600);
  },
  miss() {
    tone({ freq: 220, to: 160, dur: 0.09, type: 'square', vol: 0.06 });
  },
  comboBreak() {
    tone({ freq: 392, to: 196, dur: 0.22, type: 'triangle', vol: 0.15 });
  },
  tick() {
    tone({ freq: 1200, dur: 0.04, type: 'square', vol: 0.05 });
  },
  count(final = false) {
    tone({ freq: final ? 880 : 440, dur: final ? 0.4 : 0.18, type: 'triangle', vol: 0.3 });
  },
  correct() {
    tone({ freq: note(7), dur: 0.1, type: 'triangle', vol: 0.25 });
    tone({ freq: note(12), dur: 0.16, type: 'triangle', vol: 0.25, delay: 0.07 });
  },
  wrong() {
    tone({ freq: 300, to: 180, dur: 0.25, type: 'sawtooth', vol: 0.12 });
  },
  phase() {
    [0, 5, 9, 12].forEach((s, i) => tone({ freq: note(s, 392), dur: 0.2, type: 'sine', vol: 0.25, delay: i * 0.08 }));
  },
  fanfare() {
    const seq = [0, 4, 7, 12, 7, 12, 16];
    seq.forEach((s, i) => tone({ freq: note(s, 392), dur: 0.25, type: 'triangle', vol: 0.25, delay: i * 0.11 }));
    noise(0.8, 0.08, 6000, 0.7);
  },
  drumroll(seconds: number) {
    for (let t = 0; t < seconds; t += 0.06) noise(0.05, 0.05 + (t / seconds) * 0.1, 900, t);
  },
};
