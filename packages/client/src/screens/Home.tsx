import { useState } from 'react';
import type { GameOptions } from '@vinapoly/engine';
import { savedName } from '../net/connection';
import { PLAYER_COLORS } from '../game/format';
import type { LocalSetup } from './LocalGame';
import { OptionsEditor } from './OptionsEditor';

export type HomeChoice =
  | { k: 'online'; name: string; join: string | null }
  | { k: 'local'; setup: LocalSetup }
  | { k: 'resume' };

export function Home({ onChoose, canResume, initialCode }: { onChoose: (c: HomeChoice) => void; canResume: boolean; initialCode: string }) {
  const [name, setName] = useState(savedName());
  const [code, setCode] = useState(initialCode);
  const [tab, setTab] = useState<'online' | 'local'>(initialCode ? 'online' : 'online');
  const [players, setPlayers] = useState<LocalSetup['players']>([
    { name: 'Người chơi 1', bot: false },
    { name: 'Bot 1', bot: true },
  ]);
  const [options, setOptions] = useState<Partial<GameOptions>>({});
  const okName = name.trim().length > 0;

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
          Chơi chung máy
        </button>
      </div>

      {tab === 'online' ? (
        <div className="panel">
          <label className="field">
            Tên của bạn
            <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="VD: Tuấn" />
          </label>
          <div className="btn-row">
            <button className="btn primary" disabled={!okName} onClick={() => onChoose({ k: 'online', name: name.trim(), join: null })}>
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
              disabled={!okName || code.trim().length !== 5}
              onClick={() => onChoose({ k: 'online', name: name.trim(), join: code.trim() })}
            >
              Vào phòng
            </button>
          </div>
          <p className="muted small">Rớt mạng hay tải lại trang vẫn quay về đúng ghế của bạn.</p>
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
          <h3>Người chơi</h3>
          <ul className="local-players">
            {players.map((p, i) => (
              <li key={i}>
                <span className="token" style={{ background: PLAYER_COLORS[i] }} />
                <input
                  value={p.name}
                  maxLength={24}
                  onChange={(e) => setPlayers(players.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))}
                />
                <label className="check">
                  <input
                    type="checkbox"
                    checked={p.bot}
                    onChange={(e) => setPlayers(players.map((x, k) => (k === i ? { ...x, bot: e.target.checked } : x)))}
                  />
                  bot
                </label>
                {players.length > 2 && (
                  <button className="btn ghost small" onClick={() => setPlayers(players.filter((_, k) => k !== i))}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
          {players.length < 6 && (
            <button
              className="btn ghost small"
              onClick={() => setPlayers([...players, { name: `Người chơi ${players.length + 1}`, bot: false }])}
            >
              + Thêm người
            </button>
          )}
          <h3>Luật nhà</h3>
          <OptionsEditor options={options} onChange={setOptions} />
          <div className="btn-row">
            <button
              className="btn primary"
              disabled={players.some((p) => !p.name.trim())}
              onClick={() => onChoose({ k: 'local', setup: { players: players.map((p) => ({ ...p, name: p.name.trim() })), options } })}
            >
              Bắt đầu
            </button>
          </div>
        </div>
      )}
      <footer className="muted small">Bản chơi riêng cho bạn bè. Tên đường phố chỉ để vui.</footer>
    </div>
  );
}
