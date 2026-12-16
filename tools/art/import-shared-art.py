# Copies the painted art Vinapoly reuses from the PO's own sibling projects (D44) into the client's assets,
# resized and saved as webp. Both projects are internal (same owner), so their art is free to reuse here.
#
#   python -I tools/art/import-shared-art.py [--typhu ../monopoly] [--katan ../Catan]
#
# Sources (paths relative to each project's packages/client/public/assets/):
#   ../monopoly ("Tỷ Phú Việt"): chibi pawns 3d/pawn/, tile props 3d/prop/, card backs 2d/
#                                 and houses / hotels 3d/building/ (their roofs split off as a tint layer here,
#                                 so the board paints them in the owner's colour)
#   ../Catan    ("Katan"):        button icons and the paper texture art2d/ui/
# Needs Pillow. Writes only into packages/client/src/assets/; run it again after the sources change.
import argparse
import colorsys
import os
import sys

from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'packages', 'client', 'src', 'assets')

# (source project, path under its public/assets, output path under src/assets, max width, max height)
PAWNS = {  # seat -> animal; seat colours: red, blue, green, yellow, purple, pink
    'p1': 'pawn_fox', 'p2': 'pawn_panda', 'p3': 'pawn_frog',
    'p4': 'pawn_tiger', 'p5': 'pawn_octopus', 'p6': 'pawn_unicorn',
}
PROPS = {  # tile art key -> prop (shown whole, no crop: see TileArt.tsx)
    'bat-dau': 'corner_go', 'nha-tu-tham-tu': 'corner_jail',
    'co-hoi': 'special_chance', 'khi-van': 'special_fortune',
    'thue-thu-nhap': 'tax_income', 'thue-xa-xi': 'tax_travel',
}
JOBS = (
    [('typhu', f'3d/pawn/{src}.webp', f'pawns/{seat}.webp', 256, 320) for seat, src in PAWNS.items()]
    + [('typhu', f'3d/prop/{src}.webp', f'props/{key}.webp', 256, 256) for key, src in PROPS.items()]
    + [
        ('typhu', '2d/card_back_chance.webp', 'decks/chance.webp', 280, 420),
        ('typhu', '2d/card_back_fortune.webp', 'decks/chest.webp', 280, 420),
        ('typhu', '3d/building/bld_house.webp', 'buildings/house.webp', 128, 128),
        ('typhu', '3d/building/bld_hotel.webp', 'buildings/hotel.webp', 144, 144),
    ]
    + [('katan', f'art2d/ui/{n}.webp', f'ui/{n}.webp', 96, 96) for n in ('roll', 'end-turn', 'trade', 'build', 'buy-card')]
    + [('katan', 'art2d/ui/paper.webp', 'ui/paper.webp', 512, 512)]
)


# Roof pixels per building, by colour: (hue range in degrees, min saturation, max value).
ROOFS = {
    'buildings/house.webp': ((0, 40), 0.2, 0.55),  # dark brown tiles (the lighter wooden door stays)
    'buildings/hotel.webp': ((170, 225), 0.15, 0.62),  # dark teal roof and awning
}


def split_roof(im, rule):
    """Greys the roof out of `im` (kept light, with its shading) and returns (base, tint mask): the client
    multiplies the owner's colour over the mask, so the roof comes out in that colour."""
    (h0, h1), smin, vmax = rule
    base, tint = im.copy(), Image.new('RGBA', im.size, (0, 0, 0, 0))
    bp, tp = base.load(), tint.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = bp[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if h0 <= h * 360 <= h1 and s >= smin and v <= vmax:
                grey = int(255 * min(1.0, 0.45 + v * 1.1))
                bp[x, y] = (grey, grey, grey, a)
                tp[x, y] = (255, 255, 255, a)
    return base, tint


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--typhu', default=os.path.join(ROOT, '..', 'monopoly'))
    ap.add_argument('--katan', default=os.path.join(ROOT, '..', 'Catan'))
    args = ap.parse_args()
    base = {k: os.path.join(getattr(args, k), 'packages', 'client', 'public', 'assets') for k in ('typhu', 'katan')}
    for project, src, dst, w, h in JOBS:
        sp = os.path.join(base[project], src)
        if not os.path.exists(sp):
            print(f'missing: {sp}', file=sys.stderr)
            return 1
        im = Image.open(sp)
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
        im.thumbnail((w, h), Image.LANCZOS)
        dp = os.path.join(OUT, dst)
        os.makedirs(os.path.dirname(dp), exist_ok=True)
        if dst in ROOFS:
            im, tint = split_roof(im, ROOFS[dst])
            tint.save(dp.replace('.webp', '-tint.webp'), 'WEBP', quality=88, method=6)
        im.save(dp, 'WEBP', quality=88, method=6)
        print(f'{dst:32} {im.size[0]}x{im.size[1]}  {os.path.getsize(dp) // 1024} KB')
    return 0


if __name__ == '__main__':
    sys.exit(main())
