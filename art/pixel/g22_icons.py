"""python g22_icons.py <暫存資料夾> <repo/frontend> [名稱…]：干擾卡圖示、兩支放大鏡與頭像（紅變色龍、藍貓頭鷹）。"""
import math
import sys
from g22_props import *
from g22_render import shoot
from g22_pack import cut, paint
import numpy as np
from PIL import Image
from scipy.cluster.vq import kmeans2


def glass(c):
    """放大鏡：鏡心在原點，中間是空的"""
    b = m(c, metal=.35, rough=.25, coat=.6); ring((0, 0, 0), .4, .075, b, n=41); ring((0, -.05, 0), .335, .03, '#fff4e0', n=41)
    P([(.31, 0, -.31), (.42, 0, -.42)], .07, gold()); P([(.42, 0, -.42), (.82, 0, -.82)], .105, wood('#7a4038')); S((.84, 0, -.84), .115, gold(), seg=12)


def fog():
    w = m('#f4f8ff', rough=.8, emit='#c8d8ff', es=.25)
    for x, z, r in ((-.3, .02, .24), (.02, .14, .32), (.33, .0, .23), (.0, -.08, .26)): S((x, 0, z), r, w)
    for z, a, b in ((-.36, -.42, .2), (-.5, -.15, .44)): P([(a, 0, z), (b, 0, z)], .05, '#a8c8ff')


def dark():
    S((0, 0, -.02), .44, m('#2a2456', rough=.5)); S((.0, -.1, -.02), .38, m('#1a1440')); ring((-.03, -.45, -.02), .24, .07, glow('#ffe07a', 1.4), a0=.7, a1=5.2)
    star(.12, .02, .11, -.5, glow('#ffe07a', 1.6)); star(-.3, .3, .07, -.5, glow('#ffffff', 1.4))


def mirror():
    F([(-.08, .42), (-.46, -.34), (-.08, -.34)], 0, '#4ac8ff', .1); F([(.08, .42), (.46, -.34), (.08, -.34)], 0, '#ff6a9a', .1)
    for z in (.44, .22, 0, -.22, -.44): B((0, -.05, z), (.05, .06, .13), '#fff4e0', .01)


