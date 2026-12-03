// Random-game fuzzer: bots plus random legal actions and random trades, with invariant checks after
// every step and an exact replay at the end. Usage: tsx fuzz/randomGame.ts [games=200] [startSeed=0]
import {
  BOARD,
  CARDS,
  GROUP_TILES,
  OWNABLE_TILES,
  START_CASH_OPTIONS,
  applyAction,
  chooseAction,
  createGame,
  getLegalActions,
  replay,
  seedRng,
  randInt,
  waitingFor,
  walletTotal,
  type Action,
  type GameState,
  type GameOptions,
  type PlayerId,
} from '../src';

export function checkInvariants(s: GameState): void {
  const fail = (m: string) => {
    throw new Error(`invariant: ${m}`);
  };
  if (s.phase.k === 'resolving') fail('left in resolving');
  if (s.pot % 10 !== 0) fail(`pot ${s.pot} is not whole 10K notes`);
  for (const d of s.debts) if (d.amount % 10 !== 0) fail(`debt ${d.amount} is not whole 10K notes`);
  let houses = 0;
  let hotels = 0;
  for (const t of OWNABLE_TILES) {
    const ps = s.props[t];
    if (ps.houses < 0 || ps.houses > 5) fail(`houses ${ps.houses} on ${t}`);
    if (ps.houses === 5) hotels++;
    else houses += ps.houses;
    if (ps.owner === null && (ps.houses || ps.mortgaged)) fail(`bank tile ${t} has state`);
    if (ps.owner && s.players.find((p) => p.id === ps.owner)?.bankrupt) fail(`bankrupt owns ${t}`);
    const tile = BOARD[t];
    if (ps.houses && tile.kind !== 'land') fail(`building on ${t}`);
    // Classic rules only: with buildOnVisit (D30) a street is built on its own, whatever its group.
    if (ps.houses && tile.kind === 'land' && !s.init.options.buildOnVisit) {
      const g = GROUP_TILES[tile.group];
      if (!g.every((x) => s.props[x].owner === ps.owner)) fail(`building without group on ${t}`);
      if (g.some((x) => s.props[x].mortgaged)) fail(`building in mortgaged group ${t}`);
    }
    if (ps.mortgaged && ps.houses) fail(`mortgaged tile with houses ${t}`);
  }
  if (houses + s.bank.houses !== 32) fail(`houses ${houses} + bank ${s.bank.houses}`);
  if (hotels + s.bank.hotels !== 12) fail(`hotels ${hotels} + bank ${s.bank.hotels}`);
  if (s.bank.houses < 0 || s.bank.hotels < 0) fail('bank below zero');
  for (const p of s.players) {
    if (p.cash < 0) fail(`${p.id} cash ${p.cash}`);
    if (p.cash % 10 !== 0) fail(`${p.id} cash ${p.cash} is not whole 10K notes`);
    // D31: the notes always add up to the cash, never negative.
    if (walletTotal(p.notes) !== p.cash) fail(`${p.id} notes ${JSON.stringify(p.notes)} != cash ${p.cash}`);
    if (Object.values(p.notes).some((n) => n < 0)) fail(`${p.id} negative notes`);
    if (p.pos < 0 || p.pos > 39) fail(`${p.id} pos ${p.pos}`);
    if (p.bankrupt && (p.cash || p.jailCards.length)) fail(`${p.id} bankrupt with assets`);
  }
  const held = s.players.flatMap((p) => p.jailCards);
  const total = CARDS.filter((c) => !c.disabled && (s.init.options.vnExpansion || !c.expansion)).length;
  if (s.decks.chance.length + s.decks.chest.length + held.length !== total) fail('cards lost or duplicated');
  if (new Set([...s.decks.chance, ...s.decks.chest, ...held]).size !== total) fail('duplicate card');
  if (s.phase.k === 'debt') {
    const d = s.debts[0];
    if (!d) fail('debt phase without debt');
    const p = s.players.find((x) => x.id === d.debtor)!;
    if (p.bankrupt || p.cash >= d.amount) fail('debt phase but payable');
  }
  if (s.phase.k === 'auction' && !s.phase.active.length) fail('empty auction');
  if (s.phase.k === 'pay') {
    // D31: someone still in the game, able to pay, picks notes.
    const d = s.debts[0];
    const p = d && s.players.find((x) => x.id === d.debtor);
    if (!p || p.bankrupt || p.cash < d.amount || p.autoPay || !s.init.options.chooseNotes) fail('bad pay phase');
  }
  // A bankrupt current player's turn can still wait on others: debts, auctions, or someone paying (D31).
  if (!s.winner && s.players.find((p) => p.id === s.turn.current)?.bankrupt && !['debt', 'auction', 'pay'].includes(s.phase.k))
    fail('current player is bankrupt');
}

/** Whoever the game is waiting for. */
function actorOf(s: GameState): PlayerId {
  return waitingFor(s)!;
}

