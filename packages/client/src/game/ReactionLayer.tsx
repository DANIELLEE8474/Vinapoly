// Emoji reactions floating up over the board (positioned deterministically per reaction id).
import type { CSSProperties } from 'react';
import { playerColor } from './format';
import type { FloatingReaction } from './reactions';

export function ReactionLayer({ items }: { items: FloatingReaction[] }) {
  if (!items.length) return null;
  return (
    <div className="reaction-layer" aria-hidden>
      {items.map((r, i) => {
        const left = 10 + ((r.id * 37 + i * 13) % 78);
        const delay = (r.id % 5) * 0.07;
        const style = {
          left: `${left}%`,
          animationDelay: `${delay}s`,
          '--seat': r.seat ? playerColor(r.seat) : '#8e1b1b',
        } as CSSProperties;
        return (
          <span key={r.id} className="reaction-float" style={style}>
            <span className="reaction-emoji">{r.emoji}</span>
            {r.from && <small className="reaction-from">{r.from}</small>}
          </span>
        );
      })}
    </div>
  );
}
