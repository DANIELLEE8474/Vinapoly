// Vào tù (D49): the whole go-to-jail corner is a ward police station (công an phường), our own simple model. A paved
// yard, the yellow station with a terracotta gable roof, a red signboard "CÔNG AN PHƯỜNG" across its front, two
// gate pillars, a flagpole, and an officer in the green summer uniform (a Sculta .glb, D48: `tools/sculta/congan.sculta`)
// holding up his hand: "dừng lại!". "VÀO TÙ" is painted on the yard, turned back against the board's turn so it
// always reads upright.
// Units: a tenth of the tile's side (the tile is 10 x 10). Built with the front on its south side (+y); the board turns
// it to face the row pawns come along.
import type { ReactNode } from 'react';
import { Box, Face, GableRoof, Glb, Ground, Group } from './kit';

/** Half the yard, just inside the tile's edge. */
const H = 4.65;
/** The station: centre line, depth, wall height. */
const ST_Y = -2.45;
const ST_D = 3.6;
const ST_H = 2.7;
const FRONT = ST_Y + ST_D / 2;

/** Pawns stop on the yard in front of the officer. */
export const CONG_AN_SPOT: [number, number] = [-1.3, 3.2];
/** Turned so the front faces the top row, where pawns come from. */
export const CONG_AN_TURN = 90;

export function CongAnModel(): ReactNode {
  return (
    <Group className="model-congan">
      <Ground at={[0, 0]} w={2 * H} d={2 * H} mat="m-paving" />
      {/* The station, its roof, and the red signboard across the front. */}
      <Box at={[0, ST_Y, 0]} w={8.4} d={ST_D} h={ST_H} mat="m-station" faces={{ s: { className: 'm-station-front' } }} />
      <GableRoof at={[0, ST_Y, ST_H]} w={8.4} d={ST_D} rh={1.25} o={0.25} mat="m-roof" gable="m-station" />
      <Box
        at={[0, FRONT + 0.1, 1.75]}
        w={8.0}
        d={0.14}
        h={1.05}
        mat="m-police-sign"
        faces={{ s: { className: 'm-police-sign-face', children: <span>CÔNG AN PHƯỜNG</span> } }}
      />
      {/* Gate pillars at the front edge, the yard open between them. */}
      {[-2.2, 2.2].map((x) => (
        <Group key={x} at={[x, H - 0.3, 0]}>
          <Box at={[0, 0, 0]} w={0.55} d={0.55} h={1.55} mat="m-station" />
          <Box at={[0, 0, 1.55]} w={0.72} d={0.72} h={0.16} mat="m-roof" />
        </Group>
      ))}
      {/* The flag on its pole in the yard's corner. */}
      <Box at={[-H + 0.7, H - 0.9, 0]} w={0.5} d={0.5} h={0.22} mat="m-station" />
      <Box at={[-H + 0.7, H - 0.9, 0.22]} w={0.1} d={0.1} h={4.4} mat="m-steel" />
      <Face w={1.6} h={1.05} className="m-flag" tf={`translate3d(${-H + 1.55}em, ${H - 0.9}em, 4.05em) rotateX(-90deg)`} />
      <Face w={1.6} h={1.05} className="m-flag" tf={`translate3d(${-H + 1.55}em, ${H - 0.9}em, 4.05em) rotateX(-90deg) rotateY(180deg)`} />
      {/* The words on the yard, always upright. */}
      <Face w={3.6} h={1.3} className="m-yard-words m-congan-words" tf={`translate3d(-1.0em, 1.25em, 0.09em) rotateZ(calc(-1 * var(--spin, 0deg) - ${CONG_AN_TURN}deg))`}>
        <span>VÀO TÙ</span>
      </Face>
      {/* The officer at the gate, facing out (kept clear of the station: the WebGL layer draws over the CSS parts). */}
      <Glb src="/assets/models/congan.glb" at={[1.4, 3.1, 0]} scale={1.25} />
    </Group>
  );
}
