"""python g24_pack.py <exr 資料夾> <輸出前綴> [塔|圖示|小圖示|迷你]：每種士兵（紅藍一起）各自分色，合成一張圖集＋法線圖＋JSON"""
import sys,os,json,glob,re,numpy as np
from collections import defaultdict
from pack import sprite; from scipy.ndimage import binary_dilation; from scipy.cluster.vq import kmeans2; from PIL import Image
def pack(src,out,W,H,FOOT,colors=34,SW=1024):
    w=np.array([.6,.8,.5]); G=defaultdict(list); items=[]
    for f in sorted(glob.glob(src+'/*.exr')): G[re.sub(r'\d$','',os.path.basename(f).split('-')[0])].append(f)
    for kind,fs in G.items():
        D=[sprite(f) for f in fs]; px=np.concatenate([c[a] for c,_,a in D]); r=np.random.default_rng(1); pal,_=kmeans2(px[r.integers(0,len(px),24000)]*w,colors,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]
        for f,(c,n,a) in zip(fs,D):
            q=(pal/w)[(((c*w)[:,:,None]-pal[None,None])**2).sum(-1).argmin(-1)]; ol=binary_dilation(a)&~a; img=np.zeros((H,W,4)); img[a,:3]=q[a]; img[ol,:3]=[.055,.03,.13]; img[a|ol,3]=1
            cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); nx,ny,nz=n[...,0],n[...,1],n[...,2]; v=np.round((np.stack([nx,nz*cs+ny*sn,-ny*cs+nz*sn],-1)*.5+.5)*15)/15; nm=np.full((H,W,3),.5); nm[a]=v[a]
            ys,xs=np.where(a|ol); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; m=re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)); items.append((m[1],int(m[2]),img[y0:y1,x0:x1],nm[y0:y1,x0:x1],x0-W//2,(H-FOOT)-y0))
    x=y=rh=0; pos={}
    for i in sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]):
        h,q=items[i][2].shape[:2]
        if x+q+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=q+1; rh=max(rh,h)
    SH=y+rh; A=np.zeros((SH,SW,4)); N=np.full((SH,SW,3),.5); J={}
    for i,(n,k,im,nm,ox,oy) in enumerate(items): x,y=pos[i]; h,q=im.shape[:2]; A[y:y+h,x:x+q]=im; N[y:y+h,x:x+q]=nm; J.setdefault(n,[]).append([int(v) for v in (x,y,q,h,ox,oy)])
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
    Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(out+'.png',optimize=True); Image.fromarray(b(N)).quantize(96,dither=0).save(out+'-n.png',optimize=True); json.dump({'w':SW,'h':SH,'anims':J},open(out+'.json','w'),separators=(',',':')); print(SW,SH,len(items),[os.path.getsize(out+e)//1024 for e in ('.png','-n.png','.json')])
if __name__=='__main__':
    if sys.argv[3:]==['塔']: pack(sys.argv[1],sys.argv[2],240,330,30,44)
    elif sys.argv[3:]==['圖示']: pack(sys.argv[1],sys.argv[2],44,44,22,64,256)
    elif sys.argv[3:]==['小圖示']: pack(sys.argv[1],sys.argv[2],28,28,14,64,256)
    elif sys.argv[3:]==['迷你']: pack(sys.argv[1],sys.argv[2],18,18,9,64,256)
    else: pack(sys.argv[1],sys.argv[2],152,136,30)
