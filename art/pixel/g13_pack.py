"""python g13_pack.py <exr dir> <out dir>：五子棋場景分色、描邊、法線圖；棋盤格線逐像素畫上去"""
import sys,os,glob,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import median_filter,binary_dilation
from pack import read,tone
E=np.arcsin(17/24); B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
b8=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
def grid(q,H,W):
    """15 x 15 格線：盤面中央在畫面座標 (0,0)，圖片中央在 (0,-.35)"""
    cx,cy=W//2,H//2-14; ink=np.array([.30,.13,.12]); hi=np.array([1,.86,.55])
    for i in range(-7,8):
        x,y=cx+i*24,cy+i*17
        q[cy-119:cy+120,x]=ink; q[y,cx-168:cx+169]=ink
        if i<7: q[cy-119:cy+120,x+1]=q[cy-119:cy+120,x+1]*.8+hi*.2
        q[y+1,cx-168:cx+169]=q[y+1,cx-168:cx+169]*.8+hi*.2
    for i in range(-7,8): x,y=cx+i*24,cy+i*17; q[cy-119:cy+120,x]=ink; q[y,cx-168:cx+169]=ink
    for s in (-1,1): q[cy-121:cy+122,cx+s*170]=ink; q[cy+s*121,cx-170:cx+171]=ink
    for a,b in ((-4,-4),(4,-4),(-4,4),(4,4),(0,0)):
        x,y=cx+a*24,cy+b*17
        for dy in range(-2,3):
            w=3 if abs(dy)<2 else 1; q[y+dy,x-w:x+w+1]=ink
def go(p,out):
    n=os.path.basename(p)[:-4]; rgb,nm,z=read(p); H,W=z.shape; full=n=='ground'; small=not full and n!='board'
    if full: rgb[...,3]=1
    al=rgb[...,3]>.5; c=tone(rgb*1.05)
    if not small: c=np.stack([median_filter(c[...,i],3) for i in range(3)],-1)*.35+c*.65
    zz=np.where(al,z,999); line=np.zeros_like(al)
    if full:   # 高處物件與地面之間壓一條深線
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,(dy,dx),(0,1)); line|=(zz-q>.5)
        c=np.where(line[...,None],c*.6+np.array([.02,.01,.07]),c)
    bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W,None]; w=np.array([.6,.8,.5]); px=c[al]; r=np.random.default_rng(2); s=px[r.integers(0,len(px),min(len(px)*2,24000))]
    pal,_=kmeans2(s*w,56 if full else 20 if n!='board' else 30,iter=25,minit='++',seed=2); pal=pal[np.isfinite(pal).all(1)]; x=(c+bay*(0 if small else .04))*w; q=(pal/w)[((x[:,:,None]-pal)**2).sum(-1).argmin(-1)]
    if n=='board': grid(q,H,W)
    ol=binary_dilation(al)&~al if not full else np.zeros_like(al); img=np.zeros((H,W,4)); img[al,:3]=q[al]; img[ol,:3]=[.05,.03,.12]; img[al|ol,3]=1
    Image.fromarray(b8(img)).quantize(256,method=2,dither=0).save(f'{out}/{n}.png',optimize=True)
    e=.2 if n.startswith('icon') else E; cs,sn=np.cos(e),np.sin(e); v=np.stack([nm[...,0],nm[...,2]*cs+nm[...,1]*sn,-nm[...,1]*cs+nm[...,2]*sn],-1)
    if not small: v=np.stack([median_filter(v[...,i],3) for i in range(3)],-1)
    v=np.round((v*.5+.5)*13)/13; v[~al]=.5; Image.fromarray(b8(v)).quantize(160,dither=0).save(f'{out}/{n}-n.png',optimize=True); print(n,W,H,os.path.getsize(f'{out}/{n}.png')//1024)
if __name__=='__main__':
    os.makedirs(sys.argv[2],exist_ok=True)
    for p in sorted(glob.glob(sys.argv[1]+'/*.exr')): go(p,sys.argv[2])
