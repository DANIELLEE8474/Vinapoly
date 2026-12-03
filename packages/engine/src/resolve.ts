// Turn resolution: the task loop, landing, cards, money, debts, bankruptcy and turn order.
//
// Flow: an action sets phase 'resolving' and queues tasks in state.todo, then calls settle().
// settle() runs until a player must decide (buy, draw, auction, pickTile, debt) or nothing is left; then
// the current player gets 'postRoll' (or, if they went bankrupt, the next turn starts).
import { BOARD, BOARD_SIZE, ECONOMY, JAIL, STATION_TILES, UTILITY_MULT, UTILITY_TILES, bankBuyPrice, houseRefund, interestOn, isOwnable } from './data/board';
import { addNotes, autoNotes, exactNotes, hasNotes, removeNotes, roundMoney, toWallet, walletFor, walletTotal, type Wallet } from './data/money';
import { CARD_BY_ID, type DeckId } from './data/cards';
import {
  alivePlayers,
  baseRent,
  buildingCount,
  isAlive,
  netWorth,
  nextAlive,
  ownedTiles,
  player,
  rentBoost,
  seatOrderFrom,
  type Ctx,
} from './helpers';
import { rollDie } from './rng';
import type { Debt, EndReason, GameState, PlayerId, PlayerState, Task } from './types';

// ---------------------------------------------------------------- money (wallets: DECISIONS D31)
//
// Every change to a player's cash goes through gain() / spend() so their notes always add up to it.

/** The player's notes, read-only: rebuilt as the fewest notes when missing or out of step with `cash`
 *  (states saved before D31, tests that set cash directly). */
export function walletOf(p: PlayerState): Wallet {
  return p.notes && walletTotal(p.notes) === p.cash ? toWallet(p.notes) : walletFor(p.cash);
}

/** The player's own wallet object, repaired first like walletOf(); for code that changes it. */
function wallet(p: PlayerState): Wallet {
  p.notes = walletOf(p);
  return p.notes;
}

/** Picks notes by hand (vs auto-pay): the room uses notes (D31) and the player has not switched auto-pay on. */
export const picksNotes = (s: GameState, id: PlayerId): boolean => !!s.init.options.chooseNotes && !player(s, id).autoPay;

/** The bank pays `amount` to a player, in the fewest notes. */
export function gain(s: GameState, id: PlayerId, amount: number): void {
  if (amount <= 0) return;
  const p = player(s, id);
  addNotes(wallet(p), walletFor(amount));
  p.cash += amount;
}

/** One step smaller for each note (the bank breaking a note so someone can give change). */
const BREAK: Record<number, Partial<Wallet>> = { 200: { 100: 2 }, 100: { 50: 2 }, 50: { 20: 2, 10: 1 }, 20: { 10: 2 } };

/** Break notes in `w` until it can make exactly `amount` (w holds at least that much). */
function breakFor(w: Wallet, amount: number): void {
  for (let guard = 0; guard < 100 && !exactNotes(w, amount); guard++) {
    // Best: one note bigger than the change, split into the change + the rest. Else split the smallest note.
    const big = ([10, 20, 50, 100, 200] as const).find((d) => d > amount && w[d] > 0);
    if (big) {
      w[big]--;
      addNotes(w, walletFor(amount));
      addNotes(w, walletFor(big - amount));
      return;
    }
    const small = ([20, 50, 100, 200] as const).find((d) => w[d] > 0);
    if (!small) return;
    w[small]--;
    addNotes(w, BREAK[small]);
  }
}

export interface Handed {
  given: number;
  change: number;
  exchanged: PlayerId | null;
}

/**
 * `from` pays `amount` to `to` (a player; null = the bank or pot) with `notes` (default: auto-pay's pick).
 * The receiver gives the change from their own notes; the bank breaks theirs first if needed (D31).
 */
