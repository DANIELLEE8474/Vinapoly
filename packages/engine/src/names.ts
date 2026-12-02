// Player names must be unique in a game, ignoring case (GitHub #1): "PlayerA" and "playera" clash.

/** Comparison key for a player or bot name: trimmed, Unicode-normalised, case-folded. */
export function nameKey(name: string): string {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
}

/** Does `name` clash with any of `taken`? */
export function nameTaken(name: string, taken: Iterable<string>): boolean {
  const k = nameKey(name);
  for (const t of taken) if (nameKey(t) === k) return true;
  return false;
}

/** `${base} 1`, `${base} 2`, ... : the first one not in `taken`. */
export function freeName(base: string, taken: Iterable<string>): string {
  const list = [...taken];
  for (let n = 1; ; n++) if (!nameTaken(`${base} ${n}`, list)) return `${base} ${n}`;
}
