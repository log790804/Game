"""python g25_pack.py <exr dir> <out dir>：每隻怪獸各自分色，每種拼成一張圖集 <種類>.png，棋盤圖示另成 icons.png。原點在腳底中央。"""
import sys,os,json,glob,re,numpy as np; from PIL import Image; from scipy.ndimage import binary_dilation; from scipy.cluster.vq import kmeans2
from concurrent.futures import ProcessPoolExecutor
from pack import sprite
w=np.array([.6,.8,.5])
def group(fs):
    D=[sprite(f) for _,_,f in fs]; px=np.concatenate([c[a] for c,_,a in D]); s=px[np.random.default_rng(1).integers(0,len(px),min(len(px)*2,14000))]; pal,_=kmeans2(s*w,34,iter=25,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]; out=[]
    for (n,k,_),(c,nm,a) in zip(fs,D):
        H,W=a.shape; a=np.pad(a,1); c=np.pad(c,((1,1),(1,1),(0,0))); nm=np.pad(nm,((1,1),(1,1),(0,0))); q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]; ol=binary_dilation(a)&~a; im=np.zeros((*a.shape,4)); im[a,:3]=q[a]; im[ol,:3]=[.055,.03,.13]; im[a|ol,3]=1
        cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); v=np.stack([nm[...,0],nm[...,2]*cs+nm[...,1]*sn,-nm[...,1]*cs+nm[...,2]*sn],-1); v=np.round((v*.5+.5)*15)/15; N=np.full((*a.shape,3),.5); N[a]=v[a]
        ys,xs=np.where(a|ol); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; foot=H-14; cut=y1-1>=H or y0<1 or x0<1 or x1-1>W
        if cut: print('超出畫格',n,k,flush=True)
        out.append((n,k,im[y0:y1,x0:x1],N[y0:y1,x0:x1],x0-1-W//2,foot+1-y0) if not n.endswith('icon') else (n,k,im[y0:y1,x0:x1],N[y0:y1,x0:x1],-((x1-x0)//2),(y1-y0)//2))
    return out
def save(items,out,SW=1024):
    order=sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]); x=y=rh=0; pos={}
    for i in order:
        h,l=items[i][2].shape[:2]
        if x+l+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=l+1; rh=max(rh,h)
    SH=y+rh; A=np.zeros((SH,SW,4)); N=np.full((SH,SW,3),.5); J={}
    for i,(n,k,im,nm,ox,oy) in enumerate(items): x,y=pos[i]; h,l=im.shape[:2]; A[y:y+h,x:x+l]=im; N[y:y+h,x:x+l]=nm; J.setdefault(n,[]).append([int(v) for v in (x,y,l,h,ox,oy)])
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
    Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(out+'.png',optimize=True); Image.fromarray(b(N)).quantize(96,dither=0).save(out+'-n.png',optimize=True); json.dump({'w':SW,'h':SH,'anims':J},open(out+'.json','w'),separators=(',',':')); print(out,SW,SH,len(items),os.path.getsize(out+'.png')//1024,os.path.getsize(out+'-n.png')//1024)
if __name__=='__main__':
    src,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); G={}
    for f in sorted(glob.glob(src+'/*.exr')): m=re.match(r'(([a-z]+)\d-(\w+))_(\d+)\.exr',os.path.basename(f)); G.setdefault((m[2],m[1][:len(m[2])+1]),[]).append((m[1],int(m[4]),f))
    with ProcessPoolExecutor(4) as ex: R=dict(zip(G,ex.map(group,G.values())))
    icons=[]
    for kind in dict.fromkeys(k for k,_ in G):
        L=[i for (k,_),v in R.items() if k==kind for i in v]; icons+=[i for i in L if i[0].endswith('icon')]; save([i for i in L if not i[0].endswith('icon')],f'{out}/{kind}')
    save([(n.replace('-icon',''),*r) for n,*r in icons],f'{out}/icons',512)
    # 頭像：從四階的小圖裁出頭部
    im=Image.open(f'{out}/icons.png').convert('RGBA'); J=json.load(open(f'{out}/icons.json'))['anims']
    for i,(k,x,y,c,c2) in enumerate((('lion4',15,9,(150,44,40),(196,70,48)),('dragon4',17,1,(40,58,140),(58,90,190)))):
        f=J[k][0]; h=im.crop((f[0]+x,f[1]+y,f[0]+x+34,f[1]+y+34)); a=np.full((34,34,4),255,'uint8'); Y,X=np.mgrid[:34,:34]; a[...,:3]=np.where(((X-17)**2+(Y-17)**2<170)[...,None],c2,c); bg=Image.fromarray(a); bg.alpha_composite(h); bg.convert('RGB').save(f'{out}/face{i+1}.png')
