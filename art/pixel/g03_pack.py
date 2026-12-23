"""python g03_pack.py <exr 資料夾> <輸出資料夾>：樓層滿版不描邊，機具加 1 像素外框，夜景不輸出法線"""
import sys,os,glob,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import binary_dilation,median_filter
from pack import read,tone
def go(p,out):
    n=os.path.basename(p)[:-4]; rgb,nm,z=read(p); H,W=z.shape; al=rgb[...,3]>.5; bg=n in('mid','near'); gear=n.rstrip('0123') in('trolley','hook','claw','hammer','ball','hat')
    s=np.clip(rgb[...,:3],0,1); s=np.where(s<.0031,s*12.92,1.055*s**(1/2.4)-.055); k=.35 if not gear else .7; c=tone(rgb)*k+s*(1-k)
    zz=np.where(al,z,99); line=np.zeros_like(al)
    if not bg:
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,(dy,dx),(0,1)); line|=al&(q<90)&(zz-q>.1)
        c=np.where(line[...,None],c*.6+np.array([.02,.01,.05]),c)
    w=np.array([.6,.8,.5]); px=c[al]; pal,_=kmeans2(px*w,32 if gear else 30 if bg else 44,iter=25,minit='++',seed=2); pal=pal[np.isfinite(pal).all(1)]; q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]
    img=np.zeros((H,W,4)); img[al,:3]=q[al]; ol=np.zeros_like(al)
    if gear: ol=binary_dilation(al)&~al; img[ol,:3]=[.05,.03,.12]
    img[al|ol,3]=1; b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8'); Image.fromarray(b(img)).save(f'{out}/{n}.png',optimize=True)
    if not bg: v=np.stack([nm[...,0],nm[...,2],-nm[...,1]],-1); v=np.round((v*.5+.5)*13)/13; v[~al]=.5; Image.fromarray(b(v)).save(f'{out}/{n}-n.png',optimize=True)
if __name__=='__main__':
    os.makedirs(sys.argv[2],exist_ok=True)
    for p in sorted(glob.glob(sys.argv[1]+'/*.exr')): go(p,sys.argv[2])
