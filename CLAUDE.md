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
- Look (D42): dark red-lacquer table, paper sheets (board, panels, dialogs, own HUD) with a red seal and gold
  flourish on titles, all in `client/src/styles.css` tokens (no dark-mode variant). Fonts in `client/public/assets/fonts`
  (EB Garamond for Vietnamese text; Cinzel has no Vietnamese marks: logo, money, codes only). Tile / deck icons and
  the Đông Sơn drum face are SVG in `game/Icons.tsx`; never emoji on the board. Next: a 2D / 3D board switch.

## Tooling (nothing installed system-wide)

Use whatever Node 20+ is on PATH; never hardcode a Node location in the repo. Machine-specific setup (where
Node lives, an env script to source, whether corepack works) belongs in the gitignored `CLAUDE.local.md`;
read it first if present. If `pnpm` is not on PATH, use `npx pnpm@9.15.4`. Run pnpm from the repo root only:
`.npmrc` keeps the pnpm store/cache and npm cache in `.local/` relative to the cwd.

Everything generated stays inside the repo and gitignored: `.local/` (package store, caches, Playwright
browsers via `packages/e2e/run.mjs`, e2e rooms), `data/rooms/`, `node_modules/`, `dist/`. Keep it that way:
new tools must write into `.local/`, not the user profile or temp. With CI=true use
`pnpm install --no-frozen-lockfile` after changing dependencies.

- tests: `pnpm test`; fuzz: `pnpm fuzz [games] [startSeed]`; typecheck: `pnpm typecheck`
- server: `pnpm start` (port 8080, serves `packages/client/dist`, rooms saved in `data/rooms/`)
- e2e: `pnpm e2e:install` once, then `pnpm build && pnpm e2e` (server on 127.0.0.1:8090; use 127.0.0.1, not localhost, on Windows)
- Stop servers by the PID listening on their port, never by process name.
