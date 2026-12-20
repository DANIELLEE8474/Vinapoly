// Bắt đầu (D51, simplified D58 by the PO 2026-12-20): the go corner is a chequered black-and-white square, like a
// race's start, with "BẮT ĐẦU" in white on a black plate in its middle. The words turn back against the board's turn (the tile
// is square), so they always read.
// The chequer is painted on the tile itself (`.is3d .corner-go`, styles.css), so it fills the tile edge to edge;
// the model only adds the plate.
// Units: a tenth of the tile's side (the tile is 10 x 10).
import type { ReactNode } from 'react';
import { Face } from './kit';

/** Where pawns would stand on the tile (screen axes); on the 3D board they wait on the lane beside it (D57). */
export const BAT_DAU_SPOT: [number, number] = [0, 2.6];

export function BatDauModel(): ReactNode {
  return (
    <div className="m-group model-batdau">
      <div className="m-group m-upright">
        <Face w={7.6} h={2.2} className="m-go-plate" tf="translate3d(0em, 0em, 0.06em)">
          <span>BẮT ĐẦU</span>
        </Face>
      </div>
    </div>
  );
}
