import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { BOARD, BOARD_SIZE, JAIL, type PlayerId, type PlayerView } from '@vinapoly/engine';
import { GROUP_COLORS, money, playerColor, tileName } from './format';
import { TileArt } from './TileArt';
import { Pawn } from './Pawn';
import { DrumFace, tileIcon } from './Icons';
import type { BoardMode } from './view3d';
import type { PieceSet } from './pieceSets';
import { useBoardZoom, ZOOM_MAX, ZOOM_MIN } from './zoom3d';
import { PlacedModel, TILE_MODELS, modelOn, modelPoint } from './models';
import { TileBuildings, type TileBox } from './models/Houses';

/** D48: the WebGL layer for Sculta-built .glb models, loaded with the 3D board only (three.js stays out of the 2D game). */
const GlbLayer = lazy(() => import('./models/GlbLayer'));

// Grid tracks of the 11x11 board (see .board in styles.css): deep outer ring, 9 tiles between, 2px gaps.
const TRACKS = [1.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.9];
const GAP_PX = 2;
/** D56: on the 3D board the tiles of the two columns that look wide on screen (the left and right sides as seen) are
 *  this much deeper, so the tilt does not squash their name under the buildings; the board is a rectangle, the
 *  corners stay square (the corner models fill them). Which axis it is follows the turn. */
/** Light group colours, where the band's words are dark ink (white on them read faded). */
const LIGHT_BANDS = new Set(['lightBlue', 'yellow', 'orange']);
export const STRETCH = 1.3;
const STRETCHED = TRACKS.map((t, k) => (k === 0 || k === TRACKS.length - 1 ? t : t * STRETCH));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** The board's row and column tracks: on the 3D board the axis that runs up the screen is stretched. */
export function boardTracks(is3d: boolean, quarter: number): { rows: number[]; cols: number[] } {
  if (!is3d) return { rows: TRACKS, cols: TRACKS };
  return quarter % 2 === 0 ? { rows: STRETCHED, cols: TRACKS } : { rows: TRACKS, cols: STRETCHED };
}

