// WebSocket protocol (docs/PROTOCOL.md). JSON text frames; every message has a `type`.
import { RENT_MULTS, START_CASH_OPTIONS } from '@vinapoly/engine';
import type { Action, GameEvent, GameOptions, PlayerView } from '@vinapoly/engine';

export type BotLevel = 'easy' | 'normal';

export interface RoomSettings {
  /** Seats in the room, 2..6 (rule book: do not hard-code 4). */
  maxPlayers: number;
  /** House rules passed to the engine. */
  options: Partial<GameOptions>;
  /** Seconds per decision before the server acts for the player; 0 = no timer. */
  turnTimer: number;
}

export const DEFAULT_SETTINGS: RoomSettings = { maxPlayers: 4, options: {}, turnTimer: 60 };

export interface SeatInfo {
  /** Engine seat id once the game started ('p1'..), else null. */
  seat: string | null;
  name: string;
  connected: boolean;
  ready: boolean;
  bot?: BotLevel;
  /** Disconnected longer than the grace period: a bot plays this seat until they come back (D16). */
  standIn?: true;
  host?: true;
}

export type ClientMsg =
  | { type: 'hello'; name: string; token?: string }
  | { type: 'createRoom'; settings?: Partial<RoomSettings>; /** Continue a saved game log (D29). */ fromLog?: string }
  | { type: 'joinRoom'; code: string }
  | { type: 'leaveRoom' }
  | { type: 'setReady'; ready: boolean }
  | { type: 'updateSettings'; settings: Partial<RoomSettings> }
  | { type: 'addBot'; level?: BotLevel }
  | { type: 'kick'; index: number }
  | { type: 'startGame' }
  | { type: 'action'; action: Action }
  | { type: 'chat'; text: string }
  | { type: 'react'; emoji: string }
  | { type: 'requestState' };

export type ServerMsg =
  | { type: 'welcome'; token: string; name: string }
  | {
      type: 'room';
      code: string;
      settings: RoomSettings;
      players: SeatInfo[];
      /** Index of the receiver in `players`, or null. */
      you: number | null;
      started: boolean;
      /** The room continues a saved game log (D29): its seats, by name, and how far it got. */
      resume?: ResumeInfo;
    }
  | { type: 'state'; view: PlayerView; legal: Action[]; seq: number; deadline: number | null; waitingFor: string | null }
  | { type: 'events'; events: GameEvent[]; seq: number }
  | { type: 'chat'; from: string; text: string; at: number }
  /** An emoji reaction from a player, floated over the board by every client. */
  | { type: 'react'; from: string; seat: string | null; emoji: string; at: number }
  | { type: 'left' }
  | { type: 'error'; code: string; message: string };

/** A saved game log as listed by GET /api/logs (D29). */
export interface LogInfo {
  id: string;
  code: string;
  savedAt: number;
  players: Array<{ name: string; bot?: BotLevel }>;
  round: number;
  finished: boolean;
}

export interface ResumeInfo {
  logId: string;
  players: Array<{ name: string; bot?: BotLevel }>;
  round: number;
}

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/;
export const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;

/** Quick reactions a player may send (client emoji bar); anything else is refused. */
export const REACTIONS = ['👍', '😂', '😮', '😢', '😡', '🎉', '🔥', '🤔', '❤️', '👏'] as const;
/** Chat + reactions: at most this many in the window below. */
export const CHAT_LIMIT = 5;
export const CHAT_WINDOW_MS = 10_000;

// D11: 'festival' is switched off for now, so a room cannot ask for it.
const OPTION_KEYS: Partial<Record<keyof GameOptions, 'boolean' | 'number' | 'rounds' | 'endMode' | 'rentMult'>> = {
  startCash: 'number',
  freeParkingPot: 'boolean',
  doubleOnGo: 'boolean',
  auction: 'boolean',
  noRentInJail: 'boolean',
  buildOnVisit: 'boolean',
  chooseNotes: 'boolean',
  landmarkNames: 'boolean',
  vnExpansion: 'boolean',
  maxRounds: 'rounds',
  endMode: 'endMode',
  rentMult: 'rentMult',
};

/** Merge and validate settings; returns an error message or the merged settings. */
export function mergeSettings(base: RoomSettings, patch: unknown): RoomSettings | string {
  if (patch === undefined) return base;
  if (!patch || typeof patch !== 'object') return 'settings must be an object';
  const p = patch as Partial<RoomSettings>;
  const out: RoomSettings = { ...base, options: { ...base.options } };
  if (p.maxPlayers !== undefined) {
    if (!Number.isInteger(p.maxPlayers) || p.maxPlayers < 2 || p.maxPlayers > 6) return 'maxPlayers must be 2..6';
    out.maxPlayers = p.maxPlayers;
  }
  if (p.turnTimer !== undefined) {
    if (!Number.isInteger(p.turnTimer) || p.turnTimer < 0 || p.turnTimer > 600) return 'turnTimer must be 0..600';
    out.turnTimer = p.turnTimer;
  }
  if (p.options !== undefined) {
    if (!p.options || typeof p.options !== 'object') return 'options must be an object';
    for (const [k, v] of Object.entries(p.options)) {
      const kind = OPTION_KEYS[k as keyof GameOptions];
      if (!kind) return `unknown option ${k}`;
      if (kind === 'boolean' && typeof v !== 'boolean') return `${k} must be true/false`;
      if (kind === 'number' && !START_CASH_OPTIONS.includes(v as number)) return `${k} must be one of ${START_CASH_OPTIONS.join(', ')}`;
      if (kind === 'rentMult' && !RENT_MULTS.includes(v as number)) return `${k} must be one of ${RENT_MULTS.join(', ')}`;
      if (kind === 'endMode' && v !== 'lastStanding' && v !== 'firstBankrupt') return `${k} must be lastStanding or firstBankrupt`;
      if (kind === 'rounds' && v !== null && (!Number.isInteger(v) || (v as number) < 1 || (v as number) > 200))
        return `${k} must be null or 1..200`;
      (out.options as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

export function cleanName(x: unknown): string | null {
  if (typeof x !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const n = x.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
  return n.length ? n : null;
}
