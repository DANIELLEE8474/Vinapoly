// Synthesised sound effects (no audio files to ship or license): every cue is a few oscillator and
// filtered-noise voices built with the Web Audio API. Swapping in recorded samples later only means
// replacing the synth functions for the same cue names.
export type Cue = 'dice' | 'step' | 'coin' | 'buy' | 'pay' | 'card' | 'jail' | 'build' | 'turn' | 'win' | 'error' | 'notify' | 'react';

interface ToneOpts {
  f: number;
  f2?: number;
  type?: OscillatorType;
  dur?: number;
  gain?: number;
  attack?: number;
  delay?: number;
}

interface NoiseOpts {
  dur?: number;
  gain?: number;
  freq?: number;
  q?: number;
  type?: BiquadFilterType;
  sweep?: number;
  delay?: number;
}

function envelope(param: AudioParam, t: number, attack: number, dur: number, peak: number): void {
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.002, attack));
  param.exponentialRampToValueAtTime(0.0001, t + attack + dur);
}

function tone(ctx: BaseAudioContext, out: AudioNode, t: number, o: ToneOpts): void {
  const start = t + (o.delay ?? 0);
  const dur = o.dur ?? 0.18;
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.f, start);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), start + dur);
  const g = ctx.createGain();
  envelope(g.gain, start, o.attack ?? 0.006, dur, o.gain ?? 0.16);
  osc.connect(g).connect(out);
  osc.start(start);
  osc.stop(start + dur + (o.attack ?? 0.006) + 0.05);
}

function noise(ctx: BaseAudioContext, out: AudioNode, t: number, o: NoiseOpts): void {
  const start = t + (o.delay ?? 0);
  const dur = o.dur ?? 0.12;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = o.type ?? 'bandpass';
  filter.frequency.setValueAtTime(o.freq ?? 1800, start);
  if (o.sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, o.sweep), start + dur);
  filter.Q.value = o.q ?? 0.9;
  const g = ctx.createGain();
  envelope(g.gain, start, 0.004, dur, o.gain ?? 0.16);
  src.connect(filter).connect(g).connect(out);
  src.start(start);
  src.stop(start + dur + 0.05);
}

const SYNTH: Record<Cue, (ctx: BaseAudioContext, out: AudioNode, t: number) => void> = {
  // Dice tumbling into the tray: a run of dry clicks and rattles that thins out.
  dice(ctx, out, t) {
    const hits = [
      [0.0, 0.2, 2400],
      [0.07, 0.15, 1900],
      [0.15, 0.16, 2100],
      [0.23, 0.13, 1700],
      [0.32, 0.12, 2000],
      [0.41, 0.1, 1500],
      [0.52, 0.08, 1800],
      [0.63, 0.06, 1300],
    ] as const;
    for (const [delay, gain, freq] of hits) {
      noise(ctx, out, t, { delay, dur: 0.055, gain, freq, q: 1.6, type: 'bandpass' });
      tone(ctx, out, t, { delay, f: freq * 0.32, type: 'sine', dur: 0.05, gain: gain * 0.55 });
    }
  },
  step(ctx, out, t) {
    tone(ctx, out, t, { f: 150, f2: 85, type: 'sine', dur: 0.075, gain: 0.1, attack: 0.003 });
  },
  coin(ctx, out, t) {
    tone(ctx, out, t, { f: 1320, type: 'triangle', dur: 0.09, gain: 0.1 });
    tone(ctx, out, t, { f: 1760, type: 'triangle', dur: 0.14, gain: 0.09, delay: 0.055 });
  },
  buy(ctx, out, t) {
    tone(ctx, out, t, { f: 587, type: 'triangle', dur: 0.16, gain: 0.14 });
    tone(ctx, out, t, { f: 784, type: 'triangle', dur: 0.2, gain: 0.14, delay: 0.085 });
    tone(ctx, out, t, { f: 1175, type: 'sine', dur: 0.24, gain: 0.1, delay: 0.16 });
  },
  pay(ctx, out, t) {
    tone(ctx, out, t, { f: 520, f2: 392, type: 'triangle', dur: 0.17, gain: 0.13 });
    noise(ctx, out, t, { delay: 0.02, dur: 0.06, gain: 0.06, freq: 2600 });
    tone(ctx, out, t, { f: 392, type: 'sine', dur: 0.16, gain: 0.09, delay: 0.13 });
  },
  card(ctx, out, t) {
    noise(ctx, out, t, { dur: 0.2, gain: 0.13, freq: 900, sweep: 3200, q: 1.1 });
    tone(ctx, out, t, { f: 988, type: 'sine', dur: 0.22, gain: 0.09, delay: 0.1 });
  },
  jail(ctx, out, t) {
    tone(ctx, out, t, { f: 110, f2: 72, type: 'square', dur: 0.32, gain: 0.08 });
    noise(ctx, out, t, { dur: 0.24, gain: 0.12, freq: 620, q: 5, type: 'bandpass' });
    noise(ctx, out, t, { delay: 0.05, dur: 0.3, gain: 0.07, freq: 1900, q: 8 });
  },
  build(ctx, out, t) {
    noise(ctx, out, t, { dur: 0.06, gain: 0.14, freq: 320, q: 1.4, type: 'lowpass' });
    tone(ctx, out, t, { delay: 0.06, f: 523, type: 'triangle', dur: 0.12, gain: 0.12 });
    tone(ctx, out, t, { delay: 0.06, f: 784, type: 'sine', dur: 0.16, gain: 0.07 });
  },
  turn(ctx, out, t) {
    tone(ctx, out, t, { f: 784, type: 'sine', dur: 0.36, gain: 0.12 });
    tone(ctx, out, t, { f: 1176, type: 'sine', dur: 0.3, gain: 0.055 });
  },
  win(ctx, out, t) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      tone(ctx, out, t, { delay: i * 0.11, f, type: 'triangle', dur: 0.34, gain: 0.14 });
      tone(ctx, out, t, { delay: i * 0.11, f: f * 2, type: 'sine', dur: 0.22, gain: 0.04 });
    });
    noise(ctx, out, t, { delay: 0.45, dur: 0.5, gain: 0.05, freq: 5200, q: 0.7, type: 'highpass' });
  },
  error(ctx, out, t) {
    tone(ctx, out, t, { f: 165, type: 'square', dur: 0.14, gain: 0.07 });
    tone(ctx, out, t, { delay: 0.1, f: 130, type: 'square', dur: 0.16, gain: 0.06 });
  },
  notify(ctx, out, t) {
    tone(ctx, out, t, { f: 880, type: 'sine', dur: 0.12, gain: 0.11 });
    tone(ctx, out, t, { delay: 0.09, f: 1108, type: 'sine', dur: 0.16, gain: 0.1 });
  },
  react(ctx, out, t) {
    tone(ctx, out, t, { f: 420, f2: 900, type: 'sine', dur: 0.09, gain: 0.12 });
  },
};

export function synthCue(cue: Cue, ctx: BaseAudioContext, out: AudioNode, t: number): void {
  SYNTH[cue]?.(ctx, out, t);
}

export const CUES = Object.keys(SYNTH) as Cue[];
