// Bot trading (DECISIONS D18): bots offer deals that complete a colour group, and judge offers made to them.
// Both sides use the same valuation, so a bot only proposes what another bot would accept.
import { BOARD, GROUP_TILES, interestOn, isOwnable, type ColorGroup } from './data/board';
import { MONEY_UNIT, roundMoney } from './data/money';
import type { Action, GameState, PlayerId, TradeSide } from './types';

export type TradeView = Pick<GameState, 'props' | 'players' | 'trade' | 'turn'>;

/** Value of a complete colour group on top of its printed price: it doubles rent and allows houses. */
const GROUP_BONUS = 1.2;
/** How much a bot minds a partner completing a group (a threat, but not as bad as its own gain is good). */
const THREAT = 0.5;
/** Minimum gain before a bot says yes. */
const MARGIN = { easy: 10, normal: 5 } as const; // D28: sized for a 380K start

type Owners = Record<number, PlayerId | null>;

const price = (t: number) => {
  const x = BOARD[t];
  return isOwnable(x) ? x.price : 0;
};

const LAND_GROUPS = Object.keys(GROUP_TILES).filter((g) => BOARD[GROUP_TILES[g as ColorGroup][0]].kind === 'land') as ColorGroup[];

function owners(v: TradeView): Owners {
  const o: Owners = {};
  for (const [t, ps] of Object.entries(v.props)) o[Number(t)] = ps.owner;
  return o;
}

/** Bonus from complete land groups that `id` holds under ownership `o`. */
function groupBonus(o: Owners, id: PlayerId): number {
  let b = 0;
  for (const g of LAND_GROUPS) {
    const tiles = GROUP_TILES[g];
    if (tiles.every((t) => o[t] === id)) b += GROUP_BONUS * tiles.reduce((s, t) => s + price(t), 0);
  }
  return b;
}

/** Tile value for a holder: half for mortgaged tiles (that is all the bank lends on them). */
const tileValue = (v: TradeView, t: number) => (v.props[t].mortgaged ? price(t) / 2 : price(t));

/**
 * What `who` gains from the trade `from` -> `to` (give = from's side, get = to's side), in cash terms:
 * tiles and cash in minus out, plus the change in its own group bonus, minus a share of the partner's.
 */
export function tradeGain(v: TradeView, who: PlayerId, from: PlayerId, to: PlayerId, give: TradeSide, get: TradeSide): number {
  const partner = who === from ? to : from;
  const [mineOut, mineIn] = who === from ? [give, get] : [get, give];
  const before = owners(v);
  const after = { ...before };
  for (const t of give.tiles) after[t] = to;
  for (const t of get.tiles) after[t] = from;
  const fees = mineIn.tiles.reduce((s, t) => s + (v.props[t].mortgaged ? interestOn(t) : 0), 0);
  return (
    mineIn.cash -
    mineOut.cash +
    mineIn.tiles.reduce((s, t) => s + tileValue(v, t), 0) -
    mineOut.tiles.reduce((s, t) => s + tileValue(v, t), 0) -
    fees +
    groupBonus(after, who) -
    groupBonus(before, who) -
    THREAT * (groupBonus(after, partner) - groupBonus(before, partner))
  );
}

/** Should `id` accept the open offer made to it? */
export function wantsTrade(v: TradeView, id: PlayerId, level: 'easy' | 'normal', reserve: number): boolean {
  const t = v.trade;
  if (!t || t.to !== id) return false;
  const me = v.players.find((p) => p.id === id)!;
  if (me.cash - t.get.cash + t.give.cash < Math.min(reserve, me.cash)) return false;
  return tradeGain(v, id, t.from, t.to, t.give, t.get) >= MARGIN[level];
}

/** A group's tiles can change hands only while the whole group has no buildings. */
const bareGroupOf = (v: TradeView, t: number) => {
  const x = BOARD[t];
  return x.kind !== 'land' || GROUP_TILES[x.group].every((y) => v.props[y].houses === 0);
};

/**
 * The best deal `id` could offer that completes one of its colour groups, or null. Candidates: buy the missing
 * tiles for cash, or swap them for tiles that complete a group of the partner (with cash to even it out).
 * Each candidate must leave both sides at least MARGIN.normal better off by the shared valuation.
 */
export function proposeTrade(v: TradeView, id: PlayerId, reserve: number): Extract<Action, { t: 'offerTrade' }> | null {
  const me = v.players.find((p) => p.id === id)!;
  const alive = new Set(v.players.filter((p) => !p.bankrupt).map((p) => p.id));
  const o = owners(v);
  const spare = Math.max(0, me.cash - reserve);
  let best: { gain: number; a: Extract<Action, { t: 'offerTrade' }> } | null = null;

  for (const g of LAND_GROUPS) {
    const tiles = GROUP_TILES[g];
    const missing = tiles.filter((t) => o[t] !== id);
    if (!missing.length || missing.length === tiles.length) continue;
    const holder = o[missing[0]];
    if (!holder || !alive.has(holder) || !missing.every((t) => o[t] === holder)) continue;
    if (!missing.every((t) => bareGroupOf(v, t))) continue;
    const partner = v.players.find((p) => p.id === holder)!;

    // Swap candidates: my tiles that complete one of the partner's groups.
    const swaps: number[][] = [[]];
    for (const g2 of LAND_GROUPS) {
      if (g2 === g) continue;
      const t2 = GROUP_TILES[g2];
      const theirsMissing = t2.filter((t) => o[t] !== holder);
      if (!theirsMissing.length || theirsMissing.length === t2.length) continue;
      if (theirsMissing.every((t) => o[t] === id && bareGroupOf(v, t))) swaps.push(theirsMissing);
    }

    for (const give of swaps) {
      const base = { cash: 0, tiles: give, jailCards: [] as string[] };
      const ask = { cash: 0, tiles: missing, jailCards: [] as string[] };
      const mine = tradeGain(v, id, id, holder, base, ask);
      const theirs = tradeGain(v, holder, id, holder, base, ask);
      // Split the surplus: move cash so the partner ends up just above the margin, but never more than
      // halfway past an even split.
      let cash = Math.ceil(MARGIN.normal - theirs);
      if (cash < 0)
        cash = -Math.max(0, Math.min(-cash, Math.floor((theirs - mine) / 2), partner.cash - reserve));
      // Whole 10K notes (D28): paying rounds up, asking rounds down.
      cash = cash >= 0 ? roundMoney(cash) : -Math.floor(-cash / MONEY_UNIT) * MONEY_UNIT;
      if (cash > spare) continue;
      const giveSide = { ...base, cash: Math.max(0, cash) };
      const askSide = { ...ask, cash: Math.max(0, -cash) };
      const myGain = tradeGain(v, id, id, holder, giveSide, askSide);
      const theirGain = tradeGain(v, holder, id, holder, giveSide, askSide);
      const feesIn = missing.reduce((s, t) => s + (v.props[t].mortgaged ? interestOn(t) : 0), 0);
      const feesOut = give.reduce((s, t) => s + (v.props[t].mortgaged ? interestOn(t) : 0), 0);
      if (me.cash - giveSide.cash + askSide.cash < feesIn + reserve / 2) continue;
      if (partner.cash - askSide.cash + giveSide.cash < feesOut) continue;
      if (myGain < MARGIN.normal || theirGain < MARGIN.normal) continue;
      if (!best || myGain > best.gain)
        best = { gain: myGain, a: { t: 'offerTrade', player: id, to: holder, give: giveSide, get: askSide } };
    }
  }
  return best?.a ?? null;
}
