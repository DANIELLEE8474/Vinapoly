// The players' characters (D60, PO 2026-12-20): zodiac animals standing as people. Picked before the game (hot-seat:
// Home; online: the lobby, sent to the server), shown as the seat's avatar (cards, own HUD, lobby) and as its pawn.
// Art: `public/assets/characters/<id>.webp` (full body, transparent) and `<id>-face.webp` (head, 256 px square), cut
// from free concept images (FLUX.1-schnell, background removed with rembg); 3D models to come.
import type { CSSProperties } from 'react';
import { CHARACTERS_READY, isCharacter, pickCharacter, type CharacterId, type PlayerId } from '@vinapoly/engine';

export interface Character {
  id: CharacterId;
  /** The zodiac sign, as said in Vietnamese. */
  name: string;
  /** The animal. */
  animal: string;
}

export const CHARACTERS: Character[] = [
  { id: 'ty', name: 'Tý', animal: 'Chuột' },
  { id: 'suu', name: 'Sửu', animal: 'Trâu' },
  { id: 'dan', name: 'Dần', animal: 'Hổ' },
  { id: 'meo', name: 'Mẹo', animal: 'Mèo' },
  { id: 'thin', name: 'Thìn', animal: 'Rồng' },
  { id: 'ti', name: 'Tỵ', animal: 'Rắn' },
  { id: 'ngo', name: 'Ngọ', animal: 'Ngựa' },
];

export const characterInfo = (id: string | undefined): Character | undefined => CHARACTERS.find((c) => c.id === id);
export const isReady = (id: string | undefined): id is CharacterId => isCharacter(id) && CHARACTERS_READY.includes(id);
export const figureUrl = (id: CharacterId) => `/assets/characters/${id}.webp`;
export const faceUrl = (id: CharacterId) => `/assets/characters/${id}-face.webp`;

const KEY = 'vinapoly.character';

/** The character this browser plays as (its last pick), else the first. */
export function savedCharacter(): CharacterId {
  try {
    const v = localStorage.getItem(KEY);
    if (isReady(v ?? undefined)) return v as CharacterId;
  } catch {
    /* ignore */
  }
  return CHARACTERS_READY[0];
}

export function saveCharacter(id: CharacterId): void {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}

/** Characters for seats that have none (bots, old saves): different from the others where possible. */
export function fillCharacters(picked: Array<string | undefined>, rand: () => number = Math.random): CharacterId[] {
  const out: Array<string | undefined> = [...picked];
  return out.map((c, i) => {
    if (isReady(c)) return c;
    const got = pickCharacter(CHARACTERS_READY, out.filter((x, k) => k !== i && x) as string[], rand());
    out[i] = got;
    return got;
  });
}

/** A seat's round portrait in its colour ring; the plain colour token without a character. */
export function Avatar({ character, color, size = 'md', className = '' }: { character?: string; color: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  if (!isReady(character)) return <span className={`token ${className}`} style={{ background: color }} />;
  const c = characterInfo(character)!;
  return (
    <span className={`avatar avatar-${size} ${className}`} style={{ '--c': color } as CSSProperties} title={`${c.name} (${c.animal})`}>
      <img src={faceUrl(character)} alt="" draggable={false} />
    </span>
  );
}

/** The row of characters to pick from; those without art yet are shown greyed ("sắp có"). */
export function CharacterPicker({ value, onChange }: { value: string | undefined; onChange: (id: CharacterId) => void }) {
  return (
    <div className="char-picker" role="radiogroup" aria-label="Chọn con giáp">
      {CHARACTERS.map((c) => {
        const ready = isReady(c.id);
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            className={`char-opt${value === c.id ? ' on' : ''}${ready ? '' : ' soon'}`}
            disabled={!ready}
            onClick={() => ready && onChange(c.id)}
            title={ready ? `${c.name} (${c.animal})` : `${c.name} (${c.animal}): sắp có`}
          >
            {ready ? <img src={figureUrl(c.id)} alt="" draggable={false} /> : <span className="char-soon">?</span>}
            <b>{c.name}</b>
            <small>{ready ? c.animal : 'sắp có'}</small>
          </button>
        );
      })}
    </div>
  );
}

/** Seat id -> character, from per-seat picks. */
export const characterMap = (seats: Array<{ seat: PlayerId; character?: string }>): Record<PlayerId, CharacterId | undefined> =>
  Object.fromEntries(seats.map((s) => [s.seat, isReady(s.character) ? s.character : undefined]));
