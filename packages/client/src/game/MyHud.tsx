// The viewer's own HUD (DECISIONS D36): docked in the bottom corner, everything about "me" at a glance:
// cash and the notes making it up, debts, land as title-deed cards, held cards, auto-pay.
import { useState, type CSSProperties } from 'react';
import { BOARD, CARD_BY_ID, DENOMINATIONS, OWNABLE_TILES, toWallet, type PlayerId, type PlayerView } from '@vinapoly/engine';
import { GROUP_COLORS, GROUP_NAMES, money, playerColor, tileName } from './format';
import { Avatar } from './characters';
import { NOTE_COLORS } from './Notes';
import { TileArt } from './TileArt';

const DECK_NAME = { chance: 'Cơ hội', chest: 'Khí vận' } as const;

/** One note value as a small stack of bills (up to 4 drawn) with the count. */
function NoteStack({ d, n }: { d: (typeof DENOMINATIONS)[number]; n: number }) {
  return (
    <div className="note-stack" title={`${n} tờ ${d}K = ${money(n * d)}`}>
      <div className="stack-bills" style={{ '--layers': Math.min(n, 4) } as CSSProperties}>
        {Array.from({ length: Math.min(n, 4) }, (_, k) => (
          <span key={k} className="bill big" style={{ '--bill': NOTE_COLORS[d], '--k': k } as CSSProperties}>
            <span className="bill-value">{d}K</span>
          </span>
        ))}
      </div>
      <span className="stack-count">×{n}</span>
    </div>
  );
}

export function MyHud({
  view,
  me,
  name,
  worth,
  onTile,
  onAutoPay,
  character,
}: {
  view: PlayerView;
  me: PlayerId;
  name: (id: PlayerId | null) => string;
  worth: number;
  onTile: (tile: number) => void;
  onAutoPay: (on: boolean) => void;
  /** D60: the seat's character, shown as the HUD's portrait. */
  character?: string;
}) {
  const [open, setOpen] = useState(true);
  const p = view.players.find((x) => x.id === me);
  if (!p) return null;
  const w = toWallet(p.notes ?? {});
  const tiles = OWNABLE_TILES.filter((t) => view.props[t].owner === me);
  const debts = view.debts.filter((d) => d.debtor === me);
  const owed = debts.reduce((s, d) => s + d.amount, 0);
  const myTurn = view.turn.current === me;

  return (
    <section className={`my-hud${open ? '' : ' closed'}`} style={{ '--me': playerColor(me) } as CSSProperties} aria-label="Thông tin của bạn">
      <header className="hud-head" onClick={() => setOpen(!open)}>
        <Avatar character={character} color={playerColor(me)} />
        <b className="hud-name">{name(me)}</b>
        {myTurn && !p.bankrupt && <span className="tag ok">lượt của bạn</span>}
        {p.inJail && <span className="tag warn">trong tù</span>}
        {p.bankrupt && <span className="tag">phá sản</span>}
        <span className="hud-cash">{money(p.cash)}</span>
        <button type="button" className="hud-toggle" aria-label={open ? 'Thu gọn' : 'Mở rộng'}>
          {open ? '▾' : '▴'}
        </button>
      </header>

      {open && !p.bankrupt && (
        <div className="hud-body">
          {owed > 0 && (
            <div className="hud-debt">
              Đang nợ <b>{money(owed)}</b>
              {debts.map((d, i) => (
                <span key={i}> · {d.creditor ? name(d.creditor) : d.payees ? 'mọi người' : 'ngân hàng'} {money(d.amount)}</span>
              ))}
              {owed > p.cash && <> (thiếu {money(owed - p.cash)})</>}
            </div>
          )}

          <div className="hud-section">
            <div className="hud-label">
              Tiền mặt <span className="muted">· tổng tài sản {money(worth)}</span>
            </div>
            <div className="hud-notes">
              {DENOMINATIONS.filter((d) => w[d] > 0).map((d) => (
                <NoteStack key={d} d={d} n={w[d]} />
              ))}
              {p.cash === 0 && <span className="muted">Hết tiền mặt</span>}
            </div>
          </div>

          <div className="hud-section">
            <div className="hud-label">Đất ({tiles.length})</div>
            <div className="hud-deeds">
              {tiles.length === 0 && <span className="muted">Chưa có đất</span>}
              {tiles.map((t) => {
                const tile = BOARD[t];
                const ps = view.props[t];
                const band = tile.kind === 'land' ? GROUP_COLORS[tile.group] : '#5b4a3e';
                return (
                  <button
                    key={t}
                    type="button"
                    className={`deed${ps.mortgaged ? ' mortgaged' : ''}`}
                    onClick={() => onTile(t)}
                    title={`${tileName(t)}${tile.kind === 'land' ? ` · nhóm ${GROUP_NAMES[tile.group]}` : ''}${ps.mortgaged ? ' · đang thế chấp' : ''}`}
                  >
                    <span className="deed-band" style={{ background: band }} />
                    <TileArt tile={t} where="deed" />
                    <span className="deed-name">{tileName(t)}</span>
                    <span className="deed-foot">
                      {ps.mortgaged ? (
                        'Thế chấp'
                      ) : ps.houses > 0 ? (
                        <span className="houses" style={{ '--c': playerColor(me) } as CSSProperties} aria-label={ps.houses === 5 ? 'Khách sạn' : `${ps.houses} nhà`}>
                          {ps.houses === 5 ? <span className="hotel" /> : Array.from({ length: ps.houses }, (_, k) => <span key={k} className="house" />)}
                        </span>
                      ) : tile.kind === 'station' ? (
                        'Bến xe'
                      ) : tile.kind === 'utility' ? (
                        'Công ty'
                      ) : (
                        ''
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {p.jailCards.length > 0 && (
            <div className="hud-section">
              <div className="hud-label">Thẻ đang giữ</div>
              <div className="hud-cards">
                {p.jailCards.map((id) => {
                  const c = CARD_BY_ID[id];
                  return (
                    <div key={id} className={`held-card deck-${c?.deck ?? 'chance'}`} title={c?.text}>
                      <span className="held-deck">{c ? DECK_NAME[c.deck] : ''}</span>
                      <span className="held-text">Ra tù miễn phí</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {view.init.options.chooseNotes && (
            <label className="autopay">
              <input type="checkbox" checked={!!p.autoPay} onChange={(e) => onAutoPay(e.target.checked)} /> Tự động chi tiền
            </label>
          )}
        </div>
      )}
    </section>
  );
}
