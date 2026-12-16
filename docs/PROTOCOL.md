# Online protocol

One Node process (`packages/server`) serves the built client and a WebSocket at `/ws` on the same port
(default 8080). JSON text frames, max 32 KB, max 20 messages/s per connection. The server is authoritative:
it rolls the dice, validates every action with the engine and only sends redacted views (no seed, RNG state
or deck order).

## Identity
- First message on every connection: `hello { name, token? }`. The server answers `welcome { token, name }`.
  The client keeps the token in `localStorage` and sends it on every reconnect.
- If the token already holds a seat in a room, `hello` re-attaches it at once (`room` + `state` follow). A
  second connection with the same token takes the seat over; the old one is closed with code 4000.
- Rooms store only SHA-256(token).

## Client → server
| type | fields | notes |
|---|---|---|
| hello | name (1-24), token? | first message; again later = rename |
| createRoom | settings?, fromLog? | creator is host; `fromLog` = id from `GET /api/logs`: the room continues that game (D29) |
| joinRoom | code (5 chars) | lobby only, unless your token already has a seat there |
| leaveRoom | | lobby: frees the place. Game: the seat is kept (D17); the last real player leaving closes the room and saves the game log (D29) |
| setReady | ready | lobby |
| updateSettings | settings (partial) | host, lobby; un-readies everyone |
| addBot | level 'easy' \| 'normal' | host, lobby |
| kick | index | host, lobby; closes the kicked socket with 4001 |
| startGame | | host; needs ≥ 2 players (a continued game: 1), every other human ready |
| action | action (engine `Action`, `player` = your seat) | `roll` may not carry dice |
| chat | text (≤ 300) | relayed to the room; control chars stripped; shares the talk limit below |
| react | emoji | one of `REACTIONS` (`packages/server/src/protocol.ts`, 10 quick emojis); relayed to the room |
| requestState | | resend `room` + `state` |

`settings = { maxPlayers 2-6, turnTimer 0-600 s (0 = off), options: Partial<GameOptions> }`.
Talk limit (D43): chat and reactions share a budget of 5 messages per 10 s per session; beyond it the
server answers `error { code: 'CHAT_RATE' }` and does not relay. Unknown reactions get `BAD_REACT`.

## Server → client
| type | fields |
|---|---|
| welcome | token, name |
| room | code, settings, players [{ seat, name, connected, ready, bot?, host? }], you (index), started, resume? { logId, players, round } |
| state | view (PlayerView), legal (your legal actions, trade offers excluded), seq, deadline (epoch ms or null), waitingFor |
| events | events (GameEvent[]), seq — sent before the matching `state` |
| chat | from, text, at |
| react | from, seat (or null in the lobby), emoji, at — clients float it over the board |
| left | you are no longer in a room |
| error | code, message (English; the client translates known codes) |

## Timers
One timer per room. Bots act after ~0.8 s. A human waiting decision gets `turnTimer` seconds; a disconnected
one at most 90 s after the drop. On expiry the server plays the timeout action (DECISIONS D16).

## Saved games (D29)
A started room with no real player connected for 120 s (or right away when the last one presses leave) is
closed: its game is written to `data/logs/<code>-<time>.json` (settings, seat names, init with seed, actions)
and the room file is deleted. `GET /api/logs` lists them newest first as
`[{ id, code, savedAt, players [{ name, bot? }], round, finished }]` (no seed, no actions). `createRoom` with
`fromLog` opens a lobby with the old seat count and rules (only the turn timer can change). On start, members
take the seat with their old name (ignoring case), the other humans fill the remaining seats, and seats nobody
takes are played by bots. The game is rebuilt with `replay()` and goes on from where it stopped.
