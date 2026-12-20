import { useEffect, useMemo, useRef, useState } from 'react';
import type { Action, GameOptions, PlayerId, PlayerView } from '@vinapoly/engine';
import { GameView, type LogLine } from '../game/GameView';
import { eventsToLines } from '../game/lines';
import { Avatar, CharacterPicker, characterMap, saveCharacter, savedCharacter } from '../game/characters';
import { PLAYER_COLORS } from '../game/format';
import { Connection, type RoomSettings, type SeatInfo, type ServerMsg } from '../net/connection';
import { OptionsEditor } from './OptionsEditor';

const ERRORS: Record<string, string> = {
  NO_ROOM: 'Không có phòng với mã này.',
  ROOM_FULL: 'Phòng đã đủ người.',
  ROOM_STARTED: 'Ván đã bắt đầu.',
  NOT_READY: 'Mọi người phải bấm Sẵn sàng.',
  NOT_ENOUGH: 'Cần ít nhất 2 người.',
  NOT_HOST: 'Chỉ chủ phòng làm được.',
  NO_CASH: 'Không đủ tiền.',
  CHOOSE_NOTES: 'Chọn các tờ tiền để trả.',
  BAD_NOTES: 'Tờ tiền không hợp lệ.',
  NOT_YOUR_NOTES: 'Bạn không có những tờ tiền đó.',
  NOT_ENOUGH_NOTES: 'Số tờ đã chọn chưa đủ tiền.',
  RATE_LIMIT: 'Bấm chậm lại chút.',
  NOT_YOUR_TURN: 'Chưa tới lượt bạn.',
  ROLL_FIRST: 'Tung xúc xắc trước đã.',
  WRONG_PHASE: 'Không làm được lúc này.',
  NOT_YOUR_BID: 'Chưa tới lượt bạn trả giá.',
  BID_TOO_LOW: 'Phải trả cao hơn giá hiện tại.',
  UNEVEN: 'Phải xây/bán đều trong nhóm màu.',
  NO_MONOPOLY: 'Cần sở hữu trọn nhóm màu.',
  NOT_VISITED: 'Chỉ xây được ở ô đất của mình vừa dừng, mỗi lần dừng 1 nhà.',
  MORTGAGED: 'Đất đang thế chấp: chuộc lại trước.',
  HAS_BUILDINGS: 'Phải bán hết nhà trước.',
  NO_HOUSES: 'Ngân hàng hết nhà.',
  NO_HOTELS: 'Ngân hàng hết khách sạn.',
  MUST_ROLL: 'Bạn tung đôi: phải tung tiếp.',
  TRADE_PENDING: 'Đang có một giao dịch khác chờ trả lời.',
  TRADE_STALE: 'Giao dịch không còn hợp lệ.',
  TRADE_FEES: 'Không đủ tiền trả 10% lãi cho đất thế chấp nhận về.',
  TRADE_BUILDINGS: 'Đất đang có nhà: phải bán nhà trước.',
  TRADE_CASH: 'Không đủ tiền cho giao dịch này.',
  BAD_TRADE: 'Giao dịch không hợp lệ.',
  BAD_NAME: 'Tên từ 1 đến 24 ký tự.',
  NAME_TAKEN: 'Trong phòng đã có người tên này (không phân biệt hoa thường). Quay lại và chọn tên khác.',
  NO_LOG: 'Không tìm thấy ván đã lưu này.',
  LOG_FINISHED: 'Ván này đã kết thúc, không chơi tiếp được.',
  BAD_LOG: 'Ván đã lưu không chạy lại được với luật hiện tại.',
  RESUMED: 'Ván chơi tiếp giữ nguyên số ghế và luật.',
};

