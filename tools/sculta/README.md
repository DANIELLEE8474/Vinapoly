# Models built with Sculta (D48)

3D pieces on the 3D board can be built with [Sculta](https://github.com/wrong-nebula/sculta), a headless modelling
engine that turns a short script (`*.sculta`, the Sculta-Pipe language) into a `.glb`. The game draws each `.glb`
with three.js on a canvas laid over the CSS board (`client/src/game/models/GlbLayer.tsx`), placed by an empty
anchor in the CSS model (`Glb` in `models/kit.tsx`), so it tilts, turns and lifts with the board.

Sculta is a tool only (GPL-3.0); it is not part of the game and is not committed here. The `.glb` files it writes are
ours and live in `packages/client/public/assets/models/`.

## Units and axes

- Z up, +X = the model's own x, +Y = the model's north (towards the board's top edge when the model is not turned).
- 1 unit = a tenth of a corner tile's side (the same unit as `at` in `models/kit.tsx`); a whole corner tile is 10 x 10.
- The `.glb` comes out Y-up (glTF); `GlbLayer` maps it back.

## Build

Run Sculta without installing anything with `npx -y sculta-3d`, or from a clone of its repo with
`node <clone>/bin/sculta.mjs` (the WASM build is checked in there). From the repo root:

```sh
npx -y sculta-3d eval --scene --no-strict \
  --out packages/client/public/assets/models/bosua-cow.glb \
  --render .local/sculta/bosua-cow.png --view iso \
  tools/sculta/bosua-cow.sculta
```

`--scene` exports every named part (without it only the last one); `--render` writes a preview picture to look at
before trying it on the board. Then check the model on the 3D board at the four turns (spin 0 / 90 / 180 / 270).

## Models

| Script | Output | Where |
| --- | --- | --- |
| `bosua-cow.sculta` | `bosua-cow.glb` | the cow statue at Bò sữa Long Thành (`models/BoSua.tsx`, scale 1.5) |
| `congan.sculta` | `congan.glb` | the police officer at the Vào tù corner (`models/CongAn.tsx`, scale 1.25) |
