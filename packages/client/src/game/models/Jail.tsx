// Nhà tù / Thăm tù (D44): the whole corner tile is an old colonial prison compound in the spirit of Hà Nội's Hỏa Lò,
// our own simple model. Ochre walls run along the tile's edges with a dark coping; an iron gate between two pillars
// under a small tiled roof; a cell block with rows of barred windows under a terracotta roof; a stone watchtower in
// the back corner; "NHÀ TÙ" painted across the yard (PO 2026-12-18: the yard's words name the tile), always upright.
// Units: a tenth of the tile's side (the tile is 10 x 10). Built with the gate on its south side (+y); the registry
// turns it so the gate opens towards the tiles pawns come from.
import { Box, Face, GableRoof, Ground, Group, PyramidRoof } from './kit';

/** Half the compound (the walls' centre line), just inside the tile's edge. */
const H = 4.6;
const WALL = 0.36;
const WALL_H = 1.25;
const GATE = 2.1;
/** Tall enough for a standing pawn to wait under the lintel. */
const GATE_H = 3.4;

/** Where pawns stand, in the model's own axes: in the yard (jailed) and in the gateway (just visiting). */
export const JAIL_SPOTS = { inside: [1.6, -0.4] as [number, number], outside: [0, H + 0.1] as [number, number] };

/** Turn of the model on the tile; the yard's words are turned back so they read from the board's bottom edge. */
export const JAIL_TURN = -90;

export function JailModel() {
  const piece = H - GATE / 2; // wall either side of the gate
  const coping = { top: { className: 'm-coping' } };
  return (
    <Group className="model-jail">
      {/* The yard: packed earth, with the name painted across it. */}
      <Ground at={[0, 0]} w={2 * H} d={2 * H} mat="m-yard" />
      {/* The words turn back against the board's turn too (like the tiles' faces), so they always read upright; placed
          where they fit the open yard both lying across it and standing along it. */}
      <Face
        w={5.8}
        h={1.8}
        className="m-yard-words"
        tf={`translate3d(-1.4em, 1.3em, 0.09em) rotateZ(${-JAIL_TURN}deg) rotateZ(calc(-1 * var(--spin, 0deg)))`}
      >
        <span>NHÀ TÙ</span>
      </Face>
      {/* Perimeter walls; the south wall is split by the gate. */}
      <Box at={[0, -H, 0]} w={2 * H + WALL} d={WALL} h={WALL_H} mat="m-wall" faces={coping} />
      <Box at={[-H, 0, 0]} w={WALL} d={2 * H + WALL} h={WALL_H} mat="m-wall" faces={coping} />
      <Box at={[H, 0, 0]} w={WALL} d={2 * H + WALL} h={WALL_H} mat="m-wall" faces={coping} />
      <Box at={[-(GATE / 2 + piece / 2), H, 0]} w={piece} d={WALL} h={WALL_H} mat="m-wall" faces={coping} />
      <Box at={[GATE / 2 + piece / 2, H, 0]} w={piece} d={WALL} h={WALL_H} mat="m-wall" faces={coping} />
      {/* Gatehouse: two pillars, a lintel with a dark plaque, a small tiled roof; the two iron gate leaves stand open
          (swung into the yard), so visitors wait in the gateway. */}
      <Box at={[-GATE / 2 - 0.27, H, 0]} w={0.54} d={0.62} h={GATE_H} mat="m-pillar" />
      <Box at={[GATE / 2 + 0.27, H, 0]} w={0.54} d={0.62} h={GATE_H} mat="m-pillar" />
      <Box at={[0, H, GATE_H]} w={GATE + 1.3} d={0.66} h={0.42} mat="m-pillar" faces={{ s: { className: 'm-lintel' }, n: { className: 'm-lintel' } }} />
      <GableRoof at={[0, H, GATE_H + 0.42]} w={GATE + 1.3} d={0.66} rh={0.5} o={0.14} mat="m-roof" gable="m-wall" />
      <Face w={GATE / 2} h={1.75} className="m-gate" tf={`translate3d(${-GATE / 2}em, ${H}em, 0.875em) rotateZ(-70deg) translateX(${GATE / 4}em) rotateX(-90deg)`} />
      <Face w={GATE / 2} h={1.75} className="m-gate" tf={`translate3d(${GATE / 2}em, ${H}em, 0.875em) rotateZ(70deg) translateX(${-GATE / 4}em) rotateX(-90deg)`} />
      {/* Cell block along the back wall: two rows of barred windows, a terracotta roof. */}
      <Box
        at={[1.3, -H + 1.55, 0]}
        w={5.5}
        d={2.3}
        h={2.6}
        mat="m-block"
        faces={{ s: { className: 'm-cells' }, n: { className: 'm-cells' }, e: { className: 'm-cells-end' }, w: { className: 'm-cells-end' } }}
      />
      <GableRoof at={[1.3, -H + 1.55, 2.6]} w={5.5} d={2.3} rh={1.15} o={0.22} mat="m-roof" gable="m-block" />
      {/* Watchtower in the back-left corner: stone shaft with arrow slits, a lit lookout, a dark pyramid roof. */}
      <Box at={[-H + 0.75, -H + 0.75, 0]} w={1.4} d={1.4} h={3.9} mat="m-stone" faces={{ s: { className: 'm-slit' }, e: { className: 'm-slit' } }} />
      <Box at={[-H + 0.75, -H + 0.75, 3.9]} w={1.95} d={1.95} h={0.7} mat="m-lookout" />
      <PyramidRoof at={[-H + 0.75, -H + 0.75, 4.6]} b={1.95} ph={1.2} o={0.15} mat="m-roof-dark" />
    </Group>
  );
}
