// A player's piece on the board (DECISIONS D38). Board/TokenLayer decide where it stands and when it hops;
// this file only draws it, so the look can be swapped without touching movement:
// - a picture: drop src/assets/pawns/<seat>.<png|webp|gif|svg> (p1..p6) or default.<ext> for everyone;
// - a real 3D character later: render it here instead (same props), e.g. a <canvas> with the model for `seat`.
// With neither, it is the CSS pawn shaded from the player's colour.
import type { CSSProperties } from 'react';
import type { PlayerId } from '@vinapoly/engine';
import { figureUrl, isReady } from './characters';

const files = import.meta.glob('../assets/pawns/*.{png,jpg,jpeg,webp,svg,gif,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** "p1" / "default" -> URL. */
const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.[a-z]+$/i, ''), url]),
);

export interface PawnProps {
  seat: PlayerId;
  color: string;
  /** Bumped on every hop: restarts the hop animation. */
  hop: number;
  /** D60: the seat's character: its figure stands as the pawn. */
  character?: string;
}

export function Pawn({ seat, color, hop, character }: PawnProps) {
  const url = isReady(character) ? figureUrl(character) : ART[seat] ?? ART.default;
  return (
    <>
      <span className="pawn-shadow" />
      {url ? (
        <span key={hop} className={`pawn pawn-art${isReady(character) ? ' pawn-char' : ''}${hop ? ' hop' : ''}`} style={{ '--c': color } as CSSProperties}>
          <img src={url} alt="" draggable={false} />
        </span>
      ) : (
        // The CSS pawn: base, body and head shaded from the player's colour.
        <span key={hop} className={`pawn${hop ? ' hop' : ''}`} style={{ '--c': color } as CSSProperties}>
          <span className="pawn-base" />
          <span className="pawn-body" />
          <span className="pawn-head" />
        </span>
      )}
    </>
  );
}
