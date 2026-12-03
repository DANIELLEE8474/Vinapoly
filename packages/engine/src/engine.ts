// Public engine API. Pure: inputs are never mutated, randomness only from state.rng, no Date / Math.random / I/O.
import { ACTIONS, actionCost } from './actions';
import { BOARD, ECONOMY, OWNABLE_TILES, isOwnable } from './data/board';
import { deckCards } from './data/cards';
import { MONEY_UNIT, START_BUNDLES, autoNotes, toWallet, walletFor } from './data/money';
import type { Ctx } from './helpers';
import { player } from './helpers';
import { walletOf } from './resolve';
import { randInt, seedRng, shuffle } from './rng';
import { DEFAULT_OPTIONS, RENT_MULTS, type Action, type GameEvent, type GameInit, type GameOptions, type GameState, type PlayerId, type Validation } from './types';

/** Features the PO switched off for now (DECISIONS D11). */
export const FEATURES = { festival: false } as const;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

export interface CreateGameOptions {
  seed: string;
  playerCount: number;
  options?: Partial<GameOptions>;
  /** Default: one uniform pick from the game RNG (stands in for "highest roll starts"). */
  firstPlayer?: PlayerId;
  allowChosenDice?: boolean;
}

export class IllegalActionError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(`${code}: ${message}`);
    this.name = 'IllegalActionError';
  }
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export function createGame(opts: CreateGameOptions): GameState {
  const { seed, playerCount } = opts;
  if (!Number.isInteger(playerCount) || playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS)
    throw new Error(`playerCount must be ${MIN_PLAYERS}..${MAX_PLAYERS}`);
  const options: GameOptions = { ...DEFAULT_OPTIONS, ...opts.options };
  // D11: the festival house rule is switched off for now (the code stays for later).
  if (!FEATURES.festival) options.festival = false;
  if (!['lastStanding', 'firstBankrupt'].includes(options.endMode)) throw new Error('endMode must be lastStanding or firstBankrupt');
  if (options.festival && options.freeParkingPot)
    throw new Error('festival and freeParkingPot both use the Free Parking tile: pick one');
  if (!RENT_MULTS.includes(options.rentMult)) throw new Error(`rentMult must be one of ${RENT_MULTS.join(', ')}`);
  // D28: rooms and the UI offer only the note bundles (START_CASH_OPTIONS); the engine takes any whole 10K amount.
  if (!Number.isInteger(options.startCash) || options.startCash < MONEY_UNIT || options.startCash % MONEY_UNIT !== 0)
    throw new Error(`startCash must be a positive multiple of ${MONEY_UNIT}`);
  if (options.maxRounds !== null && (!Number.isInteger(options.maxRounds) || options.maxRounds < 1))
    throw new Error('maxRounds must be a positive integer or null');

  const ids: PlayerId[] = Array.from({ length: playerCount }, (_, i) => `p${i + 1}`);
  if (opts.firstPlayer !== undefined && !ids.includes(opts.firstPlayer)) throw new Error('bad firstPlayer');
  const rng = seedRng(seed);
  const decks = {
    chance: shuffle(rng, deckCards('chance', options.vnExpansion)),
    chest: shuffle(rng, deckCards('chest', options.vnExpansion)),
  };
  const pick = randInt(rng, playerCount); // always drawn so the RNG stream does not depend on firstPlayer
  const firstPlayer = opts.firstPlayer ?? ids[pick];
  const init: GameInit = { seed, playerCount, options, firstPlayer };
  if (opts.allowChosenDice) init.allowChosenDice = true;

  const state: GameState = {
    schemaVersion: 1,
    init,
    rng,
    players: ids.map((id) => ({
      id,
      cash: options.startCash,
      // D28/D31: the dealt bundle of notes (any other amount: the fewest notes).
      notes: START_BUNDLES[options.startCash] ? toWallet(START_BUNDLES[options.startCash]) : walletFor(options.startCash),
      pos: 0,
      inJail: false,
      jailTurns: 0,
      jailCards: [],
      bankrupt: false,
      skipTurns: 0,
    })),
    props: Object.fromEntries(OWNABLE_TILES.map((t) => [t, { owner: null, houses: 0, mortgaged: false }])),
    bank: { houses: ECONOMY.bankHouses, hotels: ECONOMY.bankHotels },
    decks,
    pot: 0,
    festivalTile: null,
    fever: null,
    phase: { k: 'preRoll' },
    turn: { n: 1, round: 1, current: firstPlayer, doublesCount: 0, extraRoll: false, rolled: false, lastDice: null, offers: 0 },
    todo: [],
    debts: [],
    auctionQueue: [],
    trade: null,
    nextTradeId: 1,
    log: [],
  };
  return state;
}

