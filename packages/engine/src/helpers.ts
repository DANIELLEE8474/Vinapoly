// Pure read-only helpers over GameState.
import {
  BOARD,
  GROUP_TILES,
  OWNABLE_TILES,
  STATION_RENT,
  STATION_TILES,
  UTILITY_MULT,
  UTILITY_TILES,
  houseRefund,
  isOwnable,
  mortgageValue,
  type ColorGroup,
} from './data/board';
import type { GameEvent, GameState, PlayerId, PlayerState } from './types';

export interface Ctx {
  s: GameState;
  emit: (e: GameEvent) => void;
}

export function player(s: GameState, id: PlayerId): PlayerState {
  const p = s.players.find((x) => x.id === id);
  if (!p) throw new Error(`no player ${id}`);
  return p;
}

export const alivePlayers = (s: GameState): PlayerState[] => s.players.filter((p) => !p.bankrupt);

export const isAlive = (s: GameState, id: PlayerId): boolean =>
  s.players.some((p) => p.id === id && !p.bankrupt);

export const ownedTiles = (s: GameState, id: PlayerId): number[] =>
  OWNABLE_TILES.filter((t) => s.props[t].owner === id);

export function groupOf(tile: number): ColorGroup | null {
  const t = BOARD[tile];
  return t.kind === 'land' ? t.group : null;
}

/** Owner holds every tile of the colour group. */
export function ownsGroup(s: GameState, id: PlayerId, group: ColorGroup): boolean {
  return GROUP_TILES[group].every((t) => s.props[t].owner === id);
}

export const groupHasBuildings = (s: GameState, group: ColorGroup): boolean =>
  GROUP_TILES[group].some((t) => s.props[t].houses > 0);

export const groupHasMortgage = (s: GameState, group: ColorGroup): boolean =>
  GROUP_TILES[group].some((t) => s.props[t].mortgaged);

/** A tile may change owner (trade) or be mortgaged only when its colour group has no buildings
 *  (buildOnVisit: only when the tile itself has none, since groups are not built evenly). */
export function tileIsBare(s: GameState, tile: number): boolean {
  if (s.init.options.buildOnVisit) return s.props[tile].houses === 0;
  const g = groupOf(tile);
  return g ? !groupHasBuildings(s, g) : true;
}

/** Base rent the lander owes (before card / festival multipliers). `diceTotal` for utilities. */
export function baseRent(s: GameState, tile: number, diceTotal: number, utilityMultOverride?: number): number {
  const t = BOARD[tile];
  const ps = s.props[tile];
  if (!ps?.owner || ps.mortgaged) return 0;
  const owner = ps.owner;
  switch (t.kind) {
    case 'land': {
      if (ps.houses > 0) return t.rent[ps.houses];
      const full = ownsGroup(s, owner, t.group) && !groupHasMortgage(s, t.group);
      return full ? t.rent[0] * 2 : t.rent[0];
    }
    case 'station': {
      const n = STATION_TILES.filter((x) => s.props[x].owner === owner).length;
      return STATION_RENT[n];
    }
    case 'utility': {
      const n = UTILITY_TILES.filter((x) => s.props[x].owner === owner).length;
      return (utilityMultOverride ?? UTILITY_MULT[n]) * diceTotal;
    }
    default:
      return 0;
  }
}

/** Festival / land-fever doublings that apply to rent on this tile right now. */
export function rentBoost(s: GameState, tile: number): number {
  let m = s.init.options.rentMult ?? 1;
  if (s.festivalTile === tile) m *= 2;
  if (s.fever?.tile === tile) m *= 2;
  return m;
}

export const buildingCount = (s: GameState, id: PlayerId): { houses: number; hotels: number } => {
  let houses = 0;
  let hotels = 0;
  for (const t of ownedTiles(s, id)) {
    const h = s.props[t].houses;
    if (h === 5) hotels++;
    else houses += h;
  }
  return { houses, hotels };
};

/** Cash a player could raise from the bank: sell every building at half price + mortgage every bare tile. */
export function liquidationValue(s: GameState, id: PlayerId): number {
  let v = 0;
  for (const t of ownedTiles(s, id)) {
    const tile = BOARD[t];
    const ps = s.props[t];
    if (tile.kind === 'land') v += houseRefund(tile.houseCost) * ps.houses;
    if (!ps.mortgaged) v += mortgageValue(t);
  }
  return v;
}

/** Net worth for the short-game ending: cash + printed price (mortgaged: half) + building cost. */
export function netWorth(s: GameState, id: PlayerId): number {
  const p = player(s, id);
  let v = p.cash;
  for (const t of ownedTiles(s, id)) {
    const tile = BOARD[t];
    if (!isOwnable(tile)) continue;
    const ps = s.props[t];
    v += ps.mortgaged ? mortgageValue(t) : tile.price;
    if (tile.kind === 'land') v += tile.houseCost * ps.houses;
  }
  return v;
}

/** Next alive player after `id` in seat order (wraps). */
export function nextAlive(s: GameState, id: PlayerId): PlayerId {
  const n = s.players.length;
  const i = s.players.findIndex((p) => p.id === id);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(i + k) % n];
    if (!p.bankrupt) return p.id;
  }
  return id;
}

/** Alive players starting with `first`, in seat order. */
export function seatOrderFrom(s: GameState, first: PlayerId): PlayerId[] {
  const n = s.players.length;
  const i = Math.max(0, s.players.findIndex((p) => p.id === first));
  const out: PlayerId[] = [];
  for (let k = 0; k < n; k++) {
    const p = s.players[(i + k) % n];
    if (!p.bankrupt) out.push(p.id);
  }
  return out;
}
