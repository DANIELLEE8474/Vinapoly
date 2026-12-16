// A player's piece on the board (DECISIONS D38). Board/TokenLayer decide where it stands and when it hops;
// this file only draws it, so the look can be swapped without touching movement:
// - a picture: drop src/assets/pawns/<seat>.<png|webp|gif|svg> (p1..p6) or default.<ext> for everyone;
// - a real 3D character later: render it here instead (same props), e.g. a <canvas> with the model for `seat`.
// With neither, it is the CSS pawn shaded from the player's colour.
import type { CSSProperties } from 'react';
import type { PlayerId } from '@vinapoly/engine';

const files = import.meta.glob('../assets/pawns/*.{png,jpg,jpeg,webp,svg,gif,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** "p1" / "default" -> URL. */
const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace(/^.*\//, '').replace(/\.[a-z]+$/i, ''), url]),
);

/** The seat's pawn picture, if there is one. */
export const pawnArt = (seat: PlayerId): string | undefined => ART[seat] ?? ART.default;

/** The player's badge in lists (player cards, HUD, home screen): their pawn's head in a ring of their colour,
 *  or a plain colour dot without pictures. */
export function PlayerAvatar({ seat, color }: { seat: PlayerId; color: string }) {
  const url = pawnArt(seat);
  return (
    <span className={`token${url ? ' avatar' : ''}`} style={(url ? { '--c': color } : { background: color }) as CSSProperties}>
      {url && <img src={url} alt="" draggable={false} />}
    </span>
  );
}

export interface PawnProps {
  seat: PlayerId;
  color: string;
  /** Bumped on every hop: restarts the hop animation. */
  hop: number;
}

export function Pawn({ seat, color, hop }: PawnProps) {
  const url = pawnArt(seat);
  return (
    <>
      <span className="pawn-shadow" />
      {url ? (
        <span key={hop} className={`pawn pawn-art${hop ? ' hop' : ''}`} style={{ '--c': color } as CSSProperties}>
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
