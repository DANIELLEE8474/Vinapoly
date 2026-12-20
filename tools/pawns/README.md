# Zodiac characters (D60)

Free pipeline, run from `.local/pawngen/` (git-ignored; venv there: `python3 -m venv venv && ./venv/bin/pip install gradio_client "rembg[cpu]"`):

1. `./venv/bin/python ../../tools/pawns/gen_img.py [ids]`: concept images with FLUX.1-schnell (Hugging Face Space), into `out/<id>-<seed>.webp`.
2. Background: rembg (`isnet-general-use`, model kept in `U2NET_HOME=.local/pawngen/u2net`) into `out/<id>-<seed>-cut.png`.
3. `python3 ../../tools/pawns/cutout.py out/<id>-<seed>-cut.png <id>`: writes the game's art
   `packages/client/public/assets/characters/<id>.webp` (full body, 512 px tall) and `<id>-face.webp` (256 px).
4. `./venv/bin/python ../../tools/pawns/gen3d.py <id>-<seed>`: 3D model with Hunyuan3D-2 (Hugging Face Space), `out/<id>-<seed>.glb`.

The Spaces run on the free ZeroGPU quota of a Hugging Face account (a read token saved as the environment's network
secret for each Space host; the scripts send a placeholder `Authorization` header that the proxy replaces). A free account
gets a few minutes a day: about 2-3 models. Add a character's id to `CHARACTERS_READY` (engine `characters.ts`) once its art is in.
