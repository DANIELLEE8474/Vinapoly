// The board's 3D models (D44): which tile has one, how it is turned on the tile and where pawns stand around it.
// Models are drawn on the 3D board only (the 2D board keeps its icons). Add the next one here.
import type { ReactNode } from 'react';
import { JAIL } from '@vinapoly/engine';
import { Group } from './kit';
import { JailModel, JAIL_SPOTS } from './Jail';

export interface TileModel {
  tile: number;
  /** Degrees the model is turned on its tile (clockwise seen from above); 0 = its front faces the board's bottom edge. */
  turn: number;
  /** Model centre from the tile centre (em, board axes). */
  shift: [number, number];
  draw: () => ReactNode;
  /** Pawn spots in the model's own axes: `inside` for a pawn held there (in jail), `outside` for everyone else. */
  spots?: { inside: [number, number]; outside: [number, number] };
}

export const TILE_MODELS: TileModel[] = [
  // The gate faces the board's bottom-right (the way pawns come from Bắt đầu, and towards the viewer).
  { tile: JAIL, turn: -45, shift: [-0.8, 0.65], draw: () => <JailModel />, spots: JAIL_SPOTS },
];

export const modelOn = (tile: number): TileModel | undefined => TILE_MODELS.find((m) => m.tile === tile);

/** A point given in a model's own axes, as an offset (em) from its tile's centre in board axes. */
export function modelPoint(m: TileModel, [x, y]: [number, number]): [number, number] {
  const r = (m.turn * Math.PI) / 180;
  return [m.shift[0] + x * Math.cos(r) - y * Math.sin(r), m.shift[1] + x * Math.sin(r) + y * Math.cos(r)];
}

/** The model, turned on its tile; Board places it at the tile's centre. */
export function PlacedModel({ m }: { m: TileModel }) {
  return (
    <Group at={[m.shift[0], m.shift[1], 0]} turn={m.turn}>
      {m.draw()}
    </Group>
  );
}
