import { describe, expect, it } from 'vitest';
import {
  BOARD,
  CARDS,
  applyAction,
  chooseAction,
  createGame,
  getLegalActions,
  getPlayerView,
  replay,
  BOARD as TILES,
  CARD_BY_ID,
  DENOMINATIONS,
  START_BUNDLES,
  STATION_RENT,
  bundleTotal,
  houseRefund,
  interestOn,
  mortgageValue,
  notesFor,
  roundMoney,
  OWNABLE_TILES,
  artKey,
  autoNotes,
  slugify,
  cardText,
  LANDMARKS,
  tileLabel,
  toWallet,
  walletTotal,
  validateAction,
  waitingFor,
  type Action,
  type GameState,
} from '../src';
import { act, afterRoll, cash, game, landOn, landOnly, mod, own, pl, roll } from './helpers';

const reject = (s: GameState, a: Parameters<typeof applyAction>[1], code: string) => {
  const v = validateAction(s, a);
  expect(v.ok).toBe(false);
  if (!v.ok) expect(v.code).toBe(code);
};

describe('money: whole 10K notes (D28)', () => {
  it('each starting bundle of notes adds up to its starting cash', () => {
    expect(DENOMINATIONS).toEqual([200, 100, 50, 20, 10]);
    for (const [total, bundle] of Object.entries(START_BUNDLES)) {
      expect(bundleTotal(bundle)).toBe(Number(total));
      expect(createGame({ seed: 'm', playerCount: 2, options: { startCash: Number(total) } }).players[0].cash).toBe(Number(total));
    }
    expect(() => createGame({ seed: 'm', playerCount: 2, options: { startCash: 1505 } })).toThrow(/startCash/);
    expect(notesFor(1580)).toEqual([[200, 7], [100, 1], [50, 1], [20, 1], [10, 1]]);
  });

  it('every printed and derived amount is a multiple of 10', () => {
    const amounts: number[] = [...STATION_RENT];
    for (const t of TILES) {
      if ('price' in t) amounts.push(t.price);
      if (t.kind === 'land') amounts.push(...t.rent, t.houseCost, houseRefund(t.houseCost));
      if (t.kind === 'tax') amounts.push(t.amount);
    }
    for (const tile of OWNABLE_TILES) amounts.push(mortgageValue(tile), interestOn(tile));
    for (const c of Object.values(CARD_BY_ID))
      for (const v of Object.values(c.effect)) if (typeof v === 'number' && c.effect.k !== 'moveTo' && c.effect.k !== 'moveBy' && c.effect.k !== 'skipTurn') amounts.push(v);
    expect(amounts.filter((x) => x % 10 !== 0)).toEqual([]);
  });

  it('trades move whole notes only', () => {
    const offer = (cash: number): Action => ({ t: 'offerTrade', player: 'p1', to: 'p2', give: { cash, tiles: [], jailCards: [] }, get: { cash: 0, tiles: [3], jailCards: [] } });
    const s = own(afterRoll(game()), 'p2', [3]);
    reject(s, offer(15), 'BAD_TRADE');
    expect(validateAction(s, offer(20)).ok).toBe(true);
  });
});

describe('setup', () => {
  it('starts everyone on Go with 380K (one note of each value) and full decks', () => {
    const s = createGame({ seed: 'a', playerCount: 4 });
    expect(s.players.map((p) => [p.cash, p.pos])).toEqual(Array(4).fill([380, 0]));
    expect(s.decks.chance).toHaveLength(16);
    expect(s.decks.chest).toHaveLength(16);
    expect(s.bank).toEqual({ houses: 32, hotels: 12 });
    expect(Object.keys(s.props)).toHaveLength(28);
    expect(BOARD).toHaveLength(40);
  });

  it('vnExpansion makes 22-card decks; options are validated', () => {
    const s = createGame({ seed: 'a', playerCount: 2, options: { vnExpansion: true, startCash: 2000 } });
    expect(s.decks.chance).toHaveLength(21); // D11: land fever is switched off
    expect(s.decks.chance).not.toContain('chance-vn3');
    expect(s.decks.chest).toHaveLength(22);
    expect(cash(s, 'p1')).toBe(2000);
    expect(() => createGame({ seed: 'a', playerCount: 2, options: { endMode: 'nope' as never } })).toThrow();
    expect(() => createGame({ seed: 'a', playerCount: 7 })).toThrow();
    expect(CARDS.filter((c) => !c.expansion)).toHaveLength(32);
  });

  it('is deterministic per seed and replays exactly', () => {
    let s = createGame({ seed: 'replay', playerCount: 3 });
    for (let i = 0; i < 60; i++) {
      const cur = s.phase.k === 'auction' ? s.phase.active[s.phase.turn] : s.phase.k === 'debt' ? s.debts[0].debtor : s.turn.current;
      const legal = getLegalActions(s, cur);
      const a = legal.find((x) => x.t === 'roll' || x.t === 'buy' || x.t === 'endTurn' || x.t === 'pass') ?? legal[0];
      s = applyAction(s, a).state;
    }
    const again = replay(s.init, s.log.map((l) => l.action));
    expect(again).toEqual(s);
  });

  it('never mutates the input state', () => {
    const s = game();
    const snap = JSON.stringify(s);
    roll(s, 'p1', 3, 4);
    expect(JSON.stringify(s)).toBe(snap);
  });

  it('the view hides seed, rng and deck order', () => {
    const v = getPlayerView(game(), 'p1');
    expect(JSON.stringify(v)).not.toContain('"seed"');
    expect('rng' in v).toBe(false);
    expect(v.decks).toEqual({ chance: 16, chest: 16 });
  });

  it('rejects chosen dice unless enabled', () => {
    const s = createGame({ seed: 'a', playerCount: 2, firstPlayer: 'p1' });
    reject(s, { t: 'roll', player: 'p1', dice: [1, 2] }, 'NO_CHOSEN_DICE');
    reject(s, { t: 'roll', player: 'p2' }, 'NOT_YOUR_TURN');
  });
});

