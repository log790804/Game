"""大廳標題視覺「騎士對死神」與分頁圖示。

用法（在 repo 根目錄）：python art/pixel/home_titles.py
只需要 numpy、Pillow。角色直接取自 game19 的圖集。
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2] / 'frontend'
OUT = ROOT / 'public/assets/HOME/title'
INK = (18, 10, 36)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


# ---------- 字形：以筆畫寬度直接畫，任何尺寸都保持同樣粗細 ----------
def glyph(ch, w, h, s, c):
    """回傳布林遮罩。s = 直筆寬，c = 切角。"""
    im = Image.new('1', (w, h))
    d = ImageDraw.Draw(im)
    t = max(2, round(s * .8))          # 橫筆略細
    r = lambda x0, y0, x1, y1, v=1: d.rectangle((x0, y0, x1 - 1, y1 - 1), fill=v)
    mid = (h - t) // 2

    def cut(*corners):
        for k in corners:
            x = 0 if 'l' in k else w - 1
            y = 0 if 't' in k else h - 1
            sx, sy = (1 if x == 0 else -1), (1 if y == 0 else -1)
            d.polygon([(x, y), (x + sx * (c - 1), y), (x, y + sy * (c - 1))], fill=0)

    if ch in 'GCO':
        r(0, 0, w, h); r(s, t, w - s, h - t, 0)
        if ch != 'O':
            r(w - s, t + round(h * .12), w, h - t - round(h * .12), 0)
        if ch == 'G':
            r(w - s, mid, w, h); r(w // 2, mid, w, mid + t)
        cut('tl', 'tr', 'bl', 'br')
    elif ch == 'A':
        r(0, 0, w, h); r(s, t, w - s, h, 0); r(0, mid + 1, w, mid + 1 + t); cut('tl', 'tr')
    elif ch == 'M':
        r(0, 0, s, h); r(w - s, 0, w, h)
        d.polygon([(0, 0), (s, 0), (w // 2, round(h * .42)), (w - 1 - s, 0), (w - 1, 0),
                   (w // 2 + 1, round(h * .8)), (w // 2 - 1, round(h * .8))], fill=1)
    elif ch in 'EF':
        r(0, 0, s, h); r(0, 0, w, t); r(0, mid, w - s // 2, mid + t)
        if ch == 'E':
            r(0, h - t, w, h)
    elif ch == 'T':
        r(0, 0, w, t); r((w - s) // 2, 0, (w - s) // 2 + s, h)
    elif ch == 'R':
        b = mid + t
        r(0, 0, w, b); r(s, t, w - s, mid, 0)
        cut('tr')
        d.polygon([(w - 1, b), (w - c, b), (w - 1, b - c)], fill=0)
        r(0, 0, s, h)
        d.polygon([(w // 2 - s // 2, b - 1), (w // 2 + s // 2, b - 1), (w - 1, h - 1), (w - 1 - s, h - 1)], fill=1)
    elif ch == 'Y':
        j = round(h * .55)
        d.polygon([(0, 0), (s, 0), (w // 2 + s // 2, j), (w // 2 - s // 2, j)], fill=1)
        d.polygon([(w - 1, 0), (w - 1 - s, 0), (w // 2 - s // 2, j), (w // 2 + s // 2, j)], fill=1)
        r((w - s) // 2, j - 2, (w - s) // 2 + s, h)
    return np.array(im)


def word(text, w, h, s, c, gap, shear=0.):
    m = np.zeros((h, len(text) * (w + gap) - gap + int(h * shear) + 1), bool)
    for i, ch in enumerate(text):
        g = glyph(ch, w, h, s, c)
        for y in range(h):
            x = i * (w + gap) + int((h - 1 - y) * shear)
            m[y, x:x + w] |= g[y]
    return m


def shift(m, dx, dy):
    o = np.zeros_like(m)
    H, W = m.shape
    o[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = m[max(0, -dy):H + min(0, -dy), max(0, -dx):W + min(0, -dx)]
    return o


def grow(m, n=1):
    for _ in range(n):
        m = m | shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1)
    return m


def place(m, H, W, x, y):
    o = np.zeros((H, W), bool)
    o[y:y + m.shape[0], x:x + m.shape[1]] = m
    return o


def new(w, h):
    return np.zeros((h, w, 4), np.uint8)


def paint(a, m, col):
    a[m] = (*col, 255)


def metal(a, m, top, h, pal, depth):
    """鍛造金屬字：外框、往下的厚度、上亮下暗的色帶、受光邊。pal = 亮→暗 5 色。"""
    body = m.copy()
    for k in range(1, depth + 1):
        body |= shift(m, 0, k)
    paint(a, grow(body, 2), INK)
    paint(a, body & ~m, pal[4])
    ys = np.arange(m.shape[0])[:, None] - top
    f = np.broadcast_to(ys / h, m.shape)
    paint(a, m, pal[2])
    paint(a, m & (f < .46), pal[1])
    paint(a, m & (f >= .46) & (f < .54), pal[3])
    paint(a, m & (f >= .84), pal[3])
    paint(a, m & ~shift(m, 0, 1), pal[0])
    paint(a, m & ~shift(m, 1, 0) & (f < .8), pal[0])


RED = [rgb(c) for c in ('#fff0c8', '#ff8a5c', '#f0323c', '#b4143c', '#5c0c34')]
BLUE = [rgb(c) for c in ('#f0ffff', '#7cd8ff', '#2c8cf4', '#1c54c8', '#142470')]

GOLD = [rgb(c) for c in ('#fffbe0', '#ffe48a', '#ffc02c', '#e0821c', '#6a2c14')]


# ---------- 角色動畫條 ----------
def strip(game, who, anim, flip, name):
    meta = json.loads((ROOT / f'src/games/{game}/render/{who}.json').read_text())
    im = Image.open(ROOT / f'public/assets/G{game[4:]}/pixel/{who}.png').convert('RGBA')
    fr = meta['anims'][anim]
    x0 = min(f[4] for f in fr); x1 = max(f[4] + f[2] for f in fr)
    y0 = min(-f[5] for f in fr); y1 = max(-f[5] + f[3] for f in fr)
    w, h = x1 - x0, y1 - y0
    out = Image.new('RGBA', (w * len(fr), h))
    for i, (sx, sy, fw, fh, ox, oy) in enumerate(fr):
        cell = Image.new('RGBA', (w, h))
        cell.paste(im.crop((sx, sy, sx + fw, sy + fh)), (ox - x0, -oy - y0))
        if flip:
            cell = cell.transpose(Image.FLIP_LEFT_RIGHT)
        out.paste(cell, (i * w, 0))
    save(out, name)
    print(name, 'frame', w, h, 'x', len(fr))


def save(a, name):
    im = a if isinstance(a, Image.Image) else Image.fromarray(a)
    im.save(OUT / name, optimize=True)
    print(name, im.size)


# ---------- 騎士對死神 ----------
def duel():
    W, H = 262, 92
    a = new(W, H)
    yy, xx = np.mgrid[0:H, 0:W]
    # GAME 分成紅藍兩半，刀光斜度與字的傾斜一致，剛好從 A 與 M 之間穿過
    for part, x, pal in (('GA', 12, RED), ('ME', 130, BLUE)):
        g = place(word(part, 48, 42, 13, 7, 6, .2), H, W, x, 5)
        k = new(W, H); metal(k, g, 5, 42, pal, 5)
        a = np.where(k[..., 3:] > 0, k, a)
    f = word('FACTORY', 25, 23, 7, 4, 5, .2)
    metal(a, place(f, H, W, (W - f.shape[1]) // 2 - 3, 60), 60, 23, GOLD, 4)
    cy = 27
    t = np.clip(np.abs(yy - cy) / 27, 0, 1)       # 中間寬、兩端尖
    e = np.abs(xx - (128.5 + (cy - yy) * .2))
    on = np.abs(yy - cy) <= 27
    paint(a, on & (e < 4.6 * (1 - t) + 1.2), INK)
    paint(a, on & (e < 3.4 * (1 - t) + .3), rgb('#ffd45a'))
    paint(a, on & (e < 1.9 * (1 - t) + .1), (255, 255, 255))
    save(a, 'logo.png')
    strip('game19', 'p1', 'idle', False, 'p1.png')
    strip('game19', 'p2', 'idle', True, 'p2.png')


# ---------- 分頁圖示：16 格設計，放大 4 倍 ----------
def icon():
    yy, xx = np.mgrid[0:16, 0:16]
    full = np.ones((16, 16), bool)
    for y, x in ((0, 0), (0, 15), (15, 0), (15, 15)):
        full[y, x] = False
    a = new(16, 16)                                   # 紅藍對切，中間一道刀光
    k = xx + yy * .5 - 11.2
    paint(a, full, rgb('#f0323c')); paint(a, full & (k > 0), rgb('#2c8cf4'))
    paint(a, full & (yy >= 13) & (k < 0), rgb('#b4143c')); paint(a, full & (yy >= 13) & (k > 0), rgb('#1c54c8'))
    paint(a, full & (np.abs(k) < 1.6), (255, 255, 255))
    save(Image.fromarray(a).resize((64, 64), 0), 'icon.png')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    duel(); icon()
