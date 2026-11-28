"""Cut pre-rendered terrain frames (from terrain_tiles.mjs) into exact-palette PNG tiles for the app.
Usage (from tools/): python3 tiles.py [rawDir] [docsDir]"""
import json, sys, os, numpy as np
from PIL import Image
RAW = sys.argv[1] if len(sys.argv) > 1 else 'out/terrain'
PUB = sys.argv[2] if len(sys.argv) > 2 else '../docs'
T = 512
meta = json.load(open(f'{RAW}/worlds.json'))
def save_pal(arr, path, alpha=None):
    h, w, _ = arr.shape; flat = arr.reshape(-1, 3)
    key = (flat[:, 0].astype(np.uint32) << 16) | (flat[:, 1].astype(np.uint32) << 8) | flat[:, 2]
    if alpha is not None: key = np.where(alpha.reshape(-1), key, 0xFFFFFFFF)
    u, inv = np.unique(key, return_inverse=True)
    if len(u) > 256:  # too many shades for an exact palette: let PIL pick the 256 closest (differences are invisible)
        im = Image.fromarray(arr, 'RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        if alpha is not None: return save_pal(np.array(im.convert('RGB')), path, alpha)
        im.save(path, optimize=True); return os.path.getsize(path)
    pal = []; trans = None
    for i, k in enumerate(u):
        if k == 0xFFFFFFFF: pal += [0, 0, 0]; trans = i
        else: pal += [(k >> 16) & 255, (k >> 8) & 255, k & 255]
    im = Image.fromarray(inv.reshape(h, w).astype(np.uint8), 'P'); im.putpalette(pal)
    if trans is not None: im.info['transparency'] = trans; im.save(path, optimize=True, transparency=trans)
    else: im.save(path, optimize=True)
    return os.path.getsize(path)
out = {}
for n, w in meta.items():
    W, H = w['W'], w['H']; d = f'{PUB}/terrain/{n}'; os.makedirs(d, exist_ok=True)
    f = [np.fromfile(f'{RAW}/{n}_{i}.rgba', dtype=np.uint8).reshape(H, W, 4)[:, :, :3] for i in range(3)]
    tiles = []; tot = 0
    for r in range(0, H, T):
        for c in range(0, W, T):
            a = [x[r:r + T, c:c + T] for x in f]; name = f'{r // T}_{c // T}'
            tot += save_pal(a[0], f'{d}/{name}.png'); ov = 0
            for k in (1, 2):
                m = (a[k] != a[0]).any(2)
                if m.any(): tot += save_pal(a[k], f'{d}/{name}_w{k}.png', m); ov = 1
            tiles.append([r // T, c // T, a[0].shape[1], a[0].shape[0], ov])
    s = np.fromfile(f'{RAW}/{n}_small.rgba', dtype=np.uint8).reshape(w['small']['H'], w['small']['W'], 4)[:, :, :3]
    tot += save_pal(s, f'{d}/small.png')
    w['tile'] = T; w['tiles'] = tiles; out[n] = w
    print(n, len(tiles), 'tiles', tot // 1024, 'KB')
json.dump(out, open(f'{PUB}/data/worlds.json', 'w'), separators=(',', ':'))

# terrain key: small real crops of the lower-48 map for the Layers legend (docs/terrain/key.png, 24x16 each, in KEY order)
KEY = [('mtn', -78.9, 37.8), ('peak', -114.75, 47.1), ('forest', -84.2, 34.6), ('crops', -93.6, 42.2), ('prairie', -99.2, 38.6),
       ('steppe', -117.6, 43.2), ('desert', -112.9, 33.0), ('swamp', -81.2, 27.4), ('foreign', -84.5, 48.8)]
w = meta['L48']; W, H = w['W'], w['H']; import math
f0 = np.fromfile(f'{RAW}/L48_0.rgba', dtype=np.uint8).reshape(H, W, 4)[:, :, :3]; c = math.cos(w['lat0'] * math.pi / 180)
sheet = np.zeros((16, 24 * len(KEY), 3), dtype=np.uint8)
for k, (name, lon, lat) in enumerate(KEY):
    x = int((lon - w['lon0']) * c * w['K'] + W / 2) - 12; y = int((w['lat0'] - lat) * w['K'] * w['TILT'] + w['MH'] / 2) - 8
    sheet[:, k * 24:(k + 1) * 24] = f0[y:y + 16, x:x + 24]
Image.fromarray(sheet, 'RGB').save(f'{PUB}/terrain/key.png', optimize=True)
print('key', [k[0] for k in KEY])
