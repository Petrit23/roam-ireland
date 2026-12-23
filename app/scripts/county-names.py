"""Works out where each county's name fits inside its own border on the map artwork.

Run from expo/:  python3 scripts/county-names.py
Reads COUNTY_SPOTS and MAP_KM's distances from lib/game.ts, rebuilds the same county cells the border picture
(assets/images/county-borders.png) is drawn from, and writes lib/countyNames.ts.
"""
import json, re, sys
import numpy as np
from PIL import Image, ImageFont, ImageDraw
from scipy import ndimage as ndi

src = open('lib/game.ts').read()
i = src.index('export const COUNTY_SPOTS'); j = src.index('};', i)
spots = [(n, int(x), int(y)) for n, x, y in re.findall(r'(\w+): \{ x: (\d+), y: (\d+) \}', src[i:j])]
im = np.asarray(Image.open('assets/images/ireland-map-plain.jpg').convert('RGB')).astype(float)
H, W, _ = im.shape
mask = ndi.binary_closing(im.max(axis=2) > 70, iterations=6)
lab, n = ndi.label(mask)
sizes = ndi.sum(mask, lab, range(1, n + 1))
main = np.isin(lab, [k + 1 for k, v in enumerate(sizes) if v > 40000])
main = ndi.binary_erosion(ndi.binary_fill_holes(main), iterations=3)
# The same wobble as the border picture, so the cells are the ones drawn.
rng = np.random.default_rng(7)
def noise():
    small = rng.standard_normal((H // 70 + 2, W // 70 + 2))
    return ndi.zoom(small, (H / small.shape[0], W / small.shape[1]), order=3)[:H, :W] * 7
yy, xx = np.mgrid[0:H, 0:W].astype(float)
xp = (xx + noise()) / W * 100; yp = (yy + noise()) / H * 100
best = np.full((H, W), 1e9); idx = np.zeros((H, W), int)
for k, (_, x, y) in enumerate(spots):
    d = ((xp - x) * 3.6) ** 2 + ((yp - y) * 6.1) ** 2
    m = d < best; best[m] = d[m]; idx[m] = k
idx = idx[::2, ::2]; land = main[::2, ::2]
h, w = idx.shape

font = ImageFont.truetype('node_modules/@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf', 200)
def ems(name):
    return font.getlength(name) / 200 + 0.03 * len(name)

CAP = 2.1          # the largest a name is drawn, as a font size in percent of the map's width
LINE = 1.15        # a line of lettering, in ems
SHIFT = 3.0        # how far a seal may move from its county's spot to make room, in percent of the width
FLOOR = 1.4        # lettering smaller than this is hard to read: a seal is drawn smaller to avoid it
SMALLEST = 2.0     # the smallest a seal's radius is made for that, in percent of the width
MARGIN = 4         # kept clear of the border line, in half-size pixels
# What the name must also keep clear of: nothing on the quiz (with room for the answer tag's padding), and on
# the Passport the county's seal, small when locked and large when stamped (radius in percent of the width).
MODES = {'quiz': (0.0, 0.6), 'locked': (2.8, 0.0), 'stamped': (4.1, 0.0)}

out = {m: {} for m in MODES}
Y, X = np.ogrid[0:h, 0:w]
def fit(name, r, pad, crop, open_, x0, y0, px, py, cx0, cy0):
    """The largest lettering that fits in the county beside a seal of radius r, and where both then stand."""
    # Where the seal may stand: inside the county (or over its coast) and near its spot, or failing that on the spot.
    seats = [(px, py)]
    if r:
        n = int(r) + 1
        disc = (X[:, : 2 * n + 1] - n) ** 2 + (Y[: 2 * n + 1] - n) ** 2 <= (r + 1) ** 2
        sy_, sx_ = np.nonzero(ndi.binary_erosion(open_, structure=disc) & crop)
        near = [(x + x0, y + y0) for x, y in zip(sx_, sy_) if (x + x0 - px) ** 2 + (y + y0 - py) ** 2 <= (SHIFT / 100 * w) ** 2]
        seats = sorted(near, key=lambda c: (c[0] - px) ** 2 + (c[1] - py) ** 2) or seats
    f = CAP / 100 * w
    while f > 2:
        bw = int(np.ceil((ems(name) + pad) * f)) | 1; bh = int(np.ceil(LINE * f)) | 1
        if not ndi.binary_erosion(crop, structure=np.ones((bh, bw), bool)).any():
            f -= 0.25
            continue
        # Of the places it fits, those with the most room to spare around it.
        for spare in ((4, 2, 0) if r else (8, 6, 4, 2, 0)):
            oy, ox = np.nonzero(ndi.binary_erosion(crop, structure=np.ones((bh + spare, bw + spare), bool)))
            oy = oy + y0; ox = ox + x0
            for cx, cy in seats if len(ox) else []:
                clear = (np.abs(ox - cx) > bw / 2 + r + 2 + spare / 2) | (np.abs(oy - cy) > bh / 2 + r + spare / 4) if r else np.ones(len(ox), bool)
                if clear.any():
                    want = (cx, cy + r + 0.55 * f) if r else (cx0, cy0)
                    b = np.where(clear, (ox - want[0]) ** 2 + (oy - want[1]) ** 2, 1e12).argmin()
                    v = {'x': round(ox[b] / w * 100, 1), 'y': round(oy[b] / h * 100, 1), 'size': round(f / w * 100, 2)}
                    if r:
                        v['seal'] = {'x': round(cx / w * 100, 1), 'y': round(cy / h * 100, 1)}
                    return v
        f -= 0.25
    return None

for k, (name, sx, sy) in enumerate(spots):
    cell = ndi.binary_erosion((idx == k) & land, iterations=MARGIN)
    ys, xs = np.nonzero(cell)
    cy0, cx0 = ys.mean(), xs.mean()
    px, py = sx / 100 * w, sy / 100 * h
    y0, y1, x0, x1 = max(0, ys.min() - 2), ys.max() + 3, max(0, xs.min() - 2), xs.max() + 3
    crop = cell[y0:y1, x0:x1]
    open_ = crop | ~land[y0:y1, x0:x1]   # the county and the sea beside it: a seal may overhang the coast
    for mode, (radius, pad) in MODES.items():
        tries = []
        for scale in ([1, 0.9, 0.8, 0.7, 0.6] if radius else [1]):
            if radius and radius * scale < SMALLEST and scale < 1:
                break
            v = fit(name, radius * scale / 100 * w, pad, crop, open_, x0, y0, px, py, cx0, cy0)
            if v:
                if radius:
                    v['seal']['scale'] = scale
                tries.append(v)
                if v['size'] >= FLOOR:
                    break
        if not tries:
            sys.exit(f'no room for {name} ({mode})')
        out[mode][name] = max(tries, key=lambda v: v['size']) if tries[-1]['size'] < FLOOR else tries[-1]

lines = ['// Generated by scripts/county-names.py from COUNTY_SPOTS: do not edit by hand.', '',
         '/** Where a county name is centred on the map artwork (percent of its width and height) and the largest font size that keeps it inside the county\'s border (percent of the artwork\'s width). */',
         'export type NameSpot = { x: number; y: number; size: number };',
         '/** On the Passport the seal shares the county with its name: where the seal stands, and how much smaller it is drawn where the county is small. */',
         'export type SealedName = NameSpot & { seal: { x: number; y: number; scale: number } };', '']
doc = {'quiz': 'On the quiz map, where nothing else stands in the county.', 'locked': "On the Passport, clear of the county's small grey seal.", 'stamped': "On the Passport, clear of the county's large wax seal."}
for mode in MODES:
    lines.append(f'/** {doc[mode]} */')
    lines.append(f'export const {mode.upper()}_NAMES: Record<string, {"NameSpot" if mode == "quiz" else "SealedName"}> = {{')
    for name, v in out[mode].items():
        seal = f', seal: {{ x: {v["seal"]["x"]}, y: {v["seal"]["y"]}, scale: {v["seal"]["scale"]} }}' if 'seal' in v else ''
        lines.append(f'  {name}: {{ x: {v["x"]}, y: {v["y"]}, size: {v["size"]}{seal} }},')
    lines += ['};', '']
lines += ['/** The font size, in pixels, for a county name on artwork `artWidth` pixels wide: `wanted`, or smaller where the county is. */',
          'export function nameSize(spot: NameSpot, artWidth: number, wanted: number): number {',
          '  return Math.min(wanted, (spot.size / 100) * artWidth);', '}', '']
open('lib/countyNames.ts', 'w').write('\n'.join(lines))
for mode in MODES:
    small = sorted(out[mode].items(), key=lambda kv: kv[1]['size'])[:8]
    print(mode, [(n, v['size']) for n, v in small])
json.dump(out, open('/tmp/names/out.json', 'w'))
