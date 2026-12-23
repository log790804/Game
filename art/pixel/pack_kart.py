"""python pack_kart.py <exr 資料夾> <圖檔輸出> <json 輸出>：卡丁車素材分色並拼成圖集。外框由遊戲畫面的後製描，這裡不加。"""
import sys,os,glob,re,json,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import label
from pack import read,tone
src,out,js=sys.argv[1:4]; os.makedirs(out,exist_ok=True); b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8'); w=np.array([.6,.8,.5]); G={}
for f in sorted(glob.glob(src+'/*.exr')): m=re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)); G.setdefault(m[1],[]).append(f)
def pal(px,n,seed=2):
    r=np.random.default_rng(seed); p,_=kmeans2(px[r.integers(0,len(px),min(len(px)*2,20000))]*w,n,iter=20,minit='++',seed=seed); return p[np.isfinite(p).all(1)]
def quant(c,p): return (p/w)[(((c*w)[:,:,None]-p)**2).sum(-1).argmin(-1)]
def load(f):
    rgb,n,z=read(f); al=rgb[...,3]>.45; L,k=label(al)
    for i in range(1,k+1):
        if (L==i).sum()<5: al[L==i]=False
    c=tone(rgb); zz=np.where(al,z,99); ln=np.zeros_like(al)
    for d in((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,d,(0,1)); ln|=al&(q<90)&(zz-q>.2)
    return np.where(ln[...,None],c*.45+np.array([.04,.02,.1]),c),al
J={}; items=[]
for n,fs in G.items():
    D=[load(f) for f in fs]
    if n[:4] in('road','gras','wall'):
        c=D[0][0]; p=pal(c.reshape(-1,3),20); Image.fromarray(b(quant(c,p))).save(f'{out}/{n}.png',optimize=True); continue
    p=pal(np.concatenate([c[a] for c,a in D]),44 if n[:4] in('kart','flyA','flyB') else 28)
    if n[:4]=='face':
        c,a=D[0]; o=np.zeros((*a.shape,4)); o[a,:3]=quant(c,p)[a]; o[a,3]=1; Image.fromarray(b(o)).save(f'{out}/{n}.png',optimize=True); continue
    for k,(c,a) in enumerate(D):
        im=np.zeros((*a.shape,4)); im[a,:3]=quant(c,p)[a]; im[a,3]=1; ys,xs=np.where(a); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; items.append((n,k,im[y0:y1,x0:x1],x0-a.shape[1]//2,a.shape[0]-y1))

META={}
for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'kart_rig.py')):
    for m in re.finditer(r"'(\w+)':\((\d+),(\d+),(-?\d+),(\d+),",l): META[m[1]]=(int(m[4]),int(m[5]))
for i in range(4): META[f'kart{i}']=(30,42); META[f'seg{i}']=(16,42); META[f'flyA{i}']=META[f'flyB{i}']=(46,42)
SW=2048; x=y=row=0; pos=[]
items.sort(key=lambda i:-i[2].shape[0])
for it in items:
    h,wd=it[2].shape[:2]
    if x+wd+2>SW: x=0; y+=row+2; row=0
    pos.append((x,y)); x+=wd+2; row=max(row,h)
SH=y+row; A=np.zeros((SH,SW,4))
for (n,k,im,ox,bot),(x,y) in zip(items,pos):
    h,wd=im.shape[:2]; A[y:y+h,x:x+wd]=im; foot,ppm=META[n]; J.setdefault(n,{'ppm':ppm,'f':{}})['f'][k]=[int(v) for v in(x,y,wd,h,ox,bot-foot)]
for v in J.values(): v['f']=[v['f'][k] for k in sorted(v['f'])]
Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(out+'/atlas.png',optimize=True); json.dump({'w':SW,'h':SH,'s':J},open(js,'w'),separators=(',',':')); print(SW,SH,len(items),{f:os.path.getsize(out+'/'+f)//1024 for f in sorted(os.listdir(out))})
