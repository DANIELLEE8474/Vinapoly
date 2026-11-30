import { CARD_BY_ID, type GameEvent, type PlayerId } from '@vinapoly/engine';
import { describe } from './format';
import type { LogLine } from './GameView';

let nextId = 1;

/** Turn engine events into log lines (a drawn card keeps its id so the UI can pop it up). */
export function eventsToLines(events: GameEvent[], name: (id: PlayerId | null) => string): LogLine[] {
  const out: LogLine[] = [];
  for (const e of events) {
    if (e.e === 'card') {
      const c = CARD_BY_ID[e.card];
      out.push({ id: nextId++, text: `${name(e.player)} rút thẻ ${e.deck === 'chance' ? 'Cơ hội' : 'Khí vận'}: “${c?.text ?? e.card}”`, card: e.card });
      continue;
    }
    const text = describe(e, name);
    if (text) out.push({ id: nextId++, text });
  }
  return out;
}
