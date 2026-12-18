// Bãi đậu xe miễn phí (D44): the whole corner tile is a Vietnamese car park, our own simple model. An asphalt lot
// with painted stalls and a low kerb, two cars nose-in at the back, a row of motorbikes along one side, a guard booth
// with a red-and-white barrier at the entrance, a blue "P" sign on a post, and "BÃI ĐẬU XE" painted on the lane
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

/** A car nose-in towards -y: body on four wheels, a glass cabin, headlights at the front. */
function Car({ at, paint }: { at: [number, number]; paint: string }) {
  const wheel = (x: number, y: number) => <Box at={[x, y, 0]} w={0.22} d={0.62} h={0.46} mat="m-tyre" />;
  return (
    <Group at={[at[0], at[1], 0]}>
      {wheel(-0.74, -0.85)}
      {wheel(0.74, -0.85)}
      {wheel(-0.74, 0.85)}
      {wheel(0.74, 0.85)}
      <Box at={[0, 0, 0.2]} w={1.55} d={2.9} h={0.55} mat={`m-car ${paint}`} faces={{ n: { className: 'm-car-front' }, s: { className: 'm-car-back' } }} />
      <Box at={[0, 0.15, 0.75]} w={1.35} d={1.55} h={0.5} mat="m-glass" faces={{ top: { className: `m-car ${paint}` } }} />
    </Group>
  );
}

/** A motorbike standing along x (front to +x): two wheels, a slim body, a black seat, handlebars. */
function Bike({ at, paint }: { at: [number, number]; paint: string }) {
  return (
    <Group at={[at[0], at[1], 0]}>
      <Box at={[-0.5, 0, 0]} w={0.46} d={0.12} h={0.46} mat="m-tyre" />
      <Box at={[0.5, 0, 0]} w={0.46} d={0.12} h={0.46} mat="m-tyre" />
      <Box at={[0, 0, 0.26]} w={1.15} d={0.3} h={0.3} mat={`m-bike ${paint}`} />
      <Box at={[-0.15, 0, 0.56]} w={0.62} d={0.28} h={0.12} mat="m-seat" />
      <Box at={[0.48, 0, 0.56]} w={0.12} d={0.12} h={0.34} mat="m-steel" />
      <Box at={[0.48, 0, 0.9]} w={0.1} d={0.72} h={0.08} mat="m-steel" />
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
      <Face w={5} h={1.2} className="m-yard-words m-lot-words" tf={`translate3d(0.85em, 0.95em, 0.09em) rotateZ(calc(-1 * var(--spin, 0deg)))`}>
        <span>BÃI ĐẬU XE</span>
      </Face>
      {/* Kerbs round the lot, open at the entrance. */}
      <Box at={[0, -H, 0]} w={2 * H + KERB} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[-H, 0, 0]} w={KERB} d={2 * H + KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[H, 0, 0]} w={KERB} d={2 * H + KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[-H + southLeft / 2, H, 0]} w={southLeft} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[H - southRight / 2, H, 0]} w={southRight} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      {/* Two cars nose-in at the back. */}
      <Car at={[-1.95, -H + 1.75]} paint="m-paint-red" />
      <Car at={[2.05, -H + 1.75]} paint="m-paint-white" />
      {/* A row of motorbikes along the west strip. */}
      {[
        ['m-paint-red', -0.6],
        ['m-paint-blue', 0.25],
        ['m-paint-black', 1.1],
        ['m-paint-white', 1.95],
        ['m-paint-green', 2.8],
      ].map(([paint, y]) => (
        <Bike key={y} at={[-H + 1.05, y as number]} paint={paint as string} />
      ))}
      {/* Guard booth by the entrance, its barrier across the gap. */}
      <Box at={[-1.45, H - 0.75, 0]} w={1.3} d={1.1} h={1.55} mat="m-booth" faces={{ s: { className: 'm-booth-window' }, e: { className: 'm-booth-window' } }} />
      <Box at={[-1.45, H - 0.75, 1.55]} w={1.6} d={1.4} h={0.14} mat="m-booth-roof" />
      <Box at={[-0.62, H - 0.15, 0]} w={0.22} d={0.22} h={0.85} mat="m-steel" />
      <Box at={[GATE_X0 + (GATE_X1 - GATE_X0) / 2 + 0.05, H - 0.15, 0.85]} w={GATE_X1 - GATE_X0 - 0.3} d={0.12} h={0.12} mat="m-boom" />
      {/* The blue P sign on its post, by the booth (clear of the lane's words). */}
      <Box at={[-2.55, H - 0.55, 0]} w={0.16} d={0.16} h={2.35} mat="m-steel" />
      <Box at={[-2.55, H - 0.55, 2.35]} w={1.15} d={0.1} h={1.15} mat="m-sign" faces={{ s: { className: 'm-sign-p', children: <span>P</span> }, n: { className: 'm-sign-p', children: <span>P</span> } }} />
    </Group>
  );
}
