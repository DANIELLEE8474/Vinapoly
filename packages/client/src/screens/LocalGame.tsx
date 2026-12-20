// Hot-seat: the whole engine runs in the browser; bots play their seats with a short delay.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyAction,
  chooseAction,
  createGame,
  getLegalActions,
  getPlayerView,
  validateAction,
  waitingFor,
  type Action,
  type GameOptions,
  type GameState,
  type PlayerId,
} from '@vinapoly/engine';
import { GameView, type LogLine } from '../game/GameView';
import { eventsToLines } from '../game/lines';
import { fillCharacters } from '../game/characters';

export interface LocalSetup {
  /** `character` (D60): the seat's zodiac character; saves from before it get one when loaded. */
  players: Array<{ name: string; bot: boolean; character?: string }>;
  options: Partial<GameOptions>;
}

const SAVE_KEY = 'vinapoly.local';

export function loadLocal(): { setup: LocalSetup; state: GameState } | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function LocalGame({ setup, initial, onExit }: { setup: LocalSetup; initial?: GameState; onExit: () => void }) {
  const [state, setState] = useState<GameState>(
    () =>
      initial ??
      createGame({ seed: `${Date.now()}-${Math.random()}`, playerCount: setup.players.length, options: setup.options }),
  );
  const names = useMemo(() => Object.fromEntries(setup.players.map((p, i) => [`p${i + 1}`, p.name])), [setup]);
  const characters = useMemo(() => {
    const c = fillCharacters(setup.players.map((p) => p.character), () => 0);
    return Object.fromEntries(c.map((x, i) => [`p${i + 1}`, x]));
  }, [setup]);
  const bots = setup.players.flatMap((p, i) => (p.bot ? [`p${i + 1}`] : []));
  const name = (id: PlayerId | null) => (id ? names[id] ?? id : 'Ngân hàng');
  const [log, setLog] = useState<LogLine[]>([]);
  const [control, setControl] = useState<PlayerId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const act = (a: Action) => {
    try {
      const r = applyAction(stateRef.current, a);
      stateRef.current = r.state;
      setState(r.state);
      setLog((l) => [...l, ...eventsToLines(r.events, name)].slice(-300));
      setError(null);
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify({ setup, state: r.state }));
      } catch {
        /* storage full or blocked: the game still runs */
      }
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const waiting = waitingFor(state);
  const tradeTo = state.trade?.to ?? null;

  // Bots: answer trades made to them, then play when the game waits on them.
  useEffect(() => {
    if (state.winner) return;
    const bot = tradeTo && bots.includes(tradeTo) ? tradeTo : waiting && bots.includes(waiting) ? waiting : null;
    if (!bot) return;
    const t = setTimeout(() => {
      const s = stateRef.current;
      const legal = getLegalActions(s, bot);
      const a = chooseAction(s, bot, legal, 'normal', Math.random);
      if (!a) return;
      // A bot's own trade offer can be refused by the engine; then it just carries on with a legal move.
      if (validateAction(s, a).ok) act(a);
      else act(chooseAction(s, bot, legal.filter((x) => x.t !== 'offerTrade'), 'easy', Math.random) ?? legal[0]);
    }, 650);
    return () => clearTimeout(t);
  }, [state]);

  // Hot-seat control: by default whoever the game waits on (a human), or the human a trade is offered to.
  const humanWaiting = waiting && !bots.includes(waiting) ? waiting : null;
  const me = control && !bots.includes(control) ? control : tradeTo && !bots.includes(tradeTo) ? tradeTo : humanWaiting;
  useEffect(() => setControl(null), [state.turn.n, state.phase.k]);

  const view = useMemo(() => getPlayerView(state, me), [state, me]);
  const legal = useMemo(() => (me ? getLegalActions(state, me) : []), [state, me]);

  return (
    <>
      {error && (
        <div className="toast" onClick={() => setError(null)}>
          {error}
        </div>
      )}
      <GameView
        view={view}
        legal={legal}
        me={me}
        names={names}
        characters={characters}
        act={act}
        log={log}
        waitingFor={waiting}
        bots={bots}
        onPickPlayer={(id) => !bots.includes(id) && setControl(id)}
        onExit={() => {
          clearLocal();
          onExit();
        }}
        exitNote="Ván chơi chung máy này sẽ bị xoá, không tiếp tục được nữa."
        topRight={
          <div className="topbar">
            <span className="muted">Chơi với máy</span>
          </div>
        }
      />
    </>
  );
}