export function spend(s: GameState, from: PlayerId, amount: number, to: PlayerId | null, notes?: Partial<Wallet>): Handed {
  if (amount <= 0) return { given: 0, change: 0, exchanged: null };
  const p = player(s, from);
  const w = wallet(p);
  const given = notes && hasNotes(w, notes) && walletTotal(notes) >= amount ? toWallet(notes) : autoNotes(w, amount);
  if (!given) throw new Error(`spend: ${from} cannot pay ${amount}`);
  const change = walletTotal(given) - amount;
  const r = to !== null && to !== from && isAlive(s, to) ? player(s, to) : null;
  let exchanged: PlayerId | null = null;
  if (r) {
    const rw = wallet(r);
    removeNotes(w, given);
    p.cash -= amount;
    addNotes(rw, given);
    r.cash += amount;
    if (change > 0) {
      if (!exactNotes(rw, change)) {
        breakFor(rw, change);
        exchanged = r.id;
      }
      const back = exactNotes(rw, change)!;
      removeNotes(rw, back);
      addNotes(w, back);
    }
  } else {
    removeNotes(w, given);
    p.cash -= amount;
    addNotes(w, walletFor(change));
  }
  return { given: walletTotal(given), change, exchanged };
}

/** Log lines for a payment that needed change. */
export function emitChange(ctx: Ctx, from: PlayerId, to: PlayerId | null, h: Handed): void {
  if (h.exchanged) ctx.emit({ e: 'exchanged', player: h.exchanged });
  if (h.change > 0) ctx.emit({ e: 'change', from, to, given: h.given, change: h.change });
}

function payDebtNow(ctx: Ctx, d: Debt, notes?: Partial<Wallet>): void {
  const s = ctx.s;
  if (d.payees) {
    // "Pay each player": the bank collects (and gives change), then pays each of them.
    const h = spend(s, d.debtor, d.amount, null, notes);
    for (const p of d.payees) {
      if (isAlive(s, p.player)) gain(s, p.player, p.amount);
      ctx.emit({ e: 'paid', from: d.debtor, to: p.player, amount: p.amount, reason: d.reason });
    }
    emitChange(ctx, d.debtor, null, h);
    return;
  }
  const to = d.creditor !== null && isAlive(s, d.creditor) ? d.creditor : null;
  const h = spend(s, d.debtor, d.amount, to, notes);
  if (to === null && d.toPot && s.init.options.freeParkingPot) s.pot += d.amount;
  ctx.emit({ e: 'paid', from: d.debtor, to: d.creditor, amount: d.amount, reason: d.reason });
  emitChange(ctx, d.debtor, to, h);
}

/**
 * Charge now if the cash is there (and nothing older is pending for that player), else queue a debt.
 * A player who picks notes (D31) gets the 'pay' step instead, unless `notes` are given ('auto': pay now).
 * `first`: queue ahead of older debts (an auction winner paying a seller who is waiting for that money).
 */
export function charge(ctx: Ctx, d: Debt, notes?: Partial<Wallet> | 'auto', first = false): void {
  if (d.amount <= 0) return;
  const s = ctx.s;
  const p = player(s, d.debtor);
  const pending = s.debts.some((x) => x.debtor === d.debtor);
  if (p.cash >= d.amount && !pending && (notes !== undefined || !picksNotes(s, d.debtor)))
    payDebtNow(ctx, d, notes === 'auto' ? undefined : notes);
  else {
    if (first) s.debts.unshift(d);
    else s.debts.push(d);
    if (p.cash < d.amount) ctx.emit({ e: 'debt', debtor: d.debtor, amount: d.amount, creditor: d.creditor });
  }
}

/** Pay debts[0] with the debtor's chosen notes (the 'pay' step). */
export function payFirstDebt(ctx: Ctx, notes?: Partial<Wallet>): void {
  const d = ctx.s.debts.shift();
  if (d) payDebtNow(ctx, d, notes);
}

export function receive(ctx: Ctx, id: PlayerId, amount: number, reason: string): void {
  gain(ctx.s, id, amount);
  ctx.emit({ e: 'paid', from: 'bank', to: id, amount, reason });
}

// ---------------------------------------------------------------- the loop