export function validateAction(state: GameState, action: Action): Validation {
  if (!action || typeof action !== 'object' || typeof action.t !== 'string' || typeof action.player !== 'string')
    return { ok: false, code: 'BAD_ACTION', message: 'An action needs a string t and player.' };
  if (state.winner || state.phase.k === 'over') return { ok: false, code: 'GAME_OVER', message: 'The game is over.' };
  const def = ACTIONS[action.t as keyof typeof ACTIONS] as
    | { validate(s: GameState, a: Action): { code: string; message: string } | null }
    | undefined;
  if (!def) return { ok: false, code: 'UNKNOWN_ACTION', message: `Unknown action ${action.t}.` };
  const p = state.players.find((x) => x.id === action.player);
  if (!p) return { ok: false, code: 'NO_PLAYER', message: `No player ${action.player}.` };
  if (p.bankrupt) return { ok: false, code: 'BANKRUPT', message: 'You are out of the game.' };
  const e = def.validate(state, action);
  return e ? { ok: false, ...e } : { ok: true };
}

export function applyAction(state: GameState, action: Action): { state: GameState; events: GameEvent[] } {
  const v = validateAction(state, action);
  if (!v.ok) throw new IllegalActionError(v.code, v.message);
  const draft = clone(state);
  const events: GameEvent[] = [];
  const ctx: Ctx = { s: draft, emit: (e) => events.push(e) };
  (ACTIONS[action.t] as { apply(c: Ctx, a: Action): void }).apply(ctx, clone(action));
  draft.log.push({ seq: draft.log.length, action: clone(action) });
  return { state: draft, events };
}

export function replay(init: GameInit, actions: Action[]): GameState {
  let s = createGame({
    seed: init.seed,
    playerCount: init.playerCount,
    options: init.options,
    firstPlayer: init.firstPlayer,
    allowChosenDice: init.allowChosenDice,
  });
  for (const a of actions) s = applyAction(s, a).state;
  return s;
}

/** Concrete legal actions for a player (trade offers excluded: the UI composes those). */
export function getLegalActions(state: GameState, id: PlayerId): Action[] {
  if (state.winner) return [];
  const out: Action[] = [];
  const me = state.players.find((p) => p.id === id);
  // D31: paying actions come with auto-pay's notes; a player who picks notes replaces them in the UI.
  const tryA = (a: Action) => {
    const cost = me ? actionCost(state, a) : null;
    if (cost !== null && me) {
      const notes = autoNotes(walletOf(me), cost);
      if (notes) a = { ...a, notes } as Action;
    }
    if (validateAction(state, a).ok) out.push(a);
  };
  for (const t of ['roll', 'payJailFine', 'useJailCard', 'buy', 'decline', 'pay', 'drawCard', 'pass', 'acceptBankOffer', 'declineBankOffer', 'acceptTrade', 'rejectTrade', 'cancelTrade', 'declareBankruptcy', 'endTurn'] as const)
    tryA({ t, player: id } as Action);
  const ph = state.phase;
  if (ph.k === 'auction' && ph.active[ph.turn] === id) {
    const base = ph.high?.amount ?? 0;
    const tile = BOARD[ph.tile];
    const price = isOwnable(tile) ? tile.price : 0;
    const cash = player(state, id).cash;
    // Bids are whole 10K notes (D28).
    const top = Math.floor(cash / MONEY_UNIT) * MONEY_UNIT;
    const amounts = new Set([base + 10, base + 20, base + 50, base + 100, price, top].filter((x) => x > base && x <= cash && x % MONEY_UNIT === 0));
    for (const amount of [...amounts].sort((a, b) => a - b)) out.push({ t: 'bid', player: id, amount });
  }
  for (const tile of OWNABLE_TILES) {
    if (state.props[tile].owner !== id) continue;
    for (const t of ['pickTile', 'build', 'sell', 'mortgage', 'unmortgage', 'sellLand'] as const) tryA({ t, player: id, tile });
  }
  return out;
}

/** The player the game is waiting on for its next step, or null when it is over. */
export function waitingFor(s: Pick<GameState, 'winner' | 'phase' | 'debts' | 'turn'>): PlayerId | null {
  if (s.winner) return null;
  const ph = s.phase;
  if (ph.k === 'auction') return ph.active[ph.turn] ?? null;
  if (ph.k === 'debt' || ph.k === 'pay') return s.debts[0]?.debtor ?? null;
  if (ph.k === 'pickTile' || ph.k === 'bankOffer') return ph.player;
  return s.turn.current;
}