/** CSS position at fraction `f` across grid track `k` (1-based) of `tracks`, relative to the token layer. */
function trackPos(k: number, f: number, tracks: number[] = TRACKS): string {
  const before = sum(tracks.slice(0, k - 1));
  const frac = (before + tracks[k - 1] * f) / sum(tracks);
  return `(100% - ${GAP_PX * (tracks.length - 1)}px) * ${frac.toFixed(5)} + ${(k - 1) * GAP_PX}px`;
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
function TokenLayer({
  players,
  current,
  pawns,
  unit,
  quarter,
  characters,
}: {
  characters?: Record<PlayerId, string | undefined>;
  players: PlayerView['players'];
  current: PlayerId;
  pawns: PawnHops;
  /** Set on the 3D board. */
  unit: ModelUnit | null;
  /** Quarter turns of the 3D board (0-3). */
  quarter: number;
}) {
  // Screen directions in board axes for this turn: "down" (towards the viewer) and "left".
  const down: [number, number] = [[0, 1], [1, 0], [0, -1], [-1, 0]][quarter] as [number, number];
  const left: [number, number] = [-down[1], down[0]];
  const alive = players.filter((p) => !p.bankrupt);
  const { shown, hops } = pawns;
  const tr = boardTracks(!!unit, quarter);
  const colPos = (k: number, f: number) => trackPos(k, f, tr.cols);
  const rowPos = (k: number, f: number) => trackPos(k, f, tr.rows);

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
        let dx = ((k % 3) - (perRow - 1) / 2) * 1.15;
        let dy = (Math.floor(k / 3) - (rows - 1) / 2) * 1.1;
        const { row, col, side } = cellOf(tile);
        let x: string;
        let y: string;
        let inside = false;
        if (unit) {
          const jail = p.inJail && tile === JAIL ? modelOn(JAIL) : undefined;
          if (jail?.spots) {
            // A jailed pawn waits in the jail's yard, on the raised ring (D44).
            inside = true;
            const at = modelPoint(jail, jail.spots.inside, quarter);
            const r = ((jail.turn - (jail.upright ? quarter * 90 : 0)) * Math.PI) / 180;
            [dx, dy] = [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
            x = `${colPos(col, 0.5)} + ${at[0] * unit.em}em`;
            y = `${rowPos(row, 0.5)} + ${at[1] * unit.em}em`;
          } else {
            // D57 (PO 2026-12-20): pawns walk on the lane round the board's outer edge, beside their tile, never on it.
            // A corner's pawns stand on its outer side nearest the viewer.
            const outs: Array<[number, number]> =
              side === 'bottom' ? [[0, 1]] : side === 'top' ? [[0, -1]] : side === 'left' ? [[-1, 0]] : side === 'right' ? [[1, 0]]
              : tile === 0 ? [[0, 1], [1, 0]] : tile === 10 ? [[0, 1], [-1, 0]] : tile === 20 ? [[0, -1], [-1, 0]] : [[0, -1], [1, 0]];
            const n = outs.reduce((best, o) => (o[0] * down[0] + o[1] * down[1] > best[0] * down[0] + best[1] * down[1] ? o : best));
            // Side by side along the lane (left to right or top to bottom on screen), a second row across it.
            const along: [number, number] = [-n[1], n[0]];
            const sign = along[0] * -left[0] + along[1] * -left[1] < 0 || (along[0] * -left[0] + along[1] * -left[1] === 0 && along[0] * down[0] + along[1] * down[1] < 0) ? -1 : 1;
            const per = Math.min(here.length, 4);
            const lanes = Math.ceil(here.length / 4);
            const a = ((k % 4) - (per - 1) / 2) * 1.5 * sign;
            const c = (Math.floor(k / 4) - (lanes - 1) / 2) * 0.9;
            dx = a * along[0] + c * n[0];
            dy = a * along[1] + c * n[1];
            x = n[0] ? (n[0] > 0 ? '100% + var(--lane) / 2' : '0% - var(--lane) / 2') : colPos(col, 0.5);
            y = n[1] ? (n[1] > 0 ? '100% + var(--lane) / 2' : '0% - var(--lane) / 2') : rowPos(row, 0.5);
          }
        } else {
          [x, y] = {
            bottom: [colPos(col, 0.5), `${rowPos(row, 1)} - 0.5em`],
            top: [colPos(col, 0.5), `${rowPos(row, 0)} + 2.6em`],
            left: [colPos(col, 0.2), `${rowPos(row, 0.5)} + 1em`],
            right: [colPos(col, 0.8), `${rowPos(row, 0.5)} + 1em`],
            corner: [colPos(col, 0.5), `${rowPos(row, 1)} - 0.4em`],
          }[side];
        }
        return (
          <div
            key={p.id}
            className={`token3d${p.id === current ? ' current' : ''}${p.inJail ? ' jailed' : ''}${inside ? ' on-ring' : ''}`}
            style={{
              left: `calc(${x} + ${dx}em)`,
              top: `calc(${y} + ${dy}em)`,
              zIndex: row * 10 + Math.floor(k / 3),
            }}
            title={p.id}
          >
            <Pawn seat={p.id} color={playerColor(p.id)} hop={hops[p.id] ?? 0} character={characters?.[p.id]} />
          </div>
        );
      })}
    </div>
  );
}

/** Size of a model unit (a tenth of a corner tile's side): in px, and in em of the board's font (for pawn spots). */
interface ModelUnit {
  px: number;
  em: number;
  /** D52: the side tiles' shapes on screen (tall: the rows at 0°, wide: the columns), for the 3D houses. */
  tall: TileBox;
  wide: TileBox;
}

const sameBox = (a: TileBox, b: TileBox) => Math.abs(a.w - b.w) < 0.01 && Math.abs(a.h - b.h) < 0.01 && Math.abs(a.band - b.band) < 0.01;

