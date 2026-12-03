import { type GameEvent, type PlayerId } from '@vinapoly/engine';
import { cardText, describe } from './format';
import type { LogLine } from './GameView';

let nextId = 1;

/** Turn engine events into log lines (a drawn card keeps its id so the UI can pop it up). */
export function eventsToLines(events: GameEvent[], name: (id: PlayerId | null) => string): LogLine[] {
  const out: LogLine[] = [];
  for (const e of events) {
    if (e.e === 'card') {
      out.push({ id: nextId++, text: `${name(e.player)} rút thẻ ${e.deck === 'chance' ? 'Cơ hội' : 'Khí vận'}: “${cardText(e.card).replace(/\n/g, ' ')}”`, card: e.card });
      continue;
    }
    const text = describe(e, name);
    if (text) out.push({ id: nextId++, text });
  }
  return out;
}
