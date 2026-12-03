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
