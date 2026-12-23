"""python g16_render.py <1|2> <out dir> [part/of] [動作,動作]：球員各格 EXR 與手部位置。
python g16_render.py face <1|2> <輸出資料夾>：HUD 頭像。最後用 pack.py out p1 0 拼圖集，再執行 g16_render.py hands <out> <p1.json>。"""
import sys,os,json,glob; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
if __name__=='__main__':
    a=sys.argv
    if a[1]=='hands':
        H={}; J=json.load(open(a[3]))
        for f in glob.glob(a[2]+'/hands*.json'): H.update(json.load(open(f)))
        J['hands']={n:[H[f'{n}_{i:02d}'] for i in range(len(L))] for n,L in J['anims'].items()}; json.dump(J,open(a[3],'w'),separators=(',',':')); sys.exit()
    import render_sprites as rs; from g16_rig import *; from g16_moves import frames
    rs.setup(int(os.environ.get('TH','2'))); sc=bpy.context.scene
    if a[1]=='face':
        from brawl_faces import out
        w=a[2]; p=[q for q in frames(w) if q[0]=='idle'][0][2]; pose(w,**{**p,'yaw':-48,'glow':1,'hF':(.4,.8),'hB':(.2,.8)}); r=sc.render; o=sc.camera; r.resolution_x=r.resolution_y=34; o.data.ortho_scale=34/50; e=D(6); x,z=dict([('1',(.1,1.80)),('2',(.12,1.86))])[w]; o.location=(x,-20*math.cos(e),z+20*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0); r.filepath=f'/tmp/g16f{w}.exr'; bpy.ops.render.render(write_still=True); out(r.filepath,f'{a[3]}/face{w}.png',[.055,.03,.12],30); sys.exit()
    who,d=a[1],a[2]; part,of=[int(x) for x in (a[3] if len(a)>3 else '0/1').split('/')]; flt=a[4].split(',') if len(a)>4 else None; os.makedirs(d,exist_ok=True); H={}
    for i,(n,k,ps) in enumerate([f for f in frames(who) if not flt or f[0] in flt]):
        if i%of!=part: continue
        H[f'{n}_{k:02d}']=pose(who,**ps); sc.render.filepath=f'{d}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
    json.dump(H,open(f'{d}/hands{part}{"_"+flt[0] if flt else ""}.json','w'))
