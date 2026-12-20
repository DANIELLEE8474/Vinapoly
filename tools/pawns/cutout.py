# Turn a background-free concept (rembg output, RGBA) into the game's art: a full-body cutout and a face crop.
import sys
from PIL import Image
src, out_id = sys.argv[1], sys.argv[2]
OUT = '/home/user/vinapoly/packages/client/public/assets/characters/'
im = Image.open(src).convert('RGBA')
al = im.split()[3]
# drop the faint ground shadow rembg keeps as low alpha
al = al.point(lambda v: 0 if v < 70 else min(255, round((v - 70) * 255 / 150)))
im.putalpha(al)
fig = im.crop(al.point(lambda v: 255 if v > 30 else 0).getbbox())
fw, fh = fig.size
s = 512 / fh
fig.resize((max(1, round(fw * s)), 512), Image.LANCZOS).save(OUT + out_id + '.webp', quality=88)
fa = fig.split()[3]
top = fa.crop((0, 0, fw, round(fh * 0.5))).point(lambda v: 255 if v > 40 else 0).getbbox()
hx = (top[0] + top[2]) / 2
side = round(max(top[2] - top[0], fh * 0.42) * 1.06)
face = Image.new('RGBA', (side, side))
face.paste(fig.crop((round(hx - side / 2), 0, round(hx + side / 2), side)), (0, 0))
face.resize((256, 256), Image.LANCZOS).save(OUT + out_id + '-face.webp', quality=88)
print(out_id, fig.size)
