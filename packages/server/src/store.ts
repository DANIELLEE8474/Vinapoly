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
