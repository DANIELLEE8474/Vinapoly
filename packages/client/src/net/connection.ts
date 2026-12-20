// WebSocket client: reconnects with backoff and re-sends hello with the stored session token.
import type { Action, GameEvent, PlayerView } from '@vinapoly/engine';

export interface RoomSettings {
  maxPlayers: number;
  options: Record<string, unknown>;
  turnTimer: number;
}

export interface SeatInfo {
  seat: string | null;
  name: string;
  connected: boolean;
  ready: boolean;
  bot?: 'easy' | 'normal';
  /** A bot plays this seat until the disconnected player comes back (D16). */
  standIn?: true;
  host?: true;
  /** D60: the seat's character (a zodiac animal), picked in the lobby. */
  character?: string;
}

/** A saved game (D29): GET /api/logs lists these; a room can continue one. */
export interface LogInfo {
  id: string;
  code: string;
  savedAt: number;
  players: Array<{ name: string; bot?: 'easy' | 'normal' }>;
  round: number;
  finished: boolean;
}

export interface ResumeInfo {
  logId: string;
  players: Array<{ name: string; bot?: 'easy' | 'normal' }>;
  round: number;
}

export type ServerMsg =
  | { type: 'welcome'; token: string; name: string }
  | { type: 'room'; code: string; settings: RoomSettings; players: SeatInfo[]; you: number | null; started: boolean; resume?: ResumeInfo }
  | { type: 'state'; view: PlayerView; legal: Action[]; seq: number; deadline: number | null; waitingFor: string | null }
  | { type: 'events'; events: GameEvent[]; seq: number }
  | { type: 'chat'; from: string; text: string; at: number }
  | { type: 'left' }
  | { type: 'error'; code: string; message: string };

const TOKEN_KEY = 'vinapoly.token';
const NAME_KEY = 'vinapoly.name';

const store = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string): void {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
};

export const savedName = () => store.get(NAME_KEY) ?? '';

export class Connection {
  private ws: WebSocket | null = null;
  private listeners = new Set<(m: ServerMsg) => void>();
  private statusListeners = new Set<(s: 'connecting' | 'open' | 'closed') => void>();
  private retry = 0;
  private closedByUser = false;
  private queue: string[] = [];

  constructor(private name: string) {
    store.set(NAME_KEY, name);
    this.open();
  }

  private url(): string {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${location.host}/ws`;
  }

  private open(): void {
    this.emitStatus('connecting');
    const ws = new WebSocket(this.url());
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.emitStatus('open');
      ws.send(JSON.stringify({ type: 'hello', name: this.name, token: store.get(TOKEN_KEY) ?? undefined }));
      for (const q of this.queue.splice(0)) ws.send(q);
    };
    ws.onmessage = (ev) => {
      let msg: ServerMsg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.type === 'welcome') store.set(TOKEN_KEY, msg.token);
      for (const l of this.listeners) l(msg);
    };
    ws.onclose = (ev) => {
      this.emitStatus('closed');
      if (this.closedByUser || ev.code === 4000 || ev.code === 4001) return;
      const delay = Math.min(10_000, 500 * 2 ** this.retry++);
      setTimeout(() => this.open(), delay);
    };
  }

  private emitStatus(s: 'connecting' | 'open' | 'closed'): void {
    for (const l of this.statusListeners) l(s);
  }

  send(msg: object): void {
    const data = JSON.stringify(msg);
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(data);
    else this.queue.push(data);
  }

  rename(name: string): void {
    this.name = name;
    store.set(NAME_KEY, name);
    this.send({ type: 'hello', name });
  }

  on(l: (m: ServerMsg) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  onStatus(l: (s: 'connecting' | 'open' | 'closed') => void): () => void {
    this.statusListeners.add(l);
    return () => this.statusListeners.delete(l);
  }

  close(): void {
    this.closedByUser = true;
    this.ws?.close();
  }
}
