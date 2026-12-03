// Pictures for tiles (DECISIONS D38). Drop an image named after the tile's key into src/assets/tiles/ or
// src/assets/landmarks/ (see the README there for every name) and it shows up on the board, the tile card and
// the HUD deeds on the next build. No image yet: streets show nothing extra and other tiles keep their glyph.
import { BOARD, artKey } from '@vinapoly/engine';
import { landmarksOn } from './format';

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

/** Stand-ins until there are pictures. */
const CORNER_GLYPH: Record<string, string> = { go: '➜', jail: '▦', freeParking: '◎', goToJail: '⚑' };
const KIND_GLYPH: Record<string, string> = { chance: '?', chest: '♦', tax: '$', station: '🚌', utility: '⚡' };

/**
 * The tile's picture or, until there is one, its glyph (streets: nothing). `where` picks the size/styling:
 * 'board' inside a tile, 'card' as the tile card banner, 'deed' on a HUD deed.
 */
export function TileArt({ tile, where }: { tile: number; where: 'board' | 'card' | 'deed' }) {
  const t = BOARD[tile];
  const url = tileArt(tile);
  if (url) return <img className={`tile-art art-${where}${t.kind === 'corner' ? ' corner' : ''}`} src={url} alt="" draggable={false} />;
  if (where !== 'board') return null;
  if (t.kind === 'corner') return <span className="glyph big">{CORNER_GLYPH[t.corner]}</span>;
  if (t.kind !== 'land') return <span className="glyph">{KIND_GLYPH[t.kind]}</span>;
  return null;
}
