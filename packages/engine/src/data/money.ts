// Vietnamese bank notes (DECISIONS D28). Game money is counted in thousands of đồng: 200 = 200K.
// The smallest note is 10K, so every amount in the game is a multiple of 10 and can be paid in notes.

/** Note values, largest first. */
export const DENOMINATIONS = [200, 100, 50, 20, 10] as const;
export type Denomination = (typeof DENOMINATIONS)[number];

/** Smallest note: every price, rent, fee, bid and trade is a multiple of this. */
export const MONEY_UNIT = 10;

export type Bundle = Readonly<Record<Denomination, number>>;

/** The notes each player is dealt at the start; starting cash is their total. Keyed by that total.
 *  PO (D28): one note of each value, 380K. A longer game deals two of each. */
export const START_BUNDLES: Readonly<Record<number, Bundle>> = {
  380: { 200: 1, 100: 1, 50: 1, 20: 1, 10: 1 },
  760: { 200: 2, 100: 2, 50: 2, 20: 2, 10: 2 },
};

export const bundleTotal = (b: Bundle): number => DENOMINATIONS.reduce((sum, d) => sum + d * b[d], 0);

/** Allowed starting cash values, smallest first. */
export const START_CASH_OPTIONS: readonly number[] = Object.keys(START_BUNDLES)
  .map(Number)
  .sort((a, b) => a - b);

/** Round up to a whole 10K note. Every derived amount (rent x multipliers, mortgage, interest, refunds) uses this. */
export const roundMoney = (n: number): number => Math.ceil(n / MONEY_UNIT - 1e-9) * MONEY_UNIT + 0; // + 0 turns -0 into 0

export const isMoney = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n % MONEY_UNIT === 0;

/** Fewest notes making up `amount` (a multiple of 10K): largest first. */
export function notesFor(amount: number): Array<[Denomination, number]> {
  let left = amount;
  const out: Array<[Denomination, number]> = [];
  for (const d of DENOMINATIONS) {
    const n = Math.floor(left / d);
    if (n) out.push([d, n]);
    left -= n * d;
  }
  return out;
}

// ---------------------------------------------------------------- wallets (DECISIONS D31)

/** Notes a player holds, by value. Plain JSON (keys become "200", "100"... after a round trip). */
export type Wallet = Record<Denomination, number>;

export const emptyWallet = (): Wallet => ({ 200: 0, 100: 0, 50: 0, 20: 0, 10: 0 });

export const walletTotal = (w: Partial<Record<Denomination, number>>): number =>
  DENOMINATIONS.reduce((sum, d) => sum + d * (w[d] ?? 0), 0);

export const noteCount = (w: Partial<Record<Denomination, number>>): number =>
  DENOMINATIONS.reduce((sum, d) => sum + (w[d] ?? 0), 0);

/** Fewest notes making up `amount`, as a wallet. */
export function walletFor(amount: number): Wallet {
  const w = emptyWallet();
  for (const [d, n] of notesFor(amount)) w[d] = n;
  return w;
}

/** A well-formed set of notes from untrusted input: only note values as keys, whole counts >= 0. */
export function isWallet(x: unknown): x is Partial<Wallet> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return false;
  return Object.entries(x).every(
    ([k, v]) => (DENOMINATIONS as readonly number[]).includes(Number(k)) && typeof v === 'number' && Number.isInteger(v) && v >= 0,
  );
}

/** Copy with every note value present. */
export const toWallet = (x: Partial<Record<Denomination, number>>): Wallet => {
  const w = emptyWallet();
  for (const d of DENOMINATIONS) w[d] = x[d] ?? 0;
  return w;
};

export const hasNotes = (w: Wallet, sub: Partial<Wallet>): boolean => DENOMINATIONS.every((d) => (sub[d] ?? 0) <= w[d]);

export function addNotes(w: Wallet, x: Partial<Wallet>): void {
  for (const d of DENOMINATIONS) w[d] += x[d] ?? 0;
}

export function removeNotes(w: Wallet, x: Partial<Wallet>): void {
  for (const d of DENOMINATIONS) w[d] -= x[d] ?? 0;
}

/**
 * Notes from `w` reaching `amount`: exactly (`exact`), or else the smallest total >= amount. Ties go to the
 * fewest notes. null when the wallet cannot do it. Bounded knapsack over note counts (wallets are small).
 */
function pickNotes(w: Wallet, amount: number, exact: boolean): Wallet | null {
  const total = walletTotal(w);
  if (amount <= 0) return emptyWallet();
  if (total < amount) return null;
  // Bounds that cannot change the answer: a best pick never overpays by a whole largest note, and never uses
  // more notes of one value than reach the amount on their own (ceil(amount / value)).
  const T = Math.min(total, amount + DENOMINATIONS[0]) / MONEY_UNIT;
  const cap = (d: Denomination) => Math.min(w[d], Math.ceil(amount / d));
  const INF = Number.MAX_SAFE_INTEGER;
  // best[i][s]: fewest notes from the first i values making exactly s units; take[i][s]: notes of value i used.
  const best: number[][] = [new Array(T + 1).fill(INF)];
  const take: number[][] = [];
  best[0][0] = 0;
  DENOMINATIONS.forEach((d, i) => {
    const u = d / MONEY_UNIT;
    const prev = best[i];
    const cur = new Array(T + 1).fill(INF);
    const pick = new Array(T + 1).fill(0);
    for (let s = 0; s <= T; s++)
      for (let k = 0, top = cap(d); k <= top && k * u <= s; k++) {
        const b = prev[s - k * u];
        if (b !== INF && b + k < cur[s]) {
          cur[s] = b + k;
          pick[s] = k;
        }
      }
    best.push(cur);
    take.push(pick);
  });
  const last = best[DENOMINATIONS.length];
  const want = amount / MONEY_UNIT;
  let s = -1;
  if (exact) s = last[want] !== INF ? want : -1;
  else for (let x = want; x <= T && s < 0; x++) if (last[x] !== INF) s = x;
  if (s < 0) return null;
  const out = emptyWallet();
  for (let i = DENOMINATIONS.length - 1; i >= 0; i--) {
    const k = take[i][s];
    out[DENOMINATIONS[i]] = k;
    s -= k * (DENOMINATIONS[i] / MONEY_UNIT);
  }
  return out;
}

/** What auto-pay hands over for `amount`: the least overpayment, then the fewest notes. */
export const autoNotes = (w: Wallet, amount: number): Wallet | null => pickNotes(w, amount, false);

/** Notes from `w` making exactly `amount` (fewest notes), or null. */
export const exactNotes = (w: Wallet, amount: number): Wallet | null => pickNotes(w, amount, true);

/** Notes worth `amount` laid out as "200K×1 + 50K×2". */
export const notesText = (w: Partial<Wallet>): string =>
  DENOMINATIONS.filter((d) => (w[d] ?? 0) > 0)
    .map((d) => `${d}K×${w[d]}`)
    .join(' + ');
