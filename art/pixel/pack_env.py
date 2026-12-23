"""python pack_env.py <exr dir> <out dir>：場景層分色抖色＋法線圖"""
import sys,os,glob,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import median_filter,gaussian_filter as gf,binary_dilation
from pack import read,tone
B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
def go(p,out):
    n=os.path.basename(p)[:-4]; rgb,nm,z=read(p); H,W=z.shape; al=rgb[...,3]>.5; far=n in('sky','mid','far'); small=n in('bomb','gauntlet','bun','chi','chili','rock1','rock2','rock3')
    if n=='sky': rgb[...,3]=1; al[:]=True
    c=tone(rgb*(1.05 if not far else .9)); c=np.stack([median_filter(c[...,i],3) for i in range(3)],-1)*(.4 if not small else 0)+c*(.6 if not small else 1)
    if not far:
        zz=np.where(al,z,99); line=np.zeros_like(al)
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,(dy,dx),(0,1)); line|=al&(q<90)&(zz-q>(.3 if not small else .12))
        c=np.where(line[...,None],c*.55+np.array([.02,.01,.07]),c)
    bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W,None]; w=np.array([.6,.8,.5]); px=c[al]; r=np.random.default_rng(2); s=px[r.integers(0,len(px),min(len(px)*2,24000))]
    pal,_=kmeans2(s*w,20 if small else 48,iter=25,minit='++',seed=2); pal=pal[np.isfinite(pal).all(1)]; x=(c+bay*(0 if small else .05))*w; q=(pal/w)[((x[:,:,None]-pal)**2).sum(-1).argmin(-1)]
    if n=='sky':   # 月亮：球面陰影與坑洞
        Y,X=np.mgrid[0:H,0:W]; m=c.min(-1)>.8; ys,xs=np.where(m); mx,my,mr=(xs.min()+xs.max())/2,ys.max()-(xs.max()-xs.min())/2,(xs.max()-xs.min())/2; d=np.hypot(X-mx+mr*.35,Y-my+mr*.3)/mr+bay[...,0]*.14
        q[m]=[1,.95,.88]; 
        for t,k in ((.5,[.98,.88,.88]),(.82,[.92,.76,.88]),(1.08,[.80,.62,.86]),(1.28,[.64,.48,.80])): q[m&(d>t)]=k
        for a_,b_,r_ in ((-.35,-.3,.16),(.2,-.45,.11),(.3,.1,.2),(-.15,.3,.13),(-.55,.15,.08),(.05,-.1,.07),(.1,.6,.1),(.55,-.2,.07),(-.3,.62,.06)):
            h=np.hypot(X-mx-a_*mr,Y-my-b_*mr)/(r_*mr); q[m&(h<1)]*=.88; q[m&(h<1)&(np.hypot(X-mx-a_*mr-1.6,Y-my-b_*mr-1.6)/(r_*mr)>=.97)]=[1,.97,.93]
    ol=binary_dilation(al)&~al if not far else np.zeros_like(al); img=np.zeros((H,W,4)); img[al,:3]=q[al]; img[ol,:3]=[.05,.03,.12]; img[al|ol,3]=1
    b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8'); o=f'{out}/{n}.png'; Image.fromarray(b(img)).quantize(256,method=2,dither=0).save(o,optimize=True)
    if not far:
        cs,sn=np.cos(np.radians(9)),np.sin(np.radians(9)); v=np.stack([nm[...,0],nm[...,2]*cs+nm[...,1]*sn,-nm[...,1]*cs+nm[...,2]*sn],-1); v=np.stack([median_filter(v[...,i],3) for i in range(3)],-1); v=np.round((v*.5+.5)*13)/13; v[~al]=.5; Image.fromarray(b(v)).quantize(160,dither=0).save(f'{out}/{n}-n.png',optimize=True)
    print(n,W,H,os.path.getsize(o)//1024)
if __name__=='__main__':
    os.makedirs(sys.argv[2],exist_ok=True)
    for p in sorted(glob.glob(sys.argv[1]+'/*.exr')): go(p,sys.argv[2])