export function settle(ctx: Ctx): void {
  const s = ctx.s;
  for (let guard = 0; guard < 10_000; guard++) {
    if (s.winner) {
      s.phase = { k: 'over' };
      return;
    }
    // The picker traded away their last tile while choosing: nothing left to pick, skip it.
    if (s.phase.k === 'pickTile' && !ownedTiles(s, s.phase.player).length) s.phase = { k: 'resolving' };
    if (s.phase.k !== 'resolving' && s.phase.k !== 'debt' && s.phase.k !== 'pay') return;

    if (s.debts.length) {
      const d = s.debts[0];
      if (!isAlive(s, d.debtor)) {
        s.debts.shift();
        continue;
      }
      if (player(s, d.debtor).cash >= d.amount) {
        if (picksNotes(s, d.debtor)) {
          s.phase = { k: 'pay' };
          return;
        }
        s.debts.shift();
        payDebtNow(ctx, d);
        s.phase = { k: 'resolving' };
        continue;
      }
      s.phase = { k: 'debt' };
      return;
    }
    s.phase = { k: 'resolving' };

    if (s.auctionQueue.length) {
      startAuction(ctx, s.auctionQueue.shift()!);
      continue;
    }

    const task = s.todo.shift();
    if (task) {
      runTask(ctx, task);
      continue;
    }

    if (!isAlive(s, s.turn.current)) startNextTurn(ctx);
    else s.phase = { k: 'postRoll' };
    return;
  }
  throw new Error('settle: no progress');
}

function startAuction(ctx: Ctx, tile: number): void {
  const s = ctx.s;
  const active = seatOrderFrom(s, s.turn.current).filter((id) => player(s, id).cash >= 1);
  ctx.emit({ e: 'auctionStart', tile });
  if (!active.length) {
    ctx.emit({ e: 'auctionNoSale', tile });
    return;
  }
  s.phase = { k: 'auction', tile, high: null, active, turn: 0 };
}

/** A player in debt puts bare land up for auction; everyone else may bid, starting after the seller. */
export function startSale(ctx: Ctx, seller: PlayerId, tile: number): void {
  const s = ctx.s;
  const active = seatOrderFrom(s, nextAlive(s, seller)).filter((id) => id !== seller && player(s, id).cash >= 1);
  ctx.emit({ e: 'auctionStart', tile, seller });
  if (!active.length) {
    noSale(ctx, seller, tile);
    return;
  }
  s.phase = { k: 'auction', tile, high: null, active, turn: 0, seller };
}

/** Nobody bought the seller's land: the bank offers a fixed price, unless the land is mortgaged. */
function noSale(ctx: Ctx, seller: PlayerId, tile: number): void {
  const s = ctx.s;
  ctx.emit({ e: 'auctionNoSale', tile });
  if (s.props[tile].mortgaged) {
    s.phase = { k: 'resolving' };
    return;
  }
  const amount = bankBuyPrice(tile);
  ctx.emit({ e: 'bankOffer', player: seller, tile, amount });
  s.phase = { k: 'bankOffer', player: seller, tile, amount };
}

/** Called after every bid/pass: closes the auction when it is decided. */
export function checkAuctionEnd(ctx: Ctx): void {
  const s = ctx.s;
  const ph = s.phase;
  if (ph.k !== 'auction') return;
  if (ph.active.length === 0) {
    if (ph.seller) {
      noSale(ctx, ph.seller, ph.tile);
      settle(ctx);
      return;
    }
    ctx.emit({ e: 'auctionNoSale', tile: ph.tile });
  } else if (ph.high && ph.active.length === 1 && ph.active[0] === ph.high.player) {
    const { player: winner, amount } = ph.high;
    const ps = s.props[ph.tile];
    const { tile, seller } = ph;
    ps.owner = winner;
    s.phase = { k: 'resolving' };
    ctx.emit(seller ? { e: 'auctionWon', player: winner, tile, amount, seller } : { e: 'auctionWon', player: winner, tile, amount });
    // D31: the winner pays like any other payment; ahead of a seller's debt, since that waits for this money.
    charge(ctx, { debtor: winner, amount, creditor: seller ?? null, reason: 'auction' }, undefined, !!seller);
    if (seller && ps.mortgaged) {
      ps.liftAtPar = true;
      charge(ctx, { debtor: winner, amount: interestOn(tile), creditor: null, reason: 'interest' });
    }
  } else return;
  s.phase = { k: 'resolving' };
  settle(ctx);
}

// ---------------------------------------------------------------- tasks

