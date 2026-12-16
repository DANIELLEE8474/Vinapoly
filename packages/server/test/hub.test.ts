import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { Hub, type Conn } from '../src/hub';
import { startServer } from '../src/main';
import type { ServerMsg } from '../src/protocol';
import { LogStore, RoomStore } from '../src/store';

class FakeConn implements Conn {
  static next = 1;
  readonly id = FakeConn.next++;
  msgs: ServerMsg[] = [];
  closed: number | null = null;
  send(m: ServerMsg) {
    this.msgs.push(m);
  }
  close(code: number) {
    this.closed = code;
  }
  last<T extends ServerMsg['type']>(type: T): Extract<ServerMsg, { type: T }> | undefined {
    return [...this.msgs].reverse().find((m) => m.type === type) as Extract<ServerMsg, { type: T }> | undefined;
  }
}

const quiet = () => {};

function join(hub: Hub, name: string, token?: string): FakeConn {
  const c = new FakeConn();
  hub.connect(c);
  hub.handle(c, { type: 'hello', name, token });
  return c;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('hub', () => {
  it('lobby -> start -> only views and own legal actions; impersonation refused', () => {
    const hub = new Hub({ log: quiet, botDelayMs: 10 });
    const a = join(hub, 'An');
    hub.handle(a, { type: 'createRoom', settings: { maxPlayers: 3, turnTimer: 0 } });
    const code = a.last('room')!.code;
    const b = join(hub, 'Bình');
    hub.handle(b, { type: 'joinRoom', code: code.toLowerCase() });
    expect(b.last('room')!.players.map((p) => p.name)).toEqual(['An', 'Bình']);
    hub.handle(a, { type: 'startGame' });
    expect(a.last('error')!.code).toBe('NOT_READY');
    hub.handle(b, { type: 'setReady', ready: true });
    hub.handle(a, { type: 'startGame' });
    const sa = a.last('state')!;
    expect(JSON.stringify(sa.view)).not.toContain('seed');
    expect('rng' in sa.view).toBe(false);
    const cur = sa.view.turn.current;
    const [curConn, other] = cur === 'p1' ? [a, b] : [b, a];
    expect(curConn.last('state')!.legal.some((x) => x.t === 'roll')).toBe(true);
    expect(other.last('state')!.legal.some((x) => x.t === 'roll')).toBe(false);
    hub.handle(other, { type: 'action', action: { t: 'roll', player: cur } });
    expect(other.last('error')!.code).toBe('IMPERSONATION');
    hub.handle(curConn, { type: 'action', action: { t: 'roll', player: cur, dice: [6, 6] } });
    expect(curConn.last('error')!.code).toBe('BAD_ACTION');
    hub.handle(curConn, { type: 'action', action: { t: 'roll', player: cur } });
    expect(a.last('events')!.events[0].e).toBe('rolled');
    hub.shutdown();
  });

  it('names are unique in a room, ignoring case (GitHub #1)', () => {
    const hub = new Hub({ log: quiet });
    const a = join(hub, 'PlayerA');
    hub.handle(a, { type: 'createRoom', settings: { maxPlayers: 4, turnTimer: 0 } });
    const code = a.last('room')!.code;
    const b = join(hub, 'playera');
    hub.handle(b, { type: 'joinRoom', code });
    expect(b.last('error')!.code).toBe('NAME_TAKEN');
    expect(a.last('room')!.players).toHaveLength(1);
    // A human called "bot 1" pushes the first bot to "Bot 2".
    const c = join(hub, 'bot 1');
    hub.handle(c, { type: 'joinRoom', code });
    hub.handle(a, { type: 'addBot' });
    expect(a.last('room')!.players.map((p) => p.name)).toEqual(['PlayerA', 'bot 1', 'Bot 2']);
    // Renaming onto someone else's name keeps the old one.
    hub.handle(c, { type: 'hello', name: 'PLAYERA' });
    expect(c.last('error')!.code).toBe('NAME_TAKEN');
    expect(a.last('room')!.players[1].name).toBe('bot 1');
    hub.shutdown();
  });

  it('empty names become Shark 1, Shark 2... in the room, and stay when hello repeats (D35)', () => {
    const hub = new Hub({ log: quiet });
    const a = join(hub, '');
    expect(a.last('error')).toBeUndefined();
    hub.handle(a, { type: 'createRoom', settings: { maxPlayers: 4, turnTimer: 0 } });
    const code = a.last('room')!.code;
    const b = join(hub, 'An');
    hub.handle(b, { type: 'joinRoom', code });
    const c = join(hub, '   ');
    hub.handle(c, { type: 'joinRoom', code });
    expect(a.last('room')!.players.map((p) => p.name)).toEqual(['Shark 1', 'An', 'Shark 2']);
    // The client re-sends hello with the empty name on every reconnect: the room keeps "Shark 2".
    hub.handle(c, { type: 'hello', name: '' });
    expect(a.last('room')!.players.map((p) => p.name)).toEqual(['Shark 1', 'An', 'Shark 2']);
    hub.shutdown();
  });

  it('a reconnect with the same token gets the seat back; the old socket is closed', () => {
    const hub = new Hub({ log: quiet });
    const a = join(hub, 'An');
    const token = a.last('welcome')!.token;
    hub.handle(a, { type: 'createRoom', settings: { turnTimer: 0 } });
    hub.handle(a, { type: 'addBot' });
    hub.handle(a, { type: 'startGame' });
    const again = join(hub, 'An 2', token);
    expect(a.closed).toBe(4000);
    expect(again.last('room')!.you).toBe(0);
    expect(again.last('state')).toBeDefined();
    hub.shutdown();
  });

  it('bots play a whole game against each other through the server path', async () => {
    vi.useFakeTimers();
    const hub = new Hub({ log: quiet, botDelayMs: 1 });
    const a = join(hub, 'Host');
    hub.handle(a, { type: 'createRoom', settings: { maxPlayers: 4, turnTimer: 1, options: { maxRounds: 15 } } });
    hub.handle(a, { type: 'addBot', level: 'easy' });
    hub.handle(a, { type: 'addBot' });
    hub.handle(a, { type: 'startGame' });
    // The human never acts: the turn timer plays for them.
    for (let i = 0; i < 20000 && !a.last('state')?.view.winner; i++) await vi.advanceTimersByTimeAsync(1000);
    expect(a.last('state')!.view.winner).toBeDefined();
    hub.shutdown();
  });

  it('a disconnected player gets 120 s, then a stand-in bot plays until they come back (D16)', async () => {
    vi.useFakeTimers();
    const hub = new Hub({ log: quiet, botDelayMs: 1 });
    const a = join(hub, 'An');
    hub.handle(a, { type: 'createRoom', settings: { turnTimer: 0 } });
    const code = a.last('room')!.code;
    const b = join(hub, 'Bình');
    const bToken = b.last('welcome')!.token;
    hub.handle(b, { type: 'joinRoom', code });
    hub.handle(b, { type: 'setReady', ready: true });
    hub.handle(a, { type: 'startGame' });
    const bSeat = b.last('state')!.view.players[1].id;
    hub.disconnect(b);
    // No turn timer: before the grace runs out nothing plays for Bình.
    const playedBy = (id: string) => () =>
      a.msgs.some((m) => m.type === 'events' && m.events.some((e) => 'player' in e && e.player === id));
    await vi.advanceTimersByTimeAsync(119_000);
    expect(a.last('room')!.players[1].standIn).toBeUndefined();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(a.last('room')!.players[1].standIn).toBe(true);
    // An is the human left: make An's turns pass so Bình's seat comes up.
    for (let i = 0; i < 200 && !playedBy(bSeat)(); i++) {
      const st = a.last('state')!;
      // D31: An may be asked to pay (tax, rent): the legal 'pay' carries auto-pay's notes.
      const mine = st.legal.find((x) => x.t === 'roll' || x.t === 'endTurn' || x.t === 'decline' || x.t === 'drawCard' || x.t === 'pay');
      if (mine) hub.handle(a, { type: 'action', action: mine });
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(playedBy(bSeat)()).toBe(true);
    const back = join(hub, 'Bình', bToken);
    expect(back.last('room')!.players[1].standIn).toBeUndefined();
    expect(back.last('room')!.players[1].connected).toBe(true);
    hub.shutdown();
  });

  it('persists started rooms and restores them with replay', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vinapoly-'));
    const store = new RoomStore(dir);
    const hub = new Hub({ log: quiet, store });
    const a = join(hub, 'An');
    const token = a.last('welcome')!.token;
    hub.handle(a, { type: 'createRoom', settings: { turnTimer: 0 } });
    hub.handle(a, { type: 'addBot' });
    hub.handle(a, { type: 'startGame' });
    const code = a.last('room')!.code;
    const st = a.last('state')!;
    if (st.view.turn.current === 'p1') hub.handle(a, { type: 'action', action: { t: 'roll', player: 'p1' } });
    const before = a.last('state')!.view;
    hub.shutdown();
    expect(fs.readFileSync(path.join(dir, `${code}.json`), 'utf8')).not.toContain(token);

    const hub2 = new Hub({ log: quiet, store });
    expect(hub2.restore()).toBe(1);
    const back = join(hub2, 'An', token);
    expect(back.last('state')!.view.log).toEqual(before.log);
    hub2.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('game logs (D29)', () => {
  const setup = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vinapoly-'));
    const store = new RoomStore(path.join(dir, 'rooms'));
    const logs = new LogStore(path.join(dir, 'logs'));
    return { dir, store, logs };
  };

  it('the last real player leaving closes the room and keeps the game as a log; a new room continues it', () => {
    const { dir, store, logs } = setup();
    const hub = new Hub({ log: quiet, store, logs });
    const a = join(hub, 'An');
    hub.handle(a, { type: 'createRoom', settings: { turnTimer: 0, options: { rentMult: 3 } } });
    const code = a.last('room')!.code;
    const b = join(hub, 'Bình');
    hub.handle(b, { type: 'joinRoom', code });
    hub.handle(b, { type: 'setReady', ready: true });
    hub.handle(a, { type: 'addBot' });
    hub.handle(a, { type: 'startGame' });
    const cur = a.last('state')!.view.turn.current;
    const curConn = cur === 'p1' ? a : cur === 'p2' ? b : null;
    if (curConn) hub.handle(curConn, { type: 'action', action: { t: 'roll', player: cur } });
    const before = a.last('state')!.view.log;

    hub.handle(b, { type: 'leaveRoom' });
    expect(hub.rooms.has(code)).toBe(true); // An is still here
    hub.handle(a, { type: 'leaveRoom' });
    expect(hub.rooms.has(code)).toBe(false);
    expect(fs.existsSync(path.join(dir, 'rooms', `${code}.json`))).toBe(false);
    const listed = hub.listLogs();
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ code, finished: false, players: [{ name: 'An' }, { name: 'Bình' }, { name: 'Bot 1', bot: 'normal' }] });
    expect(JSON.stringify(listed)).not.toContain('seed');

    // Bình comes back alone and continues: Bình gets the old seat, An's seat is played by a bot.
    const b2 = join(hub, 'bình');
    hub.handle(b2, { type: 'createRoom', fromLog: listed[0].id });
    const lobby = b2.last('room')!;
    expect(lobby.resume).toMatchObject({ logId: listed[0].id });
    expect(lobby.settings).toMatchObject({ maxPlayers: 3, options: { rentMult: 3 } });
    hub.handle(b2, { type: 'updateSettings', settings: { options: { rentMult: 1 } } });
    expect(b2.last('error')!.code).toBe('RESUMED');
    hub.handle(b2, { type: 'startGame' });
    const room = b2.last('room')!;
    expect(room.started).toBe(true);
    expect(room.you).toBe(1);
    expect(room.players.map((p) => [p.seat, p.name, !!p.bot])).toEqual([
      ['p1', 'An', true],
      ['p2', 'bình', false],
      ['p3', 'Bot 1', true],
    ]);
    expect(b2.last('state')!.view.log).toEqual(before);
    hub.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('dropped connections: the room waits the grace period, then is logged and closed', async () => {
    vi.useFakeTimers();
    const { dir, store, logs } = setup();
    const hub = new Hub({ log: quiet, store, logs, botDelayMs: 1 });
    const a = join(hub, 'An');
    hub.handle(a, { type: 'createRoom', settings: { turnTimer: 0 } });
    const code = a.last('room')!.code;
    hub.handle(a, { type: 'addBot' });
    hub.handle(a, { type: 'startGame' });
    hub.disconnect(a);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(hub.rooms.has(code)).toBe(true); // a page reload comes back in time
    await vi.advanceTimersByTimeAsync(61_000);
    expect(hub.rooms.has(code)).toBe(false);
    expect(hub.listLogs().map((l) => l.code)).toEqual([code]);
    hub.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('refuses unknown logs', () => {
    const { dir, logs } = setup();
    const hub = new Hub({ log: quiet, logs });
    const a = join(hub, 'An');
    hub.handle(a, { type: 'createRoom', fromLog: '../../etc' });
    expect(a.last('error')!.code).toBe('NO_LOG');
    hub.shutdown();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('relays chat and reactions, refuses unknown reactions, limits talk to 5 per 10 s', () => {
    const hub = new Hub({ log: quiet, botDelayMs: 10 });
    const a = join(hub, 'An');
    hub.handle(a, { type: 'createRoom', settings: { turnTimer: 0 } });
    const code = a.last('room')!.code;
    const b = join(hub, 'Bình');
    hub.handle(b, { type: 'joinRoom', code });
    hub.handle(a, { type: 'chat', text: '  chào cả nhà  ' });
    expect(b.last('chat')).toMatchObject({ from: 'An', text: 'chào cả nhà' });
    hub.handle(a, { type: 'react', emoji: '🎉' });
    expect(b.last('react')).toMatchObject({ from: 'An', emoji: '🎉', seat: null });
    hub.handle(a, { type: 'react', emoji: '💩' });
    expect(a.last('error')!.code).toBe('BAD_REACT');
    // 2 of 5 used (chat + valid react): three more pass, the next is rate-limited.
    hub.handle(a, { type: 'chat', text: '1' });
    hub.handle(a, { type: 'react', emoji: '👍' });
    hub.handle(a, { type: 'chat', text: '3' });
    const before = b.msgs.length;
    hub.handle(a, { type: 'chat', text: '4' });
    expect(a.last('error')!.code).toBe('CHAT_RATE');
    expect(b.msgs.length).toBe(before);
    // Another player has their own budget.
    hub.handle(b, { type: 'react', emoji: '😂' });
    expect(b.last('react')).toMatchObject({ from: 'Bình', emoji: '😂' });
    hub.shutdown();
  });
});

describe('websocket server', () => {
  it('speaks JSON over /ws', async () => {
    const srv = await startServer({ port: 0, host: '127.0.0.1', dataDir: null, hub: { log: quiet } });
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
    const got: ServerMsg[] = [];
    await new Promise<void>((resolve, reject) => {
      ws.on('error', reject);
      ws.on('message', (d) => {
        got.push(JSON.parse(d.toString()));
        if (got.some((m) => m.type === 'room')) resolve();
      });
      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'hello', name: 'Tester' }));
        ws.send(JSON.stringify({ type: 'createRoom' }));
      });
    });
    expect(got[0].type).toBe('welcome');
    ws.close();
    await srv.close();
  });
});
