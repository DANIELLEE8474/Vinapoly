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
import { TileCard } from './TileCard';
import { TradeDialog, sideText } from './TradeDialog';
import { PayDialog } from './Notes';
import { MyHud } from './MyHud';
import { Dice3D } from './Dice3D';
import { HelpDialog } from './HelpDialog';
import { SoundDialog } from './SoundDialog';
import { ReactionLayer } from './ReactionLayer';
import { PlayerAvatar } from './Pawn';
import { DECK_BACK, ICON } from './art';
import type { FloatingReaction } from './reactions';

export type LogTone = 'good' | 'bad' | 'gold' | 'info';

export interface LogLine {
  id: number;
  text: string;
  card?: string;
  /** Colour of the event banner / feed for this line. */
  tone?: LogTone;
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
  /** "Thoát" (bottom left, GitHub #6): leaves the game after a confirmation. */
  onExit: () => void;
  /** What leaving means, shown in the confirmation. */
  exitNote: string;
  /** Floating emoji reactions from other players (online). */
  reactions?: FloatingReaction[];
}

const DECK_LABEL = { chance: 'Cơ hội', chest: 'Khí vận' } as const;

/** One deck in the board centre: its painted card back (D44) with the deck's name (GitHub #3, #5). */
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
      <img className="deck-back" src={DECK_BACK[deck]} alt="" draggable={false} />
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

/** A drawn card, shown to everyone; closes only with Esc, the X or "Dùng" (GitHub #5). */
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
        <img className="card-pop-back" src={DECK_BACK[c.deck]} alt="" draggable={false} />
        <div className="card-deck">{DECK_LABEL[c.deck].toUpperCase()}</div>
        <CardText text={cardText(card)} />
        <button className="btn" onClick={onClose}>
          Dùng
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

function Countdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return <span className={`countdown${left <= 10 ? ' hurry' : ''}`}>· {left}s</span>;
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
  const [helpOpen, setHelpOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [bid, setBid] = useState(0);
  const name = (id: PlayerId | null) => (id ? names[id] ?? id : 'Ngân hàng');
  const has = (t: Action['t']) => legal.find((a) => a.t === t);
  const ph = view.phase;
  const mePlayer = view.players.find((p) => p.id === me);
  const myTurn = view.turn.current === me;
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
      if (log[i].text.startsWith('-')) {
        start = i;
        break;
      }
    return log.slice(start).slice(-60);
  }, [log]);
  const turnLogBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = turnLogBox.current;
    if (el && logOpen) el.scrollTop = el.scrollHeight;
  }, [turnLog, logOpen]);
  const draw = has('drawCard');

  // Latest event: a small banner slides in over the board centre, then fades (silent on first mount).
  const lastLine = props.log[props.log.length - 1];
  const [flash, setFlash] = useState<{ id: number; text: string; tone?: LogTone } | null>(null);
  const flashSeen = useRef<number | null>(null);
  useEffect(() => {
    if (!lastLine) return;
    if (flashSeen.current === null) {
      flashSeen.current = lastLine.id;
      return;
    }
    if (flashSeen.current === lastLine.id) return;
    flashSeen.current = lastLine.id;
    if (lastLine.text.startsWith('-')) {
      setFlash(null);
      return;
    }
    setFlash({ id: lastLine.id, text: lastLine.text, tone: lastLine.tone });
    const t = setTimeout(() => setFlash((f) => (f?.id === lastLine.id ? null : f)), 3800);
    return () => clearTimeout(t);
  }, [lastLine?.id]);

  // Auction: keep the bid input above the current high bid.
  const high = ph.k === 'auction' ? ph.high?.amount ?? 0 : 0;
  useEffect(() => setBid(high + 10), [high, ph.k]);
  const bidProblem = bid <= high ? `Phải trả trên ${money(high)}` : bid > (mePlayer?.cash ?? 0) ? 'Không được trả quá tiền mặt đang có' : null;

  // D9: trade only in your own turn after rolling, or while you are the one in debt.
  const canOffer =
    !!me &&
    !mePlayer?.bankrupt &&
    !view.trade &&
    !view.winner &&
    ((ph.k === 'debt' && view.debts[0]?.debtor === me) || (myTurn && (ph.k === 'postRoll' || ph.k === 'buy')));
  const worth = (id: PlayerId) => netWorth(view as unknown as GameState, id);

  // One line under the dice telling the player what to do right now.
  const guidance = (): string => {
    if (view.winner) return `${name(view.winner)} đã thắng ván này.`;
    if (rolling) return 'Đang tung xúc xắc…';
    if (moving) return 'Đang di chuyển…';
    switch (ph.k) {
      case 'preRoll':
        if (!myTurn) return `Đang chờ ${name(view.turn.current)} tung xúc xắc.`;
        return mePlayer?.inJail
          ? 'Bạn đang trong tù: nộp phạt, dùng thẻ ra tù hoặc thử tung đôi.'
          : 'Đến lượt bạn: bấm Tung xúc xắc.';
      case 'draw':
        return myTurn ? 'Bấm vào bộ thẻ đang sáng để rút thẻ.' : `${name(view.turn.current)} đang rút thẻ.`;
      case 'buy': {
        const t = BOARD[ph.tile];
        const price = isOwnable(t) ? ` · giá ${money(t.price)}` : '';
        return myTurn
          ? `Bạn dừng ở ${tileName(ph.tile)}${price}: ${view.init.options.auction ? 'mua hoặc bỏ qua để đấu giá' : 'mua hoặc bỏ qua'}.`
          : `Đang chờ ${name(view.turn.current)} quyết định mua ${tileName(ph.tile)}.`;
      }
      case 'auction':
        return myTurn ? `Đấu giá ${tileName(ph.tile)}: trả giá cao hơn hoặc bỏ.` : `Đang đấu giá ${tileName(ph.tile)}.`;
      case 'debt': {
        const d = view.debts[0];
        if (!d) return '';
        return d.debtor === me
          ? `Bạn đang nợ ${money(d.amount)}: bấm vào đất của bạn để bán nhà, thế chấp hoặc đem đấu giá; hết cách thì Phá sản.`
          : `Đang chờ ${name(d.debtor)} xoay đủ ${money(d.amount)}.`;
      }
      case 'pay':
        return view.debts[0]?.debtor === me
          ? `Bạn cần trả ${money(view.debts[0].amount)}: chọn tờ tiền trong hộp thoại.`
          : `Đang chờ ${name(view.debts[0]?.debtor ?? null)} trả tiền.`;
      case 'bankOffer':
        return ph.player === me
          ? `Ngân hàng chào mua ${tileName(ph.tile)} giá ${money(ph.amount)}: bán hay giữ?`
          : `Đang chờ ${name(ph.player)} trả lời ngân hàng về ${tileName(ph.tile)}.`;
      case 'pickTile':
        return ph.player === me
          ? `Bấm chọn 1 ô đất của bạn để ${ph.reason === 'festival' ? 'mở Lễ hội' : 'gây Sốt đất'} (thuê ×2).`
          : `Đang chờ ${name(ph.player)} chọn ô cho ${ph.reason === 'festival' ? 'Lễ hội' : 'Sốt đất'}.`;
      case 'postRoll': {
        if (!myTurn) return `Đang chờ ${name(view.turn.current)} quản lý tài sản rồi kết thúc lượt.`;
        const visit = view.turn.visitBuild;
        if (visit !== undefined && has('build')) return `Bạn dừng ở ${tileName(visit)}: có thể xây thêm 1 cấp ở đó, hoặc Kết thúc lượt.`;
        return 'Bạn có thể xây nhà, giao dịch, thế chấp… rồi bấm Kết thúc lượt.';
      }
      default:
        return '';
    }
  };

  const center = (
    <div className="center-inner">
      <div className="center-top">
        <DeckCard
          deck="chest"
          count={view.decks.chest}
          drawing={!held && ph.k === 'draw' && ph.deck === 'chest'}
          canDraw={!held && !!draw && ph.k === 'draw' && ph.deck === 'chest' && !props.busy}
          onDraw={() => draw && act(draw)}
        />
        <div className="center-mid">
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
          <div className="dice-stage">
            <Dice3D dice={lastDice} rollKey={diceKey} onLand={onDiceLand} />
          </div>
        </div>
        <DeckCard
          deck="chance"
          count={view.decks.chance}
          drawing={!held && ph.k === 'draw' && ph.deck === 'chance'}
          canDraw={!held && !!draw && ph.k === 'draw' && ph.deck === 'chance' && !props.busy}
          onDraw={() => draw && act(draw)}
        />
      </div>

      <p className={`guidance${held ? ' waiting' : ''}`} aria-live="polite">
        {guidance()}
      </p>

      {flash && (
        <div key={flash.id} className={`event-flash tone-${flash.tone ?? 'info'}`} role="status">
          {flash.text}
        </div>
      )}

      {!held && ph.k === 'auction' && (
        <div className="prompt">
          {ph.seller ? `${name(ph.seller)} bán ` : 'Đấu giá '}
          <b>{tileName(ph.tile)}</b>: {ph.high ? `${name(ph.high.player)} đang trả ${money(ph.high.amount)}` : 'chưa ai trả'}
          <br />
          Tới lượt trả giá: <b>{name(ph.active[ph.turn])}</b> · còn lại {ph.active.map(name).join(', ')}
        </div>
      )}
      {!held && ph.k === 'debt' && view.debts[0] && <div className="prompt warn">Bấm vào ô đất của bạn để bán nhà, thế chấp hoặc đem đấu giá.</div>}
      {!held && ph.k === 'bankOffer' && (
        <div className="prompt">
          Không ai mua <b>{tileName(ph.tile)}</b>. Ngân hàng chào mua giá <b>{money(ph.amount)}</b>
          {ph.player !== me && ` · chờ ${name(ph.player)} quyết định`}.
        </div>
      )}

      <fieldset className="actions" disabled={!!props.busy || held} style={held ? { visibility: 'hidden' } : undefined}>
        {has('roll') && (
          <button className="btn primary" onClick={() => act(has('roll')!)}>
            <img className="btn-ico" src={ICON.roll} alt="" />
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
            <input
              type="number"
              min={high + 10}
              step={10}
              max={mePlayer?.cash ?? 0}
              value={bid}
              aria-label="Giá muốn trả"
              onChange={(e) => setBid(Math.round((Number(e.target.value) || 0) / 10) * 10)}
            />
            <button
              className="btn primary"
              disabled={bid <= high || bid > (mePlayer?.cash ?? 0)}
              title={bidProblem ?? undefined}
              onClick={() => act({ t: 'bid', player: me!, amount: bid })}
            >
              Trả {money(bid)}
            </button>
            <button className="btn" onClick={() => act(has('pass')!)}>
              Bỏ
            </button>
            {bidProblem && <span className="bid-hint">{bidProblem}</span>}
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
        {view.init.options.buildOnVisit &&
          has('build') &&
          (() => {
            const b = has('build') as Extract<Action, { t: 'build' }>;
            const t = BOARD[b.tile];
            const cost = t.kind === 'land' ? t.houseCost : 0;
            return (
              <button className="btn primary" onClick={() => act(b)}>
                <img className="btn-ico" src={ICON.build} alt="" />
                {view.props[b.tile]?.houses === 4 ? 'Nâng lên khách sạn' : `Xây nhà thứ ${(view.props[b.tile]?.houses ?? 0) + 1}`} ở {tileName(b.tile)} (−
                {money(cost)})
              </button>
            );
          })()}
        {has('endTurn') && (
          <button className="btn primary" onClick={() => act(has('endTurn')!)}>
            <img className="btn-ico" src={ICON.endTurn} alt="" />
            Kết thúc lượt
          </button>
        )}
        {canOffer && (
          <button className="btn ghost" onClick={() => setTrading(true)}>
            <img className="btn-ico" src={ICON.trade} alt="" />
            Giao dịch…
          </button>
        )}
      </fieldset>

      {view.trade && !held && (
        <div className="trade-offer">
          <b>{name(view.trade.from)}</b> ⇄ <b>{name(view.trade.to)}</b>: đưa {sideText(view.trade.give)}, đổi lấy {sideText(view.trade.get)}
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
    </div>
  );

  const lastTurnLine = turnLog[turnLog.length - 1];

  return (
    <div className="game">
      <div className="board-wrap">
        <Board
          view={view}
          pawns={pawns}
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
          <div className="game-tools">
            <button type="button" className="btn ghost small" onClick={() => setHelpOpen(true)}>
              Luật chơi
            </button>
            <button type="button" className="btn ghost small" onClick={() => setSoundOpen(true)}>
              Âm thanh
            </button>
          </div>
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
                  <PlayerAvatar seat={p.id} color={playerColor(p.id)} />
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
          <div className="bankinfo">
            Ngân hàng: {view.bank.houses} nhà · {view.bank.hotels} khách sạn
            {view.init.options.freeParkingPot && <> · Hũ {money(view.pot)}</>}
            {view.init.options.maxRounds && (
              <>
                {' '}
                · Vòng {view.turn.round}/{view.init.options.maxRounds}
              </>
            )}
          </div>
        </div>
        <section className={`turn-log-wrap${logOpen ? ' open' : ''}`}>
          <button type="button" className="log-head" aria-expanded={logOpen} onClick={() => setLogOpen((o) => !o)}>
            <span className="log-title">Diễn biến lượt này</span>
            <span className="log-count">{turnLog.length}</span>
            <span className="log-chev" aria-hidden>
              {logOpen ? '▾' : '▸'}
            </span>
          </button>
          {!logOpen && lastTurnLine && <div className="log-preview">{lastTurnLine.text}</div>}
          {logOpen && (
            <div className="turn-log" ref={turnLogBox} aria-label="Diễn biến lượt này">
              {turnLog.map((l) => (
                <div key={l.id} className={l.text.startsWith('-') ? 'log-turn' : `log-line tone-${l.tone ?? 'info'}`}>
                  {l.text}
                </div>
              ))}
            </div>
          )}
        </section>
        {me && <MyHud view={view} me={me} name={name} worth={worth(me)} onTile={setSelected} onAutoPay={setAutoPay} />}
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

      {props.reactions && <ReactionLayer items={props.reactions} />}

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
      {lastCard?.card && shownCard === lastCard.id && !held && <CardPopup card={lastCard.card} onClose={() => setShownCard(null)} />}
      {helpOpen && <HelpDialog options={{ ...view.init.options }} onClose={() => setHelpOpen(false)} />}
      {soundOpen && <SoundDialog onClose={() => setSoundOpen(false)} />}
    </div>
  );
}
