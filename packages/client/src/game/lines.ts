import { type GameEvent, type PlayerId } from '@vinapoly/engine';
import { cardText, describe } from './format';
import type { LogLine, LogTone } from './GameView';

let nextId = 1;

const GOOD = new Set(['salary', 'sold', 'leftJail', 'tradeAccepted', 'mortgaged', 'unmortgaged', 'keptLand', 'auctionWon', 'bought', 'built', 'potTaken']);
const GOLD = new Set(['bought', 'auctionWon', 'built', 'salary', 'potTaken', 'picked', 'won']);
const BAD = new Set(['paid', 'debt', 'bankrupt', 'jailed', 'skipped', 'tradeRejected', 'tradeCancelled', 'stayedInJail', 'soldToBank']);

function toneOf(e: GameEvent): LogTone {
  if (GOLD.has(e.e)) return 'gold';
  if (BAD.has(e.e)) return 'bad';
  if (GOOD.has(e.e)) return 'good';
  return 'info';
}

/** Turn engine events into log lines (a drawn card keeps its id so the UI can pop it up). */
export function eventsToLines(events: GameEvent[], name: (id: PlayerId | null) => string): LogLine[] {
  const out: LogLine[] = [];
  for (const e of events) {
    if (e.e === 'card') {
      out.push({
        id: nextId++,
        text: `${name(e.player)} rút thẻ ${e.deck === 'chance' ? 'Cơ hội' : 'Khí vận'}: “${cardText(e.card).replace(/\n/g, ' ')}”`,
        card: e.card,
        tone: 'info',
      });
      continue;
    }
    const text = describe(e, name);
    if (text) out.push({ id: nextId++, text, tone: toneOf(e) });
  }
  return out;
}
