# Vinapoly - notes for Claude

Vietnamese property-trading board game ("Cờ Tỷ Phú"), 2-6 players, online + hot-seat. pnpm monorepo:
`packages/engine` (pure rules), `packages/server` (rooms/WebSocket), `packages/client` (React/Vite),
`packages/e2e` (Playwright). The user is the PO and writes in Vietnamese; UI text is Vietnamese.

- Rules source of truth: `docs/RULES.md` (exported from the PO's Claude Doc). Open questions are decided
  without asking and logged in `docs/DECISIONS.md` (D1, D2, ...); add new ones there.
- Architecture is modelled on the PO's other repo `../Catan` (pure engine + seeded RNG + replay, authoritative
  server sending views only) but written fresh: do not copy code from it.
- Engine invariants: never mutate inputs, randomness only from `state.rng`, state is plain JSON.
  `applyAction` -> action `apply` sets phase 'resolving' and queues `todo` tasks -> `settle()` runs until a
  decision is needed. Debts queue in `state.debts`; bankruptcy auctions in `state.auctionQueue`.
- Do not use the MONOPOLY name, logo, board art or card wording anywhere (see the note in RULES.md).

## Tooling (Windows, nothing installed system-wide)

Node 22 is portable in `D:\Me\nodejs`. In Git Bash run `source /d/Me/nodejs/env.sh` first (PATH, pnpm via
corepack, pnpm store / npm cache / Playwright browsers all inside D:\Me, CI=true). Install anything new under
D:\Me only. With CI=true use `pnpm install --no-frozen-lockfile` after changing dependencies.

- tests: `pnpm test`; fuzz: `pnpm fuzz [games] [startSeed]`; typecheck: `pnpm typecheck`
- server: `pnpm start` (port 8080, serves `packages/client/dist`, rooms saved in `data/rooms/`)
- e2e: `pnpm build && pnpm e2e` (server on 127.0.0.1:8090; use 127.0.0.1, not localhost, on Windows)
- Stop servers by the PID listening on their port, never by process name.
