"""python g15_pack.py <exr dir> <out prefix> <colors>：每隻魚各自分色後拼成一張圖集。原點在畫格中央。"""
import sys,os,json,glob,re,numpy as np; from PIL import Image; from scipy.ndimage import binary_dilation; from scipy.cluster.vq import kmeans2
from pack import sprite
src,out,nc=sys.argv[1],sys.argv[2],int(sys.argv[3]); G={}
for f in sorted(glob.glob(src+'/*.exr')): m=re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)); G.setdefault(re.match(r'\d|\w+(?=-)',m[1])[0],[]).append((m[1],int(m[2]),f))
w=np.array([.6,.8,.5]); items=[]
for g,fs in G.items():
    D=[sprite(f) for _,_,f in fs]; px=np.concatenate([c[a] for c,_,a in D]); s=px[np.random.default_rng(1).integers(0,len(px),min(len(px)*2,16000))]; pal,_=kmeans2(s*w,nc,iter=25,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]
    for (n,k,_),(c,nm,a) in zip(fs,D):
        H,W=a.shape; a=np.pad(a,1); c=np.pad(c,((1,1),(1,1),(0,0))); nm=np.pad(nm,((1,1),(1,1),(0,0))); q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]; ol=binary_dilation(a)&~a; im=np.zeros((*a.shape,4)); im[a,:3]=q[a]; im[ol,:3]=[.045,.03,.13]; im[a|ol,3]=1
        cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); v=np.stack([nm[...,0],nm[...,2]*cs+nm[...,1]*sn,-nm[...,1]*cs+nm[...,2]*sn],-1); v=np.round((v*.5+.5)*15)/15; N=np.full((*a.shape,3),.5); N[a]=v[a]
        ys,xs=np.where(a|ol); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; items.append((n,k,im[y0:y1,x0:x1],N[y0:y1,x0:x1],x0-1-W//2,H//2+1-y0))
order=sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]); SW=1024; x=y=rh=0; pos={}
for i in order:
    h,l=items[i][2].shape[:2]
    if x+l+1>SW: x=0; y+=rh+1; rh=0
    pos[i]=(x,y); x+=l+1; rh=max(rh,h)
SH=y+rh; A=np.zeros((SH,SW,4)); N=np.full((SH,SW,3),.5); J={}
for i,(n,k,im,nm,ox,oy) in enumerate(items): x,y=pos[i]; h,l=im.shape[:2]; A[y:y+h,x:x+l]=im; N[y:y+h,x:x+l]=nm; J.setdefault(n,[]).append([int(v) for v in (x,y,l,h,ox,oy)])
b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(out+'.png',optimize=True); Image.fromarray(b(N)).quantize(256,dither=0).save(out+'-n.png',optimize=True); json.dump({'w':SW,'h':SH,'anims':J},open(out+'.json','w'),separators=(',',':')); print(out,SW,SH,len(items),os.path.getsize(out+'.png')//1024)
