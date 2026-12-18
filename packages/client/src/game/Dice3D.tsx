// The dice on the board centre. Rolled values always come from the game state; this component only
// decides how they are shown: as a physical throw in a 3D tray (three.js + physics.ts, loaded
// lazily), or as the 2D dice everywhere 3D is unavailable (reduced motion, no WebGL, ?dice=2d).
import { useEffect, useRef, useState } from 'react';

type Mode = 'loading' | '3d' | '2d';

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function Dice2D({ dice, rollKey }: { dice: [number, number]; rollKey: string }) {
  return (
    <div className="dice dice2d" key={rollKey} aria-hidden>
      {dice.map((n, k) => (
        <div key={k} className={`die face-${n}`}>
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={PIPS[n]?.includes(i) ? 'pip' : ''} />
          ))}
        </div>
      ))}
    </div>
  );
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function prefersReduced(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface Dice3DProps {
  dice: [number, number] | null;
  /** Changes on every roll: a new key means a new throw. */
  rollKey: string;
  /** The throw (or the 2D tumble) has finished: the table may reveal what happened. */
  onLand?: () => void;
}

export function Dice3D({ dice, rollKey, onLand }: Dice3DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<import('./dice3d/view').DiceStage | null>(null);
  const shownKey = useRef<string | null>(null);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;
  const [mode, setMode] = useState<Mode>(() => {
    if (typeof window === 'undefined') return 'loading';
    if (prefersReduced()) return '2d';
    if (new URLSearchParams(location.search).get('dice') === '2d') return '2d';
    return webglAvailable() ? 'loading' : '2d';
  });
  const [readyTick, setReadyTick] = useState(0);
  const [landed, setLanded] = useState(false);
  const timers = useRef<number[]>([]);

  // Create the 3D stage once (lazy: three.js is its own chunk).
  useEffect(() => {
    if (mode !== 'loading') return;
    let alive = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    (async () => {
      try {
        const [{ DiceStage }] = await Promise.all([import('./dice3d/view'), import('./dice3d/physics')]);
        if (!alive) return;
        const stage = new DiceStage(canvas);
        stageRef.current = stage;
        setMode('3d');
        setReadyTick((n) => n + 1);
      } catch {
        if (alive) setMode('2d');
      }
    })();
    return () => {
      alive = false;
    };
  }, [mode]);

  // Keep the canvas sized to its box.
  useEffect(() => {
    if (mode !== '3d') return;
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!wrap || !stage) return;
    const fit = () => {
      const r = wrap.getBoundingClientRect();
      stage.resize(r.width, r.height);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [mode, readyTick]);

  // Show / throw the dice whenever the roll changes.
  const hasDice = !!dice;
  const v0 = dice?.[0] ?? 0;
  const v1 = dice?.[1] ?? 0;
  useEffect(() => {
    if (mode === 'loading') return;
    const clearTimers = () => {
      for (const t of timers.current) clearTimeout(t);
      timers.current = [];
    };
    clearTimers();
    const values: [number, number] | null = hasDice ? [v0, v1] : null;
    if (!values) {
      setLanded(false);
      if (mode === '3d') stageRef.current?.showEmpty();
      return;
    }
    const fresh = shownKey.current !== null && shownKey.current !== rollKey;
    shownKey.current = rollKey;
    if (mode === '2d') {
      setLanded(!fresh);
      if (fresh && prefersReduced()) {
        // Reduced motion: no tumble to wait for.
        setLanded(true);
        onLandRef.current?.();
      } else if (fresh) {
        timers.current.push(
          window.setTimeout(() => {
            setLanded(true);
            onLandRef.current?.();
          }, 700),
        );
      } else {
        onLandRef.current?.();
      }
      return;
    }
    const stage = stageRef.current;
    if (!stage) return;
    (async () => {
      try {
        const { simulateRoll, hashKey } = await import('./dice3d/physics');
        if (shownKey.current !== rollKey) return;
        const track = simulateRoll({ tray: { w: 5.2, h: 2.9 }, values, seed: hashKey(rollKey) });
        if (fresh) setLanded(false);
        stage.play(track, {
          animate: fresh,
          onDone: () => {
            setLanded(true);
            onLandRef.current?.();
          },
        });
      } catch {
        setMode('2d');
      }
    })();
  }, [hasDice, v0, v1, rollKey, mode, readyTick]);

  useEffect(
    () => () => {
      for (const t of timers.current) clearTimeout(t);
      stageRef.current?.dispose();
      stageRef.current = null;
    },
    [],
  );

  const sum = dice ? dice[0] + dice[1] : null;
  return (
    <div
      ref={wrapRef}
      className={`dice3d dice3d-${mode}${landed ? ' landed' : ''}`}
      role="img"
      aria-label={dice ? `Xúc xắc: ${dice[0]} và ${dice[1]}, tổng ${sum}` : 'Khung xúc xắc'}
    >
      <canvas ref={canvasRef} className="dice3d-canvas" aria-hidden="true" />
      {mode === '2d' && dice && <Dice2D dice={dice} rollKey={rollKey} />}
      {mode === '2d' && !dice && <span className="dice3d-empty" aria-hidden>?</span>}
      {dice && landed && (
        <span className={`dice-sum${sum === 7 ? ' seven' : ''}${(dice[0] === dice[1] ? ' doubles' : '')}`} aria-hidden>
          {sum}
          {dice[0] === dice[1] && <small>đôi</small>}
        </span>
      )}
    </div>
  );
}
