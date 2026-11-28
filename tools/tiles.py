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
    assert len(u) <= 256, len(u)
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
