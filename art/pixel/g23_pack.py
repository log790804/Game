"""python g23_pack.py <exr dir> <out dir> <json dir>：cast（嫌疑人分層與圖示）、d1、d2（偵探）三張圖集；wall 等場景圖用 pack_env.py"""
import sys,os,json,re,glob,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import binary_dilation; import pack
from g23_cast import SIZE
DARK=[.055,.03,.12]
def tidy(p,pal=None,k=26):
    c,n,al=pack.sprite(p); w=np.array([.6,.8,.5])
    if pal is None: px=c[al]*w; pal,_=kmeans2(px,min(k,max(2,len(px)//6)),iter=25,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]
    q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]; H,W=al.shape; ol=binary_dilation(al)&~al; im=np.zeros((H,W,4)); im[al,:3]=q[al]; im[ol,:3]=DARK; im[al|ol,3]=1
    cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); v=np.stack([n[...,0],n[...,2]*cs+n[...,1]*sn,-n[...,1]*cs+n[...,2]*sn],-1); v=np.round((v*.5+.5)*15)/15; v[~al]=.5; return im,v
def go(files,out,js,k,shared=False):
    pal=None
    if shared:
        px=np.concatenate([(lambda s:s[0][s[2]])(pack.sprite(f)) for f in files[::2]])*np.array([.6,.8,.5]); r=np.random.default_rng(1); pal,_=kmeans2(px[r.integers(0,len(px),24000)],k,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]
    it=[]
    for f in files:
        n=os.path.basename(f)[:-4]; im,nm=tidy(f,pal,k); W,H,cx,cz=SIZE[n]; ys,xs=np.where(im[...,3]>0); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; it.append((n,im[y0:y1,x0:x1],nm[y0:y1,x0:x1],int(x0-W//2-cx*40),int(round(H/2+cz*40))-int(y0)))
    SW=1024 if shared else 512; x=y=rh=0; pos={}
    for i in sorted(range(len(it)),key=lambda i:-it[i][1].shape[0]):
        h,w=it[i][1].shape[:2]
        if x+w+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=w+1; rh=max(rh,h)
    SH=y+rh; A=np.zeros((SH,SW,4)); N=np.full((SH,SW,3),.5); J={}
    for i,(n,im,nm,ox,oy) in enumerate(it):
        x,y=pos[i]; h,w=im.shape[:2]; A[y:y+h,x:x+w]=im; N[y:y+h,x:x+w]=nm; m=re.match(r'd\d-(\w+)_(\d+)',n); J.setdefault(m[1] if m else n,[]).append([x,y,w,h,ox,oy])
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8'); Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(out+'.png',optimize=True); Image.fromarray(b(N)).quantize(96,dither=0).save(out+'-n.png',optimize=True)
    json.dump({'w':SW,'h':SH,'anims':J},open(js,'w'),separators=(',',':')); print(out,SW,SH,len(it),os.path.getsize(out+'.png')//1024)
if __name__=='__main__':
    src,out,js=sys.argv[1:4]; F=sorted(glob.glob(src+'/*.exr')); [os.makedirs(d,exist_ok=True) for d in(out,js)]
    go([f for f in F if os.path.basename(f)[:2] not in('d1','d2')],out+'/cast',js+'/cast.json',22); [go([f for f in F if os.path.basename(f)[:2]==d],f'{out}/{d}',f'{js}/{d}.json',52,True) for d in('d1','d2')]
