// Plain-JSON game state, actions and events. Everything here must survive JSON.stringify/parse.
import type { DeckId } from './data/cards';
import type { Wallet } from './data/money';

export type PlayerId = string; // 'p1'..'p6'
export type RngState = [number, number, number, number];

/** House rules ("Luật nhà", docs/RULES.md). All off by default = the standard rules. */
export interface GameOptions {
  startCash: number;
  /** Taxes and fines go into a pot on Free Parking; landing there takes it. */
  freeParkingPot: boolean;
  /** Landing exactly on Go pays 400 instead of 200. */
  doubleOnGo: boolean;
  /** House rule: a declined tile (and a bankrupt player's land returned to the bank) is auctioned.
   *  Off = declining simply leaves the tile with the bank (PO decision, DECISIONS D2). */
  auction: boolean;
  /** Owners in jail collect no rent. */
  noRentInJail: boolean;
  /** Free Parking becomes "Lễ hội": pick one owned tile, its rent ×2 until the next festival. */
  festival: boolean;
  /** Shuffle the 6+6 "Bộ mở rộng Việt Nam" cards into the decks. */
  vnExpansion: boolean;
  /** Short game: after this many full rounds the richest player wins (net worth). null = off. */
  maxRounds: number | null;
  /** 'lastStanding': play until one player is left. 'firstBankrupt': the game stops at the first
   *  bankruptcy and the richest remaining player wins (DECISIONS D13). */
  endMode: EndMode;
  /** Every rent (land, stations, utilities) is multiplied by this (DECISIONS D24). One of RENT_MULTS. */
  rentMult: number;
  /** Kiểu chơi online VN (DECISIONS D30): stopping on your own street lets you build one level there
   *  (no colour group needed, no even building). Off = classic: build anywhere in a full colour group.
   *  Rooms saved before D30 lack the key and replay as classic. */
  buildOnVisit?: boolean;
  /** Players pay with notes they pick from their wallet (DECISIONS D31); a player can switch on auto-pay.
   *  Off (rooms saved before D31) = every payment is made automatically. */
  chooseNotes?: boolean;
  /** Streets are named after Vietnamese places known for a landmark (DECISIONS D37, default on since D46). Display only.
   *  Rooms saved before D37 lack the key and keep the street names. */
  landmarkNames?: boolean;
}

export type EndMode = 'lastStanding' | 'firstBankrupt';
export type EndReason = EndMode | 'maxRounds';

export const DEFAULT_OPTIONS: GameOptions = {
  startCash: 380,
  freeParkingPot: false,
  doubleOnGo: false,
  auction: false,
  noRentInJail: false,
  festival: false,
  vnExpansion: false,
  maxRounds: null,
  endMode: 'lastStanding',
  rentMult: 2,
  buildOnVisit: true,
  chooseNotes: true,
  landmarkNames: true,
};

/** Allowed values for `rentMult`. */
export const RENT_MULTS: readonly number[] = [1, 1.5, 2, 3];

export interface GameInit {
  seed: string;
  playerCount: number;
  options: GameOptions;
  firstPlayer: PlayerId;
  /** Tests / dev hot-seat only: `roll` may carry chosen dice. The server never sets this. */
  allowChosenDice?: boolean;
}

export interface PlayerState {
  id: PlayerId;
  cash: number;
  /** The notes making up `cash` (D31). Always sums to `cash`; states saved before D31 get it on first use. */
  notes: Wallet;
  /** Pay automatically instead of picking notes (D31). */
  autoPay?: boolean;
  pos: number;
  inJail: boolean;
  /** Failed doubles attempts in jail during this stay (0..2). */
  jailTurns: number;
  /** Held "Ra tù miễn phí" cards, by card id (each returns to its deck when used). */
  jailCards: string[];
  bankrupt: boolean;
  /** Turns still to skip ("Mất lượt"). */
  skipTurns: number;
}

export interface PropState {
  owner: PlayerId | null;
  /** 0-4 houses, 5 = hotel. */
  houses: number;
  mortgaged: boolean;
  /** Just received while mortgaged (fee paid): may be lifted at the bare mortgage value until the owner's own turn ends. */
  liftAtPar?: true;
}

