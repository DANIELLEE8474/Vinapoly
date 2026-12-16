// Sound settings: on/off and volume, remembered per browser. A tiny external store so any component
// can read them with useSoundSettings() and the player reads the same values.
import { useSyncExternalStore } from 'react';

export interface SoundSettings {
  enabled: boolean;
  volume: number;
}

const KEY = 'vinapoly.sound';
const DEFAULTS: SoundSettings = { enabled: true, volume: 0.7 };

function load(): SoundSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    const p = JSON.parse(raw) as Partial<SoundSettings>;
    return {
      enabled: typeof p.enabled === 'boolean' ? p.enabled : DEFAULTS.enabled,
      volume: typeof p.volume === 'number' && Number.isFinite(p.volume) ? Math.max(0, Math.min(1, p.volume)) : DEFAULTS.volume,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

let state: SoundSettings = typeof window === 'undefined' ? { ...DEFAULTS } : load();
const listeners = new Set<() => void>();

export const getSoundSettings = (): SoundSettings => state;

export function setSoundSettings(patch: Partial<SoundSettings>): void {
  state = {
    enabled: patch.enabled ?? state.enabled,
    volume: patch.volume !== undefined ? Math.max(0, Math.min(1, patch.volume)) : state.volume,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: settings still apply for this visit */
  }
  for (const l of listeners) l();
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribe, getSoundSettings, getSoundSettings);
}