export function Online({
  name,
  join,
  fromLog,
  onExit,
}: {
  name: string;
  /** Room code to join, or null to create a room. */
  join: string | null;
  /** Create the room from this saved game log (D29). */
  fromLog?: string;
  onExit: () => void;
}) {
  const connRef = useRef<Connection | null>(null);
  // Stable facade: messages sent before the socket exists are dropped (none are, in practice).
  const conn = useMemo(() => ({ send: (m: object) => connRef.current?.send(m) }), []);
  const [status, setStatus] = useState<'connecting' | 'open' | 'closed'>('connecting');
  const [room, setRoom] = useState<Extract<ServerMsg, { type: 'room' }> | null>(null);
  const [game, setGame] = useState<{ view: PlayerView; legal: Action[]; deadline: number | null; waitingFor: string | null } | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [chat, setChat] = useState<Array<{ from: string; text: string; at: number }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const sentJoin = useRef(false);
  const sentCharacter = useRef<string | null>(null);
  const roomRef = useRef(room);
  roomRef.current = room;

  const names = useMemo(() => {
    const out: Record<PlayerId, string> = {};
    for (const p of room?.players ?? []) if (p.seat) out[p.seat] = p.name;
    return out;
  }, [room]);
  const characters = useMemo(() => characterMap((room?.players ?? []).flatMap((p) => (p.seat ? [{ seat: p.seat, character: p.character }] : []))), [room]);
  const namesRef = useRef(names);
  namesRef.current = names;

  useEffect(() => {
    const c = new Connection(name);
    connRef.current = c;
    sentJoin.current = false;
    const offStatus = c.onStatus(setStatus);
    const off = c.on((m) => {
      switch (m.type) {
        case 'welcome':
          if (!sentJoin.current) {
            sentJoin.current = true;
            // The server re-attaches us if this token already holds a seat; otherwise create/join.
            setTimeout(() => {
              if (roomRef.current) return;
              conn.send(join ? { type: 'joinRoom', code: join } : fromLog ? { type: 'createRoom', fromLog } : { type: 'createRoom' });
            }, 150);
          }
          break;
        case 'room': {
          setRoom(m);
          // D60: wear this browser's saved character in a lobby that does not know it yet (once per room).
          const mine = m.you != null ? m.players[m.you] : null;
          if (!m.started && mine && !mine.character && sentCharacter.current !== m.code) {
            sentCharacter.current = m.code;
            conn.send({ type: 'setCharacter', character: savedCharacter() });
          }
          history.replaceState(null, '', `?room=${m.code}`);
          break;
        }
        case 'state':
          setBusy(false);
          setGame({ view: m.view, legal: m.legal, deadline: m.deadline, waitingFor: m.waitingFor });
          break;
        case 'events':
          setLog((l) => [...l, ...eventsToLines(m.events, (id) => (id ? namesRef.current[id] ?? id : 'Ngân hàng'))].slice(-300));
          break;
        case 'chat':
          setChat((c) => [...c, m].slice(-50));
          break;
        case 'left':
          setRoom(null);
          setGame(null);
          break;
        case 'error':
          setBusy(false);
          setError(ERRORS[m.code] ?? `Không thực hiện được (${m.code}).`);
          break;
      }
    });
    return () => {
      off();
      offStatus();
      c.close();
      connRef.current = null;
    };
  }, []);

  const leave = () => {
    conn.send({ type: 'leaveRoom' });
    history.replaceState(null, '', location.pathname);
    onExit();
  };

  const me = room?.you != null ? room.players[room.you] : null;
  const isHost = !!me?.host;

  const chatBox = (
    <div className="chat">
      <div className="chat-lines">
        {chat.map((c, i) => (
          <div key={i}>
            <b>{c.from}:</b> {c.text}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) conn.send({ type: 'chat', text: draft });
          setDraft('');
        }}
      >
        <input value={draft} maxLength={300} placeholder="Nhắn gì đó…" onChange={(e) => setDraft(e.target.value)} />
      </form>
    </div>
  );

  const toast = error && (
    <div className="toast" onClick={() => setError(null)}>
      {error}
    </div>
  );
  const statusBar = status !== 'open' && <div className="net-status">{status === 'connecting' ? 'Đang kết nối…' : 'Mất kết nối, đang thử lại…'}</div>;

  if (room?.started && game) {
    return (
      <>
        {toast}
        {statusBar}
        <GameView
          view={game.view}
          legal={game.legal}
          me={me?.seat ?? null}
          names={names}
          characters={characters}
          act={(a) => {
            setBusy(true);
            conn.send({ type: 'action', action: a });
          }}
          busy={busy}
          log={log}
          deadline={game.deadline}
          waitingFor={game.waitingFor}
          bots={room.players.filter((p) => p.bot && p.seat).map((p) => p.seat!)}
          onExit={leave}
          exitNote={
            room.players.some((p, i) => i !== room.you && !p.bot && p.connected)
              ? `Bạn sẽ rời phòng ${room.code}. Ghế của bạn vẫn được giữ: vào lại bằng mã phòng trong 2 phút, sau đó bot chơi thay.`
              : `Bạn là người chơi thật cuối cùng: phòng ${room.code} sẽ đóng và ván được lưu lại. Muốn chơi tiếp thì chọn ván này ở mục "Chơi tiếp ván đã lưu" ngoài màn hình chính.`
          }
          topRight={
            <>
              <div className="topbar">
                <span>
                  Phòng <b>{room.code}</b>
                </span>
              </div>
              {room.players.some((p) => !p.connected) && (
                <div className="muted small">
                  Mất kết nối:{' '}
                  {room.players
                    .filter((p) => !p.connected)
                    .map((p) => (p.standIn ? `${p.name} (bot chơi thay)` : p.name))
                    .join(', ')}
                  . Có 2 phút để vào lại, sau đó bot chơi thay.
                </div>
              )}
              {chatBox}
            </>
          }
        />
      </>
    );
  }

  return (
    <div className="page">
      {toast}
      {statusBar}
      <div className="panel lobby">
        {!room ? (
          <p>{status === 'open' ? 'Đang vào phòng…' : 'Đang kết nối tới server…'}</p>
        ) : (
          <Lobby room={room} isHost={isHost} send={(m) => conn.send(m)} />
        )}
        <div className="btn-row">
          <button className="btn ghost" onClick={leave}>
            Quay lại
          </button>
        </div>
        {room && chatBox}
      </div>
    </div>
  );
}

