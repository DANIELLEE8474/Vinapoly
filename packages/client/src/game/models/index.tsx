// The board's 3D models (D44): which tile has one, how it is turned on the tile and where pawns stand around it.
// Models are drawn on the 3D board only (the 2D board keeps its icons). Add the next one here.
// Units: a model is built on its tile as a 10 x 10 square (1 unit = a tenth of the tile's side); Board measures the
// tile and sets that size, so a model fills its tile exactly on every screen.
import type { ReactNode } from 'react';
import { FREE_PARKING, GO, GO_TO_JAIL, JAIL } from '@vinapoly/engine';
import { Group } from './kit';
import { JailModel, JAIL_SPOTS, JAIL_TURN } from './Jail';
import { BoSuaModel, BO_SUA_SPOT } from './BoSua';
import { CongAnModel, CONG_AN_SPOT, CONG_AN_TURN } from './CongAn';
import { BatDauModel, BAT_DAU_SPOT } from './BatDau';

export interface TileModel {
  tile: number;
  /** Degrees the model is turned on its tile (clockwise seen from above); 0 = its front faces the board's bottom edge. */
  turn: number;
  /** Model centre from the tile centre (units, board axes). */
  shift: [number, number];
  draw: () => ReactNode;
  /** Pawn spots in the model's own axes: `inside` for a pawn held there (in jail), `outside` for everyone else. */
  spots?: { inside: [number, number]; outside: [number, number] };
  /** The model turns back against the board's turn (a square corner whose front always faces the viewer): its
   *  spots are in screen axes (x right, y towards the viewer). */
  upright?: boolean;
}

export const TILE_MODELS: TileModel[] = [
  // The whole go corner, a welcome gate over the start line (D51); it faces the board's bottom edge.
  { tile: GO, turn: 0, shift: [0, 0], draw: () => <BatDauModel />, spots: { inside: BAT_DAU_SPOT, outside: BAT_DAU_SPOT }, upright: true },
  // The whole jail tile (PO 2026-12-18); the gate opens towards the tiles pawns come from (Bắt đầu's side).
  { tile: JAIL, turn: JAIL_TURN, shift: [0, 0], draw: () => <JailModel />, spots: JAIL_SPOTS },
  // The whole free-parking corner, Bò sữa Long Thành (D47); the entrance faces the side column pawns come up from.
  { tile: FREE_PARKING, turn: 0, shift: [0, 0], draw: () => <BoSuaModel />, spots: { inside: BO_SUA_SPOT, outside: BO_SUA_SPOT } },
  // The whole go-to-jail corner, a ward police station (D49); its front faces the top row pawns come along.
  { tile: GO_TO_JAIL, turn: CONG_AN_TURN, shift: [0, 0], draw: () => <CongAnModel />, spots: { inside: CONG_AN_SPOT, outside: CONG_AN_SPOT } },
];

export const modelOn = (tile: number): TileModel | undefined => TILE_MODELS.find((m) => m.tile === tile);

/** A point given in a model's own axes, as an offset (units) from its tile's centre in board axes. */
export function modelPoint(m: TileModel, [x, y]: [number, number], quarter = 0): [number, number] {
  const r = ((m.turn - (m.upright ? quarter * 90 : 0)) * Math.PI) / 180;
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