describe('moving, buying, rent', () => {
  it('moves, offers the tile, buys it', () => {
    let { s } = roll(game(), 'p1', 1, 2); // -> 3 Kim Mã
    expect(pl(s, 'p1').pos).toBe(3);
    expect(s.phase).toEqual({ k: 'buy', tile: 3 });
    reject(s, { t: 'endTurn', player: 'p1' }, 'WRONG_PHASE');
    s = act(s, { t: 'buy', player: 'p1' }).s;
    expect(s.props[3].owner).toBe('p1');
    expect(cash(s, 'p1')).toBe(1480); // Kim Mã costs 20
    expect(s.phase.k).toBe('postRoll');
    s = act(s, { t: 'endTurn', player: 'p1' }).s;
    expect(s.turn.current).toBe('p2');
  });

  it('passing Go pays 50; landing exactly pays 100 with doubleOnGo', () => {
    const base = mod(game(), (d) => (d.players[0].pos = 36));
    expect(cash(roll(base, 'p1', 2, 3).s, 'p1')).toBe(1550); // 36+5 = 1
    expect(cash(roll(base, 'p1', 1, 3).s, 'p1')).toBe(1550); // exactly Go
    const dbl = mod(game({ options: { doubleOnGo: true } }), (d) => (d.players[0].pos = 36));
    expect(cash(roll(dbl, 'p1', 1, 3).s, 'p1')).toBe(1600);
    expect(cash(roll(dbl, 'p1', 2, 3).s, 'p1')).toBe(1550);
  });

  it('rent: plain, full group doubled, houses, mortgaged = none', () => {
    const gain = (s: GameState, tile: number) => {
      const r = landOn(s, 'p1', tile);
      return cash(r.s, 'p2') - cash(s, 'p2');
    };
    expect(gain(own(game(), 'p2', [1]), 1)).toBe(10);
    expect(gain(own(game(), 'p2', [1, 3]), 1)).toBe(20);
    expect(gain(own(game(), 'p2', [1, 3], 3), 3)).toBe(60);
    expect(gain(own(game(), 'p2', [1, 3], 5), 1)).toBe(90);
    const mortgaged = mod(own(game(), 'p2', [1, 3]), (d) => (d.props[3].mortgaged = true));
    expect(gain(mortgaged, 3)).toBe(0);
    expect(gain(mortgaged, 1)).toBe(10); // a mortgage in the group cancels the doubling
  });

  it('rentMult scales every rent, rounded up (D24)', () => {
    const gain = (m: number, tiles: number[], tile: number, houses = 0) => {
      const s = own(game({ options: { rentMult: m } }), 'p2', tiles, houses);
      return cash(landOn(s, 'p1', tile).s, 'p2') - cash(s, 'p2');
    };
    expect(gain(2, [1], 1)).toBe(20);
    expect(gain(1.5, [3], 3)).toBe(20); // 10 x 1.5 = 15, rounded up to a 10K note (D28)
    expect(gain(1.5, [1, 3], 1, 1)).toBe(30); // 20 x 1.5
    expect(gain(1.5, [11, 13, 14], 11, 4)).toBe(320); // 210 x 1.5 = 315, rounded up
    expect(gain(1.5, [12], 12)).toBe(10); // utility: 2 x 3 x 1.5 = 9, rounded up
    expect(gain(3, [1, 3], 3, 3)).toBe(180); // 60 x 3
    expect(gain(2, [5], 5)).toBe(20); // station 10 x 2
    expect(gain(2, [12], 12)).toBe(20); // utility: 2 x 3 x 2 = 12, rounded up
    expect(() => game({ options: { rentMult: 1.2 } })).toThrow(/rentMult/);
  });

  it('owners in jail still collect, unless noRentInJail', () => {
    const jailed = (s: GameState) => mod(own(s, 'p2', [6]), (d) => Object.assign(d.players[1], { inJail: true, pos: 10 }));
    expect(cash(landOn(jailed(game()), 'p1', 6).s, 'p2')).toBe(1510);
    expect(cash(landOn(jailed(game({ options: { noRentInJail: true } })), 'p1', 6).s, 'p2')).toBe(1500);
  });

  it('stations: 10/20/40/70; utilities 2x / 4x the dice, rounded up to 10K', () => {
    const st = (n: number) => cash(landOn(own(game(), 'p2', [5, 15, 25, 35].slice(0, n)), 'p1', 5).s, 'p2') - 1500;
    expect([1, 2, 3, 4].map(st)).toEqual([10, 20, 40, 70]);
    const ut1 = own(game(), 'p2', [12]);
    expect(cash(landOn(ut1, 'p1', 12).s, 'p2') - 1500).toBe(10); // landOn rolls 1+2: 2 x 3 = 6, rounded up
    const ut2 = own(game(), 'p2', [12, 28]);
    expect(cash(landOn(ut2, 'p1', 12).s, 'p2') - 1500).toBe(20); // 4 x 3 = 12, rounded up
  });

  it('taxes go to the bank, or to the Free Parking pot', () => {
    expect(cash(landOn(game(), 'p1', 4).s, 'p1')).toBe(1450);
    let s = landOn(game({ options: { freeParkingPot: true } }), 'p1', 38).s;
    expect(s.pot).toBe(20);
    s = act(s, { t: 'endTurn', player: 'p1' }).s;
    s = landOn(s, 'p2', 20).s;
    expect(s.pot).toBe(0);
    expect(cash(s, 'p2')).toBe(1520);
  });
});

describe('auctions', () => {
  it('by default declining just leaves the tile with the bank', () => {
    const s = act(roll(game(), 'p1', 1, 2).s, { t: 'decline', player: 'p1' }).s;
    expect(s.props[3].owner).toBeNull();
    expect(s.phase.k).toBe('postRoll');
    expect(s.auctionQueue).toEqual([]);
  });

  it('auction house rule: declining starts a round-robin auction everyone can join', () => {
    let s = game({ playerCount: 3, options: { auction: true } });
    s = roll(s, 'p1', 1, 2).s;
    s = act(s, { t: 'decline', player: 'p1' }).s;
    expect(s.phase).toMatchObject({ k: 'auction', tile: 3, active: ['p1', 'p2', 'p3'], turn: 0 });
    s = act(s, { t: 'bid', player: 'p1', amount: 10 }).s;
    reject(s, { t: 'bid', player: 'p2', amount: 10 }, 'BID_TOO_LOW');
    reject(s, { t: 'bid', player: 'p2', amount: 9990 }, 'NO_CASH');
    reject(s, { t: 'bid', player: 'p2', amount: 35 }, 'BAD_BID'); // whole 10K notes only (D28)
    s = act(s, { t: 'bid', player: 'p2', amount: 30 }).s;
    s = act(s, { t: 'pass', player: 'p3' }).s;
    s = act(s, { t: 'pass', player: 'p1' }).s;
    expect(s.props[3].owner).toBe('p2');
    expect(cash(s, 'p2')).toBe(1470);
    expect(s.phase.k).toBe('postRoll');
    expect(s.turn.current).toBe('p1');
  });

  it('auction house rule: nobody bids, the bank keeps it', () => {
    let s = act(roll(game({ options: { auction: true } }), 'p1', 1, 2).s, { t: 'decline', player: 'p1' }).s;
    s = act(s, { t: 'pass', player: 'p1' }).s;
    s = act(s, { t: 'pass', player: 'p2' }).s;
    expect(s.props[3].owner).toBeNull();
    expect(s.phase.k).toBe('postRoll');
  });
});

