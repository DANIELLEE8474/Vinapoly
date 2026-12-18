// Bò sữa Long Thành (D44, D47; the free-parking corner): the whole corner tile is a roadside rest stop on the
// Sài Gòn - Vũng Tàu road, our own simple model (no real shop's logo). A milk shop at the back under a big green
// signboard, a striped awning over a counter of milk bottles and crates of milk out front; a black-and-white dairy
// cow statue on a plinth in the middle of the lot; a long-distance coach (xe khách) pulled in along one side, a car and two
// scooters.
// Units: a tenth of the tile's side (the tile is 10 x 10). Built with the entrance on its south side (+y), which on
// the board faces the side column pawns come up from.
import type { ReactNode } from 'react';
import { Box, Ground, Group } from './kit';

/** Half the lot (the kerb's centre line), just inside the tile's edge. */
const H = 4.65;
const KERB = 0.28;
const KERB_H = 0.22;
/** The entrance: a gap in the south kerb. */
const GATE_X0 = -1.2;
const GATE_X1 = 1.9;

/** Everyone stands on the lot in front of the shop. */
export const BO_SUA_SPOT: [number, number] = [0.5, -0.9];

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

/** A Holstein cow statue standing along x (head to +x) on a low plinth: body, four legs, a pink udder, a head with
 *  a pink muzzle, ears and small horns, a tail. */
function Cow({ at, turn = 0, k = 1 }: { at: [number, number]; turn?: number; k?: number }) {
  const P = 0.22 * k; // plinth height
  const leg = (x: number, y: number) => <Box at={[x * k, y * k, P]} w={0.2 * k} d={0.2 * k} h={0.62 * k} mat="m-cow-leg" />;
  return (
    <Group at={[at[0], at[1], 0]} turn={turn}>
      <Box at={[0.1 * k, 0, 0]} w={2.3 * k} d={1.15 * k} h={P} mat="m-plinth" />
      {leg(-0.5, -0.24)}
      {leg(-0.5, 0.24)}
      {leg(0.55, -0.24)}
      {leg(0.55, 0.24)}
      <Box at={[-0.42 * k, 0, P + k * 0.44]} w={0.34 * k} d={0.3 * k} h={0.2 * k} mat="m-udder" />
      <Box at={[0, 0, P + k * 0.6]} w={1.5 * k} d={0.72 * k} h={0.66 * k} mat="m-cow" faces={{ e: { className: 'm-cow-white' } }} />
      <Box at={[0.92 * k, 0, P + k * 1.0]} w={0.42 * k} d={0.44 * k} h={0.46 * k} mat="m-cow" faces={{ e: { className: 'm-cow-face' } }} />
      <Box at={[1.17 * k, 0, P + k * 1.0]} w={0.12 * k} d={0.4 * k} h={0.22 * k} mat="m-muzzle" />
      <Box at={[0.9 * k, -0.32 * k, P + k * 1.3]} w={0.12 * k} d={0.22 * k} h={0.1 * k} mat="m-cow-leg" />
      <Box at={[0.9 * k, 0.32 * k, P + k * 1.3]} w={0.12 * k} d={0.22 * k} h={0.1 * k} mat="m-cow-leg" />
      <Box at={[0.86 * k, -0.14 * k, P + k * 1.46]} w={0.08 * k} d={0.08 * k} h={0.14 * k} mat="m-horn" />
      <Box at={[0.86 * k, 0.14 * k, P + k * 1.46]} w={0.08 * k} d={0.08 * k} h={0.14 * k} mat="m-horn" />
      <Box at={[-0.8 * k, 0, P + k * 0.55]} w={0.06 * k} d={0.06 * k} h={0.66 * k} mat="m-cow-leg" />
    </Group>
  );
}

/** A long-distance coach along y, front to +y: a tall body on six wheels, a window band down both sides, a
 *  windscreen and headlights at the front, a route board over the windscreen. */
function Coach({ at }: { at: [number, number] }) {
  const L = 4.5;
  const wheel = (x: number, y: number) => <Box at={[x, y, 0]} w={0.24} d={0.6} h={0.55} mat="m-tyre" />;
  return (
    <Group at={[at[0], at[1], 0]}>
      {wheel(-0.72, -1.55)}
      {wheel(0.72, -1.55)}
      {wheel(-0.72, -0.9)}
      {wheel(0.72, -0.9)}
      {wheel(-0.72, 1.45)}
      {wheel(0.72, 1.45)}
      <Box
        at={[0, 0, 0.22]}
        w={1.6}
        d={L}
        h={1.55}
        mat="m-coach"
        faces={{ e: { className: 'm-coach-side' }, w: { className: 'm-coach-side' }, s: { className: 'm-coach-front' }, n: { className: 'm-coach-back' } }}
      />
      <Box at={[0, -0.3, 1.77]} w={1.1} d={1.6} h={0.14} mat="m-coach-roof" />
    </Group>
  );
}

