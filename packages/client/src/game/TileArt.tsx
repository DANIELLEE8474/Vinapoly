// Pictures for tiles (DECISIONS D38). Drop an image named after the tile's key into src/assets/tiles/ or
// src/assets/landmarks/ (see the README there for every name) and it shows up on the board, the tile card and
// the HUD deeds on the next build. No image yet: streets show nothing extra and other tiles keep their glyph.
// A painted cut-out in src/assets/props/ (same name as in tiles/, D44) wins over the tiles/ picture and is shown
// whole on a soft backdrop instead of cropped like a scene.
import { BOARD, artKey } from '@vinapoly/engine';
import { landmarksOn } from './format';

const files = import.meta.glob('../assets/{tiles,landmarks,props}/*.{png,jpg,jpeg,webp,svg,gif,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** "tiles/ben-xe-my-dinh" -> URL of the file, whatever its extension. */
const ART: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.replace(/^\.\.\/assets\//, '').replace(/\.[a-z]+$/i, ''), url]),
);

/** The tile's picture in the name set on screen (`prop`: a cut-out, not a scene), or undefined while there is none. */
export function tileArt(tile: number): { url: string; prop: boolean } | undefined {
  const key = artKey(tile, landmarksOn());
  const prop = key.startsWith('tiles/') ? ART[key.replace(/^tiles\//, 'props/')] : undefined;
  if (prop) return { url: prop, prop: true };
  return ART[key] ? { url: ART[key], prop: false } : undefined;
}

/** Stand-ins until there are pictures. */
const CORNER_GLYPH: Record<string, string> = { go: '➜', jail: '▦', freeParking: '◎', goToJail: '⚑' };
const KIND_GLYPH: Record<string, string> = { chance: '?', chest: '♦', tax: '$', station: '🚌', utility: '⚡' };

/**
 * The tile's picture or, until there is one, its glyph (streets: nothing). `where` picks the size/styling:
 * 'board' inside a tile, 'card' as the tile card banner, 'deed' on a HUD deed.
 */
export function TileArt({ tile, where }: { tile: number; where: 'board' | 'card' | 'deed' }) {
  const t = BOARD[tile];
  const art = tileArt(tile);
  if (art)
    return (
      <img
        className={`tile-art art-${where}${t.kind === 'corner' ? ' corner' : ''}${art.prop ? ' prop' : ''}`}
        src={art.url}
        alt=""
        draggable={false}
      />
    );
  if (where !== 'board') return null;
  if (t.kind === 'corner') return <span className="glyph big">{CORNER_GLYPH[t.corner]}</span>;
  if (t.kind !== 'land') return <span className="glyph">{KIND_GLYPH[t.kind]}</span>;
  return null;
}