export interface Debt {
  debtor: PlayerId;
  amount: number;
  /** Who gets the money: a player, or the bank (null). Bankruptcy hands assets to this creditor. */
  creditor: PlayerId | null;
  /** When the bank is the bankruptcy creditor but the money goes to several players (card "trả mỗi người"). */
  payees?: Array<{ player: PlayerId; amount: number }>;
  /** Bank money from taxes/fines goes into the Free Parking pot when that house rule is on. */
  toPot?: boolean;
  reason: string;
}

export interface TradeSide {
  cash: number;
  tiles: number[];
  jailCards: string[];
}

export interface TradeOffer {
  id: number;
  from: PlayerId;
  to: PlayerId;
  /** What `from` gives. */
  give: TradeSide;
  /** What `from` asks of `to`. */
  get: TradeSide;
}

export type Phase =
  /** Current player must roll (or, in jail: pay / use a card / try for doubles). */
  | { k: 'preRoll' }
  /** Engine is resolving tasks; never visible between actions except as a bug. */
  | { k: 'resolving' }
  | { k: 'buy'; tile: number }
  /** The current player landed on "Cơ hội" / "Khí vận" and must draw from that deck (GitHub #5). */
  | { k: 'draw'; deck: DeckId }
  /** Round-robin English auction: `active[turn]` bids or passes. With `seller`, a player in debt is selling
   *  their land: the winner pays the seller, and if nobody bids the bank makes an offer. */
  | {
      k: 'auction';
      tile: number;
      high: { player: PlayerId; amount: number } | null;
      active: PlayerId[];
      turn: number;
      seller?: PlayerId;
    }
  /** Nobody bid on land a player in debt put up for sale: the bank offers a fixed price; sell or keep. */
  | { k: 'bankOffer'; player: PlayerId; tile: number; amount: number }
  /** debts[0] cannot be paid in cash: the debtor sells, mortgages, trades or goes bankrupt. */
  | { k: 'debt' }
  /** debts[0] can be paid: its debtor picks the notes (D31). */
  | { k: 'pay' }
  | { k: 'pickTile'; player: PlayerId; reason: 'fever' | 'festival' }
  /** After moving: manage, roll again on doubles, or end the turn. */
  | { k: 'postRoll' }
  | { k: 'over' };

/** Work items the engine resolves in order between player decisions. */
export type Task =
  | { k: 'move'; by: number }
  /** Card movement. `rentMult` / `utilityRoll` apply to the rent owed where it lands. */
  | { k: 'moveTo'; tile: number; collectSalary: boolean; rentMult?: number; utilityRoll?: boolean }
  | { k: 'land'; rentMult?: number; utilityRoll?: boolean }
  | { k: 'goToJail'; reason: 'tile' | 'card' | 'doubles' }
  /** Pay the forced jail fine, then move by the dice that failed. */
  | { k: 'forcedFineThenMove'; by: number };

export interface TurnState {
  /** Turns started so far (1-based once the game runs). */
  n: number;
  round: number;
  current: PlayerId;
  doublesCount: number;
  /** Rolled doubles (not from jail): must roll again after resolving. */
  extraRoll: boolean;
  /** Has rolled at least once this turn. */
  rolled: boolean;
  lastDice: [number, number] | null;
  /** Trade offers the current player made this turn (bots offer at most one per turn). */
  offers: number;
  /** buildOnVisit: the own street just landed on, where one level may be built until the next roll / turn end. */
  visitBuild?: number;
}

export interface LogEntry {
  seq: number;
  action: Action;
}

export interface GameState {
  schemaVersion: 1;
  init: GameInit;
  rng: RngState;
  players: PlayerState[];
  props: Record<number, PropState>;
  bank: { houses: number; hotels: number };
  decks: Record<DeckId, string[]>;
  pot: number;
  festivalTile: number | null;
  fever: { tile: number; player: PlayerId } | null;
  phase: Phase;
  turn: TurnState;
  todo: Task[];
  debts: Debt[];
  auctionQueue: number[];
  trade: TradeOffer | null;
  nextTradeId: number;
  log: LogEntry[];
  winner?: PlayerId;
  /** Why the game ended. */
  endReason?: EndReason;
}

// ---------------------------------------------------------------- actions

type A<T extends string, X = object> = { t: T; player: PlayerId } & X;

