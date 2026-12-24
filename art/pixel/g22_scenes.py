"""python g22_scenes.py render <暫存資料夾> [場景…]：算背景；python g22_scenes.py pack <暫存資料夾> <repo/frontend>：輸出背景圖與擺放位置。
每個場景函式邊蓋房間邊登記可以放道具的位置（slot），擺放由遊戲隨機決定，所以每次都不一樣。"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
from g22_props import m, L, B, S, P, F, ring, star, gold, iron, wood, leaf, glow, blade, GOLD, CREAM, DARK
from g22_render import shoot, E

W, H, CZ = 480, 224, 2.3
SLOTS = []


def at(kind, x, y, z):
    s = z * math.cos(E) + y * math.sin(E)
    SLOTS.append([kind, round(W / 2 + x * 40), round(H / 2 - (s - CZ) * 40)])


def shelf(x0, x1, z, n, col, bracket=GOLD, y=1.0):
    B(((x0 + x1) / 2, y, z - .07), (x1 - x0 + .2, .8, .13), col, .02)
    for x in (x0 + .15, x1 - .15): P([(x, y + .3, z - .5), (x, y - .1, z - .15)], .05, iron(bracket))
    for i in range(n): at('shelf', x0 + (x1 - x0) * (i + .5) / n, y - .1, z)


def table(x0, x1, z, n, top, front, y=.3, d=.9):
    B(((x0 + x1) / 2, y, z - .08), (x1 - x0 + .16, d, .16), top, .02); B(((x0 + x1) / 2, y + .05, z / 2 - .1), (x1 - x0, d - .14, z - .14), front, .02)
    for i in range(n): at('shelf', x0 + (x1 - x0) * (i + .5) / n, y - .1, z)


def floors(*xs, y=-.55):
    for x in xs: at('floor', x, y, 0)
def hangs(*xs, y=.6, z=4.93):
    for x in xs: at('hang', x, y, z)
def walls(*pts, y=1.4):
    for x, z in pts: at('wall', x, y, z)


def planks(col, col2, vertical=True, w=.6, y=1.5, z0=0, z1=6, edge=None):
    i = 0
    if vertical:
        x = -6.6
        while x < 6.6: B((x + w / 2, y + .1, (z0 + z1) / 2), (w - .03, .2, z1 - z0), mat(f'pk{i % 3}', [col, col2, col][i % 3], rough=.8, bump=.5, scale=[3, 4, 5][i % 3], col2=col2, edge=edge), .02); x += w; i += 1
    else:
        z = z0
        while z < z1: B((0, y + .1, z + w / 2), (13.4, .2, w - .03), mat(f'pk{i % 3}', [col, col2, col][i % 3], rough=.8, bump=.5, scale=[3, 4, 5][i % 3], col2=col2, edge=edge), .02); z += w; i += 1


def floor(col, col2, tile=0, y1=1.5):
    if tile:
        n = int(14 / tile)
        for j in range(5):
            for i in range(n): B((-7 + (i + .5 + (j % 2) * .5) * tile, y1 - (j + .5) * 1.0, -.1), (tile - .04, .96, .2), mat(f'fl{(i + j) % 2}', [col, col2][(i + j) % 2], rough=.7, bump=.4, scale=3), .02)
    else:
        for j in range(6): B((0, y1 - (j + .5) * .7, -.1), (14, .67, .2), mat(f'fl{j % 2}', [col, col2][j % 2], rough=.7, bump=.5, scale=4, col2=col2), .02)


def sky(top, bot, stars=40, y=6):
    mt = bpy.data.materials.new('sky'); mt.use_nodes = True; nt = mt.node_tree; N = nt.nodes; K = nt.links; N.clear()
    g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); K.new(g.outputs['Position'], s.inputs[0]); r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = 0; r.inputs[2].default_value = 5; K.new(s.outputs[2], r.inputs[0])
    c = N.new('ShaderNodeValToRGB'); c.color_ramp.elements[0].color = hexc(bot); c.color_ramp.elements[1].color = hexc(top); K.new(r.outputs[0], c.inputs[0]); e = N.new('ShaderNodeEmission'); K.new(c.outputs[0], e.inputs[0]); o = N.new('ShaderNodeOutputMaterial'); K.new(e.outputs[0], o.inputs[0])
    obj('sky', [(-9, y, -3), (9, y, -3), (9, y, 8), (-9, y, 8)], [(0, 1, 2, 3)], mt, smooth=False)
    for _ in range(stars): S((kit.R.uniform(-6, 6), y - .1, kit.R.uniform(.6, 5)), kit.R.choice((.018, .025)), glow('#fff4d8', 2), seg=6)


def moon(x, z, r, y=5.5): S((x, y, z), (r, .1, r), m('#fff0d0', emit='#ffe8c0', es=1.1), seg=32); [S((x + a * r, y - .12, z + b * r), (c * r, .03, c * r), m('#e0c0c0', emit='#e0b8c8', es=.8), seg=16) for a, b, c in ((-.3, .3, .2), (.25, -.1, .26), (-.2, -.45, .13))]


def study():
    planks('#5a3f6a', '#4a3358', z0=1.2); planks('#6a4458', '#563a50', z1=1.2, y=1.42); B((0, 1.36, 1.24), (13, .2, .1), wood('#8a5a50'), .02); floor('#5a3a48', '#4a3040')
    # 拱窗與月亮
    w = wood('#7a4a48')
    for x in (-.75, .75): B((x, 1.3, 3.1), (.14, .25, 1.7), w, .02)
    B((0, 1.25, 2.22), (1.9, .4, .14), w, .02); P([(-.75, 1.3, 3.9), (-.6, 1.3, 4.35), (0, 1.3, 4.62), (.6, 1.3, 4.35), (.75, 1.3, 3.9)], .08, w)
    F([(-.7, 2.28)] + [(.7, 2.28)] + [(math.cos(a) * .7, 3.9 + math.sin(a) * .66) for a in [math.pi * i / 10 for i in range(11)]], 1.32, m('#2a3a9a', emit='#2c48b8', es=.9), .03)
    S((.25, 1.28, 3.8), (.3, .02, .3), glow('#fff0c0', 1.6), seg=24); [S((x, 1.28, z), .025, glow('#fff4d8', 2), seg=6) for x, z in ((-.4, 4.2), (-.5, 3.3), (.5, 3.0), (-.1, 2.9), (.1, 4.35))]
    P([(0, 1.26, 2.3), (0, 1.26, 4.5)], .035, w); P([(-.7, 1.26, 3.35), (.7, 1.26, 3.35)], .035, w)
    for s in (-1, 1): F([(s * .95, 2.0), (s * 1.42, 2.0), (s * 1.3, 3.1), (s * 1.46, 4.7), (s * .85, 4.7), (s * 1.12, 3.2)], 1.12, m('#8a2f52', rough=.9), .08)
    ww = wood('#8a5a48'); shelf(-5.75, -1.75, 3.0, 5, ww); shelf(1.75, 5.75, 3.0, 5, ww); shelf(-5.75, -3.4, 1.72, 3, ww); shelf(3.4, 5.75, 1.72, 3, ww)
    table(-2.9, .1, 1.18, 4, wood('#9a6248'), wood('#6a4040')); ring((0, -.4, .015), 2.1, .06, m('#d8a050'), axis='z', n=40); L([(2.1, .0), (2.1, .012)], m('#6a3a8a', rough=1), y=-.4)
    hangs(-5.2, -4.0, -2.4, 2.4, 4.0, 5.2); walls((1.35, 1.95), (2.4, 1.95)); floors(-5.0, -3.9, 1.0, 2.35, 3.75, 5.2)
    light('POINT', (-3.6, -1.2, 4.2), '#ffb060', 190, .5); light('POINT', (3.6, -1.2, 4.2), '#ffb060', 190, .5); light('POINT', (0, -2.2, 2.6), '#c090ff', 90, .8)


def market():
    sky('#2a2470', '#b0568a', 30); moon(4.6, 3.9, .62)
    for x, h, c in ((-5.4, 2.7, '#3a2f70'), (-3.9, 3.5, '#33296a'), (-1.6, 2.5, '#3a2f70'), (.4, 3.1, '#33296a'), (2.4, 2.4, '#3a2f70'), (5.2, 2.6, '#33296a')):
        B((x, 4.5, h / 2), (1.9, .4, h), c, .02); F([(x - 1.25, h), (x + 1.25, h), (x + .8, h + .5), (x - .8, h + .5)], 4.2, '#4a3a86', .4)
        for i in range(3): B((x - .5 + i * .5, 4.25, h - .6), (.28, .06, .36), glow('#ffb84a', 1.0), .01)
    floor('#5a4a7a', '#4c3f6c', tile=1.1); w = wood('#8a4a3a')
    for x in (-5.85, -1.95, 1.95, 5.85): B((x, 1.1, 2.4), (.18, .2, 4.8), w, .02)
    for z in (4.72, 2.98): B((0, 1.05, z), (12, .16, .14), w, .02)
    # 布簾
    for i in range(12):
        x = -5.4 + i * .98; c = ['#c8343f', '#f0dcc0'][i % 2]; F([(x - .47, 4.68), (x + .47, 4.68), (x + .45, 4.3), (x, 4.2), (x - .45, 4.3)], .98, m(c, rough=.9), .04)
    shelf(-5.6, -2.2, 3.05, 4, w); shelf(-1.7, 1.7, 3.05, 4, w); shelf(2.2, 5.6, 3.05, 4, w)
    table(-5.6, -1.2, 1.55, 5, wood('#b06a44'), wood('#7a3a3a')); table(1.2, 5.6, 1.55, 5, wood('#b06a44'), wood('#7a3a3a'))
    B((0, .8, 2.24), (2.0, .08, 1.15), m('#3a2038'), .02); walls((-.42, 2.3), (.5, 2.3), y=.7)
    for s in (-1, 1): F([(s * 3.4 - 2, .95), (s * 3.4 + 2, .95), (s * 3.4 + 2, .75), (s * 3.4 - 2, .75)], -.12, m('#f0c060', rough=.8), .03)
    hangs(-4.7, -3.1, -1.1, 1.1, 3.1, 4.7, y=.5, z=4.62); floors(-5.1, -3.6, -.62, .72, 3.6, 5.1, y=-.75)
    for x in (-3.9, 0, 3.9): light('POINT', (x, -1.4, 3.9), '#ffa850', 170, .5)


def cabin():
    planks('#5c4258', '#4a3550', vertical=False, w=.62); floor('#6a4a50', '#58404c'); w = wood('#7a4c44')
    for x in (-5.9, -2.0, 2.0, 5.9): B((x, 1.25, 2.6), (.26, .3, 5.2), w, .03)
    B((0, 1.1, 4.95), (13, .5, .3), w, .03)
    for x in (-3.95, 3.95):   # 舷窗
        S((x, 1.36, 3.78), (.56, .02, .56), m('#2f6ac0', emit='#2f7ad8', es=.8), seg=32); F([(x - .5, 3.62), (x - .2, 3.7), (x + .1, 3.6), (x + .5, 3.7), (x + .4, 3.4), (x, 3.24), (x - .4, 3.4)], 1.32, m('#1f3f90', emit='#1f4fa8', es=.7), .02); ring((x, 1.3, 3.78), .58, .1, m(GOLD, metal=.6, rough=.35))
        for i in range(8): a = i * math.pi / 4; S((x + math.cos(a) * .58, 1.18, 3.78 + math.sin(a) * .58), .035, '#fff0c0', seg=6)
    # 藏寶圖
    F([(-1.0, 3.2), (-.3, 3.3), (.4, 3.18), (1.05, 3.28), (1.0, 4.4), (.2, 4.32), (-.5, 4.42), (-1.05, 4.34)], 1.28, m('#e0bc88', rough=.9), .03)
    for i in range(6): S((-.7 + i * .22, 1.24, 3.55 + math.sin(i * 1.3) * .2), (.05, .02, .03), '#8a4a3a', seg=6)
    P([(.6, 1.24, 3.95), (.82, 1.24, 4.17)], .035, '#d83040'); P([(.82, 1.24, 3.95), (.6, 1.24, 4.17)], .035, '#d83040')
    ws = wood('#9a6248'); shelf(-5.6, -2.3, 2.62, 4, ws); shelf(2.3, 5.6, 2.62, 4, ws); shelf(-1.7, 1.7, 2.7, 4, ws)
    table(-1.7, 1.7, 1.28, 4, wood('#a86a48'), wood('#6a3c40')); shelf(-5.6, -3.2, 1.55, 3, ws); shelf(3.2, 5.6, 1.55, 3, ws)
    hangs(-5.15, -2.75, -1.45, 1.45, 2.75, 5.15, z=4.8); walls((-2.45, 1.75), (2.45, 1.75), y=1.2); floors(-5.05, -3.7, -2.4, 2.4, 3.75, 5.1)
    for x in (-3.9, 0, 3.9): light('POINT', (x, -1.4, 3.6), '#ffb060', 170, .5)


def greenhouse():
    sky('#1a2a6a', '#3a8a8a', 26); moon(-1.1, 4.1, .5)
    for i in range(16): x = -6 + i * .8; h = 1.5 + 1.4 * abs(math.sin(i * 1.7)); S((x, 5, h * .7), (.75, .3, h), mat('tr%d' % (i % 2), ['#1f4a62', '#27586a'][i % 2], rough=1, bump=1, scale=5), seg=16)
    f = iron('#6a8aa0')
    for x in (-6, -4, -2, 0, 2, 4, 6): P([(x, 1.5, 0), (x, 1.5, 6)], .06, f)
    for z in (1.0, 2.2, 3.4, 4.6): P([(-6.4, 1.5, z), (6.4, 1.5, z)], .045, f)
    for x in range(-14, 15): B((x * .46, 1.4, .42), (.44, .3, .3), mat('br%d' % (x % 2), ['#6a5a80', '#5c4e74'][x % 2], bump=.5), .03); B((x * .46 + .22, 1.4, .12), (.44, .3, .3), mat('br%d' % ((x + 1) % 2), ['#6a5a80', '#5c4e74'][(x + 1) % 2], bump=.5), .03)
    floor('#5a6a80', '#4e5c74', tile=.9); from env import grass; grass(-6.4, 6.4, .7, 1.15, 0, 260, .28, gap=-1); grass(-6.4, 6.4, -2.9, -2.2, 0, 160, .2, gap=-1)
    for x in (-6, -2, 2, 6):
        for i in range(9): z = 5 - i * .28; blade(x + (.05 if i % 2 else -.05), 1.35, z, -1.57 + (.9 if i % 2 else -.9), .32, .1, leaf(['#3a9a68', '#4fb878'][i % 2]), .05)
    w = wood('#8a6a58'); shelf(-5.7, -2.3, 2.95, 4, w, '#8ab0a0'); shelf(2.3, 5.7, 2.95, 4, w, '#8ab0a0'); shelf(-1.7, 1.7, 2.55, 4, w, '#8ab0a0')
    table(-3.4, -.2, 1.2, 4, wood('#a07858'), wood('#5a5560')); shelf(2.9, 5.7, 1.62, 3, w, '#8ab0a0')
    hangs(-4.95, -3.05, -1.35, 1.35, 3.05, 4.95); walls((0, 3.75), (-4.7, 1.75), (1.35, 1.65)); floors(-5.2, -4.0, .75, 2.15, 3.7, 5.15)
    for x, c in ((-4, '#ffd080'), (0, '#a0ffd0'), (4, '#ffd080')): light('POINT', (x, -1.4, 3.7), c, 160, .5)


def sweets():
    x = -6.5; i = 0
    while x < 6.5: B((x + .4, 1.6, 3), (.8, .2, 6.2), mat('st%d' % (i % 2), ['#8a5a9a', '#a06aa8'][i % 2], rough=.9), .005); x += .8; i += 1
    B((0, 1.45, .55), (13, .16, 1.1), m('#6a4a86', rough=.7), .02); B((0, 1.4, 1.14), (13, .2, .1), m('#e0b0c0'), .02); floor('#7a5a90', '#b090b8', tile=.8)
    for i in range(17):
        x = -6.4 + i * .8; c = ['#e85a8a', '#ffe8e8'][i % 2]; F([(x - .4, 5.2), (x + .4, 5.2), (x + .4, 4.72), (x + .2, 4.58), (x - .2, 4.58), (x - .4, 4.72)], 1.15, m(c, rough=.8), .05)
    ring((0, 1.42, 3.75), .62, .07, m('#ffd8b0')); S((0, 1.46, 3.75), (.6, .03, .6), m('#5a80d8', emit='#5a78d8', es=.5), seg=32); star(0, 3.75, .3, 1.36, glow('#ffe8a0', .9))
    w = m('#f0d8c8', rough=.5); shelf(-5.7, -1.4, 3.0, 5, w, '#e890b0'); shelf(1.4, 5.7, 3.0, 5, w, '#e890b0')
    table(-5.7, -1.9, 1.62, 4, m('#ffe0d0', rough=.3, coat=.5), m('#c85a88', rough=.5), y=.5); table(2.0, 5.7, 1.62, 4, m('#ffe0d0', rough=.3, coat=.5), m('#5a90c8', rough=.5), y=.5)
    for s, c in ((-3.8, '#ffc8d8'), (3.85, '#c8e8ff')):
        for i in range(5): S((s - 1.5 + i * .75, .02, .8), (.22, .06, .22), c, seg=16)
    shelf(-1.1, 1.1, 2.4, 3, w, '#e890b0'); hangs(-5.0, -3.5, -1.7, 1.7, 3.5, 5.0, z=4.6, y=.8); walls((-.62, 1.65), (.62, 1.65)); floors(-5.05, -3.5, -1.25, .05, 1.35, 3.6, 5.15, y=-.7)
    for x in (-3.9, 0, 3.9): light('POINT', (x, -1.6, 3.6), '#ffd0a0', 170, .5)


def workshop():
    for i in range(9):
        for j in range(4):
            x = -6 + i * 1.5; z = .75 + j * 1.5; B((x, 1.6, z), (1.46, .2, 1.46), mat('mt%d' % ((i + j) % 2), ['#46508a', '#3e477c'][(i + j) % 2], metal=.2, rough=.55, bump=.2), .03)
            for a in (-.6, .6):
                for b in (-.6, .6): S((x + a, 1.48, z + b), .035, '#8a96d0', seg=6)
    floor('#505a86', '#465078', tile=1.2); B((0, .72, .012), (13, .3, .02), m('#e8b040'), .002)
    for i in range(22): F([(-6.5 + i * .6, .02), (-6.2 + i * .6, .02), (-6.1 + i * .6, .1), (-6.4 + i * .6, .1)], .6, DARK, .02)
    pp = m('#c87a50', metal=.5, rough=.35); P([(-6.5, 1.3, 4.55), (6.5, 1.3, 4.55)], .11, pp); P([(-1.8, 1.25, 4.5), (-1.8, 1.25, 0)], .11, pp); P([(1.8, 1.25, 4.5), (1.8, 1.25, 0)], .11, m('#5ab0a0', metal=.4, rough=.35)); P([(-6.5, 1.32, 4.25), (6.5, 1.32, 4.25)], .07, m('#5ab0a0', metal=.4, rough=.35))
    for x in (-5, -3, -1.8, 0, 1.8, 3, 5): B((x, 1.28, 4.55), (.16, .32, .32), iron('#a8b0d8'), .02)
    B((0, 1.4, 3.45), (2.9, .1, 1.1), m('#2a2250'), .04); q = [(-1.3 + i * .13, 3.42 + .3 * math.sin(i * .9) * math.exp(-((i - 10) / 6) ** 2)) for i in range(21)]
    for a, b in zip(q, q[1:]): P([(a[0], 1.32, a[1]), (b[0], 1.32, b[1])], .03, glow('#5affc0', 2.5))
    w = iron('#7884b8'); shelf(-5.7, -2.2, 2.95, 4, w, '#e8b040'); shelf(2.2, 5.7, 2.95, 4, w, '#e8b040'); shelf(-1.5, 1.5, 2.45, 4, w, '#e8b040')
    table(-1.55, 1.55, 1.2, 4, iron('#98a4d0'), m('#c85a4a', metal=.2, rough=.4)); shelf(-5.7, -3.2, 1.68, 3, w, '#e8b040'); shelf(3.2, 5.7, 1.68, 3, w, '#e8b040')
    hangs(-4.95, -3.05, -1.0, 1.0, 3.05, 4.95, z=4.8); walls((-2.5, 1.75), (2.5, 1.75)); floors(-5.05, -3.7, -2.35, 2.4, 3.75, 5.1)
    for x, c in ((-4, '#ffc070'), (0, '#80e0ff'), (4, '#ffc070')): light('POINT', (x, -1.4, 3.7), c, 170, .5)


SCENES = {
    'study': (study, '魔法書房', 'books novels potion candles orb hourglass globe vase frog lucky shroom desklamp coffer teapot cactus | clock painting foxmask butterfly swords wreath | ivy birdcage oillamp mobile chime pendant | cauldron cat monstera stool telescope umbrellas chest teddy bigshroom parrot'),
    'market': (market, '深夜夜市', 'ramen daruma lucky teapot cups candyjar radio donut shroom frog vase books candles cake starfish | foxmask tags fan clock painting neon | lantern driedfish chime birdcage pendant oillamp | barrel crate cat stool umbrellas gumball teddy monstera gnome parrot'),
    'cabin': (cabin, '海盜船艙', 'ship coffer shell starfish spyglass globe hourglass candles potion novels orb daruma frog radio cactus | helm trophy swords clock painting gauge | oillamp driedfish hook birdcage lantern chime | barrel crate anchor cannon chest parrot telescope cat stool toolbox'),
    'greenhouse': (greenhouse, '月光溫室', 'cactus shroom vase can frog potion teapot cups shell orb hourglass candles lucky globe starfish | butterfly wreath clock painting foxmask fan | ivy birdcage chime oillamp lantern mobile | monstera bigshroom gnome barrow crate cat stool parrot umbrellas cauldron'),
    'sweets': (sweets, '糖果甜點店', 'cake donut candyjar cups teapot lucky robot vase cactus orb books radio frog candles shell | clock neon wreath painting fan butterfly | mobile pendant ivy lantern chime birdcage | gumball teddy stool cat monstera bigshroom gnome bigbot umbrellas crate'),
    'workshop': (workshop, '機器人工坊', 'robot gears radio desklamp tools globe hourglass novels cactus candyjar potion spyglass coffer cups can | gauge clock neon helm tags trophy | hook pendant oillamp mobile birdcage chime | bigbot toolbox crate barrel gumball telescope cat stool cannon umbrellas')
}

if __name__ == '__main__':
    mode, tmp = sys.argv[1:3]
    if mode == 'render':
        for n in sys.argv[3:] or SCENES:
            SLOTS.clear(); shoot(W, H, 0, CZ, f'{tmp}/bg_{n}.exr', SCENES[n][0], seed=5, spp=64, bg=True); json.dump(SLOTS, open(f'{tmp}/bg_{n}.json', 'w'))
    else:
        import numpy as np
        from PIL import Image
        from scipy.cluster.vq import kmeans2
        from scipy.ndimage import median_filter
        from pack import read, tone
        B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47; root = sys.argv[3]; out = {}
        for n, (_, title, pool) in SCENES.items():
            rgb, _, z = read(f'{tmp}/bg_{n}.exr'); rgb[..., 3] = 1; c = tone(rgb * np.array([1.75, 1.75, 1.75, 1])); c = np.stack([median_filter(c[..., i], 3) for i in range(3)], -1) * .4 + c * .6
            line = np.zeros(z.shape, bool)
            for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)): line |= (z - np.roll(z, d, a) > .28)
            c = np.where(line[..., None], c * .6 + np.array([.02, .01, .06]), c)
            # 背景壓暗、降對比，道具才跳得出來
            g = c.mean(-1, keepdims=True); c = np.clip((g + (c - g) * .92) * .84 + np.array([.03, .02, .07]), 0, 1)
            w = np.array([.6, .8, .5]); px = c.reshape(-1, 3); pal, _ = kmeans2(px[::5] * w, 56, iter=25, minit='++', seed=2); pal = pal[np.isfinite(pal).all(1)]
            x = (c + np.tile(B4, (H // 4, W // 4))[..., None] * .035) * w; q = (pal / w)[((x[:, :, None] - pal) ** 2).sum(-1).argmin(-1)]
            Image.fromarray((np.clip(q, 0, 1) * 255 + .5).astype('uint8')).quantize(256, method=2, dither=0).save(f'{root}/public/assets/G22/pixel/bg_{n}.png', optimize=True)
            sh, wa, ha, fl = [p.split() for p in pool.split('|')]
            out[n] = dict(title=title, slots=json.load(open(f'{tmp}/bg_{n}.json')), pool=dict(shelf=sh, wall=wa, hang=ha, floor=fl))
        body = ',\n'.join(f'  {k}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in out.items())
        open(f'{root}/src/games/game22/data/scenes.js', 'w').write('// 由 art/pixel/g22_scenes.py 產生，請勿手改。\n// slots 每一項是 [種類, x, y]，座標為 480 x 224 的圖上像素；pool 是這個場景會出現的道具。\nexport const SCENES = {\n' + body + '\n}\n')
