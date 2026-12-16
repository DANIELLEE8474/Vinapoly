import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@vinapoly/engine';
import { cuesForEvents } from '../src/audio/cues';

const rolled: GameEvent = { e: 'rolled', player: 'p1', dice: [3, 4], doubles: false };
const movedP1: GameEvent = { e: 'moved', player: 'p1', from: 0, to: 7 };
const movedP2: GameEvent = { e: 'moved', player: 'p2', from: 0, to: 5 };

describe('event -> sound cues', () => {
  it('maps a roll, a move and a purchase in order, without duplicates', () => {
    const events: GameEvent[] = [
      rolled,
      movedP1,
      { e: 'bought', player: 'p1', tile: 1, price: 20 },
      { e: 'bought', player: 'p1', tile: 3, price: 20 },
    ];
    expect(cuesForEvents(events, 'p1')).toEqual(['dice', 'step', 'buy']);
  });

  it('only steps for my own pawn and only chimes for my turn', () => {
    const turnP2: GameEvent = { e: 'turn', player: 'p2', n: 2, round: 1 };
    const turnP1: GameEvent = { e: 'turn', player: 'p1', n: 3, round: 2 };
    expect(cuesForEvents([movedP2, turnP2], 'p1')).toEqual([]);
    expect(cuesForEvents([movedP1, turnP1], 'p1')).toEqual(['step', 'turn']);
    // Hot-seat (no particular seat): everything is "mine".
    expect(cuesForEvents([movedP2, turnP2], null)).toEqual(['step', 'turn']);
  });

  it('a win silences the rest of the batch', () => {
    const events: GameEvent[] = [
      rolled,
      { e: 'paid', from: 'p2', to: 'p1', amount: 50, reason: 'rent' },
      { e: 'won', player: 'p1', reason: 'lastStanding' },
      { e: 'built', player: 'p1', tile: 1, houses: 1 },
    ];
    expect(cuesForEvents(events, 'p1')).toEqual(['win']);
  });

  it('alerts me about a trade offered to me, not one offered to someone else', () => {
    const side = { cash: 0, tiles: [], jailCards: [] };
    const toMe: GameEvent = { e: 'tradeOffered', offer: { id: 1, from: 'p2', to: 'p1', give: side, get: side } };
    const toOther: GameEvent = { e: 'tradeOffered', offer: { id: 2, from: 'p2', to: 'p3', give: side, get: side } };
    expect(cuesForEvents([toMe], 'p1')).toEqual(['notify']);
    expect(cuesForEvents([toOther], 'p1')).toEqual([]);
  });
});
