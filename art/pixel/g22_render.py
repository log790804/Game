"""python g22_render.py <暫存資料夾> <第幾份> <共幾份> [名稱…]：算出找不同的道具與背景（EXR）。
道具檔名為 名稱.顏色.造型.exr；背景為 bg_場景.exr。已經算過的會跳過。"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
import g22_props as G

W, H = 104, 104
# 各類道具的原點在畫面上的位置（從左上算）
ORIGIN = dict(shelf=(52, 78), wall=(52, 52), hang=(52, 16), floor=(52, 92))
E = math.radians(9)


def shoot(w, h, cx, cz, out, build, seed=1, spp=40, strong=1.0, bg=False):
    reset(); kit.MATS.clear(); kit.R.seed(seed); random.seed(seed)
    sc = bpy.context.scene; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o
    c.type = 'ORTHO'; c.ortho_scale = max(w, h) / 40; c.clip_end = 200
    up = V((0, math.sin(E), math.cos(E))); fw = V((0, math.cos(E), -math.sin(E)))
    o.location = V((cx, 0, 0)) + up * cz - fw * 40; o.rotation_euler = (math.pi / 2 - E, 0, 0)
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.34, .30, .58, 1); b.inputs[1].default_value = .75
    if not bg:
        light('SUN', (-5, -9, 9), '#fff0dc', 2.7 * strong, .15, target=(0, 0, 0)); light('SUN', (8, 4, 6), '#ff9fd0', 1.6, .05, target=(0, 0, 0)); light('SUN', (-9, 4, 3), '#6fc8ff', 1.1, .1, target=(0, 0, 0))
    build()
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x = w; r.resolution_y = h; r.film_transparent = not bg; r.filter_size = .6; r.threads_mode = 'FIXED'; r.threads = 1 if not bg else int(os.environ.get('TH', '2'))
    q = sc.cycles; q.samples = spp; q.use_denoising = True; q.denoiser = 'OPENIMAGEDENOISE'; q.max_bounces = 3; q.diffuse_bounces = 2; q.sample_clamp_indirect = 4; q.use_adaptive_sampling = True; q.adaptive_threshold = .05
    sc.view_settings.view_transform = 'Standard'; v = sc.view_layers[0]; v.use_pass_normal = True; v.use_pass_z = True
    try: r.image_settings.media_type = 'MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; r.image_settings.color_depth = '16'; r.filepath = out; bpy.ops.render.render(write_still=True)


def item(name, c, v, out):
    p = G.PROPS[name]; ox, oy = ORIGIN[p['kind']]
    shoot(W, H, (W / 2 - ox) / 40, (oy - H / 2) / 40, out, lambda: p['build'](p['colors'][c], v), seed=3)


if __name__ == '__main__':
    out, k, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); only = set(sys.argv[4:]); os.makedirs(out, exist_ok=True)
    jobs = [(a, c, v) for a, p in G.PROPS.items() if not only or a in only for v in range(p['shapes']) for c in range(3)]
    for i, (a, c, v) in enumerate(jobs):
        f = f'{out}/{a}.{c}.{v}.exr'
        if i % n != k or os.path.exists(f): continue
        try: item(a, c, v, f)
        except Exception as e: print('FAIL', a, c, v, repr(e), flush=True)
