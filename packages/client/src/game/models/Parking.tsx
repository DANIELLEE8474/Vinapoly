// Bãi đậu xe miễn phí (D44): the whole corner tile is a Vietnamese car park, our own simple model. An asphalt lot
// with painted stalls and a low kerb, two cars nose-in at the back, a row of motorbikes along one side, a guard booth
// with a red-and-white barrier at the entrance, a blue "P" sign on a post, a shade tree, and "BÃI ĐẬU XE / MIỄN PHÍ" painted on the lane
// (turned back against the board's turn, so it always reads upright).
// Units: a tenth of the tile's side (the tile is 10 x 10). Built with the entrance on its south side (+y), which on
// the board faces the side column pawns come up from.
import type { ReactNode } from 'react';
import { Box, Face, Ground, Group } from './kit';

/** Half the lot (the kerb's centre line), just inside the tile's edge. */
const H = 4.65;
const KERB = 0.28;
const KERB_H = 0.22;
/** The entrance: a gap in the south kerb. */
const GATE_X0 = -0.6;
const GATE_X1 = 3.0;

/** Everyone stands on the lane in the middle of the lot. */
export const PARKING_SPOT: [number, number] = [0.3, -0.5];

/** A car nose-in towards -y: a low body on four wheels with bumpers, a glass cabin set back under a painted roof,
 *  headlights at the front, tail lights at the back, two mirrors. */
function Car({ at, paint }: { at: [number, number]; paint: string }) {
  const wheel = (x: number, y: number) => <Box at={[x, y, 0]} w={0.24} d={0.66} h={0.5} mat="m-tyre" />;
  return (
    <Group at={[at[0], at[1], 0]}>
      {wheel(-0.76, -0.9)}
      {wheel(0.76, -0.9)}
      {wheel(-0.76, 0.9)}
      {wheel(0.76, 0.9)}
      <Box at={[0, 0, 0.18]} w={1.62} d={3.05} h={0.52} mat={`m-car ${paint}`} faces={{ n: { className: 'm-car-front' }, s: { className: 'm-car-back' } }} />
      <Box at={[0, -1.56, 0.16]} w={1.66} d={0.1} h={0.2} mat="m-bumper" />
      <Box at={[0, 1.56, 0.16]} w={1.66} d={0.1} h={0.2} mat="m-bumper" />
      <Box at={[0, 0.22, 0.7]} w={1.42} d={1.6} h={0.46} mat="m-glass" faces={{ e: { className: 'm-glass-side' }, w: { className: 'm-glass-side' } }} noTop />
      <Box at={[0, 0.26, 1.16]} w={1.46} d={1.42} h={0.07} mat={`m-car ${paint}`} />
      <Box at={[-0.86, -0.45, 0.72]} w={0.12} d={0.08} h={0.1} mat={`m-car ${paint}`} />
      <Box at={[0.86, -0.45, 0.72]} w={0.12} d={0.08} h={0.1} mat={`m-car ${paint}`} />
    </Group>
  );
}

/** A Vietnamese scooter standing along x (front to +x), parked at a slant as in a real row: two wheels, a body with
 *  a floorboard step, a front shield with a headlight, a black seat, handlebars with mirrors. */
function Bike({ at, paint }: { at: [number, number]; paint: string }) {
  return (
    <Group at={[at[0], at[1], 0]} turn={-28}>
      <Box at={[-0.62, 0, 0]} w={0.56} d={0.16} h={0.56} mat="m-tyre" />
      <Box at={[0.66, 0, 0]} w={0.56} d={0.16} h={0.56} mat="m-tyre" />
      <Box at={[0.05, 0, 0.24]} w={0.7} d={0.42} h={0.12} mat="m-seat" />
      <Box at={[-0.5, 0, 0.3]} w={0.62} d={0.44} h={0.42} mat={`m-bike ${paint}`} />
      <Box at={[0.48, 0, 0.3]} w={0.18} d={0.44} h={0.72} mat={`m-bike ${paint}`} faces={{ e: { className: 'm-bike-front' } }} />
      <Box at={[-0.45, 0, 0.72]} w={0.72} d={0.36} h={0.12} mat="m-seat" />
      <Box at={[0.55, 0, 1.02]} w={0.1} d={0.82} h={0.08} mat="m-steel" />
      <Box at={[0.55, -0.36, 1.1]} w={0.05} d={0.05} h={0.2} mat="m-steel" />
      <Box at={[0.55, 0.36, 1.1]} w={0.05} d={0.05} h={0.2} mat="m-steel" />
    </Group>
  );
}

