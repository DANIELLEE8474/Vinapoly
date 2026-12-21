// The players' characters (D60, PO 2026-12-20): zodiac animals standing as people, picked before the game. Cosmetic
// only: the rules never read them. The ids are shared here so the server can check a choice and the client can draw it.
export const CHARACTER_IDS = ['ty', 'suu', 'dan', 'meo', 'thin', 'ti', 'ngo'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** The ones with art in the client so far (`client/public/assets/characters/<id>.webp`): offered to pick and given to bots. */
export const CHARACTERS_READY: readonly CharacterId[] = ['ty', 'suu', 'dan', 'meo', 'thin', 'ti', 'ngo'];

export function isCharacter(x: unknown): x is CharacterId {
  return typeof x === 'string' && (CHARACTER_IDS as readonly string[]).includes(x);
}

/** A character for a seat that has none (a bot, a player who never picked): the first not taken from `pool`, by `pick`
 *  (0..1), else any of the pool. */
export function pickCharacter(pool: readonly CharacterId[], taken: Iterable<string>, pick: number): CharacterId {
  const used = new Set(taken);
  const free = pool.filter((c) => !used.has(c));
  const from = free.length ? free : pool;
  return from[Math.min(from.length - 1, Math.floor(pick * from.length))];
}
