# Free 3D models for the zodiac pawns: Hunyuan3D-2 (Hugging Face Space) from the concept images in out/.
import sys, shutil
from gradio_client import Client, handle_file
c = Client('https://tencent-hunyuan3d-2.hf.space/', verbose=False, headers={'Authorization': 'Bearer hf_proxyinjected'}, download_files='dl', analytics_enabled=False)
for name in sys.argv[1:]:
    try:
        r = c.predict(None, handle_file(f'out/{name}.webp'), None, None, None, None, 30, 5.0, 1234, 256, True, 8000, False, api_name='/generation_all')
        shutil.copy(r[1], f'out/{name}.glb'); shutil.copy(r[0], f'out/{name}-white.glb')
        print('OK', name, r[3], flush=True)
    except Exception as e:
        print('FAIL', name, str(e)[:160], flush=True)
