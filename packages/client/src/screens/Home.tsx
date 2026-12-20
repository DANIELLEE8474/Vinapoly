import { useEffect, useState } from 'react';
import { MAX_PLAYERS, freeName, nameKey, type GameOptions } from '@vinapoly/engine';
import { savedName, type LogInfo } from '../net/connection';
import { PLAYER_COLORS } from '../game/format';
import type { LocalSetup } from './LocalGame';
import { OptionsEditor } from './OptionsEditor';
import { CharacterPicker, fillCharacters, saveCharacter, savedCharacter } from '../game/characters';

export type HomeChoice =
  | { k: 'online'; name: string; join: string | null; fromLog?: string }
  | { k: 'local'; setup: LocalSetup }
  | { k: 'resume' };

export function Home({ onChoose, canResume, initialCode }: { onChoose: (c: HomeChoice) => void; canResume: boolean; initialCode: string }) {
  const [name, setName] = useState(savedName());
  // D60: the character you play as (saved in this browser, also used online).
  const [character, setCharacter] = useState(savedCharacter());
  const pickCharacter = (c: typeof character) => {
    setCharacter(c);
    saveCharacter(c);
  };
  const [code, setCode] = useState(initialCode);
  const [tab, setTab] = useState<'online' | 'local'>(initialCode ? 'online' : 'online');
  // Playing against the computer (D34): you plus the bots added with "+ Thêm bot".
  const [bots, setBots] = useState<string[]>(['Bot 1']);
  const [options, setOptions] = useState<Partial<GameOptions>>({});
  // Saved online games (D29): rooms closed because no real player was left.
  const [logs, setLogs] = useState<LogInfo[]>([]);
  useEffect(() => {
    fetch('/api/logs')
      .then((r) => (r.ok ? r.json() : []))
      .then((l: LogInfo[]) => setLogs(Array.isArray(l) ? l.filter((x) => !x.finished) : []))
      .catch(() => setLogs([]));
  }, []);
  // D35: an empty name is fine. Online, the server names the player "Shark N" in the room; here it is "Shark 1".
  const myName = (taken: string[] = []) => name.trim() || freeName('Shark', taken); // online sends '' and the server names the player
  const localNames = [name, ...bots];
  // GitHub #1: no two players or bots with the same name, ignoring case.
  const dupes = new Set(
    localNames.flatMap((n, i) => (n.trim() && localNames.some((m, k) => k !== i && nameKey(m) === nameKey(n)) ? [i] : [])),
  );
  const localPlayers = (): LocalSetup['players'] => {
    // D60: the bots get characters other than yours where possible.
    const chars = fillCharacters([character, ...bots.map(() => undefined)]);
    return [
      { name: myName(bots), bot: false, character },
      ...bots.map((b, i) => ({ name: b.trim(), bot: true, character: chars[i + 1] })),
    ];
  };

  return (
    <div className="page home">
      <header className="hero">
        <div className="logo">
          <span className="coin" />
          Vinapoly
        </div>
        <p>Cờ Tỷ Phú phố phường Việt Nam · 2–6 người</p>
      </header>

      <div className="tabs">
        <button className={tab === 'online' ? 'on' : ''} onClick={() => setTab('online')}>
          Chơi online
        </button>
        <button className={tab === 'local' ? 'on' : ''} onClick={() => setTab('local')}>
          Chơi với máy
        </button>
      </div>

      {tab === 'online' ? (
        <div className="panel">
          <label className="field">
            Tên của bạn
            <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="field">
            Con giáp của bạn
            <CharacterPicker value={character} onChange={pickCharacter} />
          </div>
          <div className="btn-row">
            <button className="btn primary" onClick={() => onChoose({ k: 'online', name: name.trim(), join: null })}>
              Tạo phòng mới
            </button>
          </div>
          <div className="join-row">
            <input
              value={code}
              maxLength={5}
              placeholder="Mã phòng"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
            <button
              className="btn"
              disabled={code.trim().length !== 5}
              onClick={() => onChoose({ k: 'online', name: name.trim(), join: code.trim() })}
            >
              Vào phòng
            </button>
          </div>
          <p className="muted small">Rớt mạng hay tải lại trang vẫn quay về đúng ghế của bạn.</p>
          {logs.length > 0 && (
            <>
              <h3>Chơi tiếp ván đã lưu</h3>
              <p className="muted small">Phòng không còn người chơi thật thì đóng lại và lưu ván ở đây. Chọn một ván để mở phòng mới chơi tiếp.</p>
              <ul className="saved-games">
                {logs.slice(0, 10).map((l) => (
                  <li key={l.id}>
                    <span>
                      <b>{new Date(l.savedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })}</b> · vòng {l.round} ·{' '}
                      {l.players.map((p) => p.name).join(', ')}
                    </span>
                    <button className="btn small" onClick={() => onChoose({ k: 'online', name: name.trim(), join: null, fromLog: l.id })}>
                      Chơi tiếp
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : (
        <div className="panel">
          {canResume && (
            <div className="btn-row">
              <button className="btn primary" onClick={() => onChoose({ k: 'resume' })}>
                Tiếp tục ván đang chơi dở
              </button>
            </div>
          )}
          <h3>Con giáp của bạn</h3>
          <CharacterPicker value={character} onChange={pickCharacter} />
          <h3>Người chơi</h3>
          <ul className="local-players">
            <li>
              <span className="token" style={{ background: PLAYER_COLORS[0] }} />
              <input
                value={name}
                maxLength={24}
                aria-label="Tên của bạn"
                className={dupes.has(0) ? 'invalid' : undefined}
                aria-invalid={dupes.has(0)}
                onChange={(e) => setName(e.target.value)}
              />
              <span className="tag">bạn</span>
            </li>
            {bots.map((b, i) => (
              <li key={i}>
                <span className="token" style={{ background: PLAYER_COLORS[i + 1] }} />
                <input
                  value={b}
                  maxLength={24}
                  className={dupes.has(i + 1) ? 'invalid' : undefined}
                  aria-invalid={dupes.has(i + 1)}
                  onChange={(e) => setBots(bots.map((x, k) => (k === i ? e.target.value : x)))}
                />
                <span className="tag">bot</span>
                {bots.length > 1 && (
                  <button className="btn ghost small" aria-label={`Xoá ${b}`} onClick={() => setBots(bots.filter((_, k) => k !== i))}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
          {bots.length < MAX_PLAYERS - 1 && (
            <button className="btn ghost small" onClick={() => setBots([...bots, freeName('Bot', localNames)])}>
              + Thêm bot
            </button>
          )}
          {dupes.size > 0 && <p className="warn small">Mỗi người chơi (kể cả bot) cần một tên riêng, không tính hoa thường.</p>}
          <h3>Cài đặt ván</h3>
          <OptionsEditor options={options} onChange={setOptions} />
          <div className="btn-row">
            <button
              className="btn primary"
              disabled={bots.some((b) => !b.trim()) || dupes.size > 0}
              onClick={() => onChoose({ k: 'local', setup: { players: localPlayers(), options } })}
            >
              Bắt đầu
            </button>
          </div>
        </div>
      )}
      <footer className="muted small">Bản chơi riêng cho bạn bè. Tên đất chỉ để vui.</footer>
    </div>
  );
}