describe('doubles and jail', () => {
  it('doubles: roll again; three doubles: jail without moving', () => {
    let s = roll(game(), 'p1', 2, 2).s; // 4 tax
    expect(s.phase.k).toBe('postRoll');
    reject(s, { t: 'endTurn', player: 'p1' }, 'MUST_ROLL');
    s = roll(s, 'p1', 3, 3).s; // 10 visiting
    expect(pl(s, 'p1').inJail).toBe(false);
    s = roll(s, 'p1', 5, 5).s;
    expect(pl(s, 'p1')).toMatchObject({ pos: 10, inJail: true });
    expect(s.turn.extraRoll).toBe(false);
    s = act(s, { t: 'endTurn', player: 'p1' }).s;
    expect(s.turn.current).toBe('p2');
  });

  it('Go To Jail tile; no salary; landing on 10 by dice is just visiting', () => {
    const s = mod(game(), (d) => (d.players[0].pos = 27));
    const r = roll(s, 'p1', 1, 2).s;
    expect(pl(r, 'p1')).toMatchObject({ pos: 10, inJail: true });
    expect(cash(r, 'p1')).toBe(1500);
  });

  const jailed = () => mod(game(), (d) => Object.assign(d.players[0], { pos: 10, inJail: true }));

  it('pay 10 then roll normally (doubles give another roll)', () => {
    let s = act(jailed(), { t: 'payJailFine', player: 'p1' }).s;
    expect(cash(s, 'p1')).toBe(1490);
    expect(s.phase.k).toBe('preRoll');
    s = roll(s, 'p1', 4, 4).s; // 18
    expect(s.turn.extraRoll).toBe(true);
  });

  it('jail card goes back under its deck', () => {
    let s = mod(jailed(), (d) => {
      d.players[0].jailCards = ['chance-9'];
      d.decks.chance = d.decks.chance.filter((c) => c !== 'chance-9');
    });
    s = act(s, { t: 'useJailCard', player: 'p1' }).s;
    expect(pl(s, 'p1').inJail).toBe(false);
    expect(s.decks.chance.at(-1)).toBe('chance-9');
  });

  it('doubles get you out but no extra roll; third miss forces the fine and moves', () => {
    const out = roll(jailed(), 'p1', 3, 3).s;
    expect(pl(out, 'p1')).toMatchObject({ inJail: false, pos: 16 });
    expect(out.turn.extraRoll).toBe(false);

    let s = jailed();
    for (let i = 1; i <= 2; i++) {
      s = roll(s, 'p1', 1, 2).s;
      expect(pl(s, 'p1')).toMatchObject({ inJail: true, pos: 10, jailTurns: i });
      s = act(s, { t: 'endTurn', player: 'p1' }).s;
      s = mod(s, (d) => {
        d.turn.current = 'p1';
        d.phase = { k: 'preRoll' };
      });
    }
    s = roll(s, 'p1', 1, 2).s;
    expect(pl(s, 'p1')).toMatchObject({ inJail: false, pos: 13 });
    expect(cash(s, 'p1')).toBe(1490);
    expect(s.phase).toEqual({ k: 'buy', tile: 13 });
  });

  it('a skipped turn in jail counts as a jail turn', () => {
    let s = mod(game(), (d) => Object.assign(d.players[1], { pos: 10, inJail: true, skipTurns: 1 }));
    s = act(roll(s, 'p1', 1, 2).s, { t: 'buy', player: 'p1' }).s;
    const r = act(s, { t: 'endTurn', player: 'p1' });
    expect(r.ev.map((e) => e.e)).toContain('skipped');
    expect(r.s.turn.current).toBe('p1');
    expect(pl(r.s, 'p2')).toMatchObject({ skipTurns: 0, jailTurns: 1 });
  });
});

describe('building', () => {
  const browns = () => own(afterRoll(game()), 'p1', [1, 3]);

  it('needs the whole group, builds evenly, hotel after 4 houses', () => {
    reject(own(afterRoll(game()), 'p1', [1]), { t: 'build', player: 'p1', tile: 1 }, 'NO_MONOPOLY');
    let s = act(browns(), { t: 'build', player: 'p1', tile: 1 }).s;
    reject(s, { t: 'build', player: 'p1', tile: 1 }, 'UNEVEN');
    s = act(s, { t: 'build', player: 'p1', tile: 3 }).s;
    for (let i = 0; i < 3; i++) for (const tile of [1, 3]) s = act(s, { t: 'build', player: 'p1', tile }).s;
    expect([s.props[1].houses, s.props[3].houses]).toEqual([4, 4]);
    expect(s.bank.houses).toBe(24);
    s = act(s, { t: 'build', player: 'p1', tile: 1 }).s;
    expect(s.props[1].houses).toBe(5);
    expect(s.bank).toEqual({ houses: 28, hotels: 11 });
    expect(cash(s, 'p1')).toBe(1500 - 9 * 10);
  });

  it('only on your own turn, never with a mortgage in the group, not when the bank is out', () => {
    reject(own(afterRoll(game()), 'p2', [1, 3]), { t: 'build', player: 'p2', tile: 1 }, 'NOT_YOUR_TURN');
    reject(mod(browns(), (d) => (d.props[3].mortgaged = true)), { t: 'build', player: 'p1', tile: 1 }, 'MORTGAGED');
    reject(mod(browns(), (d) => (d.bank.houses = 0)), { t: 'build', player: 'p1', tile: 1 }, 'NO_HOUSES');
  });

  it('sells evenly at half price; a hotel breaks back into 4 houses', () => {
    let s = own(afterRoll(game()), 'p1', [1, 3], 2);
    reject(mod(s, (d) => (d.props[3].houses = 1)), { t: 'sell', player: 'p1', tile: 3 }, 'UNEVEN');
    s = act(s, { t: 'sell', player: 'p1', tile: 1 }).s;
    expect(cash(s, 'p1')).toBe(1510); // half of 10 = 5, rounded up to a 10K note (D28)
    const h = mod(own(afterRoll(game()), 'p1', [1, 3], 5), (d) => (d.bank = { houses: 32, hotels: 10 }));
    const r = act(h, { t: 'sell', player: 'p1', tile: 1 }).s;
    expect(r.props[1].houses).toBe(4);
    expect(r.bank).toEqual({ houses: 28, hotels: 11 });
    const short = mod(h, (d) => (d.bank.houses = 2));
    const r2 = act(short, { t: 'sell', player: 'p1', tile: 1 }).s;
    expect(r2.props[1].houses).toBe(2);
    expect(cash(r2, 'p1')).toBe(1500 + 10 * 3);
  });
});

