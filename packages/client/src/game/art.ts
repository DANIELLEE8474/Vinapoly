// Painted art reused from the PO's sibling projects (D44): imported by tools/art/import-shared-art.py into
// src/assets/{decks,buildings,ui}/. Pawns and tile props are picked up by Pawn.tsx / TileArt.tsx themselves.
import chanceBack from '../assets/decks/chance.webp';
import chestBack from '../assets/decks/chest.webp';
import house from '../assets/buildings/house.webp';
import houseTint from '../assets/buildings/house-tint.webp';
import hotel from '../assets/buildings/hotel.webp';
import hotelTint from '../assets/buildings/hotel-tint.webp';
import roll from '../assets/ui/roll.webp';
import endTurn from '../assets/ui/end-turn.webp';
import trade from '../assets/ui/trade.webp';
import build from '../assets/ui/build.webp';
import buyCard from '../assets/ui/buy-card.webp';

/** Card backs of the two decks (board centre, drawn-card popup, held cards). */
export const DECK_BACK = { chance: chanceBack, chest: chestBack } as const;

/** Building sprites; `tint` is the part painted in the owner's colour (multiplied over the base). */
export const BUILDING = {
  house: { base: house, tint: houseTint },
  hotel: { base: hotel, tint: hotelTint },
} as const;

/** Small painted icons for the main action buttons. */
export const ICON = { roll, endTurn, trade, build, buy: buyCard } as const;
