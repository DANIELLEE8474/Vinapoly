# Free concept images for the zodiac pawns (FLUX.1-schnell on Hugging Face Spaces).
import sys, shutil, json
from gradio_client import Client
STYLE = ("cute chibi anthropomorphic {a} character, standing upright on two legs, full body from head to feet, "
         "front three-quarter view, big head, friendly smile, {o}, collectible vinyl toy figurine, "
         "smooth stylized hand-painted look, bold simple shapes, plain pure white background, soft studio light, "
         "no base, no pedestal, no text, single character centered")
ANIMALS = {
  'ty':   ('rat', 'wearing a small red Vietnamese ao dai tunic and holding a gold coin'),
  'suu':  ('water buffalo with curved horns', 'wearing a brown farmer shirt and a conical non la hat on its back'),
  'dan':  ('Lunar New Year tiger mascot, a friendly smiling orange cartoon tiger', 'wearing a red festive tunic with a yellow belt'),
  'meo':  ('cat', 'wearing a blue Vietnamese ao dai tunic with a bell collar'),
  'thin': ('dragon with small horns and a short tail', 'wearing a green jade-patterned royal tunic'),
  'ti':   ('snake standing upright on a coiled tail', 'wearing a purple scholar robe and a little hat'),
  'ngo':  ('horse', 'wearing a white and red general armor vest'),
}
c = Client('https://black-forest-labs-flux-1-schnell.hf.space/', verbose=False, headers={'Authorization': 'Bearer hf_proxyinjected'}, download_files='dl', analytics_enabled=False)
for k in (sys.argv[1:] or ANIMALS):
    a, o = ANIMALS[k]
    for seed in [int(x) for x in __import__('os').environ.get('SEEDS', '11,23').split(',')]:
        try:
            res, s = c.predict(STYLE.format(a=a, o=o), seed, False, 1024, 1024, 4, api_name='/infer')
        except Exception as e:
            print('FAIL', k, seed, str(e)[:120], flush=True); continue
        p = res['path'] if isinstance(res, dict) else res
        shutil.copy(p, f'out/{k}-{seed}.webp')
        print('OK', k, seed, flush=True)