def mosaic():
    k = ['#ff5a6a', '#ffc040', '#4ac8ff', '#6ad878', '#a878ff', '#fff4e0', '#ffc040', '#ff5a6a', '#4ac8ff']
    for i in range(9): B(((i % 3 - 1) * .3, -.05 * (i % 2), (1 - i // 3) * .3), (.27, .16, .27), m(k[i], rough=.3, coat=.6), .03)


def decoy():
    p = m('#a05af0', rough=.25, coat=.7); S((0, 0, 0), (.44, .2, .44), p)
    for s in (-1, 1): F([(s * .08, .1), (s * .32, .24), (s * .3, .04), (s * .12, .02)], -.24, '#ffe04a', .04); F([(s * .3, .3), (s * .46, .62), (s * .1, .42)], -.03, p, .1)
    F([(-.3, -.1), (-.15, -.17), (0, -.1), (.15, -.17), (.3, -.1), (.16, -.32), (-.16, -.32)], -.24, '#ffffff', .04)


def peek():
    S((0, 0, .1), .3, glow('#ffe27a', 1.1)); ring((0, 0, .1), .3, .035, '#fff4e0', n=30); B((0, 0, -.27), (.26, .2, .12), '#8a90b8', .03); B((0, 0, -.38), (.2, .18, .08), '#5a6090', .03)
    for a in range(5): k = math.pi * a / 4; P([(math.cos(k) * .4, 0, .1 + math.sin(k) * .4), (math.cos(k) * .48, 0, .1 + math.sin(k) * .48)], .035, glow('#ffffff', 1.3))


def shift():
    w = m('#f4f0ff', rough=.5, emit='#b8a8ff', es=.3); S((0, 0, .08), (.37, .25, .4), w); S((0, .02, -.12), (.4, .22, .34), w)
    for x in (-.25, 0, .25): S((x, 0, -.33), (.13, .18, .13), w)
    for s in (-1, 1): S((s * .14, -.26, .14), (.07, .05, .1), '#241848', seg=12); S((s * .24, -.24, .0), (.06, .03, .04), '#ff9ac0', seg=8)
    S((0, -.27, -.03), (.07, .05, .06), '#ff5a7a', seg=10)


def gold_():
    g = gold(); S((0, 0, 0), (.44, .12, .44), g); ring((0, -.1, 0), .38, .04, m('#fff0a0', metal=.6, rough=.25), n=36); star(0, 0, .24, -.16, m('#fff6c8', metal=.3, rough=.2))


def party():
    for x, a, c in ((-.2, .32, '#ff5a6a'), (.2, -.32, '#4ab0ff'), (0, 0, '#ffc83a')):
        pts = [(-.18, -.32), (.18, -.32), (.18, .3), (-.18, .3)]; y = 0 if x else -.12
        r = [(x + px * math.cos(a) - pz * math.sin(a), -.02 + px * math.sin(a) + pz * math.cos(a)) for px, pz in pts]; F(r, y, '#fff4e0', .04)
        i = [(x + px * .74 * math.cos(a) - pz * .8 * math.sin(a), -.02 + px * .74 * math.sin(a) + pz * .8 * math.cos(a)) for px, pz in pts]; F(i, y - .05, c, .03)
    star(0, 0, .11, -.24, '#ffffff')


def chameleon():
    b = m('#e8443a', rough=.4, coat=.3); d = m('#b02a44', rough=.45); S((-.12, .1, -.42), (.42, .3, .34), b); S((0, 0, 0), (.42, .32, .32), b); S((.26, -.04, -.08), (.28, .24, .19), b)
    for i, (x, z, r) in enumerate(((-.36, .1, .11), (-.3, .27, .13), (-.16, .4, .13), (0, .44, .1))): S((x, .05, z), r, d if i % 2 else m('#ffb040'))
    S((.1, -.3, .1), .21, m('#ff8a4a', rough=.35)); S((.13, -.46, .11), .115, '#ffffff', seg=16); S((.16, -.56, .11), .055, '#1a1020', seg=10)
    P([(.14, -.28, -.16), (.32, -.26, -.13), (.5, -.14, -.1)], .025, '#6a1a30'); P([(-.3, -.25, -.4), (-.1, -.3, -.3), (.1, -.25, -.42)], .06, m('#ffb040'))


def owl():
    b = m('#3a78e0', rough=.6); d = m('#2450a8', rough=.6); S((0, .05, -.36), (.44, .32, .4), b); S((0, 0, .04), (.46, .34, .36), b); S((0, -.2, -.44), (.26, .16, .26), '#cfe4ff')
    for s in (-1, 1): F([(s * .42, .2), (s * .48, .58), (s * .14, .36)], -.08, d, .12); S((s * .2, -.28, .08), (.21, .1, .21), '#e8f4ff', seg=20); S((s * .2, -.37, .08), (.145, .05, .145), '#ffc83a', seg=18); S((s * .19, -.42, .08), .075, '#141028', seg=10); S((s * .16, -.49, .12), .025, '#ffffff', seg=6)
    F([(-.08, -.02), (.08, -.02), (0, -.2)], -.42, '#ff9a2a', .1); [P([(-.12 + i * .12, -.36, -.36), (-.06 + i * .12, -.37, -.42), (i * .12, -.36, -.36)], .02, d) for i in (0, 1)]


JOBS = dict(glass1=(lambda: glass('#ff4a4a'), 56, 56, .2, -.2), glass2=(lambda: glass('#3a9aff'), 56, 56, .2, -.2),
            card_fog=(fog, 44, 44, 0, -.08), card_dark=(dark, 44, 44, 0, 0), card_mirror=(mirror, 44, 44, 0, 0), card_mosaic=(mosaic, 44, 44, 0, 0), card_decoy=(decoy, 44, 44, 0, .06), card_peek=(peek, 44, 44, 0, .06),
            rule_shift=(shift, 44, 44, 0, 0), rule_gold=(gold_, 44, 44, 0, 0), rule_party=(party, 44, 44, 0, 0),
            face1=(chameleon, 34, 34, .04, -.02), face2=(owl, 34, 34, 0, .04))
if __name__ == '__main__':
    tmp, root = sys.argv[1:3]
    for n, (f, w, h, cx, cz) in JOBS.items():
        if sys.argv[3:] and n not in sys.argv[3:]: continue
        shoot(w, h, cx, cz, f'{tmp}/{n}.exr', f, spp=64); c, al = cut(f'{tmp}/{n}.exr'); wt = np.array([.6, .8, .5]); px = c[al]; pal, _ = kmeans2(np.tile(px, (4, 1)) * wt, 28, iter=20, minit='++', seed=3); pal = pal[np.isfinite(pal).all(1)]
        Image.fromarray((paint(c, al, pal, wt) * 255 + .5).astype('uint8')).save(f'{root}/public/assets/G22/pixel/{n}.png', optimize=True)
