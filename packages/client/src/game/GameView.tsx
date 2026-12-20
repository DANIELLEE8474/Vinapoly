import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOARD,
  CARD_BY_ID,
  ECONOMY,
  OWNABLE_TILES,
  actionCost,
  isOwnable,
  netWorth,
  type Action,
  type DeckId,
  type GameState,
  type PlayerId,
  type PlayerView,
} from '@vinapoly/engine';
import { Board, usePawnHops } from './Board';
import { cardText, money, playerColor, tileName, setLandmarkNames } from './format';
import { Avatar } from './characters';
import { TileCard } from './TileCard';
import { TradeDialog, sideText } from './TradeDialog';
import { PayDialog } from './Notes';
import { MyHud } from './MyHud';
import { IconChance, IconEnvelope, IconTrophy, IconTurn } from './Icons';
import { useBoardView, type BoardMode } from './view3d';
import { PIECE_SETS, usePieceSet, type PieceSet } from './pieceSets';
import { Dice3D } from './Dice3D';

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
  /** D60: each seat's character (avatar and pawn); a seat without one keeps its colour token / CSS pawn. */
  characters?: Record<PlayerId, string | undefined>;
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
  /** "Thoát" (bottom left, GitHub #6): leaves the game after a confirmation. */
  onExit: () => void;
  /** What leaving means, shown in the confirmation. */
  exitNote: string;
}

const DECK_LABEL = { chance: 'Cơ hội', chest: 'Khí vận' } as const;

/** One deck in the board centre: a card-shaped rectangle with room for artwork later (GitHub #3, #5). */
function DeckCard({ deck, count, drawing, canDraw, onDraw }: { deck: DeckId; count: number; drawing: boolean; canDraw: boolean; onDraw: () => void }) {
  return (
    <button
      type="button"
      className={`deck-card deck-${deck}${drawing ? ' drawing' : ''}${canDraw ? ' can-draw' : ''}`}
      disabled={!canDraw}
      onClick={onDraw}
      aria-label={canDraw ? `Rút thẻ ${DECK_LABEL[deck]}` : DECK_LABEL[deck]}
      title={`${DECK_LABEL[deck]} · còn ${count} thẻ`}
    >
      <span className="deck-art" aria-hidden>
        {deck === 'chance' ? <IconChance /> : <IconEnvelope />}
      </span>
      <span className="deck-name">{DECK_LABEL[deck].toUpperCase()}</span>
      {drawing && <span className="deck-hint">{canDraw ? 'Bấm để rút' : 'Đang rút…'}</span>}
    </button>
  );
}

/** Close on Escape while mounted. */
function useEscape(onEscape: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscape();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onEscape]);
}