export type Action =
  | A<'roll', { dice?: [number, number] }>
  | A<'payJailFine', { notes?: Partial<Wallet> }>
  | A<'useJailCard'>
  | A<'buy', { notes?: Partial<Wallet> }>
  | A<'decline'>
  | A<'drawCard'>
  | A<'bid', { amount: number }>
  | A<'pass'>
  | A<'sellLand', { tile: number }>
  | A<'acceptBankOffer'>
  | A<'declineBankOffer'>
  | A<'pickTile', { tile: number }>
  | A<'build', { tile: number; notes?: Partial<Wallet> }>
  | A<'sell', { tile: number }>
  | A<'mortgage', { tile: number }>
  | A<'unmortgage', { tile: number; notes?: Partial<Wallet> }>
  | A<'pay', { notes: Partial<Wallet> }>
  | A<'setAutoPay', { on: boolean }>
  | A<'offerTrade', { to: PlayerId; give: TradeSide; get: TradeSide }>
  | A<'acceptTrade'>
  | A<'rejectTrade'>
  | A<'cancelTrade'>
  | A<'declareBankruptcy'>
  | A<'endTurn'>;

export type ActionType = Action['t'];

// ---------------------------------------------------------------- events

export type GameEvent =
  | { e: 'turn'; player: PlayerId; n: number; round: number }
  | { e: 'skipped'; player: PlayerId }
  | { e: 'rolled'; player: PlayerId; dice: [number, number]; doubles: boolean; purpose?: 'utility' }
  | { e: 'moved'; player: PlayerId; from: number; to: number }
  | { e: 'salary'; player: PlayerId; amount: number }
  | { e: 'bought'; player: PlayerId; tile: number; price: number }
  | { e: 'declined'; player: PlayerId; tile: number }
  | { e: 'auctionStart'; tile: number; seller?: PlayerId }
  | { e: 'bid'; player: PlayerId; tile: number; amount: number }
  | { e: 'passed'; player: PlayerId; tile: number }
  | { e: 'auctionWon'; player: PlayerId; tile: number; amount: number; seller?: PlayerId }
  | { e: 'auctionNoSale'; tile: number }
  | { e: 'bankOffer'; player: PlayerId; tile: number; amount: number }
  | { e: 'soldToBank'; player: PlayerId; tile: number; amount: number }
  | { e: 'keptLand'; player: PlayerId; tile: number }
  | { e: 'paid'; from: PlayerId; to: PlayerId | null; amount: number; reason: string }
  /** D31: `from` handed over `given` for a payment of `given - change`; `to` (null = bank) gave `change` back. */
  | { e: 'change'; from: PlayerId; to: PlayerId | null; given: number; change: number }
  /** D31: the bank broke `player`'s notes into smaller ones so they could give change. */
  | { e: 'exchanged'; player: PlayerId }
  | { e: 'autoPay'; player: PlayerId; on: boolean }
  | { e: 'potTaken'; player: PlayerId; amount: number }
  | { e: 'card'; player: PlayerId; deck: DeckId; card: string }
  | { e: 'jailed'; player: PlayerId; reason: 'tile' | 'card' | 'doubles' }
  | { e: 'leftJail'; player: PlayerId; how: 'fine' | 'card' | 'doubles' | 'forcedFine' }
  | { e: 'stayedInJail'; player: PlayerId }
  | { e: 'built'; player: PlayerId; tile: number; houses: number }
  | { e: 'sold'; player: PlayerId; tile: number; houses: number; refund: number }
  | { e: 'mortgaged'; player: PlayerId; tile: number; amount: number }
  | { e: 'unmortgaged'; player: PlayerId; tile: number; amount: number }
  | { e: 'tradeOffered'; offer: TradeOffer }
  | { e: 'tradeAccepted'; id: number }
  | { e: 'tradeRejected'; id: number }
  | { e: 'tradeCancelled'; id: number; why: 'offerer' | 'stale' | 'turnEnded' }
  | { e: 'debt'; debtor: PlayerId; amount: number; creditor: PlayerId | null }
  | { e: 'bankrupt'; player: PlayerId; creditor: PlayerId | null }
  | { e: 'picked'; player: PlayerId; tile: number; reason: 'fever' | 'festival' }
  | { e: 'skipTurns'; player: PlayerId; turns: number }
  | { e: 'won'; player: PlayerId; reason: EndReason };

export type Validation = { ok: true } | { ok: false; code: string; message: string };
