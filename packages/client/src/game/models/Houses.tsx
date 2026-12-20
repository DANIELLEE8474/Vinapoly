// Houses and hotels on the 3D board (D52): small CSS 3D buildings in the owner's colour (--c, like their pawn and
// the 2D icons), standing in the tile's body under its head band (D57). The band is always at the tile's top on
// screen (the tile's face turns back against the board's turn, D45), so the row is built in screen axes inside a
// group turned back by -spin: x to the right on screen, y towards the viewer. A building rises out of the band
// when it is built (`.m-built`).
// Units: a tenth of a corner tile's side (the model layer's em), as for the corner models.
import type { CSSProperties, ReactNode } from 'react';
import { Box, GableRoof, Glb, Ground, Group } from './kit';
import type { PieceSet } from '../pieceSets';

/** A tile's shape on screen and its band, in model units (measured by Board). */
export interface TileBox {
  /** On-screen width and height of the tile. */
  w: number;
  h: number;
  /** Height of its head band. */
  band: number;
}

// Sized to the narrow (tall on screen) tile: four in a row fill its band. PO 2026-12-20: bigger, they were hard to
// see; tall walls and roofs read best under the board's tilt.
const HOUSE_W = 0.95;
const HOUSE_STEP = 1.2;

/** One house: walls with a door and a window on the front, a gable roof with the ridge across the screen. */
function House({ x, y = 0 }: { x: number; y?: number }) {
  const d = 0.95;
  const h = 0.95;
  return (
    <Group at={[x, y, 0]} className="m-built">
      <Ground at={[0.12, 0.1]} w={HOUSE_W + 0.25} d={d + 0.2} mat="m-house-shadow" />
      <Box at={[0, 0, 0]} w={HOUSE_W} d={d} h={h} mat="m-house" faces={{ s: { className: 'm-house-front' } }} />
      <GableRoof at={[0, 0, h]} w={HOUSE_W} d={d} rh={0.72} o={0.1} mat="m-house-roof" gable="m-house" />
    </Group>
  );
}

/** The hotel: a long block with two rows of lit windows, a red-tiled roof and a gold sign over the door. */
function Hotel({ wide }: { wide: boolean }) {
  const w = wide ? 3.6 : 4.1;
  const d = 1.3;
  const h = 1.75;
  return (
    <Group className="m-built">
      <Ground at={[0.15, 0.12]} w={w + 0.3} d={d + 0.25} mat="m-house-shadow" />
      <Box at={[0, 0, 0]} w={w} d={d} h={h} mat="m-hotel" faces={{ s: { className: 'm-hotel-front' }, n: { className: 'm-hotel-front' } }} />
      <GableRoof at={[0, 0, h]} w={w} d={d} rh={0.75} o={0.14} mat="m-hotel-roof" gable="m-hotel" />
      <Box at={[0, d / 2 + 0.04, 1.25]} w={1.4} d={0.08} h={0.34} mat="m-hotel-sign" />
    </Group>
  );
}

/** A building set's model (D53) rising out of the band, with the same soft shadow as the CSS ones. */
function SetPiece({ x = 0, y = 0, model, color, shadow }: { x?: number; y?: number; model: PieceSet['house'] & { hide?: string[] }; color: string; shadow: [number, number] }) {
  return (
    <Group at={[x, y, 0]} className="m-built">
      <Ground at={[0.1, 0.1]} w={shadow[0]} d={shadow[1]} mat="m-house-shadow" />
      {/* Keyed by colour: a traded tile repaints its building (the WebGL layer reads the tint once). */}
      <Glb key={color} src={model.src} scale={model.scale} turn={model.turn} tint={color} hide={model.hide} />
    </Group>
  );
}

/** The buildings on one owned tile; `n` = 1..4 houses, 5 = a hotel. Placed at the tile's centre by Board.
 *  D57 (PO 2026-12-20): they stand in the tile's body under the band (which then shows the land's name): a tall tile
 *  takes its houses two by two, a wide tile in a row; both sized to the room the body leaves. */
export function TileBuildings({ n, color, box, set = null }: { n: number; color: string; box: TileBox; set?: PieceSet | null }): ReactNode {
  if (!n) return null;
  const wide = box.w > box.h;
  // The body's middle, from the tile's centre (the band takes the top of the tile on screen).
  const bodyH = box.h - box.band;
  const y = box.band / 2;
  // Room for the row (wide: 4 across, tall: 2 across and 2 deep), never bigger than 1.6x the band-sized houses.
  const across = wide ? 4 : 2;
  const deep = wide ? 1 : 2;
  const grow = Math.min(1.6, (box.w * 0.84) / (across * HOUSE_STEP), (bodyH * 0.8) / (deep * HOUSE_STEP));
  const spot = (k: number): [number, number] => {
    if (wide || n === 1) return [(k - (n - 1) / 2) * HOUSE_STEP, 0];
    // Two by two: the back pair first (further on screen), the third and fourth in front.
    const row = n <= 2 ? 0 : k < 2 ? -0.5 : 0.5;
    const inRow = n <= 2 ? n : k < 2 ? 2 : n - 2;
    const j = k < 2 ? k : k - 2;
    return [(j - (inRow - 1) / 2) * HOUSE_STEP, row * HOUSE_STEP];
  };
  // The hotel fills the body's width (the CSS one is 4.1 long at scale 1).
  const hotelGrow = Math.min(grow * 1.15, (box.w * 0.86) / 4.3, (bodyH * 0.95) / 1.9);
  return (
    <div className="m-group m-upright" style={{ '--c': color } as CSSProperties}>
      {/* A hotel stands tall: a little towards the viewer, so its roof and flag stay off the name on the band. */}
      <Group at={[0, n === 5 ? y + bodyH * 0.16 : y, 0]} scale={n === 5 ? hotelGrow : grow}>
        {set ? (
          n === 5 ? (
            <SetPiece key="hotel" model={set.hotel} color={color} shadow={[4.2, 1.8]} />
          ) : (
            Array.from({ length: n }, (_, k) => {
              const [x, yy] = spot(k);
              return <SetPiece key={k} x={x} y={yy} model={set.house} color={color} shadow={[1.2, 1.1]} />;
            })
          )
        ) : n === 5 ? (
          <Hotel key="hotel" wide={wide} />
        ) : (
          Array.from({ length: n }, (_, k) => {
            const [x, yy] = spot(k);
            return <House key={k} x={x} y={yy} />;
          })
        )}
      </Group>
    </div>
  );
}
