import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BOARD, BOARD_SIZE, JAIL, type PlayerId, type PlayerView } from '@vinapoly/engine';
import { GROUP_COLORS, money, playerColor, tileName } from './format';

// Grid tracks of the 11x11 board (see .board in styles.css): deep outer ring, 9 tiles between, 2px gaps.
const TRACKS = [1.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.9];
const TRACK_SUM = TRACKS.reduce((a, b) => a + b, 0);
const GAP_PX = 2;

/** CSS position at fraction `f` across grid track `k` (1-based), relative to the token layer. */
function trackPos(k: number, f: number): string {
  const before = TRACKS.slice(0, k - 1).reduce((a, b) => a + b, 0);
  const frac = (before + TRACKS[k - 1] * f) / TRACK_SUM;
  return `(100% - ${GAP_PX * (TRACKS.length - 1)}px) * ${frac.toFixed(5)} + ${(k - 1) * GAP_PX}px`;
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The tiles a token hops through to get from `from` to `to`, `to` included. */
function hopPath(from: number, to: number, jailed: boolean): number[] {
  if (from === to) return [];
  // Sent to jail, or no animations wanted: one jump.
  if ((jailed && to === JAIL) || reducedMotion()) return [to];
  const ahead = (to - from + BOARD_SIZE) % BOARD_SIZE;
  const back = BOARD_SIZE - ahead;
  const dir = back <= 3 ? -1 : 1; // "Lùi 3 ô" cards walk backwards
  const steps = dir === 1 ? ahead : back;
  return Array.from({ length: steps }, (_, i) => (((from + dir * (i + 1)) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE);
}

/** A 3D pawn: shadow on the board, then base, body and head shaded from the player's colour. */
function Pawn({ color, hop }: { color: string; hop: number }) {
  return (
    <>
      <span className="pawn-shadow" />
      <span key={hop} className={`pawn${hop ? ' hop' : ''}`} style={{ '--c': color } as CSSProperties}>
        <span className="pawn-base" />
        <span className="pawn-body" />
        <span className="pawn-head" />
      </span>
    </>
  );
}

/** Hop time per tile (ms) and how long the last hop takes to land (matches .pawn.hop in styles.css). */
const HOP_MS = 280;
const HOP_MS_LONG = 150; // card trips across the board go quicker
const LAND_MS = 260;

export interface PawnHops {
  /** Tile each pawn is drawn on right now. */
  shown: Record<PlayerId, number>;
  /** Hop counter per pawn (restarts the hop animation). */
  hops: Record<PlayerId, number>;
  /** Some pawn has not reached the tile the game put it on yet (or is still landing). */
  moving: boolean;
}

/** Walks each pawn tile by tile to where the game put it. Lives in GameView so the log and prompts can
 *  wait until the pawns have landed. */
export function usePawnHops(players: PlayerView['players']): PawnHops {
  const alive = players.filter((p) => !p.bankrupt);
  const [shown, setShown] = useState<Record<PlayerId, number>>(() => Object.fromEntries(players.map((p) => [p.id, p.pos])));
  const [hops, setHops] = useState<Record<PlayerId, number>>({});
  const [landing, setLanding] = useState(false);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const timers = useRef<Record<PlayerId, ReturnType<typeof setInterval>>>({});
  const landTimer = useRef<ReturnType<typeof setTimeout>>();
  const targets = alive.map((p) => `${p.id}:${p.pos}:${p.inJail ? 1 : 0}`).join(',');

  useEffect(() => {
    for (const p of alive) {
      const from = shownRef.current[p.id] ?? p.pos;
      const path = hopPath(from, p.pos, p.inJail);
      if (!path.length) continue;
      clearInterval(timers.current[p.id]);
      clearTimeout(landTimer.current);
      setLanding(true);
      const ms = path.length > 12 ? HOP_MS_LONG : HOP_MS;
      let i = 0;
      const tick = () => {
        const tile = path[i++];
        setShown((s) => ({ ...s, [p.id]: tile }));
        setHops((h) => ({ ...h, [p.id]: (h[p.id] ?? 0) + 1 }));
        if (i >= path.length) {
          clearInterval(timers.current[p.id]);
          delete timers.current[p.id];
          clearTimeout(landTimer.current);
          landTimer.current = setTimeout(() => setLanding(false), reducedMotion() ? 0 : LAND_MS);
        }
      };
      tick();
      if (i < path.length) timers.current[p.id] = setInterval(tick, ms);
    }
  }, [targets]);
  useEffect(
    () => () => {
      Object.values(timers.current).forEach((t) => clearInterval(t));
      clearTimeout(landTimer.current);
    },
    [],
  );

  // Checked during render too, so nothing about a move shows in the frame before the first hop starts.
  const behind = alive.some((p) => (shown[p.id] ?? p.pos) !== p.pos);
  return { shown, hops, moving: behind || landing };
}

/** Tokens drawn over the board, at the tiles `usePawnHops` has walked them to. */
function TokenLayer({ players, current, pawns }: { players: PlayerView['players']; current: PlayerId; pawns: PawnHops }) {
  const alive = players.filter((p) => !p.bankrupt);
  const { shown, hops } = pawns;

  // Tokens sharing a tile stand side by side, up to three a row.
  const byTile = new Map<number, PlayerId[]>();
  for (const p of alive) {
    const t = shown[p.id] ?? p.pos;
    byTile.set(t, [...(byTile.get(t) ?? []), p.id]);
  }
  return (
    <div className="token-layer" aria-hidden>
      {alive.map((p) => {
        const tile = shown[p.id] ?? p.pos;
        const here = byTile.get(tile) ?? [p.id];
        const k = here.indexOf(p.id);
        const perRow = Math.min(here.length, 3);
        const rows = Math.ceil(here.length / 3);
        const dx = ((k % 3) - (perRow - 1) / 2) * 1.15;
        const dy = (Math.floor(k / 3) - (rows - 1) / 2) * 1.1;
        const { row, col, side } = cellOf(tile);
        // Tokens stand in the outer half of a tile; its name and price sit by the colour band, inside.
        const [x, y] = {
          bottom: [trackPos(col, 0.5), `${trackPos(row, 1)} - 0.5em`],
          top: [trackPos(col, 0.5), `${trackPos(row, 0)} + 2.6em`],
          left: [trackPos(col, 0.2), `${trackPos(row, 0.5)} + 1em`],
          right: [trackPos(col, 0.8), `${trackPos(row, 0.5)} + 1em`],
          corner: [trackPos(col, 0.5), `${trackPos(row, 1)} - 0.4em`],
        }[side];
        return (
          <div
            key={p.id}
            className={`token3d${p.id === current ? ' current' : ''}${p.inJail ? ' jailed' : ''}`}
            style={{
              left: `calc(${x} + ${dx}em)`,
              top: `calc(${y} + ${dy}em)`,
              zIndex: row * 10 + Math.floor(k / 3),
            }}
            title={p.id}
          >
            <Pawn color={playerColor(p.id)} hop={hops[p.id] ?? 0} />
          </div>
        );
      })}
    </div>
  );
}

/** Grid cell (1-based row, col) of a tile on the 11x11 ring; Go is bottom-right, play runs clockwise. */
export function cellOf(i: number): { row: number; col: number; side: 'bottom' | 'left' | 'top' | 'right' | 'corner' } {
  if (i === 0) return { row: 11, col: 11, side: 'corner' };
  if (i < 10) return { row: 11, col: 11 - i, side: 'bottom' };
  if (i === 10) return { row: 11, col: 1, side: 'corner' };
  if (i < 20) return { row: 21 - i, col: 1, side: 'left' };
  if (i === 20) return { row: 1, col: 1, side: 'corner' };
  if (i < 30) return { row: 1, col: i - 19, side: 'top' };
  if (i === 30) return { row: 1, col: 11, side: 'corner' };
  return { row: i - 29, col: 11, side: 'right' };
}

const CORNER_GLYPH: Record<string, string> = { go: '➜', jail: '▦', freeParking: '◎', goToJail: '⚑' };
const KIND_GLYPH: Record<string, string> = { chance: '?', chest: '♦', tax: '$', station: '🚌', utility: '⚡' };

/** Buildings in the owner's colour (same as their pawn). */
function Houses({ n, color }: { n: number; color: string }) {
  if (!n) return null;
  const style = { '--c': color } as CSSProperties;
  if (n === 5) return <div className="houses" style={style}><span className="hotel" title="Khách sạn" /></div>;
  return (
    <div className="houses" style={style}>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className="house" />
      ))}
    </div>
  );
}

