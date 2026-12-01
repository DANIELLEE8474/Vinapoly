import { useEffect, useMemo, useState } from 'react';
import {
  BOARD,
  CARD_BY_ID,
  OWNABLE_TILES,
  isOwnable,
  netWorth,
  type Action,
  type GameState,
  type PlayerId,
  type PlayerView,
} from '@vinapoly/engine';
import { Board } from './Board';
import { money, playerColor, tileName } from './format';
import { TileCard } from './TileCard';
import { TradeDialog, sideText } from './TradeDialog';

export interface LogLine {
  id: number;
  text: string;
  card?: string;
}

export interface GameViewProps {
  view: PlayerView;
  /** Legal actions for `me`. */
  legal: Action[];
  /** The seat this screen acts for (hot-seat: whoever is being controlled). */
  me: PlayerId | null;
  names: Record<PlayerId, string>;
  act: (a: Action) => void;
  log: LogLine[];
  /** Epoch ms when the server acts for the waiting player. */
  deadline?: number | null;
  waitingFor: PlayerId | null;
  /** Hot-seat: click a player to control them (trades / mortgages out of turn). */
  onPickPlayer?: (id: PlayerId) => void;
  bots?: PlayerId[];
  topRight?: React.ReactNode;
  /** Waiting for the server to answer the last action: action buttons are disabled. */
  busy?: boolean;
}

function Dice({ d }: { d: [number, number] | null }) {
  if (!d) return null;
  const pips: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  return (
    <div className="dice">
      {d.map((n, k) => (
        <div key={k} className="die">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={pips[n].includes(i) ? 'pip' : ''} />
          ))}
        </div>
      ))}
    </div>
  );
}

function Countdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return <span className={`countdown${left <= 10 ? ' hurry' : ''}`}>⏱ {left}s</span>;
}

