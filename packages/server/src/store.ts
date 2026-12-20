// Started rooms are saved as { code, settings, members, init, actions } after every action and
// rebuilt with the engine's replay() on server start. Atomic writes: temp file + rename.
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Action, GameInit } from '@vinapoly/engine';
import { CODE_RE, type BotLevel, type RoomSettings } from './protocol';

export interface PersistedMember {
  name: string;
  /** SHA-256 of the session token, never the token itself. Bots have none. */
  tokenHash: string | null;
  bot?: BotLevel;
  seat: string;
  /** D60: the seat's character (cosmetic). */
  character?: string;
}

export interface PersistedRoom {
  code: string;
  settings: RoomSettings;
  members: PersistedMember[];
  host: number;
  /** Full init incl. the seed: never sent to a client. */
  init: GameInit;
  actions: Action[];
}

export class RoomStore {
  constructor(readonly dir: string) {
    fs.mkdirSync(dir, { recursive: true });
  }

  private file(code: string): string {
    if (!CODE_RE.test(code)) throw new Error(`bad room code ${JSON.stringify(code)}`);
    return path.join(this.dir, `${code}.json`);
  }

  save(room: PersistedRoom): void {
    const file = this.file(room.code);
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(room));
    fs.renameSync(`${file}.tmp`, file);
  }

  delete(code: string): void {
    fs.rmSync(this.file(code), { force: true });
  }

  loadAll(): PersistedRoom[] {
    const out: PersistedRoom[] = [];
    for (const name of fs.readdirSync(this.dir)) {
      if (!name.endsWith('.json')) continue;
      try {
        const r = JSON.parse(fs.readFileSync(path.join(this.dir, name), 'utf8')) as PersistedRoom;
        if (CODE_RE.test(r.code) && Array.isArray(r.members) && Array.isArray(r.actions) && r.init) out.push(r);
        else console.error(`[store] skipping malformed ${name}`);
      } catch (e) {
        console.error(`[store] skipping unreadable ${name}: ${String(e)}`);
      }
    }
    return out;
  }
}

/** A finished-with room kept as a game log (D29): enough to rebuild the game with replay() in a new room. */
export interface GameLog {
  id: string;
  code: string;
  savedAt: number;
  settings: RoomSettings;
  /** Seat order: players[i] played seat p(i+1). */
  players: Array<{ name: string; bot?: BotLevel }>;
  init: GameInit;
  actions: Action[];
}

export const LOG_ID_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}-\d{13}$/;

/** Game logs of rooms that were closed because no real player was left (D29). One JSON file per log. */
export class LogStore {
  constructor(readonly dir: string) {
    fs.mkdirSync(dir, { recursive: true });
  }

  private file(id: string): string {
    if (!LOG_ID_RE.test(id)) throw new Error(`bad log id ${JSON.stringify(id)}`);
    return path.join(this.dir, `${id}.json`);
  }

  save(log: Omit<GameLog, 'id'>): string {
    const id = `${log.code}-${String(log.savedAt).padStart(13, '0')}`;
    const file = this.file(id);
    fs.writeFileSync(`${file}.tmp`, JSON.stringify({ id, ...log }));
    fs.renameSync(`${file}.tmp`, file);
    return id;
  }

  load(id: string): GameLog | null {
    if (!LOG_ID_RE.test(id)) return null;
    try {
      const l = JSON.parse(fs.readFileSync(this.file(id), 'utf8')) as GameLog;
      return Array.isArray(l.players) && Array.isArray(l.actions) && l.init ? { ...l, id } : null;
    } catch {
      return null;
    }
  }

  /** Ids, newest first. */
  ids(): string[] {
    return fs
      .readdirSync(this.dir)
      .filter((n) => n.endsWith('.json') && LOG_ID_RE.test(n.slice(0, -5)))
      .map((n) => n.slice(0, -5))
      .sort((a, b) => Number(b.slice(6)) - Number(a.slice(6)));
  }
}
