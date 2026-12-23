"""python g07_pack.py <exr dir> <out dir>：空氣曲棍球素材的分色、描邊與法線圖；圓盤六格與觀眾兩格各拼成一張"""
import sys,os,glob,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import median_filter,binary_dilation
from pack import read,tone
T=np.radians(30); B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47; w=np.array([.6,.8,.5])
def palette(px,n): r=np.random.default_rng(2); p,_=kmeans2(px[r.integers(0,len(px),min(len(px)*2,30000))]*w,n,iter=30,minit='++',seed=2); return p[np.isfinite(p).all(1)]
def load(p):
    rgb,n,z=read(p); al=rgb[...,3]>.5; big=al.size>1e5; c=tone(rgb*(.95 if big else 1.05)); zz=np.where(al,z,999); line=np.zeros_like(al)
    if big: c=.6*c+.4*np.stack([median_filter(c[...,i],3) for i in range(3)],-1)
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,(dy,dx),(0,1)); line|=al&(q<900)&(zz-q>(.22 if big else .14))
    c=np.where(line[...,None],c*.5+np.array([.02,.01,.07]),c); v=np.stack([n[...,0],n[...,1]*np.cos(T)+n[...,2]*np.sin(T),n[...,2]*np.cos(T)-n[...,1]*np.sin(T)],-1); return c,v,al,big
def make(names,src,out,name):
    D=[load(f'{src}/{n}.exr') for n in names]; big=D[0][3]; pal=palette(np.concatenate([c[a] for c,_,a,_ in D]),64 if big else 28); A=[];N=[]
    for c,v,al,_ in D:
        H,W=al.shape; bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W,None]; x=(c+bay*(.045 if big else 0))*w; q=(pal/w)[((x[:,:,None]-pal)**2).sum(-1).argmin(-1)]; ol=binary_dilation(al)&~al if not big else ~al
        im=np.zeros((H,W,4)); im[al,:3]=q[al]; im[ol,:3]=[.05,.03,.12]; im[al|ol,3]=1; v=np.round((v*.5+.5)*13)/13; v[~al]=.5; A.append(im); N.append(v)
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8'); A=np.concatenate(A,1); N=np.concatenate(N,1)
    Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(f'{out}/{name}.png',optimize=True); Image.fromarray(b(N)).quantize(160,dither=0).save(f'{out}/{name}-n.png',optimize=True); print(name,A.shape[1],A.shape[0],os.path.getsize(f'{out}/{name}.png')//1024)
if __name__=='__main__':
    s,o=sys.argv[1:3]; os.makedirs(o,exist_ok=True); G=dict(puck=[f'puck{i}' for i in range(6)],fans=['fansA','fansB'])
    for n in ('arena','m1','m2','b1','b2','post','multi','big','wall','ice','puck','fans'):
        L=G.get(n,[n])
        if all(os.path.exists(f'{s}/{k}.exr') for k in L): make(L,s,o,n)
