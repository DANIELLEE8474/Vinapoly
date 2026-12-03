import { useState } from 'react';
import { BOARD, OWNABLE_TILES, type Action, type PlayerId, type PlayerView, type TradeSide } from '@vinapoly/engine';
import { GROUP_COLORS, money, playerColor, tileName } from './format';

function SidePicker({
  view,
  owner,
  side,
  onChange,
}: {
  view: PlayerView;
  owner: PlayerId;
  side: TradeSide;
  onChange: (s: TradeSide) => void;
}) {
  const p = view.players.find((x) => x.id === owner)!;
  const tiles = OWNABLE_TILES.filter((t) => view.props[t].owner === owner);
  const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  return (
    <div className="trade-side">
      <label>
        Tiền (tối đa {money(p.cash)})
        <input
          type="number"
          min={0}
          max={p.cash}
          step={10}
          value={side.cash}
          onChange={(e) => onChange({ ...side, cash: Math.max(0, Math.min(Math.floor(p.cash / 10) * 10, Math.round((Number(e.target.value) || 0) / 10) * 10)) })}
        />
      </label>
      <div className="trade-tiles">
        {tiles.length === 0 && <span className="muted">Chưa có đất.</span>}
        {tiles.map((t) => {
          const tile = BOARD[t];
          const ps = view.props[t];
          return (
            <label key={t} className={`chip${side.tiles.includes(t) ? ' on' : ''}`}>
              <input type="checkbox" checked={side.tiles.includes(t)} onChange={() => onChange({ ...side, tiles: toggle(side.tiles, t) })} />
              <span className="dot" style={{ background: tile.kind === 'land' ? GROUP_COLORS[tile.group] : '#777' }} />
              {tileName(t)}
              {ps.mortgaged ? ' (TC)' : ''}
              {ps.houses ? ` (${ps.houses === 5 ? 'KS' : `${ps.houses} nhà`})` : ''}
            </label>
          );
        })}
        {p.jailCards.map((c) => (
          <label key={c} className={`chip${side.jailCards.includes(c) ? ' on' : ''}`}>
            <input type="checkbox" checked={side.jailCards.includes(c)} onChange={() => onChange({ ...side, jailCards: toggle(side.jailCards, c) })} />
            Thẻ ra tù
          </label>
        ))}
      </div>
    </div>
  );
}

const empty = (): TradeSide => ({ cash: 0, tiles: [], jailCards: [] });

export function TradeDialog({
  view,
  me,
  name,
  act,
  onClose,
}: {
  view: PlayerView;
  me: PlayerId;
  name: (id: PlayerId | null) => string;
  act: (a: Action) => void;
  onClose: () => void;
}) {
  const others = view.players.filter((p) => p.id !== me && !p.bankrupt);
  const [to, setTo] = useState<PlayerId>(others[0]?.id ?? '');
  const [give, setGive] = useState<TradeSide>(empty);
  const [get, setGet] = useState<TradeSide>(empty);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal trade" onClick={(e) => e.stopPropagation()}>
        <h3>Giao dịch</h3>
        <p className="muted">Đất có nhà trong nhóm màu phải bán hết nhà trước. Nhận đất đang thế chấp phải trả ngay 10% lãi.</p>
        <div className="partner-row">
          Với:{' '}
          {others.map((p) => (
            <button
              key={p.id}
              className={`btn small${to === p.id ? '' : ' ghost'}`}
              style={{ borderColor: playerColor(p.id) }}
              onClick={() => {
                setTo(p.id);
                setGet(empty());
              }}
            >
              {name(p.id)}
            </button>
          ))}
        </div>
        <div className="trade-grid">
          <div>
            <h4>Bạn đưa</h4>
            <SidePicker view={view} owner={me} side={give} onChange={setGive} />
          </div>
          <div>
            <h4>Bạn muốn nhận từ {name(to)}</h4>
            {to && <SidePicker view={view} owner={to} side={get} onChange={setGet} />}
          </div>
        </div>
        <div className="btn-row">
          <button
            className="btn"
            disabled={!to}
            onClick={() => {
              act({ t: 'offerTrade', player: me, to, give, get });
              onClose();
            }}
          >
            Gửi đề nghị
          </button>
          <button className="btn ghost" onClick={onClose}>
            Huỷ
          </button>
        </div>
      </div>
    </div>
  );
}

/** Short summary of one side of an offer. */
export function sideText(s: TradeSide): string {
  const parts: string[] = [];
  if (s.cash) parts.push(money(s.cash));
  for (const t of s.tiles) parts.push(tileName(t));
  if (s.jailCards.length) parts.push(`${s.jailCards.length} thẻ ra tù`);
  return parts.length ? parts.join(', ') : 'không gì';
}