describe('build on visit (D30)', () => {
  const visit = () => game({ options: { buildOnVisit: true } });
  const build = (tile: number): Action => ({ t: 'build', player: 'p1', tile });
  const cost = (tile: number) => (BOARD[tile] as { houseCost: number }).houseCost;

  it('is the default for new games', () => {
    expect(createGame({ seed: 'x', playerCount: 2 }).init.options.buildOnVisit).toBe(true);
  });

  it('stopping on your own street builds one level there, without the colour group', () => {
    let s = landOn(own(visit(), 'p1', [6]), 'p1', 6).s;
    expect(s.phase.k).toBe('postRoll');
    expect(getLegalActions(s, 'p1').some((a) => a.t === 'build' && a.tile === 6)).toBe(true);
    s = act(s, build(6)).s;
    expect(s.props[6].houses).toBe(1);
    expect(cash(s, 'p1')).toBe(1500 - cost(6));
    reject(s, build(6), 'NOT_VISITED'); // one level per stop
  });

  it('only on the street you stopped on, never right after buying it', () => {
    reject(afterRoll(own(visit(), 'p1', [6])), build(6), 'NOT_VISITED');
    const s = landOn(own(visit(), 'p1', [1, 6]), 'p1', 6).s;
    reject(s, build(1), 'NOT_VISITED');
    const bought = act(landOn(visit(), 'p1', 6).s, { t: 'buy', player: 'p1' }).s;
    reject(bought, build(6), 'NOT_VISITED');
  });

  it('the permission ends with the next roll and with the turn', () => {
    const s = landOn(own(visit(), 'p1', [6]), 'p1', 6).s;
    expect(act(s, { t: 'endTurn', player: 'p1' }).s.turn.visitBuild).toBeUndefined();
    const again = mod(s, (d) => {
      d.turn.extraRoll = true;
      d.turn.doublesCount = 1;
    });
    const rolled = roll(again, 'p1', 1, 2).s;
    expect(rolled.turn.visitBuild).toBeUndefined();
  });

  it('the fifth stop turns 4 houses into a hotel', () => {
    let s = landOn(own(visit(), 'p1', [6], 4), 'p1', 6).s;
    s = act(s, build(6)).s;
    expect(s.props[6].houses).toBe(5);
    expect(s.bank).toEqual({ houses: 36, hotels: 11 });
    reject(landOn(s, 'p1', 6).s, build(6), 'MAXED');
  });

  it('no even rule: sell any house, mortgage a bare street next to built ones', () => {
    const s = mod(afterRoll(own(visit(), 'p1', [6, 8, 9])), (d) => (d.props[6].houses = 2));
    expect(validateAction(s, { t: 'sell', player: 'p1', tile: 6 }).ok).toBe(true);
    expect(validateAction(s, { t: 'mortgage', player: 'p1', tile: 8 }).ok).toBe(true);
    reject(s, { t: 'mortgage', player: 'p1', tile: 6 }, 'HAS_BUILDINGS');
  });

  it('a mortgaged street cannot be built on', () => {
    const s = landOn(mod(own(visit(), 'p1', [6]), (d) => (d.props[6].mortgaged = true)), 'p1', 6).s;
    reject(s, build(6), 'MORTGAGED');
  });
});

describe('paying with notes (D31)', () => {
  // 380K start: one note of each value. Tile 1 costs 20K, tile 6 costs 30K and rents for 10K bare.
  const notesGame = () => game({ options: { chooseNotes: true, startCash: 380 } });
  const notes = (s: GameState, id: string) => toWallet(pl(s, id).notes);
  const consistent = (s: GameState) => {
    for (const p of s.players) expect(walletTotal(p.notes)).toBe(p.cash);
  };

  it('starts every player with the dealt bundle, and auto-pay off', () => {
    const s = createGame({ seed: 'x', playerCount: 2 });
    expect(s.init.options.chooseNotes).toBe(true);
    expect(toWallet(s.players[0].notes)).toEqual({ 200: 1, 100: 1, 50: 1, 20: 1, 10: 1 });
    expect(s.players[0].autoPay).toBeUndefined();
  });

  it('auto-pay picks the least overpayment, then the fewest notes', () => {
    const w = { 200: 1, 100: 1, 50: 1, 20: 1, 10: 1 };
    expect(autoNotes(w, 30)).toEqual({ 200: 0, 100: 0, 50: 0, 20: 1, 10: 1 });
    expect(autoNotes(w, 40)).toEqual({ 200: 0, 100: 0, 50: 1, 20: 0, 10: 0 }); // 50 (10 over) beats nothing exact
    expect(autoNotes({ 200: 1, 100: 0, 50: 0, 20: 0, 10: 0 }, 10)).toEqual({ 200: 1, 100: 0, 50: 0, 20: 0, 10: 0 });
    expect(autoNotes({ 200: 0, 100: 0, 50: 0, 20: 0, 10: 2 }, 30)).toBeNull();
  });

  it('buying needs notes that cover the price; the bank gives change in the fewest notes', () => {
    const s = landOn(notesGame(), 'p1', 1).s;
    reject(s, { t: 'buy', player: 'p1' }, 'CHOOSE_NOTES');
    reject(s, { t: 'buy', player: 'p1', notes: { 10: 1 } }, 'NOT_ENOUGH_NOTES');
    reject(s, { t: 'buy', player: 'p1', notes: { 50: 2 } }, 'NOT_YOUR_NOTES');
    reject(s, { t: 'buy', player: 'p1', notes: { 7: 1 } as never }, 'BAD_NOTES');
    const r = act(s, { t: 'buy', player: 'p1', notes: { 50: 1 } });
    expect(cash(r.s, 'p1')).toBe(360);
    expect(notes(r.s, 'p1')).toEqual({ 200: 1, 100: 1, 50: 0, 20: 2, 10: 2 }); // 50 in, 30 change = 20 + 10
    expect(r.ev).toContainEqual({ e: 'change', from: 'p1', to: null, given: 50, change: 30 });
    consistent(r.s);
  });

  it('rent waits for the payer to pick notes; the owner gives the change', () => {
    const s = landOn(own(notesGame(), 'p2', [6]), 'p1', 6).s;
    expect(s.phase.k).toBe('pay');
    expect(waitingFor(s)).toBe('p1');
    expect(getLegalActions(s, 'p1').map((a) => a.t)).toEqual(['pay']);
    reject(s, { t: 'endTurn', player: 'p1' }, 'WRONG_PHASE');
    const r = act(s, { t: 'pay', player: 'p1', notes: { 20: 1 } });
    expect(r.s.phase.k).toBe('postRoll');
    expect([cash(r.s, 'p1'), cash(r.s, 'p2')]).toEqual([370, 390]);
    expect(notes(r.s, 'p2')).toEqual({ 200: 1, 100: 1, 50: 1, 20: 2, 10: 0 }); // got the 20, gave back its 10
    expect(notes(r.s, 'p1')).toEqual({ 200: 1, 100: 1, 50: 1, 20: 0, 10: 2 });
    consistent(r.s);
  });

  it('when the owner lacks the right notes, the bank breaks theirs first', () => {
    const noSmall = mod(notesGame(), (d) => {
      d.players[1].notes = { 200: 1, 100: 1, 50: 1, 20: 0, 10: 0 };
      d.players[1].cash = 350;
    });
    const s = landOn(own(noSmall, 'p2', [6]), 'p1', 6).s;
    const r = act(s, { t: 'pay', player: 'p1', notes: { 50: 1 } }); // 10 rent, 40 change: p2 has no 20s or 10s
    expect(r.ev).toContainEqual({ e: 'exchanged', player: 'p2' });
    expect(r.ev).toContainEqual({ e: 'change', from: 'p1', to: 'p2', given: 50, change: 40 });
    expect([cash(r.s, 'p1'), cash(r.s, 'p2')]).toEqual([370, 360]);
    consistent(r.s);
  });

  it('auto-pay: switching it on pays at once, and later payments skip the pay step', () => {
    const s = landOn(own(notesGame(), 'p2', [6]), 'p1', 6).s;
    const r = act(s, { t: 'setAutoPay', player: 'p1', on: true }).s;
    expect(r.phase.k).toBe('postRoll');
    expect(cash(r, 'p1')).toBe(370);
    expect(pl(r, 'p1').autoPay).toBe(true);
    const later = landOn(r, 'p1', 6).s;
    expect(later.phase.k).toBe('postRoll');
    expect(cash(later, 'p1')).toBe(360);
    // No notes needed on auto-pay.
    const buying = landOn(r, 'p1', 1).s;
    expect(validateAction(buying, { t: 'buy', player: 'p1' }).ok).toBe(true);
    expect(act(r, { t: 'setAutoPay', player: 'p1', on: false }).s.players[0].autoPay).toBeUndefined();
  });

  it('bots pay with the notes the legal action carries', () => {
    const s = landOn(own(notesGame(), 'p2', [6]), 'p1', 6).s;
    const a = chooseAction(getPlayerView(s, 'p1'), 'p1', getLegalActions(s, 'p1'));
    expect(a?.t).toBe('pay');
    expect(validateAction(s, a!).ok).toBe(true);
  });
});

