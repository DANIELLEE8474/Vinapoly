# Vinapoly - notes for Claude

Vietnamese property-trading board game ("Cờ Tỷ Phú"), 2-6 players, online + hot-seat. pnpm monorepo:
`packages/engine` (pure rules), `packages/server` (rooms/WebSocket), `packages/client` (React/Vite),
`packages/e2e` (Playwright). The user is the PO and writes in Vietnamese; UI text is Vietnamese.

- Git (PO 2026-12-20): commit and push straight to `dev`, no branch or PR (the PO deploys from `main`).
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
  the Đông Sơn drum face are SVG in `game/Icons.tsx`; never emoji on the board.
- 2D / 3D (D43): pure CSS 3D (three.js only for .glb models: Sculta's, D48, and building sets, D53; and the dice tray, D50). `.board-stage.is3d` tilts (`--tilt`) and turns (`--spin`) the same
  `.board` under a perspective (`preserve-3d`: never put `filter` / `overflow` other than visible on `.board`, the
  token layer or `.token3d`, it flattens them); pawns stand via `rotate: x -tilt` after un-turning `.token3d`;
  controls float flat in `.board-float` (`float` prop of Board), with the dice tray (D50) in them. Choice in
  localStorage `vinapoly.view`, default 2D. Playwright clicks on tilted tiles: click the bounding box centre with
  `page.mouse`, its own click point can miss under 3D transforms.
- 3D models (D44, one at a time): CSS 3D faces from `game/models/kit.tsx` (board axes x right, y to the bottom edge,
  z up), built on their tile as a 10 x 10 square: 1em in `.model-layer` = a tenth of a corner tile's side, measured
  by Board (`useModelUnit`). Listed in `game/models/index.tsx` `TILE_MODELS` (tile, turn, shift, pawn spots; pawns
  line up along the model's own x), drawn on the 3D board only, the tile's own text hidden (`.has-model`); materials
  `.m-*` in styles.css. Done: jail (`Jail.tsx`, fills its tile, "NHÀ TÙ" on the yard), Bò sữa Long Thành (`BoSua.tsx`, D47: rest stop with milk shop, signboard, coach; the cow statue is a Sculta .glb, D48),
  Vào tù (`CongAn.tsx`, D49: ward police station, the officer a Sculta .glb), Bắt đầu (`BatDau.tsx`, D51, simplified D58: the chequer painted
  on the tile itself, `.is3d .corner-go`, with "BẮT ĐẦU" in white on a black plate in the middle, the plate `.m-upright`, turning back by -spin; no gate). Keep .glb pieces clear of CSS parts
  that could stand in front of them: the WebGL layer always draws over the DOM.
  Check a model with close-ups at the four turns (spin 0 / 90 / 180 / 270).
- Houses / hotels on the 3D board (D52, `models/Houses.tsx`): 3D buildings on the tile's head band, built in screen
  axes inside `.m-upright`; Board measures the tall / wide tiles and their bands (`useModelUnit` `tall` / `wide`); the flat
  `.houses` are hidden in 3D. Building sets (D53, `game/pieceSets.ts`): .glb houses / hotels taken from the PO's Katan
  repo (`../Catan` `client/public/assets/models/<set>-settlement.glb` = house, `<set>-capital.glb` = hotel; Y-up, meshopt,
  `player...` materials tinted with the owner's colour via `Glb tint`); only the model files are taken, never code.
  Trial: chosen on the 3D board ("Nhà: ..."), localStorage `vinapoly.pieces`, one set (Phố Hội) for every owner.
- 3D table layout (D54, after the Katan table): on the 3D board the players' cards are a compact strip `.pstrip`
  floating over the board's far edge (`playerCards` in GameView; 2D keeps them in the side column), the side column is
  300px (`.game.g3d`, desktop only: keep 3D layout rules inside `@media (min-width: 901px)`, the phone layout is one column).
  D55: on desktop 3D the board is centred in the whole window and `.side` is a fixed overlay (view buttons top-right,
  own HUD a bar along the foot, turn log bottom-left); the board's place is `--board-y` / `--size`. Zoom and pan
  (`game/zoom3d.ts`: wheel, +/- buttons `.zoom-ctl`, drag; a drag never clicks a tile) via `--zoom` / `--pan-x` /
  `--pan-y` in `.is3d .board`'s transform.
  D56: the 3D board is a rectangle: the tiles of the axis running up the screen are `STRETCH` (1.3) deeper, corners stay
  square; rows / columns come from `boardTracks(is3d, quarter)` (grid templates inline, `--board-w` / `--board-h`), so
  any position on the board must use those tracks (`trackPos(k, f, tracks)`), never assume a square.
  D57: pawns stand on the lane `.lane` round the 3D board's outer edge (`--lane`, the board's padding; token / model layers
  inset by it; only a jailed pawn stands on the raised ring, `.on-ring`); an owned tile's band shows its name (`.owned`,
  body hidden) and its buildings stand in the tile body (2 x 2 on tall tiles, a row on wide ones).
  D59: on desktop the 3D board is laid out `--ss` (2) times bigger and scaled back in its transform (`scale3d`), so its
  words paint sharp: px sizes inside `.is3d .board` must use `var(--px)` (= 1px x --ss), and percentages in its transform
  are divided by --ss. Light bands (`LIGHT_BANDS`) take dark ink.
- Characters (D60): each seat plays a zodiac animal standing as a person (`CHARACTER_IDS` / `CHARACTERS_READY` in engine
  `characters.ts`, cosmetic only), picked before the game (Home; lobby `setCharacter`, server `Member.character`, sent in
  `SeatInfo`), shown by `game/characters.tsx` `Avatar` (cards, own HUD, lobby) and `Pawn` (the figure on a disc in the seat's
  colour). Art in `client/public/assets/characters/<id>.webp` + `<id>-face.webp`, made with the free pipeline in `tools/pawns`.
- Sculta models (D48): pieces can be `.glb` files built by Sculta from `tools/sculta/*.sculta` (README there), saved
  in `client/public/assets/models/`, placed with `Glb` (kit.tsx, an empty anchor in the CSS model) and drawn by
  `models/GlbLayer.tsx`: a lazy three.js canvas over the stage whose camera copies the stage's CSS perspective and
  walks each anchor's CSS transforms (glTF Y-up mapped back to the board's z-up). With the dice tray (D50), the only three.js in the game.
