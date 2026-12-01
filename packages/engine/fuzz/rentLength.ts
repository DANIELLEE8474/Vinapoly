// Measures game length (rounds) for bot-only games at each rent multiplier. Usage: tsx fuzz/rentLength.ts [games=60]
import { RENT_MULTS, applyAction, chooseAction, createGame, getLegalActions, seedRng, randInt, waitingFor } from '../src';

const games = Number(process.argv[2] ?? 60);
for (const rentMult of RENT_MULTS) {
  for (const players of [4]) {
    const rounds: number[] = [];
    let unfinished = 0;
    let firstOut: number[] = [];
    for (let g = 0; g < games; g++) {
      const r = seedRng(`len-${g}`);
      let s = createGame({ seed: `len-${players}-${g}`, playerCount: players, options: { rentMult } });
      let firstBankrupt = 0;
      for (let step = 0; !s.winner && s.turn.round <= 100; step++) {
        const actor = s.trade ? s.trade.to : waitingFor(s)!;
        const legal = getLegalActions(s, actor);
        s = applyAction(s, chooseAction(s, actor, legal, 'normal', () => randInt(r, 1000) / 1000) ?? legal[0]).state;
        if (!firstBankrupt && s.players.some((p) => p.bankrupt)) firstBankrupt = s.turn.round;
      }
      if (s.winner) rounds.push(s.turn.round);
      else unfinished++;
      if (firstBankrupt) firstOut.push(firstBankrupt);
    }
    const med = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : NaN);
    console.log(
      `rent x${rentMult} ${players}p: median rounds to finish ${med(rounds)}, first bankrupt round ${med(firstOut)}, unfinished ${unfinished}/${games}`,
    );
  }
}