/** A round little tree in a kerbed bed: a trunk and stacked, stepped crowns. */
function Tree({ at }: { at: [number, number] }) {
  return (
    <Group at={[at[0], at[1], 0]}>
      <Box at={[0, 0, 0]} w={1.15} d={1.15} h={0.2} mat="m-kerb" faces={{ top: { className: 'm-soil' } }} />
      <Box at={[0, 0, 0.2]} w={0.2} d={0.2} h={0.9} mat="m-trunk" />
      <Box at={[0, 0, 1.0]} w={1.3} d={1.3} h={0.6} mat="m-leaf" />
      <Box at={[0.05, -0.05, 1.6]} w={0.95} d={0.95} h={0.5} mat="m-leaf" />
      <Box at={[0, 0, 2.1]} w={0.5} d={0.5} h={0.3} mat="m-leaf" />
    </Group>
  );
}

/** A painted white line lying on the asphalt. */
const Line = ({ at, w, d }: { at: [number, number]; w: number; d: number }) => <Ground at={at} w={w} d={d} mat="m-paint" />;

export function ParkingModel(): ReactNode {
  const kerb = { top: { className: 'm-kerb-top' } };
  const southLeft = GATE_X0 + H; // kerb from the west corner to the entrance
  const southRight = H - GATE_X1;
  return (
    <Group className="model-parking">
      <Ground at={[0, 0]} w={2 * H} d={2 * H} mat="m-asphalt" />
      {/* Car stalls at the back (north) and the motorbike strip along the west side. */}
      {[-2.95, -0.95, 1.05, 3.05].map((x) => (
        <Line key={x} at={[x, -H + 1.6]} w={0.09} d={3} />
      ))}
      <Line at={[0.05, -H + 3.1]} w={6.1} d={0.09} />
      <Line at={[-H + 1.85, 1.4]} w={0.09} d={5.6} />
      {/* The lane's words, painted in the open part of the lot, always upright. */}
      <Face w={5} h={1.7} className="m-yard-words m-lot-words" tf={`translate3d(0.85em, 0.55em, 0.09em) rotateZ(calc(-1 * var(--spin, 0deg)))`}>
        <span>BÃI ĐẬU XE</span>
        <small>MIỄN PHÍ</small>
      </Face>
      {/* Kerbs round the lot, open at the entrance. */}
      <Box at={[0, -H, 0]} w={2 * H + KERB} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[-H, 0, 0]} w={KERB} d={2 * H + KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[H, 0, 0]} w={KERB} d={2 * H + KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[-H + southLeft / 2, H, 0]} w={southLeft} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[H - southRight / 2, H, 0]} w={southRight} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      {/* Two cars nose-in at the back. */}
      <Car at={[-1.95, -H + 1.8]} paint="m-paint-red" />
      <Car at={[2.05, -H + 1.8]} paint="m-paint-white" />
      {/* A row of motorbikes along the west strip. */}
      {[
        ['m-paint-red', -0.75],
        ['m-paint-blue', 0.2],
        ['m-paint-black', 1.15],
        ['m-paint-white', 2.1],
      ].map(([paint, y]) => (
        <Bike key={y} at={[-H + 1.2, y as number]} paint={paint as string} />
      ))}
      {/* Guard booth by the entrance, its barrier across the gap. */}
      <Box at={[-1.45, H - 0.75, 0]} w={1.3} d={1.1} h={1.55} mat="m-booth" faces={{ s: { className: 'm-booth-window' }, e: { className: 'm-booth-window' } }} />
      <Box at={[-1.45, H - 0.75, 1.55]} w={1.6} d={1.4} h={0.14} mat="m-booth-roof" />
      <Box at={[-0.62, H - 0.15, 0]} w={0.22} d={0.22} h={0.85} mat="m-steel" />
      <Box at={[GATE_X0 + (GATE_X1 - GATE_X0) / 2 + 0.05, H - 0.15, 0.85]} w={GATE_X1 - GATE_X0 - 0.3} d={0.12} h={0.12} mat="m-boom" />
      {/* A shade tree in the corner past the entrance. */}
      <Tree at={[H - 0.95, H - 0.95]} />
      {/* The blue P sign on its post, by the booth (clear of the lane's words). */}
      <Box at={[-2.55, H - 0.55, 0]} w={0.16} d={0.16} h={2.35} mat="m-steel" />
      <Box at={[-2.55, H - 0.55, 2.35]} w={1.15} d={0.1} h={1.15} mat="m-sign" faces={{ s: { className: 'm-sign-p', children: <span>P</span> }, n: { className: 'm-sign-p', children: <span>P</span> } }} />
    </Group>
  );
}
