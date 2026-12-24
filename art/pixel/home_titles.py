"""大廳標題視覺：騎士對死神（duel）、霓虹招牌（neon）、遊戲工廠（line）。

用法（在 repo 根目錄）：python art/pixel/home_titles.py
只需要 numpy、Pillow。角色直接取自 game19、game08 的圖集。
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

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


# ---------- A 騎士對死神 ----------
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
    save(a, 'duel-logo.png')
    strip('game19', 'p1', 'idle', False, 'duel-p1.png')
    strip('game19', 'p2', 'idle', True, 'duel-p2.png')


# ---------- B 霓虹招牌 ----------
def tube(m):
    """把字形縮成管線：取外輪廓 2 像素。"""
    inner = m & shift(m, 1, 0) & shift(m, -1, 0) & shift(m, 0, 1) & shift(m, 0, -1)
    inner2 = inner & shift(inner, 1, 0) & shift(inner, -1, 0) & shift(inner, 0, 1) & shift(inner, 0, -1)
    return m & ~inner2, m & ~inner


def ball(d, cx, cy, r, pal):
    for k, (f, off) in enumerate(((1, 0), (.84, .1), (.6, .24), (.26, .42))):
        q = r * f
        x, y = cx - r * off, cy - r * off
        d.ellipse((x - q, y - q, x + q, y + q), fill=pal[k])


def neon():
    W, H = 330, 104
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    # 燈箱：外框、金屬邊、深色面板
    x0, y0, x1, y1 = 42, 2, W - 43, H - 3
    for k, col in ((0, INK), (2, '#ffcf5a'), (4, '#c8782a'), (12, INK), (14, '#1a0e34')):
        d.rounded_rectangle((x0 + k, y0 + k, x1 - k, y1 - k), max(2, 9 - k // 2), fill=col)
    for y in range(y0 + 16, y1 - 14, 4):
        d.line((x0 + 15, y, x1 - 15, y), fill='#22133f')
    bulbs = []
    n = 22; step = (x1 - x0 - 16) / (n - 1)
    for i in range(n):
        x = round(x0 + 8 + i * step); bulbs += [(x, y0 + 8, i), (x, y1 - 8, i + 1)]
    for j in range(1, 8):
        y = round(y0 + 8 + j * (y1 - y0 - 16) / 8); bulbs += [(x0 + 8, y, j), (x1 - 8, y, j + 1)]
    # 兩側搖桿：紅、藍
    for cx, pal in ((20, ('#5c0c34', '#d8203c', '#ff5a5a', '#ffe4d8')), (W - 21, ('#142470', '#1c62d8', '#4aa8ff', '#e8fbff'))):
        d.rounded_rectangle((cx - 20, 76, cx + 20, H - 3), 5, fill=INK)
        d.rounded_rectangle((cx - 18, 78, cx + 18, H - 5), 4, fill=pal[1])
        d.rectangle((cx - 18, 92, cx + 18, H - 7), fill=pal[0])
        d.line((cx - 15, 79, cx + 15, 79), fill=pal[2])
        d.ellipse((cx - 11, 73, cx + 11, 84), fill=INK); d.ellipse((cx - 8, 75, cx + 8, 81), fill='#4a3a86')
        d.rectangle((cx - 4, 40, cx + 4, 78), fill=INK); d.rectangle((cx - 2, 40, cx + 2, 78), fill='#8a7cc0')
        d.line((cx - 1, 40, cx - 1, 77), fill='#f0eaff')
        d.ellipse((cx - 18, 11, cx + 18, 47), fill=INK); ball(d, cx, 29, 16, pal)
    a = np.array(im)
    g = word('GAME', 42, 34, 10, 6, 8)
    f = word('FACTORY', 23, 22, 6, 4, 6)
    lights = Image.new('RGBA', (W, H))
    for m, y, hot, core, dim in ((g, 20, '#ff3c64', '#ffeee6', '#7c1640'), (f, 63, '#28b4ff', '#e6ffff', '#174a86')):
        M = place(m, H, W, (W - m.shape[1]) // 2, y)
        t, edge = tube(M)
        paint(a, M, rgb(dim))
        l = new(W, H); paint(l, t, rgb(hot)); paint(l, edge & (shift(M, 1, 0) | shift(M, 0, 1)) & t, rgb(core))
        lights.alpha_composite(Image.fromarray(l))
    for k in (0, 1):
        out = Image.fromarray(a.copy()); l = lights.copy(); dl = ImageDraw.Draw(l)
        do = ImageDraw.Draw(out)
        for x, y, i in bulbs:
            on = i % 2 == k
            do.rectangle((x - 2, y - 2, x + 2, y + 2), fill='#7a3c1c')
            (dl if on else do).rectangle((x - 1, y - 1, x + 1, y + 1), fill='#fff6d0' if on else '#b8742c')
            if on:
                for p in ((x - 2, y), (x + 2, y), (x, y - 2), (x, y + 2)):
                    dl.point(p, fill='#ffd45a')
        glow = np.array(l.filter(ImageFilter.GaussianBlur(5))).astype(float)
        base = np.array(out).astype(float)
        base[..., :3] = np.minimum(255, base[..., :3] + glow[..., :3] * (glow[..., 3:] / 255) * .95)
        out = Image.fromarray(base.astype(np.uint8)); out.alpha_composite(l)
        save(out, f'neon-{k}.png')


# ---------- C 遊戲工廠 ----------
def line():
    W, H = 420, 118
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    # 輸送帶
    by = 82
    d.rounded_rectangle((0, by, W - 1, H - 1), 17, fill=INK)
    d.rounded_rectangle((2, by + 2, W - 3, H - 3), 15, fill='#3a2c6c')
    d.rounded_rectangle((2, by + 2, W - 3, by + 9), 4, fill='#8a7cc0')
    for x in range(10, W - 10, 10):
        d.line((x, by + 3, x - 3, by + 8), fill='#4a3a86', width=2)
    d.rectangle((26, by + 9, W - 27, H - 3), fill='#20143e')
    for cx in (17, W - 18):
        d.ellipse((cx - 11, by + 9, cx + 11, by + 31), fill=INK); d.ellipse((cx - 9, by + 11, cx + 9, by + 29), fill='#c8b8f0')
        d.ellipse((cx - 5, by + 15, cx + 5, by + 25), fill='#4a3a86'); d.rectangle((cx - 1, by + 12, cx + 1, by + 28), fill='#4a3a86')
    # 側板警示條紋，中間留給 FACTORY
    for x in range(-40, W, 16):
        d.polygon([(x, H - 3), (x + 8, H - 3), (x + 8 + 25, by + 10), (x + 25, by + 10)], fill='#ffc83a')
    d.rectangle((0, by + 10, 31, H - 1), fill=(0, 0, 0, 0)); d.rectangle((W - 32, by + 10, W - 1, H - 1), fill=(0, 0, 0, 0))
    left = Image.new('RGBA', (W, H)); dl = ImageDraw.Draw(left)
    dl.rounded_rectangle((0, by, W - 1, H - 1), 17, fill=INK); dl.rounded_rectangle((2, by + 2, W - 3, H - 3), 15, fill='#3a2c6c')
    for cx in (17, W - 18):
        dl.ellipse((cx - 11, by + 9, cx + 11, by + 31), fill=INK); dl.ellipse((cx - 9, by + 11, cx + 9, by + 29), fill='#c8b8f0')
        dl.ellipse((cx - 5, by + 15, cx + 5, by + 25), fill='#4a3a86')
    left.alpha_composite(im); im = left; d = ImageDraw.Draw(im)
    f = word('FACTORY', 22, 19, 6, 3, 6)
    fw = f.shape[1]; fx = (W - fw) // 2
    d.rectangle((fx - 14, by + 9, fx + fw + 13, H - 1), fill=INK)
    d.rectangle((fx - 12, by + 11, fx + fw + 11, H - 3), fill='#ffc83a')
    d.line((fx - 12, by + 11, fx + fw + 11, by + 11), fill='#fff0b8')
    a = np.array(im)
    paint(a, place(f, H, W, fx, by + 14), INK)
    # 木箱字塊：四個高低傾斜略有不同
    img = Image.fromarray(a)
    for i, ch in enumerate('GAME'):
        s = 52
        c = Image.new('RGBA', (s, s)); q = ImageDraw.Draw(c)
        q.rectangle((0, 0, s - 1, s - 1), fill=INK); q.rectangle((2, 2, s - 3, s - 3), fill='#ff9a3c')
        q.rectangle((2, s - 9, s - 3, s - 3), fill='#a8402c')
        q.line((2, 2, s - 3, 2), fill='#ffe49a', width=2); q.line((2, 2, 2, s - 10), fill='#ffc06a', width=2)
        q.rectangle((6, 6, s - 7, s - 12), fill='#fff4e0')
        q.rectangle((6, 6, s - 7, 7), fill='#d8b890')
        for x, y in ((4, 4), (s - 5, 4), (4, s - 11), (s - 5, s - 11)):
            q.point((x, y), fill='#6a2424')
        m = np.array(c); paint(m, place(glyph(ch, 32, 29, 9, 5), s, s, 10, 10), INK); c = Image.fromarray(m)
        img.alpha_composite(c, ((W - 4 * 53) // 2 + i * 53, by - s + 4 - (0, 0, 14, 0)[i]))
    # 夾爪吊著 M
    d = ImageDraw.Draw(img); cx = (W - 4 * 53) // 2 + 2 * 53 + 26; ty = by - 52 + 4 - 14
    d.rectangle((cx - 2, 0, cx + 2, ty - 6), fill=INK); d.line((cx, 0, cx, ty - 6), fill='#c8b8f0')
    d.rectangle((cx - 13, ty - 8, cx + 13, ty + 1), fill=INK); d.rectangle((cx - 11, ty - 6, cx + 11, ty - 1), fill='#ff5a5a')
    d.line((cx - 11, ty - 6, cx + 11, ty - 6), fill='#ffc8b0')
    for q in (-1, 1):
        d.line([(cx + q * 12, ty - 4), (cx + q * 27, ty - 2), (cx + q * 27, ty + 13), (cx + q * 23, ty + 16)], fill=INK, width=6)
        d.line([(cx + q * 12, ty - 4), (cx + q * 27, ty - 2), (cx + q * 27, ty + 13), (cx + q * 23, ty + 16)], fill='#c8b8f0', width=2)
    save(img, 'line-logo.png')
    strip('game08', 'p1', 'guard', False, 'line-p1.png')
    strip('game08', 'p2', 'guard', True, 'line-p2.png')


# ---------- 分頁圖示：16 格設計，放大 4 倍 ----------
def icons():
    def out(a, n):
        save(Image.fromarray(a).resize((64, 64), 0), n)
    yy, xx = np.mgrid[0:16, 0:16]
    full = np.ones((16, 16), bool)
    for y, x in ((0, 0), (0, 15), (15, 0), (15, 15)):
        full[y, x] = False
    a = new(16, 16)                                   # 紅藍對切，中間一道刀光
    k = xx + yy * .5 - 11.2
    paint(a, full, rgb('#f0323c')); paint(a, full & (k > 0), rgb('#2c8cf4'))
    paint(a, full & (yy >= 13) & (k < 0), rgb('#b4143c')); paint(a, full & (yy >= 13) & (k > 0), rgb('#1c54c8'))
    paint(a, full & (np.abs(k) < 1.6), (255, 255, 255))
    out(a, 'duel-icon.png')
    im = Image.new('RGBA', (16, 16)); d = ImageDraw.Draw(im)   # 搖桿
    d.rectangle((1, 11, 14, 15), fill='#2c8cf4'); d.rectangle((1, 14, 14, 15), fill='#1c3c98')
    d.rectangle((7, 7, 8, 11), fill='#f0eaff')
    d.ellipse((3, 0, 12, 9), fill='#f0323c'); d.rectangle((5, 2, 6, 3), fill='#ffe4d8')
    out(np.array(im), 'neon-icon.png')
    a = new(16, 16)                                   # 木箱 G
    paint(a, full, rgb('#ff9a3c')); paint(a, full & (yy >= 14), rgb('#a8402c'))
    paint(a, (xx > 1) & (xx < 14) & (yy > 1) & (yy < 13), rgb('#fff4e0'))
    paint(a, place(glyph('G', 8, 9, 2, 1), 16, 16, 4, 3), INK)
    out(a, 'line-icon.png')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    duel(); neon(); line(); icons()
