// Validation and application of every action type.
import { BOARD, ECONOMY, GROUP_TILES, houseRefund, isOwnable, mortgageValue, unmortgageCost, interestOn } from './data/board';
import { MONEY_UNIT, hasNotes, isMoney, isWallet, walletTotal } from './data/money';
import { CARD_BY_ID } from './data/cards';
import { groupHasMortgage, groupOf, isAlive, ownsGroup, player, tileIsBare, type Ctx } from './helpers';
import { charge, checkAuctionEnd, drawCard, emitChange, gain, goBankrupt, payFirstDebt, picksNotes, sendToJail, settle, spend, startNextTurn, startSale, walletOf } from './resolve';
import { rollDie } from './rng';
import type { Action, ActionType, GameState, PlayerId, TradeSide } from './types';

export interface ActionError {
  code: string;
  message: string;
}

const err = (code: string, message: string): ActionError => ({ code, message });

type ActionOf<T extends ActionType> = Extract<Action, { t: T }>;

interface ActionDef<T extends ActionType> {
  validate(s: GameState, a: ActionOf<T>): ActionError | null;
  apply(ctx: Ctx, a: ActionOf<T>): void;
}

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/**
 * Notes offered for a payment of `amount` (D31). Without notes: fine on auto-pay, refused for a player who
 * picks notes. With notes: they must be the payer's and add up to at least the amount (change comes back).
 */
function notesError(s: GameState, id: PlayerId, notes: unknown, amount: number): ActionError | null {
  if (notes === undefined) return picksNotes(s, id) ? err('CHOOSE_NOTES', 'Pick the notes to pay with.') : null;
  if (!isWallet(notes)) return err('BAD_NOTES', 'Malformed notes.');
  if (!hasNotes(walletOf(player(s, id)), notes)) return err('NOT_YOUR_NOTES', 'You do not hold those notes.');
  if (walletTotal(notes) < amount) return err('NOT_ENOUGH_NOTES', 'Those notes do not cover the amount.');
  return null;
}

const unmortgagePrice = (s: GameState, tile: number): number =>
  s.props[tile]?.liftAtPar ? mortgageValue(tile) : unmortgageCost(tile);

/** What a paying action costs right now (D31: the notes offered must cover it), or null for other actions. */
export function actionCost(s: GameState, a: Action): number | null {
  switch (a.t) {
    case 'buy': {
      const tile = s.phase.k === 'buy' ? BOARD[s.phase.tile] : null;
      return tile && isOwnable(tile) ? tile.price : null;
    }
    case 'build': {
      const tile = isTile(a.tile) ? BOARD[a.tile] : null;
      return tile?.kind === 'land' ? tile.houseCost : null;
    }
    case 'unmortgage':
      return isTile(a.tile) && isOwnable(BOARD[a.tile]) ? unmortgagePrice(s, a.tile) : null;
    case 'payJailFine':
      return ECONOMY.jailFine;
    case 'pay':
      return s.debts[0]?.amount ?? null;
    default:
      return null;
  }
}
const isTile = (x: unknown): x is number => isInt(x) && x >= 0 && x < BOARD.length;

function needCurrent(s: GameState, id: PlayerId, ...phases: GameState['phase']['k'][]): ActionError | null {
  if (s.turn.current !== id) return err('NOT_YOUR_TURN', 'It is not your turn.');
  if (!phases.includes(s.phase.k)) return err('WRONG_PHASE', `Not allowed in phase ${s.phase.k}.`);
  return null;
}

/**
 * Who may sell, mortgage or offer a trade right now (DECISIONS D9): the current player, only after rolling
 * ('postRoll', or 'buy' to raise money for the tile); during a debt, only the debtor (to pay it).
 */
function manageError(s: GameState, id: PlayerId): ActionError | null {
  if (s.phase.k === 'debt')
    return s.debts[0]?.debtor === id ? null : err('NOT_YOUR_TURN', 'Only the player in debt can act now.');
  if (s.turn.current !== id) return err('NOT_YOUR_TURN', 'It is not your turn.');
  if (s.phase.k === 'preRoll') return err('ROLL_FIRST', 'Roll the dice first.');
  if (s.phase.k !== 'postRoll' && s.phase.k !== 'buy') return err('WRONG_PHASE', 'Not now.');
  return null;
}