export function GameView(props: GameViewProps) {
  const { view, legal, me, names, act, log, waitingFor } = props;
  const [selected, setSelected] = useState<number | null>(null);
  const [trading, setTrading] = useState(false);
  const [bid, setBid] = useState(0);
  const name = (id: PlayerId | null) => (id ? names[id] ?? id : 'Ngân hàng');
  const has = (t: Action['t']) => legal.find((a) => a.t === t);
  const ph = view.phase;
  const mePlayer = view.players.find((p) => p.id === me);
  const lastCard = useMemo(() => [...log].reverse().find((l) => l.card), [log]);
  const [shownCard, setShownCard] = useState<number | null>(null);
  useEffect(() => {
    if (!lastCard) return;
    setShownCard(lastCard.id);
    const t = setTimeout(() => setShownCard((x) => (x === lastCard.id ? null : x)), 6000);
    return () => clearTimeout(t);
  }, [lastCard?.id]);

  // Auction: keep the bid input above the current high bid.
  const high = ph.k === 'auction' ? ph.high?.amount ?? 0 : 0;
  useEffect(() => setBid(high + 10), [high, ph.k]);

  // D9: trade only in your own turn after rolling, or while you are the one in debt.
  const canOffer =
    !!me &&
    !mePlayer?.bankrupt &&
    !view.trade &&
    !view.winner &&
    ((ph.k === 'debt' && view.debts[0]?.debtor === me) || (view.turn.current === me && (ph.k === 'postRoll' || ph.k === 'buy')));
  const worth = (id: PlayerId) => netWorth(view as unknown as GameState, id);

  const center = (
    <div className="center-inner">
      <div className="brand">
        Vinapoly <small>Cờ Tỷ Phú</small>
      </div>
      {view.winner ? (
        <div className="banner win">🏆 {name(view.winner)} thắng!</div>
      ) : (
        <div className="banner">
          <span className="dot" style={{ background: waitingFor ? playerColor(waitingFor) : '#999' }} />
          {waitingFor === me ? 'Tới bạn' : `Đang chờ ${name(waitingFor)}`}
          {props.deadline ? <Countdown deadline={props.deadline} /> : null}
        </div>
      )}
      <Dice d={view.turn.lastDice} />

      {ph.k === 'buy' && (
        <div className="prompt">
          {name(view.turn.current)} dừng ở <b>{tileName(ph.tile)}</b>
          {isOwnable(BOARD[ph.tile]) && <> — giá {money((BOARD[ph.tile] as { price: number }).price)}</>}
        </div>
      )}
      {ph.k === 'auction' && (
        <div className="prompt">
          {ph.seller ? <>{name(ph.seller)} bán </> : 'Đấu giá '}
          <b>{tileName(ph.tile)}</b>: {ph.high ? `${name(ph.high.player)} đang trả ${money(ph.high.amount)}` : 'chưa ai trả'}
          <br />
          Tới lượt trả giá: <b>{name(ph.active[ph.turn])}</b> · còn lại {ph.active.map(name).join(', ')}
        </div>
      )}
      {ph.k === 'debt' && view.debts[0] && (
        <div className="prompt warn">
          {name(view.debts[0].debtor)} nợ {money(view.debts[0].amount)}. Bấm vào ô đất của mình để bán nhà, thế chấp hoặc
          đem đất ra đấu giá (không ai mua thì ngân hàng chào mua). Hết cách thì tuyên bố phá sản.
        </div>
      )}
      {ph.k === 'bankOffer' && (
        <div className="prompt">
          Không ai mua <b>{tileName(ph.tile)}</b>. Ngân hàng chào mua giá <b>{money(ph.amount)}</b>
          {ph.player !== me && <> — chờ {name(ph.player)} quyết định</>}.
        </div>
      )}
      {ph.k === 'pickTile' && (
        <div className="prompt">
          {name(ph.player)}: bấm chọn 1 ô của bạn trên bàn để {ph.reason === 'festival' ? 'mở Lễ hội' : 'gây sốt đất'} (thuê x2).
        </div>
      )}

      <fieldset className="actions" disabled={!!props.busy}>
        {has('roll') && (
          <button className="btn primary" onClick={() => act(has('roll')!)}>
            {mePlayer?.inJail ? 'Thử tung đôi' : 'Tung xúc xắc'}
          </button>
        )}
        {has('payJailFine') && (
          <button className="btn" onClick={() => act(has('payJailFine')!)}>
            Nộp phạt 50K
          </button>
        )}
        {has('useJailCard') && (
          <button className="btn" onClick={() => act(has('useJailCard')!)}>
            Dùng thẻ ra tù
          </button>
        )}
        {has('buy') && (
          <button className="btn primary" onClick={() => act(has('buy')!)}>
            Mua
          </button>
        )}
        {has('decline') && (
          <button className="btn" onClick={() => act(has('decline')!)}>
            {view.init.options.auction ? 'Không mua (đấu giá)' : 'Không mua'}
          </button>
        )}
        {ph.k === 'auction' && has('pass') && (
          <div className="bid-row">
            <input type="number" min={high + 1} max={mePlayer?.cash ?? 0} value={bid} onChange={(e) => setBid(Math.floor(Number(e.target.value) || 0))} />
            <button
              className="btn primary"
              disabled={bid <= high || bid > (mePlayer?.cash ?? 0)}
              onClick={() => act({ t: 'bid', player: me!, amount: bid })}
            >
              Trả {money(bid)}
            </button>
            <button className="btn" onClick={() => act(has('pass')!)}>
              Bỏ
            </button>
          </div>
        )}
        {has('acceptBankOffer') && (
          <button className="btn primary" onClick={() => act(has('acceptBankOffer')!)}>
            Bán cho ngân hàng
          </button>
        )}
        {has('declineBankOffer') && (
          <button className="btn" onClick={() => act(has('declineBankOffer')!)}>
            Giữ lại
          </button>
        )}
        {has('declareBankruptcy') && (
          <button className="btn danger" onClick={() => act(has('declareBankruptcy')!)}>
            Phá sản
          </button>
        )}
        {has('endTurn') && (
          <button className="btn primary" onClick={() => act(has('endTurn')!)}>
            Kết thúc lượt
          </button>
        )}
        {canOffer && (
          <button className="btn ghost" onClick={() => setTrading(true)}>
            Giao dịch…
          </button>
        )}
      </fieldset>

      {view.trade && (
        <div className="trade-offer">
          <b>{name(view.trade.from)}</b> → <b>{name(view.trade.to)}</b>: đưa {sideText(view.trade.give)}, đổi lấy {sideText(view.trade.get)}
          <div className="btn-row">
            {has('acceptTrade') && (
              <button className="btn primary small" onClick={() => act(has('acceptTrade')!)}>
                Đồng ý
              </button>
            )}
            {has('rejectTrade') && (
              <button className="btn small" onClick={() => act(has('rejectTrade')!)}>
                Từ chối
              </button>
            )}
            {has('cancelTrade') && (
              <button className="btn small" onClick={() => act(has('cancelTrade')!)}>
                Rút lại
              </button>
            )}
          </div>
        </div>
      )}

      <div className="log">
        {[...log].reverse().slice(0, 60).map((l) => (
          <div key={l.id} className={l.text.startsWith('—') ? 'log-turn' : ''}>
            {l.text}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="game">
      <div className="board-wrap">
        <Board
          view={view}
          selected={selected}
          onSelect={(t) => {
            const pick = legal.find((a) => a.t === 'pickTile' && a.tile === t);
            if (pick) act(pick);
            else setSelected(t);
          }}
        >
          {center}
        </Board>
      </div>

      <aside className="side">
        {props.topRight}
        {view.players.map((p) => {
          const tiles = OWNABLE_TILES.filter((t) => view.props[t].owner === p.id);
          return (
            <div
              key={p.id}
              className={`pcard${p.id === view.turn.current ? ' current' : ''}${p.bankrupt ? ' out' : ''}${p.id === me ? ' me' : ''}`}
              style={{ borderColor: playerColor(p.id) }}
              onClick={() => props.onPickPlayer?.(p.id)}
            >
              <div className="pc-head">
                <span className="token" style={{ background: playerColor(p.id) }} />
                <b>{name(p.id)}</b>
                {props.bots?.includes(p.id) && <span className="tag">bot</span>}
                {p.id === me && <span className="tag">bạn</span>}
                {p.inJail && <span className="tag warn">trong tù</span>}
                {p.bankrupt && <span className="tag">phá sản</span>}
                <span className="cash">{money(p.cash)}</span>
              </div>
              {!p.bankrupt && (
                <div className="pc-tiles">
                  {tiles.map((t) => (
                    <span
                      key={t}
                      className={`mini${view.props[t].mortgaged ? ' mortgaged' : ''}`}
                      title={BOARD[t].name}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelected(t);
                      }}
                      style={{ background: BOARD[t].kind === 'land' ? undefined : '#666' }}
                      data-group={BOARD[t].kind === 'land' ? (BOARD[t] as { group: string }).group : undefined}
                    >
                      {view.props[t].houses ? (view.props[t].houses === 5 ? 'K' : view.props[t].houses) : ''}
                    </span>
                  ))}
                  {p.jailCards.length > 0 && <span className="tag">thẻ ra tù ×{p.jailCards.length}</span>}
                  <span className="worth">Tài sản {money(worth(p.id))}</span>
                </div>
              )}
            </div>
          );
        })}
        <div className="bankinfo">
          Ngân hàng: {view.bank.houses} nhà · {view.bank.hotels} khách sạn
          {view.init.options.freeParkingPot && <> · Hũ {money(view.pot)}</>}
          {view.init.options.maxRounds && <> · Vòng {view.turn.round}/{view.init.options.maxRounds}</>}
        </div>
      </aside>

      {selected !== null && (
        <TileCard tile={selected} view={view} legal={legal} act={act} name={name} onClose={() => setSelected(null)} />
      )}
      {trading && me && <TradeDialog view={view} me={me} name={name} act={act} onClose={() => setTrading(false)} />}
      {lastCard?.card && shownCard === lastCard.id && (
        <div className="modal-backdrop" onClick={() => setShownCard(null)}>
          <div className={`modal card-pop deck-${CARD_BY_ID[lastCard.card].deck}`}>
            <div className="card-deck">{CARD_BY_ID[lastCard.card].deck === 'chance' ? 'CƠ HỘI' : 'KHÍ VẬN'}</div>
            <p>{CARD_BY_ID[lastCard.card].text}</p>
            <button className="btn" onClick={() => setShownCard(null)}>
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
