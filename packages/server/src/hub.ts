// Rooms, seats, bots, timers. Transport-agnostic: main.ts plugs WebSockets in through `Conn`.
// The server is authoritative: every action goes through the engine; clients only get views.
import { createHash, randomBytes } from 'node:crypto';
import {
  applyAction,
  chooseAction,
  createGame,
  getEventsView,
  getLegalActions,
  getPlayerView,
  freeName,
  isCharacter,
  pickCharacter,
  CHARACTERS_READY,
  type CharacterId,
  nameKey,
  nameTaken,
  replay,
  waitingFor,
  type Action,
  type GameEvent,
  type GameState,
  type PlayerId,
} from '@vinapoly/engine';
import {
  CODE_ALPHABET,
  CODE_RE,
  DEFAULT_SETTINGS,
  TOKEN_RE,
  cleanName,
  mergeSettings,
  type BotLevel,
  type ClientMsg,
  type LogInfo,
  type ResumeInfo,
  type RoomSettings,
  type SeatInfo,
  type ServerMsg,
} from './protocol';
import type { GameLog, LogStore, PersistedRoom, RoomStore } from './store';

export interface Conn {
  readonly id: number;
  send(msg: ServerMsg): void;
  close(code: number, reason: string): void;
}

interface Session {
  token: string;
  hash: string;
  name: string;
  room: string | null;
  /** D35: the player left the name empty; they become "Shark N" (first free N) in the room they enter. */
  autoName?: boolean;
}

/** D60: a bot's character, one the room's other seats do not wear where possible. */
function botCharacter(members: Member[]): CharacterId {
  return pickCharacter(CHARACTERS_READY, members.flatMap((m) => (m.character ? [m.character] : [])), Math.random());
}

/** D35: name for a player who left theirs empty. */
const AUTO_NAME = 'Shark';

interface Member {
  name: string;
  tokenHash: string | null;
  bot?: BotLevel;
  conn: Conn | null;
  ready: boolean;
  seat: PlayerId | null;
  disconnectedAt: number | null;
  /** D60: picked in the lobby (cosmetic); bots get one at random. */
  character?: CharacterId;
}

interface Room {
  code: string;
  settings: RoomSettings;
  members: Member[];
  host: number;
  state: GameState | null;
  /** Start time of the decision the game is waiting for (keyed by log length). */
  decision: { seq: number; since: number } | null;
  deadline: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  /** Fires when the next disconnected player's grace runs out, so a stand-in bot takes their seat (D16). */
  graceTimer: ReturnType<typeof setTimeout> | null;
  emptySince: number | null;
  /** Fires when a started game has had no real player connected for the grace period: log it and close (D29). */
  emptyTimer: ReturnType<typeof setTimeout> | null;
  /** Lobby of a room that continues a saved game log (D29). */
  resume: { log: GameLog; info: ResumeInfo } | null;
}

export interface HubOptions {
  store?: RoomStore | null;
  /** Where closed games are kept as logs (D29). */
  logs?: LogStore | null;
  botDelayMs?: number;
  /** Time a disconnected player has to come back before a stand-in bot plays their seat (D16). */
  disconnectGraceMs?: number;
  /** Delete rooms with no connected human after this long. */
  idleMs?: number;
  maxRooms?: number;
  now?: () => number;
  log?: (line: string) => void;
}

export const CLOSE_TAKEN_OVER = 4000;
export const CLOSE_KICKED = 4001;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const newToken = () => randomBytes(16).toString('base64url');

export { waitingFor };

/** What the server does for a player who ran out of time or is away (rule book "Ngắt kết nối"). */
export function timeoutAction(s: GameState, id: PlayerId): Action | null {
  const legal = getLegalActions(s, id);
  const find = (t: Action['t']) => legal.find((a) => a.t === t);
  switch (s.phase.k) {
    case 'auction':
      return find('pass') ?? null;
    case 'buy':
      return find('decline') ?? null;
    case 'draw':
      return find('drawCard') ?? null;
    case 'pay':
      return find('pay') ?? null; // D31: auto-pay's notes
    case 'pickTile':
      return find('pickTile') ?? null;
    case 'bankOffer':
      return find('acceptBankOffer') ?? null;
    case 'postRoll':
      return find('roll') ?? find('endTurn') ?? null;
    case 'preRoll':
      return find('roll') ?? null;
    case 'debt':
      return chooseAction(s, id, legal, 'normal');
    default:
      return null;
  }
}

