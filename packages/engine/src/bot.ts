// Simple heuristic bot. Decides from a public view only and picks one of the given legal actions.
import { BOARD, GROUP_TILES, isOwnable, mortgageValue } from './data/board';
import { proposeTrade, wantsTrade } from './botTrade';
import type { Action, GameState, PlayerId } from './types';

export type BotLevel = 'easy' | 'normal';

type BotView = Pick<GameState, 'props' | 'players' | 'phase' | 'trade' | 'turn'>;

const price = (tile: number) => {
  const t = BOARD[tile];
  return isOwnable(t) ? t.price : 0;
};

/** Would owning `tile` complete (or nearly complete) a colour group for `id`? */
function groupInterest(v: BotView, id: PlayerId, tile: number): number {
  const t = BOARD[tile];
  if (t.kind !== 'land') return 1;
  const tiles = GROUP_TILES[t.group];
  const mine = tiles.filter((x) => v.props[x].owner === id).length;
  const theirs = tiles.filter((x) => v.props[x].owner && v.props[x].owner !== id).length;
  if (theirs > 0) return 0.9;
  return mine + 1 === tiles.length ? 1.5 : 1.1;
}

export function chooseAction(
  v: BotView,
  id: PlayerId,
  legal: Action[],
  level: BotLevel = 'normal',
  rand: () => number = () => 0.5,
): Action | null {
  if (!legal.length) return null;
  const me = v.players.find((p) => p.id === id);
  if (!me) return null;
  const has = <T extends Action['t']>(t: T) => legal.filter((a): a is Extract<Action, { t: T }> => a.t === t);
  const reserve = level === 'easy' ? 10 : 40; // D28: thresholds sized for a 380K start
  const ph = v.phase;

  // Offers made to us: take the good ones (DECISIONS D18).
  if (has('rejectTrade').length)
    return (wantsTrade(v, id, level, reserve) && has('acceptTrade')[0]) || has('rejectTrade')[0];
  // Our own offer is waiting for an answer: wait too (ending the turn would cancel it).
  if (v.trade?.from === id) return null;

  if (ph.k === 'draw') return has('drawCard')[0] ?? legal[0];

  // D31: bots pay with auto-pay's notes (the legal action carries them).
  if (ph.k === 'pay') return has('pay')[0] ?? null;

  if (ph.k === 'bankOffer') return has('acceptBankOffer')[0] ?? legal[0];

  if (ph.k === 'debt') {
    const sells = has('sell');
    if (sells.length) return sells[0];
    // Auction bare, unmortgaged land first (other players may pay more than the bank); cheapest first.
    // Mortgaged land is never put up: the bank would not buy it, and an unsold sale would just repeat.
    const sale = has('sellLand')
      .filter((x) => !v.props[x.tile].mortgaged)
      .sort((a, b) => price(a.tile) - price(b.tile));
    if (sale.length) return sale[0];
    const morts = has('mortgage').sort((a, b) => mortgageValue(a.tile) - mortgageValue(b.tile));
    if (morts.length) return morts[0];
    return has('declareBankruptcy')[0] ?? legal[0];
  }

  if (ph.k === 'auction') {
    const tile = ph.tile;
    const limit = Math.min(me.cash - reserve, Math.floor(price(tile) * groupInterest(v, id, tile) * (0.7 + 0.3 * rand())));
    const bid = has('bid').find((b) => b.amount <= limit);
    return bid ?? has('pass')[0] ?? legal[0];
  }

  if (ph.k === 'pickTile') {
    const picks = has('pickTile').sort((a, b) => price(b.tile) - price(a.tile));
    return picks[0] ?? legal[0];
  }

  if (ph.k === 'buy') {
    const buy = has('buy')[0];
    const want = me.cash - price(ph.tile) >= (groupInterest(v, id, ph.tile) > 1.2 ? 0 : reserve);
    if (buy && want) return buy;
    return has('decline')[0] ?? legal[0];
  }

  if (ph.k === 'preRoll' && me.inJail) {
    const card = has('useJailCard')[0];
    if (card) return card;
    const fine = has('payJailFine')[0];
    if (fine && me.cash > 100 && rand() < 0.7) return fine;
  }

  if (level === 'normal') {
    // Once per turn, after rolling: try a deal that completes a colour group.
    if (has('endTurn').length && !v.trade && !(v.turn.offers ?? 0)) {
      const offer = proposeTrade(v, id, reserve);
      if (offer) return offer;
    }
    const builds = has('build').sort((a, b) => a.tile - b.tile);
    const b = builds.find((x) => {
      const t = BOARD[x.tile];
      return t.kind === 'land' && me.cash - t.houseCost >= reserve + 30;
    });
    if (b) return b;
    const lift = has('unmortgage').find((x) => me.cash - mortgageValue(x.tile) * 1.1 >= reserve + 80);
    if (lift) return lift;
  }

  // Nothing else to do: optional actions (mortgage, sell...) outside our turn are not worth taking.
  return has('roll')[0] ?? has('endTurn')[0] ?? null;
}
