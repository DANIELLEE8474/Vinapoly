// Building sets (D53): the houses and hotels of the 3D board can be drawn by a set of .glb models instead of the
// CSS buildings, as a piece a player buys (the sets come from the PO's Katan repo, where they are sold in the shop;
// only the models are taken, `client/public/assets/models/<set>-*.glb`). A set's `player...` materials take the
// owner's colour. For now (trial, PO 2026-12-20) one set, chosen on this device for every owner.
import { useEffect, useState } from 'react';

export interface PieceSet {
  id: string;
  name: string;
  /** House (1-4 per tile) and hotel models, with the scale that sizes them in model units (a tenth of a corner). */
  house: { src: string; scale: number; turn: number };
  hotel: { src: string; scale: number; turn: number; hide?: string[] };
}

export const PIECE_SETS: PieceSet[] = [
  {
    id: 'hoian',
    name: 'Phố Hội',
    // Katan's settlement (a shophouse with a lantern) and capital ("metro": the Japanese covered bridge over a
    // lotus pond), which flies one of three flags: the hotel keeps the yellow one.
    house: { src: '/assets/models/hoian-settlement.glb', scale: 2.95, turn: 0 },
    hotel: { src: '/assets/models/hoian-capital.glb', scale: 4.9, turn: 0, hide: ['_commerce', '_council', '_learning'] },
  },
];

const KEY = 'vinapoly.pieces';

/** The set chosen on this device ('' = the game's own CSS buildings). */
export function usePieceSet(): [PieceSet | null, (id: string) => void] {
  const [id, setId] = useState<string>(() => {
    try {
      return localStorage.getItem(KEY) ?? '';
    } catch {
      return '';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* ignore */
    }
  }, [id]);
  return [PIECE_SETS.find((s) => s.id === id) ?? null, setId];
}
