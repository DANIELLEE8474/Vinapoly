// Nhà tù / Thăm tù (D44): an old colonial prison compound in the spirit of Hà Nội's Hỏa Lò, our own simple model.
// Ochre perimeter walls with a dark coping, an iron gate between two pillars under a small tiled roof, a cell block
// with rows of barred windows under a terracotta roof, and a stone watchtower in the back corner.
// Built facing south (+y, the gate side); the registry turns it on its tile.
import { Box, Face, GableRoof, Ground, Group, PyramidRoof } from './kit';

/** Compound size (em): x across, y deep. */
const W = 6;
const D = 5;
const WALL = 0.3;
const WALL_H = 1.1;
const GATE = 1.4;

/** Where pawns stand, in the model's own axes: inside the yard (jailed) and outside the gate (visiting). */
export const JAIL_SPOTS = { inside: [0.2, 0.75] as [number, number], outside: [0, 3.35] as [number, number] };

export function JailModel() {
  const side = (W - GATE) / 2; // each wall piece either side of the gate
  return (
    <Group className="model-jail">
      {/* The yard: packed earth inside the walls. */}
      <Ground at={[0, 0]} w={W - 0.1} d={D - 0.1} mat="m-yard" />
      {/* Perimeter walls (north, west, east, and the south wall split by the gate). */}
      <Box at={[0, -D / 2, 0]} w={W} d={WALL} h={WALL_H} mat="m-wall" faces={{ top: { className: 'm-coping' } }} />
      <Box at={[-W / 2, 0, 0]} w={WALL} d={D} h={WALL_H} mat="m-wall" faces={{ top: { className: 'm-coping' } }} />
      <Box at={[W / 2, 0, 0]} w={WALL} d={D} h={WALL_H} mat="m-wall" faces={{ top: { className: 'm-coping' } }} />
      <Box at={[-(GATE / 2 + side / 2), D / 2, 0]} w={side} d={WALL} h={WALL_H} mat="m-wall" faces={{ top: { className: 'm-coping' } }} />
      <Box at={[GATE / 2 + side / 2, D / 2, 0]} w={side} d={WALL} h={WALL_H} mat="m-wall" faces={{ top: { className: 'm-coping' } }} />
      {/* Gatehouse: two pillars, a lintel, a small tiled roof, the iron gate between. */}
      <Box at={[-GATE / 2 - 0.2, D / 2, 0]} w={0.42} d={0.5} h={1.65} mat="m-pillar" />
      <Box at={[GATE / 2 + 0.2, D / 2, 0]} w={0.42} d={0.5} h={1.65} mat="m-pillar" />
      <Box at={[0, D / 2, 1.65]} w={GATE + 1} d={0.55} h={0.32} mat="m-pillar" faces={{ s: { className: 'm-lintel' } }} />
      <GableRoof at={[0, D / 2, 1.97]} w={GATE + 1} d={0.55} rh={0.38} o={0.12} mat="m-roof" gable="m-wall" />
      <Face w={GATE} h={1.4} className="m-gate" tf={`translate3d(0, ${D / 2}em, 0.7em) rotateX(-90deg)`} />
      {/* Cell block along the back wall: barred windows on both long sides, a terracotta roof. */}
      <Box
        at={[0.35, -1.25, 0]}
        w={3.7}
        d={1.75}
        h={2.05}
        mat="m-block"
        faces={{ s: { className: 'm-cells' }, n: { className: 'm-cells' }, e: { className: 'm-cells-end' }, w: { className: 'm-cells-end' } }}
      />
      <GableRoof at={[0.35, -1.25, 2.05]} w={3.7} d={1.75} rh={0.9} o={0.18} mat="m-roof" gable="m-block" />
      {/* Watchtower in the back-left corner: stone shaft, a lookout with a lamp, a dark pyramid roof. */}
      <Box at={[-W / 2 + 0.55, -D / 2 + 0.55, 0]} w={1.05} d={1.05} h={3} mat="m-stone" faces={{ s: { className: 'm-slit' }, e: { className: 'm-slit' } }} />
      <Box at={[-W / 2 + 0.55, -D / 2 + 0.55, 3]} w={1.45} d={1.45} h={0.55} mat="m-lookout" />
      <PyramidRoof at={[-W / 2 + 0.55, -D / 2 + 0.55, 3.55]} b={1.45} ph={0.9} o={0.12} mat="m-roof-dark" />
    </Group>
  );
}
