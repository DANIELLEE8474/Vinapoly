import { ECONOMY, applyAction, createGame, type Action, type CreateGameOptions, type GameEvent, type GameState } from '../src';

export function game(opts: Partial<CreateGameOptions> = {}): GameState {
  // Tests use the printed rent table (rentMult 1) unless they ask otherwise.
  // Tests use the classic group-building rules unless they ask for buildOnVisit (D30), and pay
  // automatically unless they ask for chooseNotes (D31).
  // Tests start everyone on 1.500K (not the 380K default) so cash checks read as "1500 + change".
  return createGame({ seed: 'test', playerCount: 2, firstPlayer: 'p1', allowChosenDice: true, ...opts, options: { rentMult: 1, startCash: 1500, buildOnVisit: false, chooseNotes: false, ...opts.options } });
}

/** Copy of `s` changed by `f` (tests set up positions, owners, cash, decks directly). */
export function mod(s: GameState, f: (d: GameState) => void): GameState {
  const d = structuredClone(s);
  f(d);
  return d;
}

export interface Step {
  s: GameState;
  ev: GameEvent[];
}

export function act(s: GameState, a: Action): Step {
  const r = applyAction(s, a);
  return { s: r.state, ev: r.events };
}

export const roll = (s: GameState, player: string, a: number, b: number): Step =>
  act(s, { t: 'roll', player, dice: [a, b] });

export const cash = (s: GameState, id: string) => s.players.find((p) => p.id === id)!.cash;
export const pl = (s: GameState, id: string) => s.players.find((p) => p.id === id)!;

/** Give tiles to a player. */
export function own(s: GameState, id: string, tiles: number[], houses = 0): GameState {
  return mod(s, (d) => {
    for (const t of tiles) d.props[t] = { owner: id, houses, mortgaged: false };
  });
}

/** Put `id` three tiles before `tile` and roll 1+2 onto it (no doubles); a "Cơ hội" / "Khí vận" card is drawn too. */
export function landOn(s: GameState, id: string, tile: number): Step {
  let r = landOnly(s, id, tile);
  while (r.s.phase.k === 'draw') {
    const next = act(r.s, { t: 'drawCard', player: id });
    r = { s: next.s, ev: [...r.ev, ...next.ev] };
  }
  return r;
}

/** Like landOn, but stops at the 'draw' phase on a card tile. */
export function landOnly(s: GameState, id: string, tile: number): Step {
  const start = (tile - 3 + 40) % 40;
  const salary = start > tile ? ECONOMY.salary : 0;
  const prepared = mod(s, (d) => {
    const p = d.players.find((x) => x.id === id)!;
    p.pos = start;
    p.cash -= salary; // cancel the Go salary so cash checks stay simple
    d.turn.current = id;
    d.phase = { k: 'preRoll' };
  });
  return roll(prepared, id, 1, 2);
}

/** The current player has rolled and moved: management actions are allowed (D9). */
export const afterRoll = (s: GameState): GameState =>
  mod(s, (d) => {
    d.phase = { k: 'postRoll' };
    d.turn.rolled = true;
  });