function runTask(ctx: Ctx, task: Task): void {
  const s = ctx.s;
  const me = player(s, s.turn.current);
  switch (task.k) {
    case 'move': {
      const from = me.pos;
      const raw = from + task.by;
      const to = ((raw % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
      me.pos = to;
      ctx.emit({ e: 'moved', player: me.id, from, to });
      if (task.by > 0 && raw >= BOARD_SIZE) paySalary(ctx, to);
      s.todo.unshift({ k: 'land' });
      return;
    }
    case 'moveTo': {
      const from = me.pos;
      me.pos = task.tile;
      ctx.emit({ e: 'moved', player: me.id, from, to: task.tile });
      if (task.collectSalary && (task.tile < from || task.tile === 0)) paySalary(ctx, task.tile);
      s.todo.unshift({ k: 'land', rentMult: task.rentMult, utilityRoll: task.utilityRoll });
      return;
    }
    case 'land':
      land(ctx, task);
      return;
    case 'goToJail':
      sendToJail(ctx, me.id, task.reason);
      return;
    case 'forcedFineThenMove':
      charge(ctx, { debtor: me.id, amount: ECONOMY.jailFine, creditor: null, toPot: true, reason: 'jailFine' });
      s.todo.unshift({ k: 'move', by: task.by });
      return;
  }
}

function paySalary(ctx: Ctx, landedOn: number): void {
  const exact = landedOn === 0 && ctx.s.init.options.doubleOnGo;
  ctx.emit({ e: 'salary', player: ctx.s.turn.current, amount: exact ? 2 * ECONOMY.salary : ECONOMY.salary });
  gain(ctx.s, ctx.s.turn.current, exact ? 2 * ECONOMY.salary : ECONOMY.salary);
}

export function sendToJail(ctx: Ctx, id: PlayerId, reason: 'tile' | 'card' | 'doubles'): void {
  const s = ctx.s;
  const p = player(s, id);
  const from = p.pos;
  p.pos = JAIL;
  p.inJail = true;
  p.jailTurns = 0;
  if (s.turn.current === id) {
    s.turn.extraRoll = false;
    s.turn.doublesCount = 0;
    s.todo = [];
  }
  if (from !== JAIL) ctx.emit({ e: 'moved', player: id, from, to: JAIL });
  ctx.emit({ e: 'jailed', player: id, reason });
}

function land(ctx: Ctx, task: Extract<Task, { k: 'land' }>): void {
  const s = ctx.s;
  const me = player(s, s.turn.current);
  const tile = BOARD[me.pos];
  switch (tile.kind) {
    case 'corner':
      if (tile.corner === 'goToJail') s.todo.unshift({ k: 'goToJail', reason: 'tile' });
      else if (tile.corner === 'freeParking') landFreeParking(ctx);
      return;
    case 'tax':
      charge(ctx, { debtor: me.id, amount: tile.amount, creditor: null, toPot: true, reason: 'tax' });
      return;
    case 'chance':
    case 'chest':
      // The player draws by hand (GitHub #5); a deck whose every card is held as a jail card has nothing to draw.
      if (s.decks[tile.kind].length) s.phase = { k: 'draw', deck: tile.kind };
      return;
    default: {
      if (!isOwnable(tile)) return;
      const ps = s.props[me.pos];
      if (ps.owner === null) {
        s.phase = { k: 'buy', tile: me.pos };
        return;
      }
      if (ps.owner === me.id) {
        if (s.init.options.buildOnVisit && tile.kind === 'land') s.turn.visitBuild = me.pos;
        return;
      }
      if (ps.mortgaged) return;
      const owner = player(s, ps.owner);
      if (s.init.options.noRentInJail && owner.inJail) return;
      let dice = s.turn.lastDice ? s.turn.lastDice[0] + s.turn.lastDice[1] : 0;
      let utilMult: number | undefined;
      if (task.utilityRoll) {
        const d: [number, number] = [rollDie(s.rng), rollDie(s.rng)];
        ctx.emit({ e: 'rolled', player: me.id, dice: d, doubles: d[0] === d[1], purpose: 'utility' });
        dice = d[0] + d[1];
        utilMult = UTILITY_MULT[2]; // card: as if the owner had both companies
      }
      const rent = roundMoney(baseRent(s, me.pos, dice, utilMult) * (task.rentMult ?? 1) * rentBoost(s, me.pos));
      charge(ctx, { debtor: me.id, amount: rent, creditor: owner.id, reason: 'rent' });
    }
  }
}

function landFreeParking(ctx: Ctx): void {
  const s = ctx.s;
  const id = s.turn.current;
  if (s.init.options.festival) {
    if (ownedTiles(s, id).length) s.phase = { k: 'pickTile', player: id, reason: 'festival' };
    return;
  }
  if (s.init.options.freeParkingPot && s.pot > 0) {
    ctx.emit({ e: 'potTaken', player: id, amount: s.pot });
    gain(s, id, s.pot);
    s.pot = 0;
  }
}

/** First tile of `kinds` strictly ahead (dir 1) or behind (dir -1). */
function nearest(from: number, tiles: readonly number[], dir: 1 | -1): number {
  for (let k = 1; k <= BOARD_SIZE; k++) {
    const t = (((from + dir * k) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
    if (tiles.includes(t)) return t;
  }
  throw new Error('nearest: none');
}

export function drawCard(ctx: Ctx, deck: DeckId): void {
  const s = ctx.s;
  const me = player(s, s.turn.current);
  const id = s.decks[deck].shift();
  if (!id) return; // every card of the deck is held as a jail card
  const card = CARD_BY_ID[id];
  ctx.emit({ e: 'card', player: me.id, deck, card: id });
  if (card.effect.k === 'jailFree') me.jailCards.push(id);
  else s.decks[deck].push(id);
  const ef = card.effect;
  const others = alivePlayers(s).filter((p) => p.id !== me.id);
  switch (ef.k) {
    case 'moveTo':
      s.todo.unshift({ k: 'moveTo', tile: ef.tile, collectSalary: true });
      return;
    case 'nearest': {
      const tiles = ef.kind === 'station' ? STATION_TILES : UTILITY_TILES;
      const to = nearest(me.pos, tiles, 1);
      s.todo.unshift(
        ef.kind === 'station'
          ? { k: 'moveTo', tile: to, collectSalary: true, rentMult: 2 }
          : { k: 'moveTo', tile: to, collectSalary: true, utilityRoll: true },
      );
      return;
    }
    case 'nearestBack':
      s.todo.unshift({ k: 'moveTo', tile: nearest(me.pos, STATION_TILES, -1), collectSalary: false });
      return;
    case 'moveBy':
      s.todo.unshift({ k: 'move', by: ef.steps });
      return;
    case 'gain':
      receive(ctx, me.id, ef.amount, 'card');
      return;
    case 'pay':
      charge(ctx, { debtor: me.id, amount: ef.amount, creditor: null, toPot: true, reason: 'card' });
      return;
    case 'payEach':
      charge(ctx, {
        debtor: me.id,
        amount: ef.amount * others.length,
        creditor: null,
        payees: others.map((p) => ({ player: p.id, amount: ef.amount })),
        reason: 'card',
      });
      return;
    case 'collectEach':
      for (const p of others) charge(ctx, { debtor: p.id, amount: ef.amount, creditor: me.id, reason: 'card' });
      return;
    case 'repairs': {
      const { houses, hotels } = buildingCount(s, me.id);
      const amount = houses * ef.house + hotels * ef.hotel;
      charge(ctx, { debtor: me.id, amount, creditor: null, toPot: true, reason: 'repairs' });
      return;
    }
    case 'jailFree':
      return;
    case 'goToJail':
      s.todo.unshift({ k: 'goToJail', reason: 'card' });
      return;
    case 'skipTurn':
      me.skipTurns += ef.turns;
      ctx.emit({ e: 'skipTurns', player: me.id, turns: ef.turns });
      return;
    case 'landFever':
      if (ownedTiles(s, me.id).length) s.phase = { k: 'pickTile', player: me.id, reason: 'fever' };
      return;
  }
}

// ---------------------------------------------------------------- bankruptcy

/** Sell every building to the bank at half price (houses return to the bank). */
function liquidateBuildings(s: GameState, id: PlayerId): void {
  for (const t of ownedTiles(s, id)) {
    const tile = BOARD[t];
    const ps = s.props[t];
    if (tile.kind !== 'land' || ps.houses === 0) continue;
    gain(s, id, houseRefund(tile.houseCost) * ps.houses);
    if (ps.houses === 5) s.bank.hotels++;
    else s.bank.houses += ps.houses;
    ps.houses = 0;
  }
}

export function goBankrupt(ctx: Ctx, debtor: PlayerId, creditor: PlayerId | null): void {
  const s = ctx.s;
  const p = player(s, debtor);
  liquidateBuildings(s, debtor);
  const tiles = ownedTiles(s, debtor);
  const heir = creditor !== null && isAlive(s, creditor) ? creditor : null;
  if (heir) {
    const h = player(s, heir);
    addNotes(wallet(h), wallet(p)); // the heir takes the very notes
    h.cash += p.cash;
    h.jailCards.push(...p.jailCards);
    let fees = 0;
    for (const t of tiles) {
      const ps = s.props[t];
      ps.owner = heir;
      if (ps.mortgaged) {
        fees += interestOn(t);
        ps.liftAtPar = true;
      }
    }
    if (fees) charge(ctx, { debtor: heir, amount: fees, creditor: null, reason: 'interest' });
  } else {
    for (const card of p.jailCards) s.decks[CARD_BY_ID[card].deck].push(card);
    for (const t of tiles) {
      s.props[t] = { owner: null, houses: 0, mortgaged: false };
      if (s.init.options.auction) s.auctionQueue.push(t);
    }
  }
  p.cash = 0;
  p.notes = walletFor(0);
  p.jailCards = [];
  p.bankrupt = true;
  p.inJail = false;
  p.skipTurns = 0;
  ctx.emit({ e: 'bankrupt', player: debtor, creditor: heir });

  s.debts = s.debts.filter((d) => d.debtor !== debtor);
  if (s.trade && (s.trade.from === debtor || s.trade.to === debtor)) {
    ctx.emit({ e: 'tradeCancelled', id: s.trade.id, why: 'stale' });
    s.trade = null;
  }
  if (s.fever?.player === debtor) s.fever = null;
  if (s.turn.current === debtor) {
    s.todo = [];
    s.turn.extraRoll = false;
  }
  checkLastStanding(ctx);
}

export function checkLastStanding(ctx: Ctx): void {
  const s = ctx.s;
  if (s.winner) return;
  const alive = alivePlayers(s);
  if (alive.length === 1) declareWinner(ctx, alive[0].id, 'lastStanding');
  else if (s.init.options.endMode === 'firstBankrupt' && alive.length < s.players.length)
    declareWinner(ctx, richest(s), 'firstBankrupt');
}

/** Highest net worth among players still in; ties go to the earlier seat. */
function richest(s: GameState): PlayerId {
  return alivePlayers(s).sort((a, b) => netWorth(s, b.id) - netWorth(s, a.id))[0].id;
}

function declareWinner(ctx: Ctx, id: PlayerId, reason: EndReason): void {
  ctx.s.winner = id;
  ctx.s.endReason = reason;
  ctx.s.phase = { k: 'over' };
  ctx.s.todo = [];
  ctx.s.debts = [];
  ctx.s.auctionQueue = [];
  ctx.emit({ e: 'won', player: id, reason });
}

// ---------------------------------------------------------------- turn order

export function startNextTurn(ctx: Ctx): void {
  const s = ctx.s;
  const n = s.players.length;
  const firstIdx = s.players.findIndex((p) => p.id === s.init.firstPlayer);
  const rel = (id: PlayerId) => (s.players.findIndex((p) => p.id === id) - firstIdx + n) % n;
  let cur = s.turn.current;
  // Trades happen inside a turn (D9): an unanswered offer lapses when the turn ends.
  if (s.trade) {
    ctx.emit({ e: 'tradeCancelled', id: s.trade.id, why: 'turnEnded' });
    s.trade = null;
  }
  // "Lift at par" lasts until the end of the new owner's own turn.
  for (const ps of Object.values(s.props)) if (ps.owner === cur) delete ps.liftAtPar;
  for (let guard = 0; guard < 1000; guard++) {
    const next = nextAlive(s, cur);
    let round = s.turn.round;
    if (rel(next) <= rel(cur)) round++;
    const max = s.init.options.maxRounds;
    if (max !== null && round > max) {
      declareWinner(ctx, richest(s), 'maxRounds');
      return;
    }
    s.turn = { n: s.turn.n + 1, round, current: next, doublesCount: 0, extraRoll: false, rolled: false, lastDice: null, offers: 0 };
    if (s.fever?.player === next) s.fever = null;
    const p = player(s, next);
    if (p.skipTurns > 0) {
      p.skipTurns--;
      if (p.inJail) p.jailTurns = Math.min(p.jailTurns + 1, 2);
      ctx.emit({ e: 'skipped', player: next });
      cur = next;
      continue;
    }
    ctx.emit({ e: 'turn', player: next, n: s.turn.n, round });
    s.phase = { k: 'preRoll' };
    return;
  }
  throw new Error('startNextTurn: no progress');
}