/** Phases in which an open trade offer can be answered. */
const TRADE_PHASES: GameState['phase']['k'][] = ['buy', 'debt', 'postRoll'];

function needOwner(s: GameState, id: PlayerId, tile: unknown): ActionError | null {
  if (!isTile(tile) || !isOwnable(BOARD[tile])) return err('BAD_TILE', 'Not an ownable tile.');
  if (s.props[tile].owner !== id) return err('NOT_OWNER', 'You do not own this tile.');
  return null;
}

function validSide(s: GameState, id: PlayerId, side: TradeSide): ActionError | null {
  if (!side || typeof side !== 'object') return err('BAD_TRADE', 'Malformed trade.');
  if (!isMoney(side.cash) || side.cash < 0) return err('BAD_TRADE', `Cash must be a whole number of ${MONEY_UNIT}K notes, >= 0.`);
  if (!Array.isArray(side.tiles) || !Array.isArray(side.jailCards)) return err('BAD_TRADE', 'Malformed trade.');
  if (new Set(side.tiles).size !== side.tiles.length || new Set(side.jailCards).size !== side.jailCards.length)
    return err('BAD_TRADE', 'Duplicate items.');
  const p = player(s, id);
  if (side.cash > p.cash) return err('TRADE_CASH', `${id} does not have that much cash.`);
  for (const t of side.tiles) {
    const e = needOwner(s, id, t);
    if (e) return err('TRADE_TILE', `${id} does not own tile ${t}.`);
    if (!tileIsBare(s, t)) return err('TRADE_BUILDINGS', 'Sell the buildings of the whole colour group first.');
  }
  for (const c of side.jailCards) if (!p.jailCards.includes(c)) return err('TRADE_CARD', `${id} does not hold ${c}.`);
  return null;
}

/** Fee the receiver pays for mortgaged tiles they receive. */
const mortgageFees = (s: GameState, tiles: number[]) =>
  tiles.reduce((sum, t) => sum + (s.props[t].mortgaged ? interestOn(t) : 0), 0);

function validTrade(s: GameState, from: PlayerId, to: PlayerId, give: TradeSide, get: TradeSide): ActionError | null {
  if (!isAlive(s, to) || to === from) return err('BAD_TRADE', 'Pick another player still in the game.');
  const e = validSide(s, from, give) ?? validSide(s, to, get);
  if (e) return e;
  if (!give.cash && !give.tiles.length && !give.jailCards.length && !get.cash && !get.tiles.length && !get.jailCards.length)
    return err('BAD_TRADE', 'An empty trade.');
  const fromCash = player(s, from).cash - give.cash + get.cash;
  const toCash = player(s, to).cash - get.cash + give.cash;
  if (fromCash < mortgageFees(s, get.tiles) || toCash < mortgageFees(s, give.tiles))
    return err('TRADE_FEES', 'Not enough cash left for the 10% fee on mortgaged tiles.');
  return null;
}

function transferSide(ctx: Ctx, from: PlayerId, to: PlayerId, side: TradeSide): void {
  const s = ctx.s;
  const a = player(s, from);
  const b = player(s, to);
  // D31: cash in a trade changes hands automatically (auto-pay's notes, change from the receiver).
  emitChange(ctx, from, to, spend(s, from, side.cash, to));
  for (const t of side.tiles) {
    s.props[t].owner = to;
    if (s.props[t].mortgaged) s.props[t].liftAtPar = true;
    else delete s.props[t].liftAtPar;
  }
  for (const c of side.jailCards) {
    a.jailCards.splice(a.jailCards.indexOf(c), 1);
    b.jailCards.push(c);
  }
  const fees = mortgageFees(s, side.tiles);
  if (fees) charge(ctx, { debtor: to, amount: fees, creditor: null, reason: 'interest' });
}