function randomTrade(s: GameState, rand: (n: number) => number): Action | null {
  const alive = s.players.filter((p) => !p.bankrupt);
  if (alive.length < 2) return null;
  const a = alive[rand(alive.length)];
  const others = alive.filter((p) => p.id !== a.id);
  const b = others[rand(others.length)];
  const tilesOf = (id: string) => OWNABLE_TILES.filter((t) => s.props[t].owner === id);
  const pick = (xs: number[]) => xs.filter(() => rand(3) === 0);
  return {
    t: 'offerTrade',
    player: a.id,
    to: b.id,
    give: { cash: 10 * rand(Math.floor(Math.min(a.cash, 300) / 10) + 1), tiles: pick(tilesOf(a.id)), jailCards: a.jailCards.slice(0, rand(2)) },
    get: { cash: 10 * rand(Math.floor(Math.min(b.cash, 300) / 10) + 1), tiles: pick(tilesOf(b.id)), jailCards: [] },
  };
}

export function playGame(seed: number, maxSteps = 6000): { state: GameState; steps: number } {
  const r = seedRng(`fuzz-${seed}`);
  const rand = (n: number) => randInt(r, n);
  const playerCount = 2 + rand(5);
  const options: Partial<GameOptions> = {
    vnExpansion: rand(2) === 0,
    doubleOnGo: rand(4) === 0,
    auction: rand(2) === 0,
    noRentInJail: rand(5) === 0,
    maxRounds: rand(3) === 0 ? null : 20 + rand(40),
    rentMult: [1, 1.5, 2, 3][rand(4)],
    endMode: rand(4) === 0 ? 'firstBankrupt' : 'lastStanding',
    startCash: START_CASH_OPTIONS[rand(START_CASH_OPTIONS.length)],
    buildOnVisit: rand(2) === 0,
    chooseNotes: rand(2) === 0,
  };
  if (rand(3) === 0) options.festival = true;
  else if (rand(2) === 0) options.freeParkingPot = true;
  let s = createGame({ seed: `game-${seed}`, playerCount, options });
  let steps = 0;
  for (; steps < maxSteps && !s.winner; steps++) {
    const actor = actorOf(s);
    const legal = getLegalActions(s, actor);
    if (!legal.length) throw new Error(`deadlock: ${actor} has no legal action in ${s.phase.k}`);
    let a: Action | null = null;
    const roll = rand(100);
    if (roll < 4) {
      a = randomTrade(s, rand);
    } else if (roll < 12) {
      // any player does any legal (optional) thing
      const p = s.players[rand(s.players.length)];
      const opts = p.bankrupt ? [] : getLegalActions(s, p.id);
      if (opts.length) a = opts[rand(opts.length)];
    } else if (roll < 20) {
      a = legal[rand(legal.length)];
    }
    if (a) {
      try {
        s = applyAction(s, a).state;
      } catch (e) {
        if (a.t !== 'offerTrade') throw e;
        continue; // random trades are often invalid: that is fine
      }
    } else {
      const trade = s.trade;
      if (trade) {
        const toLegal = getLegalActions(s, trade.to);
        // Half the time a random answer, otherwise the recipient answers as a bot would.
        const resp =
          rand(2) === 0
            ? toLegal.find((x) => x.t === (rand(2) ? 'acceptTrade' : 'rejectTrade'))
            : chooseAction(s, trade.to, toLegal, 'normal', () => rand(1000) / 1000);
        if (resp) {
          s = applyAction(s, resp).state;
          checkInvariants(s);
          continue;
        }
      }
      const choice = chooseAction(s, actor, legal, rand(2) ? 'normal' : 'easy', () => rand(1000) / 1000);
      s = applyAction(s, choice ?? legal[0]).state;
    }
    checkInvariants(s);
  }
  return { state: s, steps };
}

function main() {
  const games = Number(process.argv[2] ?? 200);
  const start = Number(process.argv[3] ?? 0);
  let finished = 0;
  let totalSteps = 0;
  const t0 = performance.now();
  for (let g = start; g < start + games; g++) {
    let res;
    try {
      res = playGame(g);
    } catch (e) {
      console.error(`game ${g} FAILED:`, e);
      process.exitCode = 1;
      return;
    }
    totalSteps += res.steps;
    if (res.state.winner) finished++;
    else {
      const s = res.state;
      const alive = s.players.filter((p) => !p.bankrupt).length;
      console.log(
        `game ${g} unfinished after ${res.steps} steps: round ${s.turn.round}, ${alive}/${s.players.length} alive, phase ${s.phase.k}, maxRounds ${s.init.options.maxRounds}`,
      );
    }
    const again = replay(res.state.init, res.state.log.map((l) => l.action));
    if (JSON.stringify(again) !== JSON.stringify(res.state)) {
      console.error(`game ${g}: replay mismatch`);
      process.exitCode = 1;
      return;
    }
  }
  const ms = Math.round(performance.now() - t0);
  console.log(`${games} games, ${finished} finished, ${totalSteps} steps, ${ms} ms - all invariants held`);
}

main();
