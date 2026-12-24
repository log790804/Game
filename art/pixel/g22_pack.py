"""python g22_pack.py <暫存資料夾> <repo/frontend>：找不同的道具拼成圖集，並量出每種改法有多明顯。
背景與場景資料由 g22_scenes.py 接手。"""
import sys, os, glob, json, numpy as np
from PIL import Image
from scipy.cluster.vq import kmeans2
from scipy.ndimage import binary_dilation, label
from pack import read, tone
import g22_props as G
from g22_render import ORIGIN, W, H

INK = np.array([.06, .03, .13])


def cut(path):
    rgb, _, z = read(path); al = rgb[..., 3] > .42; lab, n = label(al)
    for i in range(1, n + 1):
        if (lab == i).sum() < 5: al[lab == i] = False
    c = tone(rgb); z = np.where(al, z, 99); line = np.zeros_like(al)
    for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
        q = np.roll(z, d, a); line |= al & (q < 90) & (z - q > .1)
    return np.where(line[..., None], c * .5 + INK * .4, c), al


def paint(c, al, pal, w):
    q = (pal / w)[(((c * w)[:, :, None] - pal) ** 2).sum(-1).argmin(-1)]
    ol = binary_dilation(al) & ~al; im = np.zeros((*al.shape, 4)); im[al, :3] = q[al]; im[ol, :3] = INK; im[al | ol, 3] = 1
    return im


def diff(a, b):
    """兩張圖有幾個像素明顯不同"""
    return int(((np.abs(a[..., :3] * a[..., 3:] - b[..., :3] * b[..., 3:]).sum(-1) > .3) | (a[..., 3] != b[..., 3])).sum())


def main(src, root):
    frames, meta, w = {}, {}, np.array([.6, .8, .5])
    for name, p in G.PROPS.items():
        got = {(c, v): cut(f'{src}/props/{name}.{c}.{v}.exr') for v in range(p['shapes']) for c in range(3)}
        px = np.concatenate([c[a] for c, a in got.values()]); s = px[np.random.default_rng(1).integers(0, len(px), 9000)]
        pal, _ = kmeans2(s * w, 30, iter=20, minit='++', seed=3); pal = pal[np.isfinite(pal).all(1)]
        im = {k: paint(c, a, pal, w) for k, (c, a) in got.items()}
        for k, v in im.items(): frames[(name, *k)] = v
        n = p['shapes']; base = im[(0, 0)]; ox, _ = ORIGIN[p['kind']]
        flip = np.roll(base[:, ::-1], 2 * ox - W + 1, 1)
        meta[name] = dict(kind=p['kind'], n=n, area=int(base[..., 3].sum()), flip=diff(base, flip),
                          color=min(diff(im[(a, 0)], im[(b, 0)]) for a, b in ((0, 1), (0, 2), (1, 2))),
                          shape=[[diff(im[(0, a)], im[(0, b)]) for b in range(n)] for a in range(n)])
    items = []
    for k, im in frames.items():
        ys, xs = np.where(im[..., 3] > 0); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; ox, oy = ORIGIN[G.PROPS[k[0]]['kind']]
        assert x0 > 0 and y0 > 0 and x1 < W and y1 < H, (k, '超出畫框', x0, y0, x1, y1)
        items.append((k, im[y0:y1, x0:x1], x0 - ox, y0 - oy))
    items.sort(key=lambda i: -i[1].shape[0]); SW = 1024; x = y = row = 0; pos = []
    for _, im, _, _ in items:
        h, ww = im.shape[:2]
        if x + ww + 1 > SW: x = 0; y += row + 1; row = 0
        pos.append((x, y)); x += ww + 1; row = max(row, h)
    A = np.zeros((y + row, SW, 4))
    for m in meta.values(): m['f'] = [[None] * m['n'] for _ in range(3)]
    for (k, im, dx, dy), (x, y) in zip(items, pos):
        h, ww = im.shape[:2]; A[y:y + h, x:x + ww] = im; meta[k[0]]['f'][k[1]][k[2]] = [int(q) for q in (x, y, ww, h, dx, dy)]
    out = f'{root}/public/assets/G22/pixel'; os.makedirs(out, exist_ok=True)
    Image.fromarray((A * 255 + .5).astype('uint8')).quantize(256, method=2, dither=0).save(out + '/props.png', optimize=True)
    d = f'{root}/src/games/game22/data'; os.makedirs(d, exist_ok=True)
    body = ',\n'.join(f"  {k}: {json.dumps(v, separators=(',', ':'))}" for k, v in meta.items())
    open(d + '/props.js', 'w').write('// 由 art/pixel/g22_pack.py 產生，請勿手改。\n// f[顏色][造型] = 圖集上的 x、y、寬、高，以及左上角相對原點的位置；color、flip、shape 是各種改法變動的像素數。\nexport const PROPS = {\n' + body + '\n}\n')
    print(A.shape, len(items), os.path.getsize(out + '/props.png') // 1024, 'KB')
    weak = [(k, v['color'], v['flip'], min([s for r in v['shape'] for s in r if s] or [0])) for k, v in meta.items()]
    print('改動偏小的造型：', [(a, d) for a, b, c, d in weak if d < 70])


if __name__ == '__main__': main(*sys.argv[1:3])
