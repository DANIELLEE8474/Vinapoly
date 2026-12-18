// Pictures for tiles (DECISIONS D38). Drop an image named after the tile's key into src/assets/tiles/ or
// src/assets/landmarks/ (see the README there for every name) and it shows up on the board, the tile card and
// the HUD deeds on the next build. No image yet: streets show nothing extra and other tiles keep their glyph.
import { BOARD, artKey } from '@vinapoly/engine';
import { landmarksOn } from './format';
import { tileIcon } from './Icons';

const files = import.meta.glob('../assets/{tiles,landmarks}/*.{png,jpg,jpeg,webp,svg,gif,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** "tiles/ben-xe-my-dinh" -> URL of the file, whatever its extension. */
const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace(/^\.\.\/assets\//, '').replace(/\.[a-z]+$/i, ''), url]),
);

/** The tile's picture in the name set on screen, or undefined while there is none. */
export const tileArt = (tile: number): string | undefined => ART[artKey(tile, landmarksOn())];

/**
 * The tile's picture or, until there is one, its line icon from Icons.tsx (streets: nothing). `where` picks the size/styling:
 * 'board' inside a tile, 'card' as the tile card banner, 'deed' on a HUD deed.
 */
export function TileArt({ tile, where }: { tile: number; where: 'board' | 'card' | 'deed' }) {
  const t = BOARD[tile];
  const url = tileArt(tile);
  if (url) return <img className={`tile-art art-${where}${t.kind === 'corner' ? ' corner' : ''}`} src={url} alt="" draggable={false} />;
  if (where !== 'board') return null;
  if (t.kind === 'land') return null;
  return <span className={`glyph${t.kind === 'corner' ? ' big' : ''}`}>{tileIcon(tile)}</span>;
}