export class Hub {
  readonly rooms = new Map<string, Room>();
  private sessions = new Map<Conn, Session>();
  private readonly o: Required<Omit<HubOptions, 'store' | 'logs'>> & { store: RoomStore | null; logs: LogStore | null };
  private logInfos = new Map<string, LogInfo>();

  constructor(opts: HubOptions = {}) {
    this.o = {
      store: opts.store ?? null,
      logs: opts.logs ?? null,
      botDelayMs: opts.botDelayMs ?? 800,
      disconnectGraceMs: opts.disconnectGraceMs ?? 120_000,
      idleMs: opts.idleMs ?? 30 * 60_000,
      maxRooms: opts.maxRooms ?? 100,
      now: opts.now ?? Date.now,
      log: opts.log ?? ((l) => console.log(l)),
    };
  }

  // ------------------------------------------------------------ lifecycle

  restore(): number {
    if (!this.o.store) return 0;
    let n = 0;
    for (const p of this.o.store.loadAll()) {
      try {
        this.rooms.set(p.code, this.fromPersisted(p));
        n++;
      } catch (e) {
        this.o.log(`[restore] ${p.code} failed: ${String(e)}`);
      }
    }
    for (const r of this.rooms.values()) {
      this.schedule(r);
      this.armGrace(r);
      this.armEmpty(r); // nobody is connected after a restart: they have the grace period to come back
    }
    return n;
  }

  // ------------------------------------------------------------ game logs (D29)

  /** Saved game logs, newest first. Seeds and tokens stay on the server. */
  listLogs(): LogInfo[] {
    if (!this.o.logs) return [];
    const out: LogInfo[] = [];
    for (const id of this.o.logs.ids()) {
      let info = this.logInfos.get(id);
      if (!info) {
        const l = this.o.logs.load(id);
        if (!l) continue;
        try {
          const s = replay(l.init, l.actions);
          info = { id, code: l.code, savedAt: l.savedAt, players: l.players, round: s.turn.round, finished: !!s.winner };
        } catch {
          continue; // a log the current rules cannot replay
        }
        this.logInfos.set(id, info);
      }
      out.push(info);
    }
    return out;
  }

  private humanConnected(r: Room): boolean {
    return r.members.some((m) => !m.bot && m.conn);
  }

  /** No real player connected to a started game: close it after the grace period unless someone comes back. */
  private armEmpty(r: Room): void {
    if (r.emptyTimer) clearTimeout(r.emptyTimer);
    r.emptyTimer = null;
    if (!r.state || this.humanConnected(r)) return;
    r.emptyTimer = setTimeout(() => {
      r.emptyTimer = null;
      if (this.rooms.get(r.code) === r && !this.humanConnected(r)) this.closeRoom(r);
    }, this.o.disconnectGraceMs);
  }

  /** Keep the game as a log (if it started) and delete the room (D29). */
  private closeRoom(r: Room): void {
    if (r.state && this.o.logs) {
      const id = this.o.logs.save({
        code: r.code,
        savedAt: this.o.now(),
        settings: r.settings,
        players: r.members.map((m) => ({ name: m.name, ...(m.bot ? { bot: m.bot } : {}) })),
        init: r.state.init,
        actions: r.state.log.map((l) => l.action),
      });
      this.o.log(`[room ${r.code}] no players left: saved log ${id}`);
    }
    this.deleteRoom(r);
  }

  private fromPersisted(p: PersistedRoom): Room {
    const state = replay(p.init, p.actions);
    return {
      code: p.code,
      settings: p.settings,
      members: p.members.map((m) => ({
        name: m.name,
        tokenHash: m.tokenHash,
        bot: m.bot,
        conn: null,
        ready: true,
        seat: m.seat,
        disconnectedAt: m.bot ? null : this.o.now(),
        ...(isCharacter(m.character) ? { character: m.character } : {}),
      })),
      host: p.host,
      state,
      decision: null,
      deadline: null,
      timer: null,
      graceTimer: null,
      emptySince: this.o.now(),
      emptyTimer: null,
      resume: null,
    };
  }

