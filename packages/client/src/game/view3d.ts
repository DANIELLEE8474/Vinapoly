// 2D / 3D board (D43). The 3D board is the same board tilted away from the viewer and turned with CSS 3D
// transforms (`.board-stage.is3d` in styles.css), so tiles stay real buttons that the browser hit-tests in
// perspective; pawns stand up, the board gets a thickness, the dice are cubes. The choice and the turn are
// remembered on this device.
import { useEffect, useState } from 'react';

export type BoardMode = '2d' | '3d';

const KEY = 'vinapoly.view';

interface Saved {
  mode: BoardMode;
  /** Degrees the board is turned clockwise, a multiple of 90. Kept growing so the turn always animates forward. */
  spin: number;
}

function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && (v.mode === '2d' || v.mode === '3d')) return { mode: v.mode, spin: ((((Number(v.spin) || 0) % 360) + 360) % 360) };
  } catch {
    /* no storage: defaults */
  }
  return { mode: '2d', spin: 0 };
}

export interface BoardViewState {
  mode: BoardMode;
  spin: number;
  setMode: (m: BoardMode) => void;
  /** Turn the board a quarter clockwise (3D only). */
  turn: () => void;
}

export function useBoardView(): BoardViewState {
  const [v, setV] = useState<Saved>(load);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ mode: v.mode, spin: v.spin % 360 }));
    } catch {
      /* ignore */
    }
  }, [v]);
  return {
    mode: v.mode,
    spin: v.spin,
    setMode: (mode) => setV((s) => ({ ...s, mode })),
    turn: () => setV((s) => ({ ...s, spin: s.spin + 90 })),
  };
}

/** Rotation of a cube that shows face `n` to the viewer (see `.cube` faces in styles.css). */
export const CUBE_FACE: Record<number, { rx: number; ry: number }> = {
  1: { rx: 0, ry: 0 },
  2: { rx: 0, ry: -90 },
  3: { rx: -90, ry: 0 },
  4: { rx: 90, ry: 0 },
  5: { rx: 0, ry: 90 },
  6: { rx: 0, ry: 180 },
};