- 3D tiles (D45): the ring is raised by `--lift` (registered `@property` length, set on `.board`, so every layer
  lifts by the same px); every non-corner tile has a `.band` head with `.band-price` / `.band-label` (no tile numbers: PO)
  (hidden in 2D, where only land tiles show a plain strip). The board's middle stays flat: PO asked not to build
  the reference's city centre (too heavy). Words stay upright at any turn: each tile's `.tile-face` (display:
  contents in 2D) turns back by -spin and takes the tile's on-screen shape (`.tile` is a size container; `q-odd`
  swaps cqw / cqh); 3D tile rules key on the on-screen shape `.o-wide` / `.o-tall`, never on `.side-*`; pawns stand
  by screen direction (`down` / `left` in TokenLayer); the centre and the jail's words turn back too.

## Tooling (nothing installed system-wide)

Use whatever Node 20+ is on PATH; never hardcode a Node location in the repo. Machine-specific setup (where
Node lives, an env script to source, whether corepack works) belongs in the gitignored `CLAUDE.local.md`;
read it first if present. If `pnpm` is not on PATH, use `npx pnpm@9.15.4`. Run pnpm from the repo root only:
`.npmrc` keeps the pnpm store/cache and npm cache in `.local/` relative to the cwd.

Everything generated stays inside the repo and gitignored: `.local/` (package store, caches, Playwright
browsers via `packages/e2e/run.mjs`, e2e rooms), `data/rooms/`, `node_modules/`, `dist/`. Keep it that way:
new tools must write into `.local/`, not the user profile or temp. With CI=true use
`pnpm install --no-frozen-lockfile` after changing dependencies.

- tests: `pnpm test` (engine + server + client); fuzz: `pnpm fuzz [games] [startSeed]`; typecheck: `pnpm typecheck`
- client: 3D dice (D50) in `client/src/game/{Dice3D.tsx,dice3d/}` (three.js lazy chunk, own physics in `physics.ts`,
  rolled face aligned on top, 2D fallback on reduced-motion/no WebGL/`?dice=2d`).
- server: `pnpm start` (port 8080, serves `packages/client/dist`, rooms saved in `data/rooms/`)
- e2e: `pnpm e2e:install` once, then `pnpm build && pnpm e2e` (server on 127.0.0.1:8090; use 127.0.0.1, not localhost, on Windows)
- Stop servers by the PID listening on their port, never by process name.