  private persist(r: Room): void {
    if (!this.o.store || !r.state) return;
    this.o.store.save({
      code: r.code,
      settings: r.settings,
      members: r.members.map((m) => ({ name: m.name, tokenHash: m.tokenHash, bot: m.bot, seat: m.seat!, ...(m.character ? { character: m.character } : {}) })),
      host: r.host,
      init: r.state.init,
      actions: r.state.log.map((l) => l.action),
    });
  }

  /** Delete rooms nobody human has been connected to for `idleMs`. Call periodically. */
  sweep(): void {
    const now = this.o.now();
    for (const r of [...this.rooms.values()]) {
      const live = r.members.some((m) => !m.bot && m.conn);
      if (live) r.emptySince = null;
      else if (r.emptySince === null) r.emptySince = now;
      else if (now - r.emptySince >= this.o.idleMs) this.closeRoom(r);
    }
  }

  private deleteRoom(r: Room): void {
    if (r.timer) clearTimeout(r.timer);
    if (r.graceTimer) clearTimeout(r.graceTimer);
    if (r.emptyTimer) clearTimeout(r.emptyTimer);
    this.rooms.delete(r.code);
    this.o.store?.delete(r.code);
    this.o.log(`[room ${r.code}] deleted`);
  }

  shutdown(): void {
    for (const r of this.rooms.values()) {
      if (r.timer) clearTimeout(r.timer);
      if (r.graceTimer) clearTimeout(r.graceTimer);
      if (r.emptyTimer) clearTimeout(r.emptyTimer);
    }
  }

  // ------------------------------------------------------------ connections

  connect(conn: Conn): void {
    this.sessions.set(conn, { token: '', hash: '', name: '', room: null });
  }

  disconnect(conn: Conn): void {
    const ses = this.sessions.get(conn);
    this.sessions.delete(conn);
    if (!ses?.room) return;
    const r = this.rooms.get(ses.room);
    const m = r?.members.find((x) => x.conn === conn);
    if (!r || !m) return;
    m.conn = null;
    if (!r.state) {
      // Lobby: a dropped connection frees the place.
      this.removeMember(r, m);
      return;
    }
    m.disconnectedAt = this.o.now();
    this.broadcastRoom(r);
    this.schedule(r);
    this.armGrace(r);
    this.armEmpty(r);
  }

