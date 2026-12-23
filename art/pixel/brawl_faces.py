"""python brawl_faces.py <who> <out dir>：雙人格鬥的 HUD 頭像（34x34）與選角半身像（96x112）"""
import sys,os; import render_sprites as rs; from rig import *; import brawl_rig as br, brawl_moves as bm, pack, pack_env, numpy as np
from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import binary_dilation
def shot(who,name,i,w,h,ppm,cx,cz,exr,yaw,**kw):
    p=[q for q in bm.frames(who) if q[0]==name][i][2]; br.pose(who,**{**p,'yaw':yaw,'glow':1,'lift':0,**kw}); sc=bpy.context.scene; o=sc.camera; r=sc.render; r.resolution_x=w; r.resolution_y=h; o.data.ortho_scale=max(w,h)/ppm; e=D(6); o.location=(cx,-20*math.cos(e),cz+20*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0); r.filepath=exr; bpy.ops.render.render(write_still=True)
def out(exr,png,line,k):
    c,n,al=pack.sprite(exr); w=np.array([.6,.8,.5]); px=c[al]*w; pal,_=kmeans2(px,k,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]; q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]
    ol=binary_dilation(al)&~al; im=np.zeros((*al.shape,4)); im[al,:3]=q[al]; im[ol,:3]=line; im[al|ol,3]=1; Image.fromarray((im*255+.5).astype('uint8')).save(png,optimize=True)
if __name__=='__main__':
    who,d=sys.argv[1],sys.argv[2]; os.makedirs(d,exist_ok=True); rs.setup(int(os.environ.get('TH','2'))); n,t=who.split('-'); s=br.SIZE[n]
    fz,fx={'flame':(1.86,.18),'wind':(1.87,.12),'volt':(1.90,.12),'rock':(1.72,.24)}[n]; dk=[.055,.03,.12]
    shot(who,'idle',0,34,34,52 if n!='rock' else 62,fx*s,fz*s,f'/tmp/_{who}f.exr',-48,hF=(.4,.9),hB=(.2,.9)); out(f'/tmp/_{who}f.exr',f'{d}/face-{who}.png',dk,30)
    if t=='1': shot(who,'idle',2,96,112,88 if n!='rock' else 74,.16*s,dict(flame=1.66,wind=1.60,volt=1.66,rock=1.46)[n]*s,f'/tmp/_{who}b.exr',-46,**dict(flame=dict(hF=(.56,1.2),hB=(.0,1.0)),wind=dict(hF=(.4,1.15),hB=(-.1,1.0)),volt=dict(hF=(.55,1.28),hB=(.0,1.0)),rock=dict(hF=(.6,1.0),hB=(.1,.8)))[n]); out(f'/tmp/_{who}b.exr',f'{d}/bust-{n}.png',dk,56)