describe('landmark names (D37)', () => {
  const lands = OWNABLE_TILES.filter((t) => BOARD[t].kind === 'land');

  it('is on by default (D46)', () => {
    expect(createGame({ seed: 'x', playerCount: 2 }).init.options.landmarkNames).toBe(true);
    expect(createGame({ seed: 'x', playerCount: 2, options: { landmarkNames: false } }).init.options.landmarkNames).toBe(false);
  });

  it('names every street, and only streets, with unique places and picture slugs', () => {
    expect(Object.keys(LANDMARKS).map(Number).sort((a, b) => a - b)).toEqual(lands);
    const places = Object.values(LANDMARKS).map((l) => l.place);
    const imgs = Object.values(LANDMARKS).map((l) => l.img);
    expect(new Set(places).size).toBe(lands.length);
    expect(new Set(imgs).size).toBe(lands.length);
    for (const img of imgs) expect(img).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(tileLabel(39, true)).toBe('Hà Nội');
    expect(tileLabel(39, false)).toBe(BOARD[39].name);
    expect(tileLabel(5, true)).toBe(BOARD[5].name); // stations keep their names
  });

  it('picture keys (D38): accent-free file names, one per street in each set', () => {
    expect(slugify('Bến xe Mỹ Đình')).toBe('ben-xe-my-dinh');
    expect(slugify('Nhà tù / Thăm tù')).toBe('nha-tu-tham-tu');
    expect(artKey(39, false)).toBe('tiles/dong-khoi');
    expect(artKey(39, true)).toBe('landmarks/ha-noi');
    expect(artKey(5, true)).toBe('tiles/ben-xe-my-dinh'); // non-streets share the street-set picture
    for (const set of [false, true]) {
      const keys = lands.map((t) => artKey(t, set));
      expect(new Set(keys).size).toBe(lands.length);
      for (const k of keys) expect(k).toMatch(/^(tiles|landmarks)\/[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('cards that send you to a street name the place instead', () => {
    const goers = CARDS.filter((c) => c.effect.k === 'moveTo' && LANDMARKS[c.effect.tile]);
    expect(goers.length).toBeGreaterThan(0);
    for (const c of goers) {
      if (c.effect.k !== 'moveTo') continue;
      const text = cardText(c.id, true);
      expect(text).toContain(LANDMARKS[c.effect.tile].place);
      expect(text).not.toContain(BOARD[c.effect.tile].name);
      expect(cardText(c.id, false)).toBe(c.text);
    }
  });
});

describe('mortgages', () => {
  it('pays half, costs half + 10% to lift, blocked by buildings in the group', () => {
    let s = own(afterRoll(game()), 'p1', [39, 37]);
    s = act(s, { t: 'mortgage', player: 'p1', tile: 39 }).s;
    expect(cash(s, 'p1')).toBe(1550); // Đồng Khởi 100 / 2
    s = act(s, { t: 'unmortgage', player: 'p1', tile: 39 }).s;
    expect(cash(s, 'p1')).toBe(1490); // 50 + 10% (5, rounded up to 10)
    reject(own(afterRoll(game()), 'p1', [1, 3], 1), { t: 'mortgage', player: 'p1', tile: 1 }, 'HAS_BUILDINGS');
  });
});

describe('cards', () => {
  const draw = (deck: 'chance' | 'chest', card: string, tile: number, setup?: (d: GameState) => void) =>
    landOn(
      mod(game({ playerCount: 3, options: { vnExpansion: true } }), (d) => {
        d.decks[deck] = [card, ...d.decks[deck].filter((c) => c !== card)];
        setup?.(d);
      }),
      'p1',
      tile,
    );

  it('landing on a card tile waits for the player to draw (GitHub #5)', () => {
    const s0 = mod(game(), (d) => (d.decks.chest = ['chest-2', ...d.decks.chest.filter((c) => c !== 'chest-2')]));
    const r = landOnly(s0, 'p1', 2);
    expect(r.s.phase).toEqual({ k: 'draw', deck: 'chest' });
    expect(r.ev.some((e) => e.e === 'card')).toBe(false);
    expect(waitingFor(r.s)).toBe('p1');
    expect(getLegalActions(r.s, 'p1').map((a) => a.t)).toContain('drawCard');
    reject(r.s, { t: 'drawCard', player: 'p2' }, 'NOT_YOUR_TURN');
    reject(r.s, { t: 'endTurn', player: 'p1' }, 'WRONG_PHASE');
    const d = act(r.s, { t: 'drawCard', player: 'p1' });
    expect(d.ev).toContainEqual({ e: 'card', player: 'p1', deck: 'chest', card: 'chest-2' });
    expect(cash(d.s, 'p1')).toBe(1550);
    expect(d.s.phase.k).toBe('postRoll');
    reject(d.s, { t: 'drawCard', player: 'p1' }, 'WRONG_PHASE');
    // The bot draws too.
    expect(chooseAction(r.s, 'p1', getLegalActions(r.s, 'p1'))).toEqual({ t: 'drawCard', player: 'p1' });
  });

  it('advance to a tile, collecting Go when passing', () => {
    const r = draw('chance', 'chance-3', 22, (d) => (d.decks.chance = ['chance-11', ...d.decks.chance])).s; // jail first
    expect(pl(r, 'p1')).toMatchObject({ pos: 10, inJail: true });
    const r2 = draw('chance', 'chance-4', 22).s; // 22 -> 11 passes Go
    expect(pl(r2, 'p1').pos).toBe(11);
    expect(cash(r2, 'p1')).toBe(1550);
    expect(r2.decks.chance.at(-1)).toBe('chance-4');
  });

  it('nearest station: double rent when owned; buy offer when not', () => {
    const owned = draw('chance', 'chance-5', 7, (d) => (d.props[15] = { owner: 'p2', houses: 0, mortgaged: false })).s;
    expect(pl(owned, 'p1').pos).toBe(15);
    expect(cash(owned, 'p2')).toBe(1520); // 10 x 2
    const free = draw('chance', 'chance-6', 36).s;
    expect(pl(free, 'p1').pos).toBe(5);
    expect(cash(free, 'p1')).toBe(1550);
    expect(free.phase).toEqual({ k: 'buy', tile: 5 });
  });

  it('nearest utility: 4 x a fresh roll, rounded up', () => {
    const r = draw('chance', 'chance-7', 22, (d) => (d.props[28] = { owner: 'p2', houses: 0, mortgaged: false }));
    const util = r.ev.find((e) => e.e === 'rolled' && e.purpose === 'utility');
    expect(util).toBeDefined();
    if (util?.e !== 'rolled') return;
    expect(cash(r.s, 'p2') - 1500).toBe(roundMoney(4 * (util.dice[0] + util.dice[1])));
  });

  it('back 3 tiles can land on another card or tax', () => {
    const r = draw('chance', 'chance-10', 7).s;
    expect(pl(r, 'p1').pos).toBe(4);
    expect(cash(r, 'p1')).toBe(1450);
  });

  it('pay each / collect each, repairs, jail-free card is kept', () => {
    const pe = draw('chance', 'chance-15', 7).s;
    expect([cash(pe, 'p1'), cash(pe, 'p2'), cash(pe, 'p3')]).toEqual([1480, 1510, 1510]);
    const ce = draw('chest', 'chest-9', 2).s;
    expect([cash(ce, 'p1'), cash(ce, 'p2'), cash(ce, 'p3')]).toEqual([1520, 1490, 1490]);
    const rep = draw('chance', 'chance-12', 7, (d) => {
      d.props[1] = { owner: 'p1', houses: 3, mortgaged: false };
      d.props[3] = { owner: 'p1', houses: 5, mortgaged: false };
    }).s;
    expect(cash(rep, 'p1')).toBe(1500 - 3 * 10 - 30);
    const jf = draw('chest', 'chest-5', 2).s;
    expect(pl(jf, 'p1').jailCards).toEqual(['chest-5']);
    expect(jf.decks.chest).not.toContain('chest-5');
  });

  it('skip a turn; land fever doubles rent until your next turn', () => {
    let s = draw('chance', 'chance-vn1', 7).s;
    expect(pl(s, 'p1').skipTurns).toBe(1);
    s = draw('chance', 'chance-vn3', 7, (d) => (d.props[39] = { owner: 'p1', houses: 0, mortgaged: false })).s;
    expect(s.phase).toEqual({ k: 'pickTile', player: 'p1', reason: 'fever' });
    s = act(s, { t: 'pickTile', player: 'p1', tile: 39 }).s;
    expect(s.fever).toEqual({ tile: 39, player: 'p1' });
    s = act(s, { t: 'endTurn', player: 'p1' }).s;
    const r = landOn(s, 'p2', 39).s;
    expect(cash(r, 'p1') - cash(s, 'p1')).toBe(80); // 40 x 2
  });

  it('nearest station behind: no salary', () => {
    const r = draw('chance', 'chance-vn2', 7).s;
    expect(pl(r, 'p1').pos).toBe(5);
    expect(cash(r, 'p1')).toBe(1500);
  });
});

describe('debt and bankruptcy', () => {
  it('raising cash by mortgaging pays the debt automatically', () => {
    let s = mod(own(game(), 'p2', [39], 5), (d) => {
      d.players[0].cash = 100;
      d.props[37] = { owner: 'p1', houses: 0, mortgaged: false };
      d.props[1] = { owner: 'p1', houses: 0, mortgaged: false };
    });
    // p2 owns 39 with a hotel only if it has the group; give 37 to p1 so rent stays 40 (no group).
    s = mod(s, (d) => (d.props[39].houses = 0));
    s = landOn(s, 'p1', 39).s;
    expect(cash(s, 'p2')).toBe(1540);
    s = mod(s, (d) => (d.players[0].cash = 0));
    s = landOn(mod(s, (d) => (d.turn.current = 'p1')), 'p1', 39).s;
    expect(s.phase.k).toBe('debt');
    expect(s.debts[0]).toMatchObject({ debtor: 'p1', amount: 40, creditor: 'p2' });
    reject(s, { t: 'endTurn', player: 'p1' }, 'WRONG_PHASE');
    s = act(s, { t: 'mortgage', player: 'p1', tile: 37 }).s;
    expect(s.debts).toHaveLength(0);
    expect(cash(s, 'p1')).toBe(0 + 50 - 40); // Nguyễn Huệ 90 / 2 = 45, rounded up to 50
    expect(s.phase.k).toBe('postRoll');
  });

  it('bankrupt to a player: the creditor takes everything and pays 10% on mortgaged tiles', () => {
    let s = mod(own(game({ playerCount: 3 }), 'p2', [39]), (d) => {
      d.players[0].cash = 0;
      d.props[37] = { owner: 'p1', houses: 0, mortgaged: true };
      d.players[0].jailCards = ['chance-9'];
    });
    s = landOn(s, 'p1', 39).s;
    s = act(s, { t: 'declareBankruptcy', player: 'p1' }).s;
    expect(pl(s, 'p1').bankrupt).toBe(true);
    expect(s.props[37]).toMatchObject({ owner: 'p2', mortgaged: true, liftAtPar: true });
    expect(cash(s, 'p2')).toBe(1500 - 10); // 10% of 50 = 5, rounded up to 10
    expect(pl(s, 'p2').jailCards).toEqual(['chance-9']);
    expect(s.turn.current).toBe('p2');
    expect(s.phase.k).toBe('preRoll');
  });

  it('bankrupt to the bank: land returns to the bank (auctioned with the house rule); last standing wins', () => {
    let s = mod(game(), (d) => {
      d.players[0].cash = 40;
      d.props[1] = { owner: 'p1', houses: 0, mortgaged: true };
    });
    s = landOn(s, 'p1', 4).s; // income tax 50
    expect(s.phase.k).toBe('debt');
    s = act(s, { t: 'declareBankruptcy', player: 'p1' }).s;
    expect(s.winner).toBe('p2');
    expect(s.endReason).toBe('lastStanding');
    expect(s.phase.k).toBe('over');
    reject(s, { t: 'roll', player: 'p2' }, 'GAME_OVER');

    const broke = (options = {}) =>
      act(
        landOn(
          mod(game({ playerCount: 3, options }), (d) => {
            d.players[0].cash = 40;
            d.props[1] = { owner: 'p1', houses: 0, mortgaged: true };
          }),
          'p1',
          4,
        ).s,
        { t: 'declareBankruptcy', player: 'p1' },
      ).s;
    const plain = broke();
    expect(plain.props[1]).toEqual({ owner: null, houses: 0, mortgaged: false });
    expect(plain.phase.k).toBe('preRoll');
    const t = broke({ auction: true });
    expect(t.phase).toMatchObject({ k: 'auction', tile: 1, active: ['p2', 'p3'] });
    expect(t.props[1]).toEqual({ owner: null, houses: 0, mortgaged: false });
  });
});

describe('selling land while in debt', () => {
  // p1 has no cash, owns Đồng Khởi (100) and Đê La Thành (20), and owes p2 30 rent on Nguyễn Huệ.
  const inDebt = (setup?: (d: GameState) => void) => {
    const s0 = mod(game({ playerCount: 3 }), (d) => {
      d.players[0].cash = 0;
      d.props[39] = { owner: 'p1', houses: 0, mortgaged: false };
      d.props[1] = { owner: 'p1', houses: 0, mortgaged: false };
      d.props[37] = { owner: 'p2', houses: 0, mortgaged: false };
      setup?.(d);
    });
    const s = landOn(s0, 'p1', 37).s;
    expect(s.phase.k).toBe('debt');
    return s;
  };

  it('other players bid; the winner pays the seller and the debt is settled', () => {
    let s = act(inDebt(), { t: 'sellLand', player: 'p1', tile: 39 }).s;
    expect(s.phase).toMatchObject({ k: 'auction', tile: 39, active: ['p2', 'p3'], seller: 'p1' });
    reject(s, { t: 'bid', player: 'p1', amount: 5 }, 'NOT_YOUR_BID');
    s = act(s, { t: 'bid', player: 'p2', amount: 80 }).s;
    s = act(s, { t: 'pass', player: 'p3' }).s;
    expect(s.props[39].owner).toBe('p2');
    expect(cash(s, 'p1')).toBe(80 - 30);
    expect(cash(s, 'p2')).toBe(1500 - 80 + 30);
    expect(s.debts).toEqual([]);
    expect(s.phase.k).toBe('postRoll');
  });

  it('nobody bids: the bank offers half the printed price; sell or keep', () => {
    let s = act(inDebt(), { t: 'sellLand', player: 'p1', tile: 39 }).s;
    s = act(act(s, { t: 'pass', player: 'p2' }).s, { t: 'pass', player: 'p3' }).s;
    expect(s.phase).toEqual({ k: 'bankOffer', player: 'p1', tile: 39, amount: 50 });
    const kept = act(s, { t: 'declineBankOffer', player: 'p1' }).s;
    expect(kept.props[39].owner).toBe('p1');
    expect(kept.phase.k).toBe('debt');
    const sold = act(s, { t: 'acceptBankOffer', player: 'p1' }).s;
    expect(sold.props[39]).toEqual({ owner: null, houses: 0, mortgaged: false });
    expect(cash(sold, 'p1')).toBe(50 - 30);
    expect(sold.phase.k).toBe('postRoll');
  });

  it('mortgaged land: the buyer pays 10%; unsold, the bank makes no offer', () => {
    const mortgaged = (d: GameState) => (d.props[39].mortgaged = true);
    let s = act(inDebt(mortgaged), { t: 'sellLand', player: 'p1', tile: 39 }).s;
    const bought = act(act(s, { t: 'bid', player: 'p2', amount: 30 }).s, { t: 'pass', player: 'p3' }).s;
    expect(bought.props[39]).toMatchObject({ owner: 'p2', mortgaged: true, liftAtPar: true });
    expect(cash(bought, 'p2')).toBe(1500 - 30 - 10 + 30); // 10% of 50, rounded up
    s = act(act(s, { t: 'pass', player: 'p2' }).s, { t: 'pass', player: 'p3' }).s;
    expect(s.phase.k).toBe('debt');
    expect(s.props[39].owner).toBe('p1');
  });

  it('only while in debt, and only bare land', () => {
    reject(own(game(), 'p1', [39]), { t: 'sellLand', player: 'p1', tile: 39 }, 'WRONG_PHASE');
    const built = inDebt((d) => {
      d.props[37] = { owner: 'p2', houses: 0, mortgaged: false };
      d.props[1] = { owner: 'p1', houses: 1, mortgaged: false };
      d.props[3] = { owner: 'p1', houses: 1, mortgaged: false };
    });
    reject(built, { t: 'sellLand', player: 'p1', tile: 1 }, 'HAS_BUILDINGS');
  });
});

describe('trades', () => {
  it('offer, accept; mortgaged tiles cost the receiver 10%', () => {
    let s = mod(own(afterRoll(game()), 'p1', [1]), (d) => (d.props[3] = { owner: 'p2', houses: 0, mortgaged: true }));
    s = act(s, {
      t: 'offerTrade',
      player: 'p1',
      to: 'p2',
      give: { cash: 100, tiles: [1], jailCards: [] },
      get: { cash: 0, tiles: [3], jailCards: [] },
    }).s;
    reject(s, { t: 'acceptTrade', player: 'p1' }, 'NO_TRADE');
    s = act(s, { t: 'acceptTrade', player: 'p2' }).s;
    expect(s.props[1].owner).toBe('p2');
    expect(s.props[3]).toMatchObject({ owner: 'p1', mortgaged: true, liftAtPar: true });
    expect(cash(s, 'p1')).toBe(1500 - 100 - 10); // 10% of 10 = 1, rounded up to one 10K note
    expect(cash(s, 'p2')).toBe(1600);
    s = act(s, { t: 'unmortgage', player: 'p1', tile: 3 }).s;
    expect(cash(s, 'p1')).toBe(1390 - 10); // at par: Kim Mã 20 / 2
  });

  it('refuses buildings in the group and stale offers', () => {
    reject(
      own(afterRoll(game()), 'p1', [1, 3], 1),
      { t: 'offerTrade', player: 'p1', to: 'p2', give: { cash: 0, tiles: [1], jailCards: [] }, get: { cash: 10, tiles: [], jailCards: [] } },
      'TRADE_BUILDINGS',
    );
    let s = act(own(afterRoll(game()), 'p1', [1]), {
      t: 'offerTrade',
      player: 'p1',
      to: 'p2',
      give: { cash: 0, tiles: [1], jailCards: [] },
      get: { cash: 1000, tiles: [], jailCards: [] },
    }).s;
    s = mod(s, (d) => (d.players[1].cash = 10));
    reject(s, { t: 'acceptTrade', player: 'p2' }, 'TRADE_STALE');
  });
});

describe('house rules', () => {
  it('festival is switched off for now (D11): Free Parking does nothing', () => {
    let s = own(game({ options: { festival: true } }), 'p1', [39]);
    expect(s.init.options.festival).toBe(false);
    s = landOn(s, 'p1', 20).s;
    expect(s.phase.k).toBe('postRoll');
  });

  it('endMode firstBankrupt: the first bankruptcy ends the game, the richest player still in wins', () => {
    let s = mod(game({ playerCount: 3, options: { endMode: 'firstBankrupt' } }), (d) => {
      d.players[0].cash = 40;
      d.players[2].cash = 2000;
    });
    s = act(landOn(s, 'p1', 4).s, { t: 'declareBankruptcy', player: 'p1' }).s;
    expect(s.winner).toBe('p3');
    expect(s.endReason).toBe('firstBankrupt');
    expect(s.phase.k).toBe('over');
    const normal = act(landOn(mod(game({ playerCount: 3 }), (d) => (d.players[0].cash = 40)), 'p1', 4).s, {
      t: 'declareBankruptcy',
      player: 'p1',
    }).s;
    expect(normal.winner).toBeUndefined();
  });
});

describe('turn rules (D9): manage only in your own turn, after rolling', () => {
  const trade = (player: string, to: string): Action => ({
    t: 'offerTrade',
    player,
    to,
    give: { cash: 10, tiles: [], jailCards: [] },
    get: { cash: 0, tiles: [], jailCards: [] },
  });

  it('nothing before rolling, nothing outside your turn', () => {
    const s = own(own(game(), 'p1', [1, 3]), 'p2', [39]);
    const early: Action[] = [{ t: 'build', player: 'p1', tile: 1 }, { t: 'mortgage', player: 'p1', tile: 1 }, trade('p1', 'p2')];
    for (const a of early)
      reject(s, a, 'ROLL_FIRST');
    const after = afterRoll(s);
    expect(validateAction(after, { t: 'mortgage', player: 'p1', tile: 1 }).ok).toBe(true);
    expect(validateAction(after, trade('p1', 'p2')).ok).toBe(true);
    reject(after, { t: 'mortgage', player: 'p2', tile: 39 }, 'NOT_YOUR_TURN');
    reject(after, trade('p2', 'p1'), 'NOT_YOUR_TURN');
  });

  it('a debtor may raise money outside their turn; an unanswered offer lapses at the end of the turn', () => {
    // p1 draws "everyone gives you 10"; p2 has 5 and owns a tile.
    let s = landOn(
      mod(own(game({ playerCount: 2 }), 'p2', [39]), (d) => {
        d.players[1].cash = 5;
        d.decks.chest = ['chest-9', ...d.decks.chest.filter((c) => c !== 'chest-9')];
      }),
      'p1',
      2,
    ).s;
    expect(s.phase.k).toBe('debt');
    s = act(s, { t: 'mortgage', player: 'p2', tile: 39 }).s;
    expect(s.phase.k).toBe('postRoll');
    s = act(s, trade('p1', 'p2')).s;
    const r = act(s, { t: 'endTurn', player: 'p1' });
    expect(r.s.trade).toBeNull();
    expect(r.ev).toContainEqual({ e: 'tradeCancelled', id: s.trade!.id, why: 'turnEnded' });
  });
});

describe('short game', () => {
  it('maxRounds: the richest wins after the last round', () => {
    let s = own(game({ options: { maxRounds: 1 } }), 'p2', [39]);
    s = act(roll(s, 'p1', 1, 2).s, { t: 'decline', player: 'p1' }).s;
    s = act(s, { t: 'endTurn', player: 'p1' }).s;
    s = act(roll(s, 'p2', 1, 2).s, { t: 'decline', player: 'p2' }).s; // p2 -> 3
    s = act(s, { t: 'endTurn', player: 'p2' }).s;
    expect(s.winner).toBe('p2');
    expect(s.endReason).toBe('maxRounds');
  });
});

describe('bot trading (D18)', () => {
  const botPick = (s: GameState, id: string) => chooseAction(s, id, getLegalActions(s, id), 'normal');

  it('buys the missing tile of a group for cash, and the other bot accepts', () => {
    let s = afterRoll(own(own(game(), 'p1', [1]), 'p2', [3]));
    const offer = botPick(s, 'p1');
    expect(offer).toMatchObject({ t: 'offerTrade', to: 'p2', give: { tiles: [] }, get: { tiles: [3], cash: 0 } });
    if (offer?.t !== 'offerTrade') throw new Error('no offer');
    expect(offer.give.cash).toBeGreaterThan(20); // more than the printed price
    s = applyAction(s, offer).state;
    expect(botPick(s, 'p1')).toBeNull(); // waits for the answer
    s = applyAction(s, botPick(s, 'p2')!).state;
    expect(s.props[3].owner).toBe('p1');
  });

  it('swaps tiles when both sides complete a group', () => {
    let s = afterRoll(own(own(game(), 'p1', [1, 6, 8]), 'p2', [3, 9]));
    const offer = botPick(s, 'p1')!;
    expect(offer.t).toBe('offerTrade');
    s = applyAction(s, offer).state;
    const answer = botPick(s, 'p2')!;
    expect(answer.t).toBe('acceptTrade');
    s = applyAction(s, answer).state;
    const full = (id: string, g: number[]) => g.every((t) => s.props[t].owner === id);
    expect(full('p1', [6, 8, 9]) || full('p1', [1, 3])).toBe(true);
  });

  it('rejects a bad deal, and offers at most once per turn', () => {
    let s = afterRoll(own(own(game(), 'p1', [1]), 'p2', [3]));
    s = mod(s, (d) => (d.turn.current = 'p2'));
    s = applyAction(s, { t: 'offerTrade', player: 'p2', to: 'p1', give: { cash: 10, tiles: [], jailCards: [] }, get: { cash: 0, tiles: [1], jailCards: [] } }).state;
    expect(botPick(s, 'p1')!.t).toBe('rejectTrade');
    s = applyAction(s, botPick(s, 'p1')!).state;
    expect(botPick(s, 'p2')!.t).not.toBe('offerTrade');
  });
});
