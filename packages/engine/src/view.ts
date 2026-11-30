// What a client may see. Money and property are public (docs/RULES.md); hidden are the seed, the RNG
// state (they reveal future dice) and the deck order (counts only). The server only ever sends this.
import type { GameEvent, GameInit, GameState, PlayerId } from './types';

export interface PlayerView extends Omit<GameState, 'rng' | 'init' | 'decks' | 'todo'> {
  viewer: PlayerId | null;
  init: Omit<GameInit, 'seed'>;
  decks: { chance: number; chest: number };
}

export function getPlayerView(state: GameState, viewer: PlayerId | null): PlayerView {
  const { rng: _rng, init, decks, todo: _todo, ...rest } = state;
  const { seed: _seed, ...publicInit } = init;
  return JSON.parse(
    JSON.stringify({
      ...rest,
      viewer,
      init: publicInit,
      decks: { chance: decks.chance.length, chest: decks.chest.length },
    }),
  ) as PlayerView;
}

/** Every event is public in this game (cards drawn are shown face up to the table). */
export function getEventsView(events: GameEvent[], _viewer: PlayerId | null): GameEvent[] {
  return JSON.parse(JSON.stringify(events)) as GameEvent[];
}
