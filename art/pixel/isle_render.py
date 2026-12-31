"""python isle_render.py <0|1|play-0|play-1> <輸出資料夾> [第幾份/共幾份] [動作[:格],…]：平台爭霸角色算圖，之後用 pack.py 拼圖集"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from render_sprites import *
from isle_rig import pose
from isle_moves import frames,play
if __name__=='__main__':
    a=sys.argv; who=int(a[1][-1]); part,of=[int(x) for x in (a[3] if len(a)>3 else '0/1').split('/')]; flt=a[4].split(',') if len(a)>4 else None
    os.makedirs(a[2],exist_ok=True); setup(int(os.environ.get('TH','1'))); L=[('play',i,p) for i,p in enumerate(play(who)['play'])] if a[1].startswith('play') else frames(who)
    L=[f for f in L if not flt or f[0] in flt or f'{f[0]}:{f[1]}' in flt]
    for i,(n,k,p) in enumerate(L):
        if i%of!=part: continue
        pose(who,**p); bpy.context.scene.render.filepath=f'{a[2]}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
