"""python pack.py <exr dir> <out prefix> <who>：分色、描邊、裁切、拼成圖集（顏色＋法線）與 JSON"""
import sys,os,json,glob,re,numpy as np,OpenEXR
from scipy.ndimage import binary_dilation,label
from scipy.cluster.vq import kmeans2
from PIL import Image
W,H,FOOT=256,208,60
def read(p):
    c={}
    for q in OpenEXR.File(p,separate_channels=True).parts: c.update({k.split('.',1)[1]:v.pixels.astype(np.float32) for k,v in q.channels.items()})
    return np.stack([c['Combined.'+k] for k in 'RGBA'],-1),np.stack([c['Normal.'+k] for k in 'XYZ'],-1),c['Depth.Z']
def tone(rgb):
    a=rgb[...,3:]; c=np.clip(rgb[...,:3]/np.maximum(a,.25),0,None); m=np.maximum(c.max(-1,keepdims=True),1e-5)
    f=lambda x:np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1); b=f(c*.95); k=np.clip((m-1)/2.5,0,1)*.8; h=np.clip(c/m,0,1)**.6*np.maximum(f(m),.93); c=b*(1-k)+h*k
    s=np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055); s=s+(s*s*(3-2*s)-s)*.45; g=s.mean(-1,keepdims=True); return np.clip(g+(s-g)*1.18,0,1)
def sprite(p):
    rgb,n,z=read(p); al=rgb[...,3]>.45; L,k=label(al)
    for i in range(1,k+1):
        if (L==i).sum()<4: al[L==i]=False
    c=tone(rgb); z=np.where(al,z,99)
    # 內部輪廓線：前後落差大的地方，較遠的那一側壓深，肢體才分得開
    line=np.zeros_like(al)
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        q=np.roll(z,(dy,dx),(0,1)); line|=al&(q<50)&(z-q>.13)
    c=np.where(line[...,None],c*.42+np.array([.04,.02,.10]),c)
    return c,n,al
if __name__=='__main__':
    src,out,who=sys.argv[1],sys.argv[2],{'0':0,'1':1}.get(sys.argv[3],int(sys.argv[3][-1])-1); fs=sorted(glob.glob(src+'/*.exr')); D=[sprite(f) for f in fs]
    px=np.concatenate([c[a] for c,_,a in D]); r=np.random.default_rng(1); w=np.array([.6,.8,.5]); s=px[r.integers(0,len(px),26000)]
    pal,_=kmeans2(s*w,44,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]
    dark=np.array([.055,.03,.12]) if who==0 else np.array([.03,.04,.14]); items=[]
    for f,(c,n,a) in zip(fs,D):
        q=(pal/w)[(((c*w)[:,:,None]-pal[None,None])**2).sum(-1).argmin(-1)]; ol=binary_dilation(a)&~a; img=np.zeros((H,W,4)); img[a,:3]=q[a]; img[ol,:3]=dark; img[a|ol,3]=1
        nm=np.zeros((H,W,4)); cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); nx,ny,nz=n[...,0],n[...,1],n[...,2]; v=np.stack([nx,nz*cs+ny*sn,-ny*cs+nz*sn],-1); v=np.round((v*.5+.5)*15)/15; nm[a,:3]=v[a]; nm[ol,:3]=[.5,.5,.5]; nm[a|ol,3]=1
        ys,xs=np.where(a|ol); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; m=re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)); items.append((m[1],int(m[2]),img[y0:y1,x0:x1],nm[y0:y1,x0:x1],x0-W//2,(H-FOOT)-y0))
    order=sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]); SW=1024; x=y=rowh=0; pos={}
    for i in order:
        h,w_=items[i][2].shape[:2]
        if x+w_+1>SW: x=0; y+=rowh+1; rowh=0
        pos[i]=(x,y); x+=w_+1; rowh=max(rowh,h)
    SH=y+rowh; A=np.zeros((SH,SW,4)); N=np.zeros((SH,SW,4)); J={}
    for i,(nme,k,im,nm,ox,oy) in enumerate(items):
        x,y=pos[i]; h,w_=im.shape[:2]; A[y:y+h,x:x+w_]=im; N[y:y+h,x:x+w_]=nm; J.setdefault(nme,[]).append([int(v) for v in (x,y,w_,h,ox,oy)])
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
    Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(out+'.png',optimize=True); Image.fromarray(b(N[...,:3])).quantize(256,dither=0).save(out+'-n.png',optimize=True)
    json.dump({'w':SW,'h':SH,'anims':J},open(out+'.json','w'),separators=(',',':')); print(out,SW,SH,len(items),[os.path.getsize(out+e)//1024 for e in ('.png','-n.png','.json')])
