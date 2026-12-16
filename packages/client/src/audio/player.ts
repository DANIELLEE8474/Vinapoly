// Web Audio playback. One shared AudioContext, unlocked by the first pointer/key gesture (browsers
// block audio before that). Each cue gets its own small gain node so volume changes apply at once.
import { getSoundSettings } from './settings';
import { synthCue, type Cue } from './synth';

export type { Cue } from './synth';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function ensure(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  return ctx;
}

/** Call once at startup: unlocks audio on the first gesture (including iOS touchend). */
export function initAudio(): void {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    const c = ensure();
    if (c && c.state === 'running') {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchend', unlock);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
  window.addEventListener('touchend', unlock, { passive: true });
}

/** Play one cue now. Silent until audio is enabled and the browser has unlocked sound. */
export function playCue(cue: Cue, opts: { gain?: number } = {}): void {
  const s = getSoundSettings();
  if (!s.enabled || s.volume <= 0) return;
  const c = ensure();
  if (!c || c.state !== 'running' || !master) return;
  try {
    const g = c.createGain();
    g.gain.value = s.volume * (opts.gain ?? 1);
    g.connect(master);
    synthCue(cue, c, g, c.currentTime + 0.01);
    window.setTimeout(() => {
      try {
        g.disconnect();
      } catch {
        /* gone */
      }
    }, 2600);
  } catch {
    /* audio must never break the game */
  }
}

/** Play several cues from one event batch, avoiding duplicates and pile-ups. */
export function playCues(cues: Cue[]): void {
  const seen = new Set<Cue>();
  let n = 0;
  for (const c of cues) {
    if (seen.has(c)) continue;
    seen.add(c);
    playCue(c, { gain: 0.9 });
    if (++n >= 3 && !seen.has('win')) break;
  }
}
