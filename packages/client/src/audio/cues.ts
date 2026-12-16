// Which game events make which sound (pure, unit-tested). Batch order is preserved; a win ends
// the batch with the fanfare alone.
import type { GameEvent, PlayerId } from '@vinapoly/engine';
import type { Cue } from './synth';

export function cuesForEvents(events: GameEvent[], me: PlayerId | null): Cue[] {
  const out: Cue[] = [];
  const seen = new Set<Cue>();
  const push = (c: Cue) => {
    if (seen.has(c)) return;
    seen.add(c);
    out.push(c);
  };
  for (const e of events) {
    switch (e.e) {
      case 'rolled':
        push('dice');
        break;
      case 'moved':
        if (me === null || e.player === me) push('step');
        break;
      case 'salary':
      case 'potTaken':
        push('coin');
        break;
      case 'bought':
      case 'auctionWon':
      case 'soldToBank':
        push('buy');
        break;
      case 'paid':
        push('pay');
        break;
      case 'mortgaged':
      case 'unmortgaged':
      case 'sold':
        push('coin');
        break;
      case 'card':
        push('card');
        break;
      case 'jailed':
        push('jail');
        break;
      case 'built':
        push('build');
        break;
      case 'tradeOffered':
        if (me === null || e.offer.to === me) push('notify');
        break;
      case 'tradeAccepted':
        push('notify');
        break;
      case 'turn':
        if (me === null || e.player === me) push('turn');
        break;
      case 'won':
        return ['win'];
      default:
        break;
    }
  }
  return out;
}