/** A plastic crate of milk bottles. */
const Crate = ({ at, z = 0 }: { at: [number, number]; z?: number }) => <Box at={[at[0], at[1], z]} w={0.55} d={0.4} h={0.32} mat="m-crate" />;

/** A painted white line lying on the asphalt. */
const Line = ({ at, w, d }: { at: [number, number]; w: number; d: number }) => <Ground at={at} w={w} d={d} mat="m-paint" />;

export function BoSuaModel(): ReactNode {
  const kerb = { top: { className: 'm-kerb-top' } };
  const southLeft = GATE_X0 + H; // kerb from the west corner to the entrance
  const southRight = H - GATE_X1;
  const SHOP_Y = -H + 1.3; // the shop's centre line
  return (
    <Group className="model-bosua">
      <Ground at={[0, 0]} w={2 * H} d={2 * H} mat="m-asphalt" />
      {/* The coach bay along the west side, a car stall on the east. */}
      <Line at={[-H + 2.35, 1.0]} w={0.09} d={6.2} />
      <Line at={[2.35, 2.1]} w={0.09} d={3.6} />
      {/* Kerbs round the lot, open at the entrance. */}
      <Box at={[0, -H, 0]} w={2 * H + KERB} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[-H, 0, 0]} w={KERB} d={2 * H + KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[H, 0, 0]} w={KERB} d={2 * H + KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[-H + southLeft / 2, H, 0]} w={southLeft} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      <Box at={[H - southRight / 2, H, 0]} w={southRight} d={KERB} h={KERB_H} mat="m-kerb" faces={kerb} />
      {/* The milk shop: an open front with shelves of bottles, a striped awning, a counter, crates out front. */}
      <Box at={[0.75, SHOP_Y, 0]} w={7.3} d={2.0} h={1.75} mat="m-shop" faces={{ s: { className: 'm-shop-front' } }} />
      <Box at={[0.75, SHOP_Y, 1.75]} w={7.5} d={2.2} h={0.12} mat="m-shop-roof" />
      <Box at={[0.75, SHOP_Y + 1.35, 1.28]} w={7.3} d={0.75} h={0.08} mat="m-awning" />
      {[-2.6, 4.1].map((x) => (
        <Box key={x} at={[x, SHOP_Y + 1.65, 0]} w={0.09} d={0.09} h={1.3} mat="m-steel" />
      ))}
      <Box at={[0.2, SHOP_Y + 1.25, 0]} w={2.6} d={0.45} h={0.62} mat="m-counter" faces={{ top: { className: 'm-counter-top' } }} />
      <Crate at={[2.0, SHOP_Y + 1.35]} />
      <Crate at={[2.6, SHOP_Y + 1.35]} />
      <Crate at={[2.3, SHOP_Y + 1.35]} z={0.32} />
      {/* The big signboard on the roof, on two posts, read from the front and the back. */}
      {[-1.6, 3.1].map((x) => (
        <Box key={x} at={[x, SHOP_Y - 0.2, 1.87]} w={0.12} d={0.12} h={0.4} mat="m-steel" />
      ))}
      <Box
        at={[0.75, SHOP_Y - 0.2, 2.27]}
        w={6.6}
        d={0.14}
        h={1.45}
        mat="m-signboard"
        faces={{
          s: { className: 'm-signboard-face', children: <SignWords /> },
          n: { className: 'm-signboard-face', children: <SignWords /> },
        }}
      />
      {/* The coach pulled in along the west side, a car in the east stall, two scooters by the shop. */}
      <Coach at={[-H + 1.3, 1.05]} />
      <Car at={[H - 1.15, 2.25]} paint="m-paint-white" />
      <Bike at={[3.55, -0.95]} paint="m-paint-red" />
      <Bike at={[3.55, -0.05]} paint="m-paint-blue" />
      {/* The cow statue by the entrance, facing the road. */}
      <Cow at={[0.35, 1.6]} turn={-90} k={1.55} />
    </Group>
  );
}

function SignWords() {
  return (
    <>
      <span className="sign-big">BÒ SỮA</span>
      <span className="sign-small">LONG THÀNH</span>
    </>
  );
}
