"""python render_sprites.py <who> <out dir> [part/of] [name filter]：把動作表算成 EXR（顏色＋法線＋深度）"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from moves import frames
PPM,W,H=42,256,208   # 每公尺像素、畫格大小；腳底在 (W/2, H-60)
def setup(threads):
    reset(); sc=bpy.context.scene
    sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.30,.27,.55,1); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.75
    light('SUN',(3.5,-6,7),'#fff0dc',3.6,.15,target=(0,0,1)); light('AREA',(-4.2,3.2,3.6),'#ff8fd0',620,1.6,target=(0,0,1.1)); light('AREA',(3.8,3.6,3.2),'#6fc8ff',620,1.6,target=(0,0,1.1)); light('AREA',(0,-2,-2.5),'#8a5cff',60,3,target=(0,0,1))
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; c.type='ORTHO'; c.ortho_scale=W/PPM
    e=D(9); cz=(H/2-60)/PPM; o.location=(0,-20*math.cos(e),cz+20*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0)
    r=sc.render; r.engine='CYCLES'; r.resolution_x=W; r.resolution_y=H; r.film_transparent=True; r.filter_size=.7; r.threads_mode='FIXED'; r.threads=threads; r.use_persistent_data=False
    cy=sc.cycles; cy.samples=28; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=2; cy.diffuse_bounces=1; cy.glossy_bounces=2; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.05
    sc.view_settings.view_transform='Standard'; v=sc.view_layers[0]; v.use_pass_normal=True; v.use_pass_z=True; r.image_settings.file_format='OPEN_EXR_MULTILAYER' if hasattr(r.image_settings,'media_type')==False else r.image_settings.file_format
    try: r.image_settings.media_type='MULTI_LAYER_IMAGE'
    except Exception: pass
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'
if __name__=='__main__':
    who=sys.argv[1]
    if who in '01': who=int(who)
    elif who.startswith('play'):   # 節奏大師的演奏動作：play-1、play-2
        from music import play as frames
        who=int(who[-1])-1
    else:
        from brawl_rig import pose
        from brawl_moves import frames   # 雙人格鬥：flame-1、rock-2…
    out=sys.argv[2]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); setup(int(os.environ.get('TH','2'))); L=frames(who)
    if not sys.argv[1].startswith('play'): from tween import tween; L=tween(L,who)   # 補中間格
    L=[f for f in L if not flt or f[0] in flt]
    for i,(name,k,ps) in enumerate(L):
        if i%of!=part: continue
        pose(who,**ps); bpy.context.scene.render.filepath=f'{out}/{name}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
