"""python g12_pack.py env <exr dir> <out dir>：場景與道具分色；python g12_pack.py face <圖集前綴> <玩家 0|1> <out.png>：頭像"""
import sys,os,glob,json,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import median_filter,binary_dilation
from pack import read,tone; from pack_env import B4
SMALL=('icontriple','iconmega','iconice','icondrill','iconheal','ball','mega','ice','drill','meteor','heal','crate','chute','block','deb','wood')
def go(p,out):
    n=os.path.basename(p)[:-4]; b=n.rstrip('0123456789'); rgb,nm,z=read(p); H,W=z.shape; far=b in('sky','mid'); small=b in SMALL; tile=b=='soil'; al=rgb[...,3]>.5
    if b in('sky','soil'): al[:]=True; rgb[...,3]=1
    c=tone(rgb*(.88 if far else 1.05)); med=.4 if not small else 0; c=np.stack([median_filter(c[...,i],3) for i in range(3)],-1)*med+c*(1-med)
    if not far:
        zz=np.where(al,z,99); line=np.zeros_like(al)
        for d in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,d,(0,1)); line|=al&(q<90)&(zz-q>(.12 if small else .22))
        c=np.where(line[...,None],c*.55+np.array([.02,.01,.07]),c)
    bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W,None]; w=np.array([.6,.8,.5]); px=c[al]; r=np.random.default_rng(2); s=px[r.integers(0,len(px),24000)]
    pal,_=kmeans2(s*w,20 if small else 40,iter=25,minit='++',seed=2); pal=pal[np.isfinite(pal).all(1)]; x=(c+bay*(0 if small else .05))*w; q=(pal/w)[((x[:,:,None]-pal)**2).sum(-1).argmin(-1)]
    ol=binary_dilation(al)&~al if not far and b!='top' and not b.startswith('icon') else np.zeros_like(al); img=np.zeros((H,W,4)); img[al,:3]=q[al]; img[ol,:3]=[.05,.03,.12]; img[al|ol,3]=1
    o=f'{out}/{n}.png'; t=lambda v:(np.clip(v,0,1)*255+.5).astype('uint8'); Image.fromarray(t(img)).quantize(256,method=2,dither=0).save(o,optimize=True)
    if not far:
        cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); v=np.stack([nm[...,0],nm[...,2]*cs+nm[...,1]*sn,-nm[...,1]*cs+nm[...,2]*sn],-1); v=np.stack([median_filter(v[...,i],3) for i in range(3)],-1); v=np.round((v*.5+.5)*13)/13; v[~al]=.5; Image.fromarray(t(v)).quantize(96,dither=0).save(f'{out}/{n}-n.png',optimize=True)
    print(n,W,H,os.path.getsize(o)//1024)
if __name__=='__main__':
    if sys.argv[1]=='env':
        os.makedirs(sys.argv[3],exist_ok=True)
        for p in sorted(glob.glob(sys.argv[2]+'/*.exr')): go(p,sys.argv[3])
    else:
        J=json.load(open(sys.argv[2]+'.json')); who=int(sys.argv[3]); A=Image.open(sys.argv[2]+'.png').convert('RGBA'); x,y,w,h,ox,oy=J['anims']['idle'][0]; cx,top=x-ox,y+oy; dx,dy=((-15,-79),(-10,-76))[who]; q=34
        f=A.crop((x,y,x+w,y+h)); C=Image.new('RGBA',(256,208)); C.paste(f,(128+ox,148-oy)); f=C.crop((128+dx-q//2,148+dy,128+dx+q//2,148+dy+q)); (f if who==0 else f.transpose(0)).save(sys.argv[4])
