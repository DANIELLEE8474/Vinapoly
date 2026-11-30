import type { ReactNode } from 'react';
import { BOARD, type PlayerView } from '@vinapoly/engine';
import { GROUP_COLORS, money, playerColor } from './format';

/** Grid cell (1-based row, col) of a tile on the 11x11 ring; Go is bottom-right, play runs clockwise. */
export function cellOf(i: number): { row: number; col: number; side: 'bottom' | 'left' | 'top' | 'right' | 'corner' } {
  if (i === 0) return { row: 11, col: 11, side: 'corner' };
  if (i < 10) return { row: 11, col: 11 - i, side: 'bottom' };
  if (i === 10) return { row: 11, col: 1, side: 'corner' };
  if (i < 20) return { row: 21 - i, col: 1, side: 'left' };
  if (i === 20) return { row: 1, col: 1, side: 'corner' };
  if (i < 30) return { row: 1, col: i - 19, side: 'top' };
  if (i === 30) return { row: 1, col: 11, side: 'corner' };
  return { row: i - 29, col: 11, side: 'right' };
}

const CORNER_GLYPH: Record<string, string> = { go: '➜', jail: '▦', freeParking: '◎', goToJail: '⚑' };
const KIND_GLYPH: Record<string, string> = { chance: '?', chest: '♦', tax: '$', station: '🚌', utility: '⚡' };

function Houses({ n }: { n: number }) {
  if (!n) return null;
  if (n === 5) return <div className="houses"><span className="hotel" title="Khách sạn" /></div>;
  return (
    <div className="houses">
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className="house" />
      ))}
    </div>
  );
}

export function Board({
  view,
  selected,
  onSelect,
  children,
}: {
  view: PlayerView;
  selected: number | null;
  onSelect: (tile: number) => void;
  children: ReactNode;
}) {
  const festival = view.festivalTile;
  return (
    <div className="board">
      {BOARD.map((t, i) => {
        const { row, col, side } = cellOf(i);
        const ps = view.props[i];
        const here = view.players.filter((p) => !p.bankrupt && p.pos === i);
        const festivalHere = festival === i || view.fever?.tile === i;
        return (
          <button
            key={i}
            className={`tile side-${side} kind-${t.kind}${selected === i ? ' selected' : ''}${ps?.mortgaged ? ' mortgaged' : ''}`}
            style={{ gridRow: row, gridColumn: col }}
            onClick={() => onSelect(i)}
            title={t.name}
          >
            {t.kind === 'land' && <div className="band" style={{ background: GROUP_COLORS[t.group] }} />}
            <div className="tile-body">
              {t.kind === 'corner' ? (
                <span className="glyph big">{CORNER_GLYPH[t.corner]}</span>
              ) : t.kind !== 'land' ? (
                <span className="glyph">{KIND_GLYPH[t.kind]}</span>
              ) : null}
              <span className="tname">{t.name}</span>
              {'price' in t && !ps?.owner && <span className="tprice">{money(t.price)}</span>}
              {t.kind === 'tax' && <span className="tprice">{money(t.amount)}</span>}
              {ps && <Houses n={ps.houses} />}
            </div>
            {ps?.owner && <div className="owner-mark" style={{ background: playerColor(ps.owner) }} />}
            {festivalHere && <div className="festival-mark" title="Tiền thuê x2">x2</div>}
            {here.length > 0 && (
              <div className="tokens">
                {here.map((p) => (
                  <span
                    key={p.id}
                    className={`token${p.id === view.turn.current ? ' current' : ''}${p.inJail ? ' jailed' : ''}`}
                    style={{ background: playerColor(p.id) }}
                    title={p.id}
                  />
                ))}
              </div>
            )}
          </button>
        );
      })}
      <div className="board-center">{children}</div>
    </div>
  );
}
