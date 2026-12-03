// One Node process: serves the built client (packages/client/dist) and the WebSocket endpoint /ws
// on the same port. PORT (default 8080), HOST (default 0.0.0.0), DATA_DIR (default <repo>/data/rooms),
// LOG_DIR (default <repo>/data/logs: games closed because no real player was left, D29).
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { Hub, type Conn, type HubOptions } from './hub';
import type { ServerMsg } from './protocol';
import { LogStore, RoomStore } from './store';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const CLIENT_DIST = path.join(REPO_ROOT, 'packages', 'client', 'dist');

export const MAX_FRAME_BYTES = 32 * 1024;
const PING_MS = 20_000;
const PONG_TIMEOUT_MS = 60_000;
const MSGS_PER_SECOND = 20;
const MAX_CONNECTIONS = 200;
const MAX_PER_IP = 12;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function serveStatic(req: http.IncomingMessage, res: http.ServerResponse): void {
  const url = new URL(req.url ?? '/', 'http://x');
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(CLIENT_DIST, rel));
  const inside = file.startsWith(CLIENT_DIST + path.sep);
  const target = inside && fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(CLIENT_DIST, 'index.html');
  if (!fs.existsSync(target)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Client not built yet: run `pnpm build` first.');
    return;
  }
  const hashed = target.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(target)] ?? 'application/octet-stream',
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(target).pipe(res);
}

class WsConn implements Conn {
  lastPong = Date.now();
  private window = { start: 0, count: 0, strikes: 0 };
  constructor(
    private readonly ws: WebSocket,
    readonly id: number,
  ) {}
  send(msg: ServerMsg): void {
    if (this.ws.readyState === this.ws.OPEN) this.ws.send(JSON.stringify(msg));
  }
  close(code: number, reason: string): void {
    this.ws.close(code, reason);
  }
  /** Fixed one-second window. Returns 'ok', 'drop' or 'kill' (sustained flooding). */
  rate(): 'ok' | 'drop' | 'kill' {
    const now = Date.now();
    if (now - this.window.start >= 1000) this.window = { start: now, count: 0, strikes: this.window.strikes };
    if (++this.window.count <= MSGS_PER_SECOND) return 'ok';
    return ++this.window.strikes > 100 ? 'kill' : 'drop';
  }
}

export interface ServerHandle {
  port: number;
  hub: Hub;
  close(): Promise<void>;
}

export async function startServer(
  opts: { port?: number; host?: string; dataDir?: string | null; logDir?: string | null; hub?: HubOptions } = {},
): Promise<ServerHandle> {
  const store = opts.dataDir === null ? null : new RoomStore(opts.dataDir ?? path.join(REPO_ROOT, 'data', 'rooms'));
  const logs = opts.logDir === null || opts.dataDir === null ? null : new LogStore(opts.logDir ?? path.join(REPO_ROOT, 'data', 'logs'));
  const hub = new Hub({ ...opts.hub, store, logs });
  const restored = hub.restore();
  if (restored) console.log(`[server] restored ${restored} room(s)`);

  const server = http.createServer((req, res) => {
    if (new URL(req.url ?? '/', 'http://x').pathname === '/api/logs') {
      // Saved games to continue (D29): names, round and date only; seeds and actions stay on the server.
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(hub.listLogs()));
      return;
    }
    serveStatic(req, res);
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME_BYTES });
  const perIp = new Map<string, number>();
  let nextId = 1;

  server.on('upgrade', (req, socket, head) => {
    const ip = req.socket.remoteAddress ?? '?';
    if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws') return socket.destroy();
    if (wss.clients.size >= MAX_CONNECTIONS || (perIp.get(ip) ?? 0) >= MAX_PER_IP) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      perIp.set(ip, (perIp.get(ip) ?? 0) + 1);
      const conn = new WsConn(ws, nextId++);
      hub.connect(conn);
      ws.on('pong', () => (conn.lastPong = Date.now()));
      ws.on('message', (data, isBinary) => {
        const r = conn.rate();
        if (r === 'kill') return ws.close(1008, 'rate limit');
        if (r === 'drop') return conn.send({ type: 'error', code: 'RATE_LIMIT', message: 'Too many messages.' });
        if (isBinary) return conn.send({ type: 'error', code: 'BAD_MESSAGE', message: 'Text frames only.' });
        let msg: unknown;
        try {
          msg = JSON.parse(data.toString());
        } catch {
          return conn.send({ type: 'error', code: 'BAD_JSON', message: 'Invalid JSON.' });
        }
        try {
          hub.handle(conn, msg);
        } catch (e) {
          console.error('[server] handler error', e);
          conn.send({ type: 'error', code: 'SERVER_ERROR', message: 'Internal error.' });
        }
      });
      ws.on('close', () => {
        const n = (perIp.get(ip) ?? 1) - 1;
        if (n > 0) perIp.set(ip, n);
        else perIp.delete(ip);
        hub.disconnect(conn);
      });
      (ws as WebSocket & { conn?: WsConn }).conn = conn;
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const c = (ws as WebSocket & { conn?: WsConn }).conn;
      if (c && Date.now() - c.lastPong > PONG_TIMEOUT_MS) ws.terminate();
      else ws.ping();
    }
  }, PING_MS);
  const sweeper = setInterval(() => hub.sweep(), 60_000);

  await new Promise<void>((resolve) => server.listen(opts.port ?? 8080, opts.host ?? '0.0.0.0', resolve));
  const port = (server.address() as { port: number }).port;
  return {
    port,
    hub,
    close: async () => {
      clearInterval(heartbeat);
      clearInterval(sweeper);
      hub.shutdown();
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 8080);
  startServer({ port, host: process.env.HOST, dataDir: process.env.DATA_DIR, logDir: process.env.LOG_DIR }).then((h) => {
    console.log(`[server] Vinapoly on http://localhost:${h.port} (WebSocket /ws)`);
    const stop = () => h.close().then(() => process.exit(0));
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  });
}