export function Board({
  view,
  selected,
  onSelect,
  pawns,
  children,
}: {
  view: PlayerView;
  selected: number | null;
  onSelect: (tile: number) => void;
  pawns: PawnHops;
  children: ReactNode;
}) {
  const festival = view.festivalTile;
  return (
    <div className="board">
      {BOARD.map((t, i) => {
        const { row, col, side } = cellOf(i);
        const ps = view.props[i];
        const festivalHere = festival === i || view.fever?.tile === i;
        return (
          <button
            key={i}
            className={`tile side-${side} kind-${t.kind}${selected === i ? ' selected' : ''}${ps?.mortgaged ? ' mortgaged' : ''}`}
            style={{ gridRow: row, gridColumn: col }}
            onClick={() => onSelect(i)}
            title={tileName(i)}
          >
            {t.kind === 'land' && <div className="band" style={{ background: GROUP_COLORS[t.group] }} />}
            <div className="tile-body">
              {t.kind === 'corner' ? (
                <span className="glyph big">{CORNER_GLYPH[t.corner]}</span>
              ) : t.kind !== 'land' ? (
                <span className="glyph">{KIND_GLYPH[t.kind]}</span>
              ) : null}
              <span className="tname">{tileName(i)}</span>
              {'price' in t && !ps?.owner && <span className="tprice">{money(t.price)}</span>}
              {t.kind === 'tax' && <span className="tprice">{money(t.amount)}</span>}
              {ps?.owner && <Houses n={ps.houses} color={playerColor(ps.owner)} />}
            </div>
            {ps?.owner && <div className="owner-mark" style={{ background: playerColor(ps.owner) }} />}
            {festivalHere && <div className="festival-mark" title="Tiền thuê x2">x2</div>}
          </button>
        );
      })}
      <div className="board-center">{children}</div>
      <TokenLayer players={view.players} current={view.turn.current} pawns={pawns} />
    </div>
  );
}
