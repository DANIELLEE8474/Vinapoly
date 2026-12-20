// A small kit for the board's 3D models (D44), in CSS 3D: every part is a few flat faces placed in space under
// the board's `preserve-3d`, so a model turns and tilts with the board and can be seen from any side.
// Board-local axes: x to the right, y towards the board's bottom edge, z up off the board. Lengths are in em of
// the board's font size, so models scale with the tiles (D41) on every screen.
import type { CSSProperties, ReactNode } from 'react';

const em = (n: number) => `${+n.toFixed(4)}em`;
const deg = (r: number) => `${+((r * 180) / Math.PI).toFixed(3)}deg`;

/** Which way a face looks (for its shade): top, or a side after the part's own turn. */
export type Side = 'top' | 's' | 'w' | 'n' | 'e';
const SIDES: Side[] = ['s', 'w', 'n', 'e'];

/** One flat face, centred on its group's origin, then moved by `tf`. */
export function Face({
  w,
  h,
  tf,
  className = '',
  side,
  clip,
  style,
  children,
}: {
  w: number;
  h: number;
  tf: string;
  className?: string;
  side?: Side;
  clip?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      className={`m-face ${className}${side ? ` sh-${side}` : ''}`}
      style={{ width: em(w), height: em(h), marginLeft: em(-w / 2), marginTop: em(-h / 2), transform: tf, clipPath: clip, ...style }}
    >
      {children}
    </div>
  );
}

/** A group of parts at a point, turned about z (radians are not used: degrees, clockwise seen from above). */
export function Group({
  at = [0, 0, 0],
  turn = 0,
  scale = 1,
  children,
  className = '',
}: {
  at?: [number, number, number];
  turn?: number;
  /** Uniform size of everything in the group. */
  scale?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`m-group ${className}`}
      style={{ transform: `translate3d(${em(at[0])}, ${em(at[1])}, ${em(at[2])}) rotateZ(${turn}deg)${scale !== 1 ? ` scale3d(${scale}, ${scale}, ${scale})` : ''}` }}
    >
      {children}
    </div>
  );
}

export interface BoxProps {
  at: [number, number, number];
  /** Size along x, y, z. */
  w: number;
  d: number;
  h: number;
  /** Class of every face (the material). */
  mat: string;
  /** Extra class or content per side (windows, a door...). */
  faces?: Partial<Record<Side, { className?: string; children?: ReactNode }>>;
  noTop?: boolean;
}

/** A box standing on z = at[2]. */
export function Box({ at, w, d, h, mat, faces = {}, noTop }: BoxProps) {
  return (
    <Group at={at}>
      {!noTop && (
        <Face w={w} h={d} tf={`translateZ(${em(h)})`} side="top" className={`${mat} ${faces.top?.className ?? ''}`}>
          {faces.top?.children}
        </Face>
      )}
      {SIDES.map((s, k) => {
        const across = k % 2 === 0 ? w : d; // south / north span x, west / east span y
        const out = k % 2 === 0 ? d / 2 : w / 2;
        return (
          <Face
            key={s}
            w={across}
            h={h}
            side={s}
            className={`${mat} ${faces[s]?.className ?? ''}`}
            tf={`rotateZ(${k * 90}deg) translate3d(0, ${em(out)}, ${em(h / 2)}) rotateX(-90deg)`}
          >
            {faces[s]?.children}
          </Face>
        );
      })}
    </Group>
  );
}

/** A gabled roof: ridge along x at height z0 + rh, eaves at z0, overhanging by `o`. */
export function GableRoof({ at, w, d, rh, o = 0.15, mat, gable }: { at: [number, number, number]; w: number; d: number; rh: number; o?: number; mat: string; gable: string }) {
  // Slopes rise at the pitch of the gables; the overhang carries them on, a little below the eaves.
  const a = Math.atan2(rh, d / 2);
  const run = d / 2 + o;
  const len = run / Math.cos(a);
  const zc = (rh - o * Math.tan(a)) / 2;
  const tri = 'polygon(50% 0, 100% 100%, 0 100%)';
  return (
    <Group at={at}>
      <Face w={w + 2 * o} h={len} side="s" className={mat} tf={`translate3d(0, ${em(run / 2)}, ${em(zc)}) rotateX(${deg(-a)})`} />
      <Face w={w + 2 * o} h={len} side="n" className={mat} tf={`translate3d(0, ${em(-run / 2)}, ${em(zc)}) rotateX(${deg(a)})`} />
      <Face w={d} h={rh} side="e" clip={tri} className={gable} tf={`rotateZ(270deg) translate3d(0, ${em(w / 2)}, ${em(rh / 2)}) rotateX(-90deg)`} />
      <Face w={d} h={rh} side="w" clip={tri} className={gable} tf={`rotateZ(90deg) translate3d(0, ${em(w / 2)}, ${em(rh / 2)}) rotateX(-90deg)`} />
    </Group>
  );
}

/** A four-sided pyramid roof over a square of side b, apex ph above z0, overhanging by `o`. */
export function PyramidRoof({ at, b, ph, o = 0.12, mat }: { at: [number, number, number]; b: number; ph: number; o?: number; mat: string }) {
  const run = b / 2 + o;
  const a = Math.atan2(ph, run);
  const len = Math.hypot(run, ph);
  const tri = 'polygon(50% 0, 100% 100%, 0 100%)';
  return (
    <Group at={at}>
      {SIDES.map((s, k) => (
        <Face key={s} w={b + 2 * o} h={len} side={s} clip={tri} className={mat} tf={`rotateZ(${k * 90}deg) translate3d(0, ${em(run / 2)}, ${em(ph / 2)}) rotateX(${deg(-a)})`} />
      ))}
    </Group>
  );
}

/** A flat patch lying on the board (z just above the tile, so it never fights with it). */
export function Ground({ at, w, d, mat, turn = 0 }: { at: [number, number]; w: number; d: number; mat: string; turn?: number }) {
  return <Face w={w} h={d} side="top" className={mat} tf={`translate3d(${em(at[0])}, ${em(at[1])}, 0.05em) rotateZ(${turn}deg)`} />;
}

/**
 * A model built with Sculta as a .glb (D48), drawn by the WebGL layer (`GlbLayer`) exactly where this empty anchor
 * sits in the CSS scene: it follows the board's tilt, turn and lift like every CSS part. The .glb is Z-up in model
 * units (1 = a tenth of the tile's side, the same as `at`), its +X to the model's x, its +Y to the model's north (-y).
 */
export function Glb({
  src,
  at = [0, 0, 0],
  turn = 0,
  scale = 1,
  tint,
  hide,
}: {
  src: string;
  at?: [number, number, number];
  turn?: number;
  scale?: number;
  /** Colour for the model's `player...` materials (D53: a building set in its owner's colour). */
  tint?: string;
  /** Node names (their endings) to leave out. */
  hide?: string[];
}) {
  return (
    <div
      className="m-group glb-anchor"
      data-glb={src}
      data-scale={scale}
      data-tint={tint}
      data-hide={hide?.join(',')}
      style={{ transform: `translate3d(${em(at[0])}, ${em(at[1])}, ${em(at[2])}) rotateZ(${turn}deg)` }}
    />
  );
}
