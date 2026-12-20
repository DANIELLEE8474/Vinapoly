// Bắt đầu (D51): the go corner is a welcome gate (cổng chào) over a chequered start line, our own simple model. Two
// red pillars with gold bands carry a red banner "BẮT ĐẦU" (gold letters, on both faces) under a gold rail, a
// pot of flowers at each pillar's foot; behind the gate stands a Km 0 milestone (white post, red cap) like the ones
// on every Vietnamese road; "+50K" (the salary for passing, ECONOMY.salary) is painted on the plaza, always upright,
// with an arrow showing the way play goes.
// Units: a tenth of the tile's side (the tile is 10 x 10). Built facing south (+y), the board's bottom edge.
import type { ReactNode } from 'react';
import { ECONOMY } from '@vinapoly/engine';
import { Box, Face, Ground, Group } from './kit';
import { money } from '../format';

/** Half the plaza, just inside the tile's edge. */
const H = 4.65;
/** The gate: pillars at ±GATE_X on the line y = GATE_Y; the banner's foot at BANNER_Z. */
const GATE_X = 3.45;
const GATE_Y = -0.4;
const PILLAR = 0.66;
const PILLAR_H = 5.1;
const BANNER_Z = 3.2;
const BANNER_H = 1.85;

/** Pawns wait on the plaza in front of the start line (screen axes: the gate turns with the view). */
export const BAT_DAU_SPOT: [number, number] = [0, 1.75];

function Pillar({ x }: { x: number }) {
  return (
    <Group at={[x, GATE_Y, 0]}>
      <Box at={[0, 0, 0]} w={PILLAR + 0.3} d={PILLAR + 0.3} h={0.4} mat="m-gate-stone" />
      <Box at={[0, 0, 0.4]} w={PILLAR} d={PILLAR} h={PILLAR_H - 0.4} mat="m-gate-pillar" />
      <Box at={[0, 0, PILLAR_H]} w={PILLAR + 0.22} d={PILLAR + 0.22} h={0.2} mat="m-gate-gold" />
      <Box at={[0, 0, PILLAR_H + 0.2]} w={0.3} d={0.3} h={0.34} mat="m-gate-gold" />
      {/* A pot of flowers at the foot, on the plaza side. */}
      <Box at={[0, 0.95, 0]} w={0.62} d={0.62} h={0.42} mat="m-pot" />
      <Box at={[0, 0.95, 0.42]} w={0.72} d={0.72} h={0.3} mat="m-flowers" />
    </Group>
  );
}

export function BatDauModel(): ReactNode {
  const words = { className: 'm-gate-banner-face', children: <span>BẮT ĐẦU</span> };
  return (
    <Group className="model-batdau">
      <Ground at={[0, 0]} w={2 * H} d={2 * H} mat="m-plaza" />
      {/* The way play goes from here: along the bottom row, to the left (fixed to the board, not to the screen). */}
      <Ground at={[-2.4, 3.55]} w={3.0} d={1.2} mat="m-go-arrow" />
      {/* Everything else turns back against the board's turn (the tile is square), so the gate always faces the
          viewer and its banner reads; pawns stand in front of it by screen direction (`upright` in the registry). */}
      <div className="m-group m-upright">
      {/* The start line under the gate, a little wider than the gap between the pillars. */}
      <Ground at={[0, GATE_Y]} w={2 * GATE_X} d={0.9} mat="m-start-line" />
      <Face w={3.4} h={1.3} className="m-yard-words m-go-words" tf="translate3d(2.3em, 3.5em, 0.09em)">
        <span>+{money(ECONOMY.salary)}</span>
      </Face>
      {/* The Km 0 milestone behind the gate. */}
      <Group at={[-1.7, -3.1, 0]}>
        <Box at={[0, 0, 0]} w={1.3} d={0.75} h={0.22} mat="m-gate-stone" />
        <Box at={[0, 0, 0.22]} w={1.05} d={0.55} h={1.3} mat="m-km-post" faces={{ s: { className: 'm-km-face', children: <span>Km 0</span> } }} />
        <Box at={[0, 0, 1.52]} w={1.05} d={0.55} h={0.55} mat="m-km-cap" />
      </Group>
      <Pillar x={-GATE_X} />
      <Pillar x={GATE_X} />
      {/* The banner, readable from both sides (no roof over it: seen from above, a roof hid the words). */}
      <Box at={[0, GATE_Y, BANNER_Z]} w={2 * GATE_X - PILLAR} d={0.22} h={BANNER_H} mat="m-gate-banner" faces={{ s: words, n: words }} />
      <Box at={[0, GATE_Y, BANNER_Z + BANNER_H]} w={2 * GATE_X - PILLAR + 0.2} d={0.34} h={0.16} mat="m-gate-gold" />
      </div>
    </Group>
  );
}