function Lobby({
  room,
  isHost,
  send,
}: {
  room: Extract<ServerMsg, { type: 'room' }>;
  isHost: boolean;
  send: (m: object) => void;
}) {
  const me = room.you != null ? room.players[room.you] : null;
  const s: RoomSettings = room.settings;
  const link = `${location.origin}${location.pathname}?room=${room.code}`;
  const update = (patch: Partial<RoomSettings>) => send({ type: 'updateSettings', settings: patch });
  return (
    <>
      <h2>
        Phòng <span className="code">{room.code}</span>
      </h2>
      <p className="muted">
        Gửi mã phòng hoặc link cho bạn bè: <code>{link}</code>
      </p>
      {room.resume && (
        <p className="resume-note">
          Chơi tiếp ván đã lưu (đang ở vòng {room.resume.round}). Ghế cũ: {room.resume.players.map((p) => p.name + (p.bot ? ' (bot)' : '')).join(', ')}.
          Ai vào phòng với đúng tên cũ sẽ ngồi lại ghế đó; ghế không ai ngồi thì bot chơi thay.
        </p>
      )}
      <ul className="seats">
        {room.players.map((p: SeatInfo, i) => (
          <li key={i}>
            <Avatar character={p.character} color={PLAYER_COLORS[i % PLAYER_COLORS.length]} />
            <b>{p.name}</b>
            {p.host && <span className="tag">chủ phòng</span>}
            {p.bot && <span className="tag">bot</span>}
            {!p.connected && <span className="tag warn">{p.standIn ? 'bot chơi thay' : 'mất kết nối'}</span>}
            <span className={`tag ${p.ready || p.host ? 'ok' : ''}`}>{p.host ? '' : p.ready ? 'sẵn sàng' : 'chưa sẵn sàng'}</span>
            {isHost && i !== room.you && (
              <button className="btn ghost small" onClick={() => send({ type: 'kick', index: i })}>
                Mời ra
              </button>
            )}
          </li>
        ))}
        {Array.from({ length: s.maxPlayers - room.players.length }, (_, i) => (
          <li key={`e${i}`} className="muted">
            (trống)
          </li>
        ))}
      </ul>
      {me && (
        <div className="field">
          Con giáp của bạn
          <CharacterPicker
            value={me.character}
            onChange={(c) => {
              saveCharacter(c);
              send({ type: 'setCharacter', character: c });
            }}
          />
        </div>
      )}
      <div className="btn-row">
        {!isHost && me && (
          <button className="btn primary" onClick={() => send({ type: 'setReady', ready: !me.ready })}>
            {me.ready ? 'Huỷ sẵn sàng' : 'Sẵn sàng'}
          </button>
        )}
        {isHost && (
          <>
            <button className="btn" disabled={room.players.length >= s.maxPlayers} onClick={() => send({ type: 'addBot', level: 'normal' })}>
              + Bot
            </button>
            <button className="btn primary" disabled={!room.resume && room.players.length < 2} onClick={() => send({ type: 'startGame' })}>
              {room.resume ? 'Chơi tiếp' : 'Bắt đầu'}
            </button>
          </>
        )}
      </div>
      <h3>Cài đặt phòng</h3>
      <div className="options">
        <label className="opt">
          <span>Số người tối đa</span>
          <select disabled={!isHost || !!room.resume} value={s.maxPlayers} onChange={(e) => update({ maxPlayers: Number(e.target.value) })}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="opt">
          <span>Giây mỗi lượt (0 = không giới hạn)</span>
          <select disabled={!isHost} value={s.turnTimer} onChange={(e) => update({ turnTimer: Number(e.target.value) })}>
            {[0, 30, 60, 90, 120].map((n) => (
              <option key={n} value={n}>
                {n || 'không giới hạn'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <OptionsEditor options={s.options as Partial<GameOptions>} disabled={!isHost || !!room.resume} onChange={(o) => update({ options: o })} />
    </>
  );
}