function groupHouses(s: GameState, tile: number): number[] {
  const g = groupOf(tile)!;
  return GROUP_TILES[g].map((t) => s.props[t].houses);
}

export const ACTIONS: { [T in ActionType]: ActionDef<T> } = {
  roll: {
    validate(s, a) {
      const p = player(s, a.player);
      const e =
        s.phase.k === 'postRoll' && s.turn.extraRoll
          ? needCurrent(s, a.player, 'postRoll')
          : needCurrent(s, a.player, 'preRoll');
      if (e) return e;
      if (p.inJail && s.phase.k !== 'preRoll') return err('WRONG_PHASE', 'Not allowed now.');
      if (a.dice !== undefined) {
        if (!s.init.allowChosenDice) return err('NO_CHOSEN_DICE', 'Chosen dice are disabled.');
        if (!Array.isArray(a.dice) || a.dice.length !== 2 || !a.dice.every((d) => isInt(d) && d >= 1 && d <= 6))
          return err('BAD_DICE', 'Dice must be two numbers 1-6.');
      }
      return null;
    },
    apply(ctx, a) {
      const s = ctx.s;
      const p = player(s, a.player);
      const dice: [number, number] = a.dice ? [a.dice[0], a.dice[1]] : [rollDie(s.rng), rollDie(s.rng)];
      const doubles = dice[0] === dice[1];
      const sum = dice[0] + dice[1];
      s.turn.rolled = true;
      s.turn.lastDice = dice;
      delete s.turn.visitBuild;
      ctx.emit({ e: 'rolled', player: p.id, dice, doubles });
      s.phase = { k: 'resolving' };
      if (p.inJail) {
        s.turn.extraRoll = false;
        if (doubles) {
          p.inJail = false;
          p.jailTurns = 0;
          ctx.emit({ e: 'leftJail', player: p.id, how: 'doubles' });
          s.todo = [{ k: 'move', by: sum }];
        } else if (p.jailTurns + 1 >= 3) {
          p.inJail = false;
          p.jailTurns = 0;
          ctx.emit({ e: 'leftJail', player: p.id, how: 'forcedFine' });
          s.todo = [{ k: 'forcedFineThenMove', by: sum }];
        } else {
          p.jailTurns++;
          ctx.emit({ e: 'stayedInJail', player: p.id });
          s.todo = [];
        }
      } else if (doubles && s.turn.doublesCount + 1 >= 3) {
        s.turn.doublesCount = 0;
        s.turn.extraRoll = false;
        s.todo = [{ k: 'goToJail', reason: 'doubles' }];
      } else {
        if (doubles) s.turn.doublesCount++;
        s.turn.extraRoll = doubles;
        s.todo = [{ k: 'move', by: sum }];
      }
      settle(ctx);
    },
  },

  payJailFine: {
    validate(s, a) {
      const e = needCurrent(s, a.player, 'preRoll');
      if (e) return e;
      const p = player(s, a.player);
      if (!p.inJail) return err('NOT_IN_JAIL', 'You are not in jail.');
      if (p.cash < ECONOMY.jailFine) return err('NO_CASH', 'Not enough cash for the fine.');
      return notesError(s, a.player, a.notes, ECONOMY.jailFine);
    },
    apply(ctx, a) {
      const p = player(ctx.s, a.player);
      charge(ctx, { debtor: p.id, amount: ECONOMY.jailFine, creditor: null, toPot: true, reason: 'jailFine' }, a.notes ?? 'auto');
      p.inJail = false;
      p.jailTurns = 0;
      ctx.emit({ e: 'leftJail', player: p.id, how: 'fine' });
    },
  },

  useJailCard: {
    validate(s, a) {
      const e = needCurrent(s, a.player, 'preRoll');
      if (e) return e;
      const p = player(s, a.player);
      if (!p.inJail) return err('NOT_IN_JAIL', 'You are not in jail.');
      if (!p.jailCards.length) return err('NO_CARD', 'You hold no jail card.');
      return null;
    },
    apply(ctx, a) {
      const p = player(ctx.s, a.player);
      const card = p.jailCards.shift()!;
      ctx.s.decks[CARD_BY_ID[card].deck].push(card);
      p.inJail = false;
      p.jailTurns = 0;
      ctx.emit({ e: 'leftJail', player: p.id, how: 'card' });
    },
  },

  buy: {
    validate(s, a) {
      const e = needCurrent(s, a.player, 'buy');
      if (e) return e;
      if (s.phase.k !== 'buy') return e;
      const tile = BOARD[s.phase.tile];
      if (!isOwnable(tile)) return null;
      if (player(s, a.player).cash < tile.price) return err('NO_CASH', 'Not enough cash.');
      return notesError(s, a.player, a.notes, tile.price);
    },
    apply(ctx, a) {
      const s = ctx.s;
      if (s.phase.k !== 'buy') return;
      const tileNo = s.phase.tile;
      const tile = BOARD[tileNo];
      if (!isOwnable(tile)) return;
      const h = spend(s, a.player, tile.price, null, a.notes);
      s.props[tileNo].owner = a.player;
      ctx.emit({ e: 'bought', player: a.player, tile: tileNo, price: tile.price });
      emitChange(ctx, a.player, null, h);
      s.phase = { k: 'resolving' };
      settle(ctx);
    },
  },

  drawCard: {
    validate(s, a) {
      return needCurrent(s, a.player, 'draw');
    },
    apply(ctx) {
      const s = ctx.s;
      if (s.phase.k !== 'draw') return;
      const deck = s.phase.deck;
      s.phase = { k: 'resolving' };
      drawCard(ctx, deck);
      settle(ctx);
    },
  },

  decline: {
    validate(s, a) {
      return needCurrent(s, a.player, 'buy');
    },
    apply(ctx, a) {
      const s = ctx.s;
      if (s.phase.k !== 'buy') return;
      const tile = s.phase.tile;
      ctx.emit({ e: 'declined', player: a.player, tile });
      if (s.init.options.auction) s.auctionQueue.unshift(tile);
      s.phase = { k: 'resolving' };
      settle(ctx);
    },
  },

  bid: {
    validate(s, a) {
      const ph = s.phase;
      if (ph.k !== 'auction') return err('WRONG_PHASE', 'No auction is running.');
      if (ph.active[ph.turn] !== a.player) return err('NOT_YOUR_BID', 'It is not your turn to bid.');
      if (!isMoney(a.amount) || a.amount < MONEY_UNIT) return err('BAD_BID', `A bid is a whole number of ${MONEY_UNIT}K notes.`);
      if (ph.high && a.amount <= ph.high.amount) return err('BID_TOO_LOW', 'Bid more than the current high bid.');
      if (a.amount > player(s, a.player).cash) return err('NO_CASH', 'You cannot bid more than your cash.');
      return null;
    },
    apply(ctx, a) {
      const ph = ctx.s.phase;
      if (ph.k !== 'auction') return;
      ph.high = { player: a.player, amount: a.amount };
      ctx.emit({ e: 'bid', player: a.player, tile: ph.tile, amount: a.amount });
      ph.turn = (ph.turn + 1) % ph.active.length;
      checkAuctionEnd(ctx);
    },
  },

  pass: {
    validate(s, a) {
      const ph = s.phase;
      if (ph.k !== 'auction') return err('WRONG_PHASE', 'No auction is running.');
      if (ph.active[ph.turn] !== a.player) return err('NOT_YOUR_BID', 'It is not your turn to bid.');
      return null;
    },
    apply(ctx, a) {
      const ph = ctx.s.phase;
      if (ph.k !== 'auction') return;
      ctx.emit({ e: 'passed', player: a.player, tile: ph.tile });
      ph.active.splice(ph.turn, 1);
      if (ph.active.length) ph.turn %= ph.active.length;
      else ph.turn = 0;
      checkAuctionEnd(ctx);
    },
  },

  pickTile: {
    validate(s, a) {
      const ph = s.phase;
      if (ph.k !== 'pickTile' || ph.player !== a.player) return err('WRONG_PHASE', 'Nothing to pick.');
      return needOwner(s, a.player, a.tile);
    },
    apply(ctx, a) {
      const s = ctx.s;
      if (s.phase.k !== 'pickTile') return;
      const reason = s.phase.reason;
      if (reason === 'fever') s.fever = { tile: a.tile, player: a.player };
      else s.festivalTile = a.tile;
      ctx.emit({ e: 'picked', player: a.player, tile: a.tile, reason });
      s.phase = { k: 'resolving' };
      settle(ctx);
    },
  },

  build: {
    validate(s, a) {
      if (s.turn.current === a.player && s.phase.k === 'preRoll') return err('ROLL_FIRST', 'Roll the dice first.');
      const e = needCurrent(s, a.player, 'postRoll') ?? needOwner(s, a.player, a.tile);
      if (e) return e;
      const tile = BOARD[a.tile];
      if (tile.kind !== 'land') return err('NOT_LAND', 'Only streets take houses.');
      const h = s.props[a.tile].houses;
      if (s.init.options.buildOnVisit) {
        // D30: one level on the street you just stopped on; the group does not matter.
        if (s.turn.visitBuild !== a.tile) return err('NOT_VISITED', 'Build only on your street you just landed on, once per stop.');
        if (s.props[a.tile].mortgaged) return err('MORTGAGED', 'Lift the mortgage first.');
        if (h >= 5) return err('MAXED', 'This tile already has a hotel.');
      } else {
        if (!ownsGroup(s, a.player, tile.group)) return err('NO_MONOPOLY', 'You need the whole colour group.');
        if (groupHasMortgage(s, tile.group)) return err('MORTGAGED', 'Lift every mortgage in the group first.');
        if (h >= 5) return err('MAXED', 'This tile already has a hotel.');
        if (h !== Math.min(...groupHouses(s, a.tile))) return err('UNEVEN', 'Build evenly across the group.');
      }
      if (h === 4 && s.bank.hotels < 1) return err('NO_HOTELS', 'The bank has no hotels left.');
      if (h < 4 && s.bank.houses < 1) return err('NO_HOUSES', 'The bank has no houses left.');
      if (player(s, a.player).cash < tile.houseCost) return err('NO_CASH', 'Not enough cash.');
      return notesError(s, a.player, a.notes, tile.houseCost);
    },
    apply(ctx, a) {
      const s = ctx.s;
      const tile = BOARD[a.tile];
      if (tile.kind !== 'land') return;
      const ps = s.props[a.tile];
      const h = spend(s, a.player, tile.houseCost, null, a.notes);
      if (ps.houses === 4) {
        s.bank.hotels--;
        s.bank.houses += 4;
      } else s.bank.houses--;
      ps.houses++;
      ctx.emit({ e: 'built', player: a.player, tile: a.tile, houses: ps.houses });
      emitChange(ctx, a.player, null, h);
      delete s.turn.visitBuild; // D30: one level per stop (unused when buildOnVisit is off)
    },
  },

  sell: {
    validate(s, a) {
      const e = manageError(s, a.player) ?? needOwner(s, a.player, a.tile);
      if (e) return e;
      const h = s.props[a.tile].houses;
      if (h === 0) return err('NO_BUILDINGS', 'Nothing to sell here.');
      if (!s.init.options.buildOnVisit && h !== Math.max(...groupHouses(s, a.tile)))
        return err('UNEVEN', 'Sell evenly across the group.');
      return null;
    },
    apply(ctx, a) {
      const s = ctx.s;
      const tile = BOARD[a.tile];
      if (tile.kind !== 'land') return;
      const ps = s.props[a.tile];
      const half = houseRefund(tile.houseCost);
      let refund: number;
      if (ps.houses === 5) {
        // Hotel back to 4 houses if the bank has them; otherwise down to what the bank can supply.
        const level = Math.min(4, s.bank.houses);
        s.bank.hotels++;
        s.bank.houses -= level;
        refund = half * (5 - level);
        ps.houses = level;
      } else {
        s.bank.houses++;
        ps.houses--;
        refund = half;
      }
      gain(s, a.player, refund);
      ctx.emit({ e: 'sold', player: a.player, tile: a.tile, houses: ps.houses, refund });
      settle(ctx);
    },
  },

  mortgage: {
    validate(s, a) {
      const e = manageError(s, a.player) ?? needOwner(s, a.player, a.tile);
      if (e) return e;
      if (s.props[a.tile].mortgaged) return err('MORTGAGED', 'Already mortgaged.');
      if (!tileIsBare(s, a.tile)) return err('HAS_BUILDINGS', 'Sell the buildings of the whole colour group first.');
      return null;
    },
    apply(ctx, a) {
      const ps = ctx.s.props[a.tile];
      const amount = mortgageValue(a.tile);
      ps.mortgaged = true;
      delete ps.liftAtPar;
      gain(ctx.s, a.player, amount);
      ctx.emit({ e: 'mortgaged', player: a.player, tile: a.tile, amount });
      settle(ctx);
    },
  },

  unmortgage: {
    validate(s, a) {
      if (s.turn.current === a.player && s.phase.k === 'preRoll') return err('ROLL_FIRST', 'Roll the dice first.');
      const e = needCurrent(s, a.player, 'postRoll', 'buy') ?? needOwner(s, a.player, a.tile);
      if (e) return e;
      const ps = s.props[a.tile];
      if (!ps.mortgaged) return err('NOT_MORTGAGED', 'Not mortgaged.');
      const cost = unmortgagePrice(s, a.tile);
      if (player(s, a.player).cash < cost) return err('NO_CASH', 'Not enough cash.');
      return notesError(s, a.player, a.notes, cost);
    },
    apply(ctx, a) {
      const ps = ctx.s.props[a.tile];
      const amount = unmortgagePrice(ctx.s, a.tile);
      const h = spend(ctx.s, a.player, amount, null, a.notes);
      ps.mortgaged = false;
      delete ps.liftAtPar;
      ctx.emit({ e: 'unmortgaged', player: a.player, tile: a.tile, amount });
      emitChange(ctx, a.player, null, h);
    },
  },

  offerTrade: {
    validate(s, a) {
      const e = manageError(s, a.player);
      if (e) return e;
      if (s.trade) return err('TRADE_PENDING', 'Another trade offer is open.');
      return validTrade(s, a.player, a.to, a.give, a.get);
    },
    apply(ctx, a) {
      const s = ctx.s;
      const side = (x: TradeSide): TradeSide => ({ cash: x.cash, tiles: [...x.tiles], jailCards: [...x.jailCards] });
      s.trade = { id: s.nextTradeId++, from: a.player, to: a.to, give: side(a.give), get: side(a.get) };
      if (a.player === s.turn.current) s.turn.offers = (s.turn.offers ?? 0) + 1;
      ctx.emit({ e: 'tradeOffered', offer: structuredClone(s.trade) });
    },
  },

  acceptTrade: {
    validate(s, a) {
      if (!s.trade || s.trade.to !== a.player) return err('NO_TRADE', 'No offer for you.');
      if (!TRADE_PHASES.includes(s.phase.k)) return err('WRONG_PHASE', 'Not now.');
      const t = s.trade;
      const e = validTrade(s, t.from, t.to, t.give, t.get);
      return e ? err('TRADE_STALE', `The offer is no longer valid: ${e.message}`) : null;
    },
    apply(ctx) {
      const t = ctx.s.trade!;
      transferSide(ctx, t.from, t.to, t.give);
      transferSide(ctx, t.to, t.from, t.get);
      ctx.s.trade = null;
      ctx.emit({ e: 'tradeAccepted', id: t.id });
      settle(ctx);
    },
  },

  rejectTrade: {
    validate(s, a) {
      return s.trade && s.trade.to === a.player ? null : err('NO_TRADE', 'No offer for you.');
    },
    apply(ctx) {
      ctx.emit({ e: 'tradeRejected', id: ctx.s.trade!.id });
      ctx.s.trade = null;
    },
  },

  cancelTrade: {
    validate(s, a) {
      return s.trade && s.trade.from === a.player ? null : err('NO_TRADE', 'You have no open offer.');
    },
    apply(ctx) {
      ctx.emit({ e: 'tradeCancelled', id: ctx.s.trade!.id, why: 'offerer' });
      ctx.s.trade = null;
    },
  },

  sellLand: {
    validate(s, a) {
      if (s.phase.k !== 'debt' || s.debts[0]?.debtor !== a.player) return err('WRONG_PHASE', 'You can sell land only while in debt.');
      const e = needOwner(s, a.player, a.tile);
      if (e) return e;
      if (!tileIsBare(s, a.tile)) return err('HAS_BUILDINGS', 'Sell the buildings of the whole colour group first.');
      return null;
    },
    apply(ctx, a) {
      ctx.s.phase = { k: 'resolving' };
      startSale(ctx, a.player, a.tile);
      settle(ctx);
    },
  },

  acceptBankOffer: {
    validate(s, a) {
      return s.phase.k === 'bankOffer' && s.phase.player === a.player ? null : err('WRONG_PHASE', 'No bank offer for you.');
    },
    apply(ctx, a) {
      const s = ctx.s;
      if (s.phase.k !== 'bankOffer') return;
      const { tile, amount } = s.phase;
      gain(s, a.player, amount);
      s.props[tile] = { owner: null, houses: 0, mortgaged: false };
      if (s.fever?.tile === tile) s.fever = null;
      ctx.emit({ e: 'soldToBank', player: a.player, tile, amount });
      s.phase = { k: 'resolving' };
      settle(ctx);
    },
  },

  declineBankOffer: {
    validate(s, a) {
      return s.phase.k === 'bankOffer' && s.phase.player === a.player ? null : err('WRONG_PHASE', 'No bank offer for you.');
    },
    apply(ctx, a) {
      const s = ctx.s;
      if (s.phase.k !== 'bankOffer') return;
      ctx.emit({ e: 'keptLand', player: a.player, tile: s.phase.tile });
      s.phase = { k: 'resolving' };
      settle(ctx);
    },
  },

  declareBankruptcy: {
    validate(s, a) {
      if (s.phase.k !== 'debt' || s.debts[0]?.debtor !== a.player) return err('WRONG_PHASE', 'You are not in debt.');
      return null;
    },
    apply(ctx, a) {
      const d = ctx.s.debts[0];
      goBankrupt(ctx, a.player, d.payees ? null : d.creditor);
      settle(ctx);
    },
  },

  /** D31: the debtor pays debts[0] with the notes they picked. */
  pay: {
    validate(s, a) {
      if (s.phase.k !== 'pay' || s.debts[0]?.debtor !== a.player) return err('WRONG_PHASE', 'Nothing for you to pay now.');
      if (a.notes === undefined) return err('CHOOSE_NOTES', 'Pick the notes to pay with.');
      return notesError(s, a.player, a.notes, s.debts[0].amount);
    },
    apply(ctx, a) {
      ctx.s.phase = { k: 'resolving' };
      payFirstDebt(ctx, a.notes);
      settle(ctx);
    },
  },

  /** D31: switch auto-pay on or off, any time; switching it on while asked to pay pays at once. */
  setAutoPay: {
    validate(_s, a) {
      return typeof a.on === 'boolean' ? null : err('BAD_ACTION', 'on must be true or false.');
    },
    apply(ctx, a) {
      const s = ctx.s;
      const p = player(s, a.player);
      if (a.on) p.autoPay = true;
      else delete p.autoPay;
      ctx.emit({ e: 'autoPay', player: a.player, on: a.on });
      if (a.on && s.phase.k === 'pay' && s.debts[0]?.debtor === a.player) {
        s.phase = { k: 'resolving' };
        settle(ctx);
      }
    },
  },

  endTurn: {
    validate(s, a) {
      const e = needCurrent(s, a.player, 'postRoll');
      if (e) return e;
      if (s.turn.extraRoll) return err('MUST_ROLL', 'You rolled doubles: roll again.');
      return null;
    },
    apply(ctx) {
      startNextTurn(ctx);
    },
  },
};

export { sendToJail };