/** Card text: the story, then each condition ("Đất có chủ: ...", "Đất trống: ...") on its own line, label in bold. */
function CardText({ text }: { text: string }) {
  const [story, ...conds] = text.split('\n');
  return (
    <>
      <p>{story}</p>
      {conds.length > 0 && (
        <div className="card-conds">
          {conds.map((line, i) => {
            const k = line.indexOf(':');
            return (
              <div key={i} className="card-cond">
                {k > 0 ? (
                  <>
                    <b>{line.slice(0, k + 1)}</b>
                    {line.slice(k + 1)}
                  </>
                ) : (
                  line
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/** A drawn card, shown to everyone; closes only with Esc, the X or "Đóng" (GitHub #5). */
function CardPopup({ card, onClose }: { card: string; onClose: () => void }) {
  useEscape(onClose);
  const c = CARD_BY_ID[card];
  if (!c) return null;
  return (
    <div className="modal-backdrop">
      <div className={`modal card-pop deck-${c.deck}`} role="dialog" aria-modal="true">
        <button type="button" className="modal-x" aria-label="Đóng thẻ" onClick={onClose}>
          ×
        </button>
        <span className="card-icon" aria-hidden>
          {c.deck === 'chance' ? <IconChance /> : <IconEnvelope />}
        </span>
        <div className="card-deck">{DECK_LABEL[c.deck].toUpperCase()}</div>
        <CardText text={cardText(card)} />
        <button className="btn" onClick={onClose}>
          Đóng
        </button>
      </div>
    </div>
  );
}

function ExitConfirm({ note, onStay, onLeave }: { note: string; onStay: () => void; onLeave: () => void }) {
  useEscape(onStay);
  return (
    <div className="modal-backdrop" onClick={onStay}>
      <div className="modal confirm" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>Thoát khỏi ván?</h3>
        <p>{note}</p>
        <div className="btn-row">
          <button className="btn primary" autoFocus onClick={onStay}>
            Ở lại
          </button>
          <button className="btn danger" onClick={onLeave}>
            Thoát
          </button>
        </div>
      </div>
    </div>
  );
}

/** 2D / 3D switch and, in 3D, the turn button: top of the side column; on phones above the board. */
function ViewSwitch({
  mode,
  onMode,
  onTurn,
  where,
  pieces,
  onPieces,
}: {
  mode: BoardMode;
  onMode: (m: BoardMode) => void;
  onTurn: () => void;
  where: 'side' | 'top';
  pieces: PieceSet | null;
  onPieces: (id: string) => void;
}) {
  // D53: the 3D board's building set, cycling through the game's own buildings and the sets.
  const ids = ['', ...PIECE_SETS.map((p) => p.id)];
  const next = ids[(ids.indexOf(pieces?.id ?? '') + 1) % ids.length];
  return (
    <div className={`view-switch at-${where}`}>
      <div className="seg" role="group" aria-label="Kiểu bàn cờ">
        {(['2d', '3d'] as const).map((m) => (
          <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => onMode(m)}>
            {m.toUpperCase()}
          </button>
        ))}
      </div>
      {mode === '3d' && (
        <button type="button" className="turn-btn" onClick={onTurn} title="Xoay bàn cờ 90°">
          <IconTurn /> Xoay bàn
        </button>
      )}
      {mode === '3d' && (
        <button type="button" className="turn-btn pieces-btn" onClick={() => onPieces(next)} title="Đổi bộ nhà / khách sạn trên bàn 3D">
          Nhà: {pieces?.name ?? 'Cơ bản'}
        </button>
      )}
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

const DEBT_REASONS: Record<string, string> = {
  rent: 'tiền thuê',
  tax: 'thuế',
  card: 'theo thẻ',
  repairs: 'sửa nhà',
  jailFine: 'phạt ra tù',
  interest: 'lãi đất thế chấp',
  auction: 'tiền đấu giá',
};

function payTitle(a: Action, name: (id: PlayerId | null) => string, view: PlayerView): string {
  switch (a.t) {
    case 'buy':
      return view.phase.k === 'buy' ? `Mua ${tileName(view.phase.tile)}` : 'Mua đất';
    case 'build':
      return `Xây nhà ở ${tileName(a.tile)}`;
    case 'unmortgage':
      return `Chuộc ${tileName(a.tile)}`;
    case 'payJailFine':
      return 'Nộp phạt ra tù';
    default:
      return name(a.player);
  }
}

function debtTitle(d: PlayerView['debts'][number], name: (id: PlayerId | null) => string): string {
  const why = DEBT_REASONS[d.reason] ?? d.reason;
  if (d.payees) return `Trả mỗi người chơi (${why})`;
  return d.creditor ? `Trả ${why} cho ${name(d.creditor)}` : `Trả ${why} cho ngân hàng`;
}

export function GameView(props: GameViewProps) {
  const { view, legal, me, names, waitingFor } = props;
  setLandmarkNames(!!view.init.options.landmarkNames);
  // Pawns hop tile by tile; what a move caused (log lines, prompts, a drawn card, the buttons) waits until they land.
  const pawns = usePawnHops(view.players);
  const moving = pawns.moving;
  // The dice: a fresh roll throws the 3D dice (or tumbles the 2D ones); the table waits for them to rest.
  const rollCount = view.log.filter((l) => l.action.t === 'roll').length;
  const lastDice = view.turn.lastDice;
  const diceKey = `${rollCount}:${lastDice ? `${lastDice[0]}-${lastDice[1]}` : 'none'}`;
  const [rolling, setRolling] = useState(false);
  const prevDiceKey = useRef(diceKey);
  useEffect(() => {
    if (diceKey === prevDiceKey.current) return;
    prevDiceKey.current = diceKey;
    if (!lastDice) return;
    setRolling(true);
    const safety = setTimeout(() => setRolling(false), 3400);
    return () => clearTimeout(safety);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diceKey]);
  const onDiceLand = useCallback(() => setRolling(false), []);
  const held = moving || rolling;
  const settledId = useRef(0);
  if (!moving) settledId.current = props.log[props.log.length - 1]?.id ?? 0;
  const log = useMemo(() => (moving ? props.log.filter((l) => l.id <= settledId.current) : props.log), [props.log, moving]);
  const [selected, setSelected] = useState<number | null>(null);
  const [trading, setTrading] = useState(false);
  const [bid, setBid] = useState(0);
  const name = (id: PlayerId | null) => (id ? names[id] ?? id : 'Ngân hàng');
  const has = (t: Action['t']) => legal.find((a) => a.t === t);
  const ph = view.phase;
  const mePlayer = view.players.find((p) => p.id === me);
  // D31: a player who picks notes chooses them before buying, building, lifting a mortgage or paying the fine,
  // and when the game asks them to pay (phase 'pay'). Auto-pay sends the notes the legal action already carries.
  const picksNotes = !!view.init.options.chooseNotes && !!mePlayer && !mePlayer.autoPay;
  const [paying, setPaying] = useState<Action | null>(null);
  const act = (a: Action) => {
    if (picksNotes && a.player === me && (a.t === 'buy' || a.t === 'build' || a.t === 'unmortgage' || a.t === 'payJailFine')) {
      setPaying(a);
      return;
    }
    props.act(a);
  };
  const setAutoPay = (on: boolean) => me && props.act({ t: 'setAutoPay', player: me, on });
  const lastCard = useMemo(() => [...log].reverse().find((l) => l.card), [log]);
  const [shownCard, setShownCard] = useState<number | null>(null);
  useEffect(() => {
    if (lastCard) setShownCard(lastCard.id);
  }, [lastCard?.id]);
  const [confirmExit, setConfirmExit] = useState(false);
  // GitHub #2: only what happened in the current turn, newest last.
  const turnLog = useMemo(() => {
    let start = 0;
    for (let i = log.length - 1; i >= 0; i--)
      if (log[i].text.startsWith('—')) {
        start = i;
        break;
      }
    return log.slice(start).slice(-40);
  }, [log]);
  const turnLogBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = turnLogBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turnLog]);
  const draw = has('drawCard');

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

  const boardView = useBoardView();
  const [pieces, setPieces] = usePieceSet();
  const is3d = boardView.mode === '3d';
  const deckChest = (
    <DeckCard
      deck="chest"
      count={view.decks.chest}
      drawing={!held && ph.k === 'draw' && ph.deck === 'chest'}
      canDraw={!held && !!draw && ph.k === 'draw' && ph.deck === 'chest' && !props.busy}
      onDraw={() => draw && act(draw)}
    />
  );
  const deckChance = (
    <DeckCard
      deck="chance"
      count={view.decks.chance}
      drawing={!held && ph.k === 'draw' && ph.deck === 'chance'}
      canDraw={!held && !!draw && ph.k === 'draw' && ph.deck === 'chance' && !props.busy}
      onDraw={() => draw && act(draw)}
    />
  );
  const brand = (
    <div className="brand">
      Vinapoly <small>Cờ Tỷ Phú</small>
    </div>
  );
  const banner = view.winner ? (
    <div className="banner win">
      <IconTrophy /> {name(view.winner)} thắng!
    </div>
  ) : (
    <div className="banner">
      <span className="dot" style={{ background: waitingFor ? playerColor(waitingFor) : '#999' }} />
      {waitingFor === me ? 'Tới bạn' : `Đang chờ ${name(waitingFor)}`}
      {props.deadline ? <Countdown deadline={props.deadline} /> : null}
    </div>
  );
  // What to do now: prompts, buttons and a pending trade (on the board in 2D, floating over it in 3D).
  const controls = (
    <>
      {!held && ph.k === 'draw' && (
        <div className="prompt">
          {draw ? (
            <>
              Bạn dừng ở <b>{DECK_LABEL[ph.deck]}</b>: bấm vào thẻ {DECK_LABEL[ph.deck]} đang sáng để rút.
            </>
          ) : (
            <>
              {name(view.turn.current)} dừng ở <b>{DECK_LABEL[ph.deck]}</b> và đang rút thẻ.
            </>
          )}
        </div>
      )}
      {!held && ph.k === 'buy' && (
        <div className="prompt">
          {name(view.turn.current)} dừng ở <b>{tileName(ph.tile)}</b>
          {isOwnable(BOARD[ph.tile]) && <> — giá {money((BOARD[ph.tile] as { price: number }).price)}</>}
        </div>
      )}
      {!held && ph.k === 'auction' && (
        <div className="prompt">
          {ph.seller ? <>{name(ph.seller)} bán </> : 'Đấu giá '}
          <b>{tileName(ph.tile)}</b>: {ph.high ? `${name(ph.high.player)} đang trả ${money(ph.high.amount)}` : 'chưa ai trả'}
          <br />
          Tới lượt trả giá: <b>{name(ph.active[ph.turn])}</b> · còn lại {ph.active.map(name).join(', ')}
        </div>
      )}
      {!held && ph.k === 'debt' && view.debts[0] && (
        <div className="prompt warn">
          {name(view.debts[0].debtor)} nợ {money(view.debts[0].amount)}. Bấm vào ô đất của mình để bán nhà, thế chấp hoặc
          đem đất ra đấu giá (không ai mua thì ngân hàng chào mua). Hết cách thì tuyên bố phá sản.
        </div>
      )}
      {!held && ph.k === 'pay' && view.debts[0] && view.debts[0].debtor !== me && (
        <div className="prompt">
          {name(view.debts[0].debtor)} đang đếm tiền trả {money(view.debts[0].amount)}…
        </div>
      )}
      {!held && ph.k === 'bankOffer' && (
        <div className="prompt">
          Không ai mua <b>{tileName(ph.tile)}</b>. Ngân hàng chào mua giá <b>{money(ph.amount)}</b>
          {ph.player !== me && <> — chờ {name(ph.player)} quyết định</>}.
        </div>
      )}
      {!held && ph.k === 'pickTile' && (
        <div className="prompt">
          {name(ph.player)}: bấm chọn 1 ô của bạn trên bàn để {ph.reason === 'festival' ? 'mở Lễ hội' : 'gây sốt đất'} (thuê x2).
        </div>
      )}

      <fieldset className="actions" disabled={!!props.busy || held} style={held ? { visibility: 'hidden' } : undefined}>
        {has('roll') && (
          <button className="btn primary" onClick={() => act(has('roll')!)}>
            {mePlayer?.inJail ? 'Thử tung đôi' : 'Tung xúc xắc'}
          </button>
        )}
        {has('payJailFine') && (
          <button className="btn" onClick={() => act(has('payJailFine')!)}>
            Nộp phạt {money(ECONOMY.jailFine)}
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
            <input type="number" min={high + 10} step={10} max={mePlayer?.cash ?? 0} value={bid} onChange={(e) => setBid(Math.round((Number(e.target.value) || 0) / 10) * 10)} />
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
        {view.init.options.buildOnVisit && has('build') && (() => {
          const b = has('build') as Extract<Action, { t: 'build' }>;
          const t = BOARD[b.tile];
          const cost = t.kind === 'land' ? t.houseCost : 0;
          return (
            <button className="btn primary" onClick={() => act(b)}>
              {view.props[b.tile]?.houses === 4 ? 'Nâng lên khách sạn' : `Xây nhà thứ ${(view.props[b.tile]?.houses ?? 0) + 1}`} ở {tileName(b.tile)} (−{money(cost)})
            </button>
          );
        })()}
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
    </>
  );

  const center = is3d ? (
    // 3D: only the decks and the name lie on the board; the rest floats (see `float`).
    <div className="center-inner">
      <div className="center-top">
        {deckChest}
        <div className="center-mid">{brand}</div>
        {deckChance}
      </div>
    </div>
  ) : (
    <div className="center-inner">
      <div className="center-top">
        {deckChest}
        <div className="center-mid">
          {brand}
          {banner}
          <div className="dice-stage">
            <Dice3D dice={lastDice} rollKey={diceKey} onLand={onDiceLand} />
          </div>
        </div>
        {deckChance}
      </div>
      {controls}
    </div>
  );
  const float = (
    <div className="float-panel">
      {banner}
      <div className="dice-stage">
        <Dice3D dice={lastDice} rollKey={diceKey} onLand={onDiceLand} />
      </div>
      {controls}
    </div>
  );

  // The players' cards: in the side column on the 2D board; on the 3D board (PO 2026-12-20, as the Katan table's
  // medallions) a compact strip floating over the board's far edge, so the board can take the room.
  const playerCards = (
    <>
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
              <Avatar character={props.characters?.[p.id]} color={playerColor(p.id)} />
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
                    className={`land-chip${view.props[t].mortgaged ? ' mortgaged' : ''}`}
                    title={view.props[t].mortgaged ? `${tileName(t)} (thế chấp)` : tileName(t)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelected(t);
                    }}
                  >
                    <span
                      className="mini"
                      style={{ background: BOARD[t].kind === 'land' ? undefined : '#666' }}
                      data-group={BOARD[t].kind === 'land' ? (BOARD[t] as { group: string }).group : undefined}
                    >
                      {view.props[t].houses ? (view.props[t].houses === 5 ? 'K' : view.props[t].houses) : ''}
                    </span>
                    <span className="land-name">{tileName(t)}</span>
                  </span>
                ))}
              </div>
            )}
            {!p.bankrupt && (
              <div className="pc-foot">
                {p.jailCards.length > 0 && <span className="tag">thẻ ra tù ×{p.jailCards.length}</span>}
                <span className="worth">Tài sản {money(worth(p.id))}</span>
              </div>
            )}
          </div>
        );
      })}
    </>
  );

  return (
    <div className={`game${is3d ? ' g3d' : ''}`}>
      <div className="board-wrap">
        {is3d && <div className="pstrip">{playerCards}</div>}
        <ViewSwitch where="top" mode={boardView.mode} onMode={boardView.setMode} onTurn={boardView.turn} pieces={pieces} onPieces={setPieces} />
        <Board
          view={view}
          pawns={pawns}
          mode={boardView.mode}
          spin={boardView.spin}
          pieces={pieces}
          characters={props.characters}
          float={float}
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
        <div className="side-scroll">
          <ViewSwitch where="side" mode={boardView.mode} onMode={boardView.setMode} onTurn={boardView.turn} pieces={pieces} onPieces={setPieces} />
          {props.topRight}
          {!is3d && playerCards}
          <div className="bankinfo">
            Ngân hàng: {view.bank.houses} nhà · {view.bank.hotels} khách sạn
            {view.init.options.freeParkingPot && <> · Hũ {money(view.pot)}</>}
            {view.init.options.maxRounds && <> · Vòng {view.turn.round}/{view.init.options.maxRounds}</>}
          </div>
        </div>
        <div className="turn-log" ref={turnLogBox} aria-label="Diễn biến lượt này">
          {turnLog.map((l) => (
            <div key={l.id} className={l.text.startsWith('—') ? 'log-turn' : ''}>
              {l.text}
            </div>
          ))}
        </div>
        {me && <MyHud view={view} me={me} name={name} character={props.characters?.[me]} worth={worth(me)} onTile={setSelected} onAutoPay={setAutoPay} />}
      </aside>

      <button className="btn exit-btn" onClick={() => setConfirmExit(true)}>
        Thoát
      </button>
      {confirmExit && (
        <ExitConfirm
          note={props.exitNote}
          onStay={() => setConfirmExit(false)}
          onLeave={() => {
            setConfirmExit(false);
            props.onExit();
          }}
        />
      )}

      {selected !== null && (
        <TileCard tile={selected} view={view} legal={legal} act={act} name={name} onClose={() => setSelected(null)} />
      )}
      {trading && me && <TradeDialog view={view} me={me} name={name} act={act} onClose={() => setTrading(false)} />}
      {paying && mePlayer && (
        <PayDialog
          title={payTitle(paying, name, view)}
          amount={actionCost(view as unknown as GameState, paying) ?? 0}
          wallet={mePlayer.notes}
          onPay={(notes) => {
            props.act({ ...paying, notes } as Action);
            setPaying(null);
          }}
          onCancel={() => setPaying(null)}
        />
      )}
      {!held && ph.k === 'pay' && view.debts[0]?.debtor === me && mePlayer && (
        <PayDialog
          key={`${view.log.length}`}
          title={debtTitle(view.debts[0], name)}
          amount={view.debts[0].amount}
          wallet={mePlayer.notes}
          onPay={(notes) => props.act({ t: 'pay', player: me!, notes })}
          onAutoPay={() => setAutoPay(true)}
        />
      )}
      {lastCard?.card && shownCard === lastCard.id && <CardPopup card={lastCard.card} onClose={() => setShownCard(null)} />}
    </div>
  );
}