  handle(conn: Conn, raw: unknown): void {
    const ses = this.sessions.get(conn);
    if (!ses) return;
    const msg = raw as ClientMsg;
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return this.err(conn, 'BAD_MESSAGE', 'Malformed message.');
    if (msg.type !== 'hello' && !ses.token) return this.err(conn, 'NO_HELLO', 'Send hello first.');
    switch (msg.type) {
      case 'hello':
        return this.hello(conn, ses, msg);
      case 'createRoom':
        return this.createRoom(conn, ses, msg.settings, msg.fromLog);
      case 'joinRoom':
        return this.joinRoom(conn, ses, msg.code);
      case 'leaveRoom':
        return this.leaveRoom(conn, ses);
      case 'setReady':
        return this.lobbyOp(conn, ses, (r, m) => {
          m.ready = !!msg.ready;
          this.broadcastRoom(r);
        });
      case 'setCharacter':
        return this.lobbyOp(conn, ses, (r, m) => {
          if (!isCharacter(msg.character)) return this.err(conn, 'BAD_CHARACTER', 'Unknown character.');
          m.character = msg.character;
          this.broadcastRoom(r);
        });
      case 'updateSettings':
        return this.lobbyOp(conn, ses, (r, m) => {
          if (r.members.indexOf(m) !== r.host) return this.err(conn, 'NOT_HOST', 'Only the host can change settings.');
          // A continued game keeps its seats and rules; only the turn timer can change (D29).
          const p = msg.settings as Partial<RoomSettings> | undefined;
          if (r.resume && p && (p.options !== undefined || (p.maxPlayers !== undefined && p.maxPlayers !== r.settings.maxPlayers)))
            return this.err(conn, 'RESUMED', 'A continued game keeps its seats and rules.');
          const merged = mergeSettings(r.settings, msg.settings);
          if (typeof merged === 'string') return this.err(conn, 'BAD_SETTINGS', merged);
          if (merged.maxPlayers < r.members.length) return this.err(conn, 'BAD_SETTINGS', 'More players than seats.');
          r.settings = merged;
          for (const x of r.members) if (!x.bot) x.ready = false;
          this.broadcastRoom(r);
        });
      case 'addBot':
        return this.lobbyOp(conn, ses, (r, m) => {
          if (r.members.indexOf(m) !== r.host) return this.err(conn, 'NOT_HOST', 'Only the host can add bots.');
          if (r.members.length >= r.settings.maxPlayers) return this.err(conn, 'ROOM_FULL', 'The room is full.');
          const level: BotLevel = msg.level === 'easy' ? 'easy' : 'normal';
          const botName = freeName('Bot', r.members.map((x) => x.name)); // names are unique, ignoring case (GitHub #1)
          r.members.push({ name: botName, tokenHash: null, bot: level, conn: null, ready: true, seat: null, disconnectedAt: null, character: botCharacter(r.members) });
          this.broadcastRoom(r);
        });
      case 'kick':
        return this.lobbyOp(conn, ses, (r, m) => {
          if (r.members.indexOf(m) !== r.host) return this.err(conn, 'NOT_HOST', 'Only the host can kick.');
          const target = r.members[msg.index];
          if (!target || target === m) return this.err(conn, 'BAD_KICK', 'No such player.');
          if (target.conn) {
            const s2 = this.sessions.get(target.conn);
            if (s2) s2.room = null;
            target.conn.send({ type: 'left' });
            target.conn.close(CLOSE_KICKED, 'kicked');
          }
          this.removeMember(r, target);
        });
      case 'startGame':
        return this.lobbyOp(conn, ses, (r, m) => this.start(conn, r, m));
      case 'action':
        return this.action(conn, ses, msg.action);
      case 'chat': {
        const r = ses.room ? this.rooms.get(ses.room) : undefined;
        const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 300) : '';
        if (!r || !text) return this.err(conn, 'BAD_CHAT', 'Nothing to send.');
        for (const x of r.members) x.conn?.send({ type: 'chat', from: ses.name, text, at: this.o.now() });
        return;
      }
      case 'requestState': {
        const r = ses.room ? this.rooms.get(ses.room) : undefined;
        if (!r) return this.err(conn, 'NO_ROOM', 'You are not in a room.');
        const m = r.members.find((x) => x.conn === conn);
        this.sendRoom(r, m!);
        this.sendState(r, m!);
        return;
      }
      default:
        return this.err(conn, 'UNKNOWN_TYPE', 'Unknown message type.');
    }
  }

  // ------------------------------------------------------------ handlers

  private err(conn: Conn, code: string, message: string): void {
    conn.send({ type: 'error', code, message });
  }

  private hello(conn: Conn, ses: Session, msg: Extract<ClientMsg, { type: 'hello' }>): void {
    // D35: an empty name is allowed; the room gives the player a "Shark N" name.
    const auto = typeof msg.name === 'string' && !msg.name.trim();
    const name = auto ? AUTO_NAME : cleanName(msg.name);
    if (!name) return this.err(conn, 'BAD_NAME', 'A name is 1-24 characters.');
    if (auto) ses.autoName = true;
    else delete ses.autoName;
    if (!ses.token) {
      ses.token = typeof msg.token === 'string' && TOKEN_RE.test(msg.token) ? msg.token : newToken();
      ses.hash = sha(ses.token);
    }
    ses.name = name;
    conn.send({ type: 'welcome', token: ses.token, name });
    // Rename inside the current room, or reconnect to a room this token holds a seat in.
    for (const r of this.rooms.values()) {
      const m = r.members.find((x) => x.tokenHash === ses.hash);
      if (!m) continue;
      // A rename that clashes with someone else in the room keeps the old name (GitHub #1); so does an empty name.
      if (auto) ses.name = m.name;
      else if (nameTaken(name, r.members.filter((x) => x !== m).map((x) => x.name))) {
        ses.name = m.name;
        this.err(conn, 'NAME_TAKEN', 'Someone in this room already has that name.');
      } else m.name = name;
      if (m.conn !== conn) this.attach(conn, ses, r, m);
      else this.broadcastRoom(r);
      return;
    }
  }

  private attach(conn: Conn, ses: Session, r: Room, m: Member): void {
    if (m.conn && m.conn !== conn) {
      const old = m.conn;
      const s2 = this.sessions.get(old);
      if (s2) s2.room = null;
      old.close(CLOSE_TAKEN_OVER, 'seat taken over');
    }
    if (ses.room && ses.room !== r.code) this.leaveRoom(conn, ses);
    m.conn = conn;
    m.disconnectedAt = null;
    ses.room = r.code;
    r.emptySince = null;
    if (r.emptyTimer) clearTimeout(r.emptyTimer);
    r.emptyTimer = null;
    if (r.state) {
      this.schedule(r);
      this.armGrace(r);
    }
    this.broadcastRoom(r);
    if (r.state) this.sendState(r, m);
  }

  private createRoom(conn: Conn, ses: Session, patch: unknown, fromLog?: unknown): void {
    if (this.rooms.size >= this.o.maxRooms) return this.err(conn, 'TOO_MANY_ROOMS', 'The server is full.');
    let settings = mergeSettings(DEFAULT_SETTINGS, patch);
    if (typeof settings === 'string') return this.err(conn, 'BAD_SETTINGS', settings);
    let resume: Room['resume'] = null;
    if (fromLog !== undefined) {
      // Continue a saved game (D29): same seats, rules and history; the turn timer is the log's.
      const log = typeof fromLog === 'string' ? this.o.logs?.load(fromLog) : null;
      const info = log ? this.listLogs().find((x) => x.id === log.id) : undefined;
      if (!log || !info) return this.err(conn, 'NO_LOG', 'No saved game with that id.');
      if (info.finished) return this.err(conn, 'LOG_FINISHED', 'That game is already over.');
      settings = { ...log.settings, maxPlayers: log.players.length, options: { ...log.settings.options } };
      resume = { log, info: { logId: log.id, players: log.players, round: info.round } };
    }
    if (ses.room) this.leaveRoom(conn, ses);
    let code: string;
    do code = Array.from(randomBytes(5), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
    while (this.rooms.has(code));
    const r: Room = {
      code,
      settings,
      members: [],
      host: 0,
      state: null,
      decision: null,
      deadline: null,
      timer: null,
      graceTimer: null,
      emptySince: null,
      emptyTimer: null,
      resume,
    };
    this.rooms.set(code, r);
    if (ses.autoName) ses.name = freeName(AUTO_NAME, []);
    const m: Member = { name: ses.name, tokenHash: ses.hash, conn: null, ready: false, seat: null, disconnectedAt: null };
    r.members.push(m);
    this.o.log(`[room ${code}] created`);
    this.attach(conn, ses, r, m);
  }

  private joinRoom(conn: Conn, ses: Session, code: unknown): void {
    const c = typeof code === 'string' ? code.trim().toUpperCase() : '';
    const r = CODE_RE.test(c) ? this.rooms.get(c) : undefined;
    if (!r) return this.err(conn, 'NO_ROOM', 'No room with that code.');
    const mine = r.members.find((x) => x.tokenHash === ses.hash);
    if (mine) return this.attach(conn, ses, r, mine);
    if (r.state) return this.err(conn, 'ROOM_STARTED', 'This game has already started.');
    if (r.members.length >= r.settings.maxPlayers) return this.err(conn, 'ROOM_FULL', 'The room is full.');
    if (ses.autoName) ses.name = freeName(AUTO_NAME, r.members.map((x) => x.name));
    // Names are unique in a room, ignoring case: "PlayerA" and "playera" clash (GitHub #1).
    if (nameTaken(ses.name, r.members.map((x) => x.name)))
      return this.err(conn, 'NAME_TAKEN', 'Someone in this room already has that name.');
    const m: Member = { name: ses.name, tokenHash: ses.hash, conn: null, ready: false, seat: null, disconnectedAt: null };
    r.members.push(m);
    this.attach(conn, ses, r, m);
  }

  private leaveRoom(conn: Conn, ses: Session): void {
    const r = ses.room ? this.rooms.get(ses.room) : undefined;
    ses.room = null;
    conn.send({ type: 'left' });
    const m = r?.members.find((x) => x.conn === conn);
    if (!r || !m) return;
    m.conn = null;
    if (!r.state) this.removeMember(r, m);
    else {
      // A started game keeps the seat: the player can come back with the same token.
      m.disconnectedAt = this.o.now();
      // The last real player left on purpose: keep the game as a log and close the room (D29).
      if (!this.humanConnected(r)) return this.closeRoom(r);
      this.broadcastRoom(r);
      this.schedule(r);
      this.armGrace(r);
    }
  }

  private removeMember(r: Room, m: Member): void {
    const i = r.members.indexOf(m);
    if (i < 0) return;
    r.members.splice(i, 1);
    if (!r.members.some((x) => !x.bot)) return this.deleteRoom(r);
    if (i === r.host) r.host = r.members.findIndex((x) => !x.bot);
    else if (i < r.host) r.host--;
    this.broadcastRoom(r);
  }

  private lobbyOp(conn: Conn, ses: Session, f: (r: Room, m: Member) => void): void {
    const r = ses.room ? this.rooms.get(ses.room) : undefined;
    const m = r?.members.find((x) => x.conn === conn);
    if (!r || !m) return this.err(conn, 'NO_ROOM', 'You are not in a room.');
    if (r.state) return this.err(conn, 'ROOM_STARTED', 'The game has started.');
    f(r, m);
  }

  private start(conn: Conn, r: Room, m: Member): void {
    if (r.members.indexOf(m) !== r.host) return this.err(conn, 'NOT_HOST', 'Only the host can start.');
    if (!r.resume && r.members.length < 2) return this.err(conn, 'NOT_ENOUGH', 'At least 2 players are needed.');
    if (r.members.some((x, i) => !x.bot && !x.ready && i !== r.host)) return this.err(conn, 'NOT_READY', 'Everyone must be ready.');
    if (r.resume) return this.startFromLog(conn, r);
    try {
      r.state = createGame({
        seed: randomBytes(12).toString('base64url'),
        playerCount: r.members.length,
        options: r.settings.options,
      });
    } catch (e) {
      return this.err(conn, 'BAD_SETTINGS', String((e as Error).message));
    }
    r.members.forEach((x, i) => {
      x.seat = `p${i + 1}`;
      x.ready = true;
    });
    // D60: everyone plays as a character; a player who never picked one gets one.
    for (const x of r.members) if (!x.character) x.character = botCharacter(r.members);
    this.o.log(`[room ${r.code}] started with ${r.members.length} players`);
    this.persist(r);
    this.schedule(r);
    this.broadcastRoom(r);
    this.broadcastState(r);
  }

  /**
   * Continue a saved game (D29). Seats go to members by name first (ignoring case), then the remaining real
   * players fill the remaining seats in order; seats nobody takes are played by bots.
   */
  private startFromLog(conn: Conn, r: Room): void {
    const { log } = r.resume!;
    let state: GameState;
    try {
      state = replay(log.init, log.actions);
    } catch (e) {
      return this.err(conn, 'BAD_LOG', String((e as Error).message));
    }
    const seats: Array<Member | null> = log.players.map(() => null);
    const left = [...r.members];
    log.players.forEach((p, i) => {
      const k = left.findIndex((x) => !x.bot && nameKey(x.name) === nameKey(p.name));
      if (k >= 0) seats[i] = left.splice(k, 1)[0];
    });
    // Real players first (on seats that were human before, then any), then bots the host added.
    const order = [...left.filter((x) => !x.bot), ...left.filter((x) => x.bot)];
    for (const x of order) {
      const free = seats.findIndex((s, i) => !s && !log.players[i].bot);
      const any = free >= 0 ? free : seats.findIndex((s) => !s);
      if (any >= 0) seats[any] = x;
    }
    const host = r.members[r.host];
    const taken = seats.filter((s): s is Member => !!s).map((s) => s.name);
    const members = seats.map((x, i): Member => {
      if (x) return x;
      const p = log.players[i];
      const botName = nameTaken(p.name, taken) ? freeName('Bot', taken) : p.name;
      taken.push(botName);
      return { name: botName, tokenHash: null, bot: p.bot ?? 'normal', conn: null, ready: true, seat: null, disconnectedAt: null, character: botCharacter(seats.filter((s): s is Member => !!s)) };
    });
    members.forEach((x, i) => {
      x.seat = `p${i + 1}`;
      x.ready = true;
    });
    // D60: everyone plays as a character; a player who never picked one gets one.
    for (const x of members) if (!x.character) x.character = botCharacter(members);
    r.members = members;
    r.host = members.indexOf(host);
    r.state = state;
    r.resume = null;
    this.o.log(`[room ${r.code}] continued log ${log.id} at round ${state.turn.round}`);
    this.persist(r);
    this.schedule(r);
    this.broadcastRoom(r);
    this.broadcastState(r);
  }

  private action(conn: Conn, ses: Session, action: unknown): void {
    const r = ses.room ? this.rooms.get(ses.room) : undefined;
    const m = r?.members.find((x) => x.conn === conn);
    if (!r || !m || !r.state || !m.seat) return this.err(conn, 'NO_GAME', 'You are not in a game.');
    const a = action as Action;
    if (!a || typeof a !== 'object') return this.err(conn, 'BAD_ACTION', 'Malformed action.');
    if (a.player !== m.seat) return this.err(conn, 'IMPERSONATION', 'You can only act for your own seat.');
    if (a.t === 'roll' && 'dice' in a) return this.err(conn, 'BAD_ACTION', 'Dice are rolled by the server.');
    this.apply(r, a, conn);
  }

  /** Apply an action through the engine and tell everyone. Returns false if the engine refused it. */
  private apply(r: Room, a: Action, conn?: Conn): boolean {
    let events: GameEvent[];
    try {
      const res = applyAction(r.state!, a);
      r.state = res.state;
      events = res.events;
    } catch (e) {
      const ex = e as { code?: string; message: string };
      if (conn) this.err(conn, ex.code ?? 'ILLEGAL', ex.message);
      else this.o.log(`[room ${r.code}] server action refused: ${ex.message}`);
      return false;
    }
    this.persist(r);
    const seq = r.state.log.length;
    this.schedule(r);
    for (const x of r.members) x.conn?.send({ type: 'events', events: getEventsView(events, x.seat), seq });
    this.broadcastState(r);
    if (r.state.winner) this.o.log(`[room ${r.code}] won by ${r.state.winner}`);
    return true;
  }

  // ------------------------------------------------------------ timers and bots

  /** (Re)arm the single room timer for whatever the game waits on next. */
  private schedule(r: Room): void {
    if (r.timer) clearTimeout(r.timer);
    r.timer = null;
    r.deadline = null;
    const s = r.state;
    if (!s || s.winner) return;
    const now = this.o.now();
    const seq = s.log.length;
    if (r.decision?.seq !== seq) r.decision = { seq, since: now };
    const since = r.decision.since;

    // Bots answer trade offers made to them right away (accept the good ones, D18).
    const tradeTo = s.trade ? r.members.find((x) => x.seat === s.trade!.to) : undefined;
    const answerer = tradeTo && this.botOf(tradeTo);
    if (tradeTo && answerer) {
      const who = tradeTo.seat!;
      r.timer = setTimeout(() => {
        const a = chooseAction(r.state!, who, getLegalActions(r.state!, who), answerer);
        if (!a || !this.apply(r, a)) this.apply(r, { t: 'rejectTrade', player: who });
      }, this.o.botDelayMs);
      return;
    }

    const actor = waitingFor(s);
    const m = r.members.find((x) => x.seat === actor);
    if (!actor || !m) return;
    const bot = this.botOf(m);
    if (bot) {
      if (s.trade?.from === actor) {
        // The bot's offer waits on a human: give them the turn timer (30 s if off), then withdraw it.
        const wait = (r.settings.turnTimer || 30) * 1000;
        r.deadline = since + wait;
        r.timer = setTimeout(() => this.apply(r, { t: 'cancelTrade', player: actor }), Math.max(0, since + wait - now));
        return;
      }
      r.timer = setTimeout(() => {
        const legal = getLegalActions(r.state!, actor);
        const a = chooseAction(r.state!, actor, legal, bot);
        if (a && this.apply(r, a)) return;
        // Nothing chosen, or a self-made offer the engine refused: fall back to the timeout move.
        const b = timeoutAction(r.state!, actor);
        if (!b || !this.apply(r, b)) this.o.log(`[room ${r.code}] bot ${actor} is stuck`);
      }, this.o.botDelayMs);
      return;
    }
    // A disconnected player still in their grace period gets the normal turn timer; once it runs out,
    // armGrace() reschedules and the stand-in bot above takes over.
    const deadline: number | null = r.settings.turnTimer > 0 ? since + r.settings.turnTimer * 1000 : null;
    if (deadline === null) return;
    r.deadline = deadline;
    r.timer = setTimeout(() => {
      const a = r.state ? timeoutAction(r.state, actor) : null;
      if (!a || !this.apply(r, a)) this.o.log(`[room ${r.code}] timeout for ${actor} found nothing to do`);
    }, Math.max(0, deadline - now));
  }

  /** A disconnected human whose grace ran out: a stand-in bot plays for them until they come back (D16, D17). */
  private standIn(m: Member): boolean {
    return !m.bot && !m.conn && m.disconnectedAt !== null && this.o.now() - m.disconnectedAt >= this.o.disconnectGraceMs;
  }

  private botOf(m: Member): BotLevel | undefined {
    return m.bot ?? (this.standIn(m) ? 'normal' : undefined);
  }

  /** Wake up when the next disconnected player's grace runs out, to hand their seat to a stand-in bot. */
  private armGrace(r: Room): void {
    if (r.graceTimer) clearTimeout(r.graceTimer);
    r.graceTimer = null;
    if (!r.state || r.state.winner) return;
    const now = this.o.now();
    const ends = r.members
      .filter((m) => !m.bot && !m.conn && m.disconnectedAt !== null && !this.standIn(m))
      .map((m) => m.disconnectedAt! + this.o.disconnectGraceMs);
    if (!ends.length) return;
    r.graceTimer = setTimeout(() => {
      r.graceTimer = null;
      if (!this.rooms.has(r.code)) return;
      this.broadcastRoom(r);
      this.schedule(r);
      this.armGrace(r);
    }, Math.max(0, Math.min(...ends) - now));
  }

  // ------------------------------------------------------------ broadcasts

  private seatInfo(r: Room): SeatInfo[] {
    return r.members.map((m, i) => ({
      seat: m.seat,
      name: m.name,
      connected: !!m.bot || !!m.conn,
      ready: m.ready,
      ...(m.bot ? { bot: m.bot } : {}),
      ...(this.standIn(m) ? { standIn: true as const } : {}),
      ...(i === r.host ? { host: true as const } : {}),
      ...(m.character ? { character: m.character } : {}),
    }));
  }

  private sendRoom(r: Room, m: Member): void {
    m.conn?.send({
      type: 'room',
      code: r.code,
      settings: r.settings,
      players: this.seatInfo(r),
      you: r.members.indexOf(m),
      started: !!r.state,
      ...(r.resume ? { resume: r.resume.info } : {}),
    });
  }

  private broadcastRoom(r: Room): void {
    for (const m of r.members) this.sendRoom(r, m);
  }

  private sendState(r: Room, m: Member): void {
    if (!r.state || !m.conn) return;
    const s = r.state;
    const legal = m.seat && !s.players.find((p) => p.id === m.seat)?.bankrupt ? getLegalActions(s, m.seat) : [];
    m.conn.send({ type: 'state', view: getPlayerView(s, m.seat), legal, seq: s.log.length, deadline: r.deadline, waitingFor: waitingFor(s) });
  }

  private broadcastState(r: Room): void {
    for (const m of r.members) this.sendState(r, m);
  }
}