/** Measures the model unit while the 3D board is shown (layout sizes: CSS transforms do not change them). */
function useModelUnit(board: RefObject<HTMLDivElement>, on: boolean, quarter: number): ModelUnit | null {
  const [unit, setUnit] = useState<ModelUnit | null>(null);
  useLayoutEffect(() => {
    const el = board.current;
    if (!on || !el) {
      setUnit(null);
      return;
    }
    const measure = () => {
      const corner = el.querySelector<HTMLElement>('.tile.kind-corner');
      const font = parseFloat(getComputedStyle(el).fontSize);
      if (!corner || !font) return;
      const px = corner.offsetWidth / 10;
      // A side tile and its band, as laid out on screen (the face takes the tile's on-screen shape, D45).
      const box = (cls: string, wide: boolean): TileBox => {
        const t = el.querySelector<HTMLElement>(`.tile.${cls}`);
        const band = t?.querySelector<HTMLElement>('.band');
        const long = t ? Math.max(t.offsetWidth, t.offsetHeight) / px : 10 / 1.9;
        const short = t ? Math.min(t.offsetWidth, t.offsetHeight) / px : 10 / 1.9;
        return { w: wide ? long : short, h: wide ? short : long, band: band ? band.offsetHeight / px : 1.75 };
      };
      const tall = box('o-tall', false);
      const wide = box('o-wide', true);
      setUnit((u) =>
        u && Math.abs(u.px - px) < 0.01 && sameBox(u.tall, tall) && sameBox(u.wide, wide) ? u : { px, em: px / font, tall, wide },
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [on, quarter]);
  return unit;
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
  mode = '2d',
  spin = 0,
  pieces = null,
  characters,
  float,
}: {
  view: PlayerView;
  selected: number | null;
  onSelect: (tile: number) => void;
  pawns: PawnHops;
  /** What lies in the board's middle (on the board plane). */
  children: ReactNode;
  /** D43: '3d' tilts and turns the board in perspective. */
  mode?: BoardMode;
  /** Degrees the 3D board is turned clockwise. */
  spin?: number;
  /** D53: the building set the 3D board's houses and hotels are drawn with (null = the CSS buildings). */
  pieces?: PieceSet | null;
  /** D60: each seat's character, drawn as its pawn. */
  characters?: Record<PlayerId, string | undefined>;
  /** 3D only: controls drawn flat over the board's middle, so they stay easy to read and press. */
  float?: ReactNode;
}) {
  const festival = view.festivalTile;
  const is3d = mode === '3d';
  const boardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const quarter = is3d ? ((Math.round(spin / 90) % 4) + 4) % 4 : 0;
  const unit = useModelUnit(boardRef, is3d, quarter);
  const zoom = useBoardZoom(stageRef, is3d);
  const tracks = boardTracks(is3d, quarter);
  const colPos = (k: number) => trackPos(k, 0.5, tracks.cols);
  const rowPos = (k: number) => trackPos(k, 0.5, tracks.rows);
  const fr = (t: number[]) => t.map((x) => `${x}fr`).join(' ');
  const boardStyle = is3d
    ? ({
        gridTemplateColumns: fr(tracks.cols),
        gridTemplateRows: fr(tracks.rows),
        '--board-w': sum(tracks.cols) / sum(TRACKS),
        '--board-h': sum(tracks.rows) / sum(TRACKS),
      } as CSSProperties)
    : undefined;
  const quarterOdd = quarter % 2 === 1;
  return (
    <div
      ref={stageRef}
      className={`board-stage${is3d ? ' is3d' : ''}${zoom.dragging ? ' dragging' : ''}${zoom.zoom > 1 ? ' zoomed' : ''}`}
      style={
        {
          '--spin': `${is3d ? spin : 0}deg`,
          '--zoom': zoom.zoom,
          '--pan-x': `${zoom.pan[0]}px`,
          '--pan-y': `${zoom.pan[1]}px`,
        } as CSSProperties
      }
      {...(is3d ? zoom.handlers : {})}
    >
      <div className={`board${quarterOdd ? ' q-odd' : ''}`} ref={boardRef} style={boardStyle}>
        {is3d && (
          // The board's thickness: four lacquered sides hanging under its edges.
          <>
            <span className="slab slab-s" aria-hidden />
            <span className="slab slab-n" aria-hidden />
            <span className="slab slab-e" aria-hidden />
            <span className="slab slab-w" aria-hidden />
            {/* D45: the ring of tiles is raised; walls round its outer edge and round the sunken middle. */}
            {/* D57: the lane round the board's outer edge, where the pawns walk. */}
            <span className="lane" aria-hidden />
            <div className="ring-walls rim" aria-hidden>
              <span className="wall wall-n" />
              <span className="wall wall-s" />
              <span className="wall wall-e" />
              <span className="wall wall-w" />
            </div>
            <div className="ring-walls well" aria-hidden style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}>
              <span className="wall wall-n" />
              <span className="wall wall-s" />
              <span className="wall wall-e" />
              <span className="wall wall-w" />
            </div>
          </>
        )}
        {BOARD.map((t, i) => {
          const { row, col, side } = cellOf(i);
          const ps = view.props[i];
          const festivalHere = festival === i || view.fever?.tile === i;
          // On screen after the turn: does the tile look wide (a side column at 0°, a row at 90°) or tall?
          const wide = (side === 'left' || side === 'right') !== quarterOdd;
          return (
            <button
              key={i}
              className={`tile side-${side} kind-${t.kind}${t.kind === 'corner' ? ` corner-${t.corner}` : ''}${modelOn(i) ? ' has-model' : ''}${is3d ? (side === 'corner' ? '' : wide ? ' o-wide' : ' o-tall') + (quarterOdd ? ' q-odd' : '') : ''}${selected === i ? ' selected' : ''}${ps?.mortgaged ? ' mortgaged' : ''}${ps?.owner ? ' owned' : ''}`}
              style={{ gridRow: row, gridColumn: col }}
              onClick={() => onSelect(i)}
              title={tileName(i)}
            >
              {/* D45: the tile's face; on the 3D board it turns back against the board's turn, so it reads upright. */}
              <div className="tile-face">
                {t.kind !== 'corner' && (
                  // The colour band. 2D: a plain strip on land tiles only. 3D (D45): every tile's head, with the tile's
                  // number and its price (or what it is), as on a printed board.
                  <div className={`band band-${t.kind}${t.kind === 'land' && LIGHT_BANDS.has(t.group) ? ' band-light' : ''}`} style={t.kind === 'land' ? { background: GROUP_COLORS[t.group] } : undefined}>
                    {(t.kind === 'station' || t.kind === 'utility' || t.kind === 'tax') && <span className="band-icon">{tileIcon(i)}</span>}
                    {ps?.owner ? (
                      // D57: once owned, the head shows the land's name (its buildings stand in the tile below).
                      <span className="band-label band-name" style={{ '--n': tileName(i).length } as CSSProperties}>{tileName(i)}</span>
                    ) : (
                      <span className={t.kind === 'chance' || t.kind === 'chest' ? 'band-label' : 'band-price'}>
                        {t.kind === 'chance' ? 'CƠ HỘI' : t.kind === 'chest' ? 'KHÍ VẬN' : t.kind === 'tax' ? money(t.amount) : money(t.price)}
                      </span>
                    )}
                  </div>
                )}
                <div className="tile-body">
                  <TileArt tile={i} where="board" />
                  <span className="tname">{tileName(i)}</span>
                  {'price' in t && !ps?.owner && <span className="tprice">{money(t.price)}</span>}
                  {t.kind === 'tax' && <span className="tprice">{money(t.amount)}</span>}
                  {ps?.owner && <Houses n={ps.houses} color={playerColor(ps.owner)} />}
                </div>
                {ps?.owner && <div className="owner-mark" style={{ background: playerColor(ps.owner) }} />}
                {festivalHere && <div className="festival-mark" title="Tiền thuê x2">x2</div>}
              </div>
            </button>
          );
        })}
        <div className="board-center">
          <DrumFace className="drum" />
          {children}
        </div>
          {is3d && unit && (
          // D44: models on their tiles, in the board's 3D space with the pawns; 1em there = 1 model unit.
          <div className="model-layer" aria-hidden style={{ fontSize: `${unit.px}px` }}>
            {TILE_MODELS.map((m) => {
              const { row, col } = cellOf(m.tile);
              return (
                <div key={m.tile} className="model-spot" style={{ left: `calc(${colPos(col)})`, top: `calc(${rowPos(row)})` }}>
                  <PlacedModel m={m} />
                </div>
              );
            })}
            {/* D52: houses and hotels stand on their tiles' head bands. */}
            {BOARD.map((_, i) => {
              const ps = view.props[i];
              if (!ps?.owner || !ps.houses) return null;
              const { row, col, side } = cellOf(i);
              const wide = (side === 'left' || side === 'right') !== quarterOdd;
              return (
                <div key={`b${i}`} className="model-spot" style={{ left: `calc(${colPos(col)})`, top: `calc(${rowPos(row)})` }}>
                  <TileBuildings n={ps.houses} color={playerColor(ps.owner)} box={wide ? unit.wide : unit.tall} set={pieces} />
                </div>
              );
            })}
          </div>
        )}
        <TokenLayer players={view.players} current={view.turn.current} pawns={pawns} unit={unit} quarter={quarter} characters={characters} />
      </div>
      {is3d && unit && (
        <Suspense fallback={null}>
          <GlbLayer />
        </Suspense>
      )}
      {is3d && float && <div className="board-float">{float}</div>}
      {is3d && (
        // D55: zoom buttons on the stage's right edge.
        <div className="zoom-ctl" role="group" aria-label="Phóng to bàn cờ">
          <button type="button" title="Phóng to (hoặc cuộn chuột)" disabled={zoom.zoom >= ZOOM_MAX} onClick={() => zoom.zoomBy(1.25)}>
            +
          </button>
          <button type="button" title="Thu nhỏ" disabled={zoom.zoom <= ZOOM_MIN} onClick={() => zoom.zoomBy(0.8)}>
            −
          </button>
          <button type="button" title="Về cỡ ban đầu" disabled={zoom.zoom <= ZOOM_MIN && !zoom.pan[0] && !zoom.pan[1]} onClick={zoom.reset}>
            ⟲
          </button>
        </div>
      )}
    </div>
  );
}
