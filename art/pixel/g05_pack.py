"""python g05_pack.py snake <exr dir> <out prefix> <0|1>　　python g05_pack.py image <exr dir> <out dir>：分色、描邊與法線圖（斜俯視鏡頭）"""
import sys,os,json,glob,re,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import binary_dilation,label,median_filter
from pack import read,tone
SN=29/36; CS=(1-SN**2)**.5; B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47; WT=np.array([.6,.8,.5])
b8=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
def load(p,line_at,cut=.45):
    rgb,n,z=read(p); al=rgb[...,3]>cut; L,k=label(al)
    for i in range(1,k+1):
        if (L==i).sum()<4: al[L==i]=False
    c=tone(rgb); zz=np.where(al,z,99); ln=np.zeros_like(al)
    for d in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(zz,d,(0,1)); ln|=al&(q<90)&(zz-q>line_at)
    c=np.where(ln[...,None],c*.45+np.array([.03,.015,.08]),c); nx,ny,nz=n[...,0],n[...,1],n[...,2]; v=np.stack([nx,nz*CS+ny*SN,-ny*CS+nz*SN],-1); return c,np.round((v*.5+.5)*14)/14,al
def palette(px,n): r=np.random.default_rng(1); s=px[r.integers(0,len(px),26000)]; p,_=kmeans2(s*WT,n,iter=30,minit='++',seed=3); return p[np.isfinite(p).all(1)]
def paint(c,pal,d=0): h,w=c.shape[:2]; bay=np.tile(B4,(h//4+1,w//4+1))[:h,:w,None]; x=(c+bay*d)*WT; return np.concatenate([(pal/WT)[((row[:,None]-pal)**2).sum(-1).argmin(-1)][None] for row in x])
def compose(q,v,al,ink,outline=True):
    ol=binary_dilation(al)&~al if outline else al&False; I=np.zeros((*al.shape,4)); I[al,:3]=q[al]; I[ol,:3]=ink; I[al|ol,3]=1; M=np.full((*al.shape,3),.5); M[al]=v[al]; return I,M,al|ol
def snake(src,out,who):
    fs=sorted(glob.glob(src+'/*.exr')); D=[load(f,.12) for f in fs]; pal=palette(np.concatenate([c[a] for c,_,a in D]),44); ink=[(.13,.02,.10),(.04,.05,.20)][who]; items=[]
    for f,(c,v,al) in zip(fs,D):
        I,M,a=compose(paint(c,pal),v,al,ink); ys,xs=np.where(a); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; h,w=al.shape; m=re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)); items.append((m[1],I[y0:y1,x0:x1],M[y0:y1,x0:x1],int(x0-w//2),int(h//2-y0)))
    SW=512; x=y=rh=0; pos={}
    for i in sorted(range(len(items)),key=lambda i:-items[i][1].shape[0]):
        h,w=items[i][1].shape[:2]
        if x+w+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=w+1; rh=max(rh,h)
    A=np.zeros((y+rh,SW,4)); Nn=np.full((y+rh,SW,3),.5); J={}
    for i,(n,I,M,ox,oy) in enumerate(items): x,y=pos[i]; h,w=I.shape[:2]; A[y:y+h,x:x+w]=I; Nn[y:y+h,x:x+w]=M; J.setdefault(n,[]).append([x,y,w,h,ox,oy])
    Image.fromarray(b8(A)).quantize(256,method=2,dither=0).save(out+'.png',optimize=True); Image.fromarray(b8(Nn)).quantize(256,dither=0).save(out+'-n.png',optimize=True); json.dump(dict(w=SW,h=A.shape[0],anims=J),open(out+'.json','w'),separators=(',',':')); print(out,A.shape,len(items))
def images(src,out):
    os.makedirs(out,exist_ok=True)
    for p in sorted(glob.glob(src+'/*.exr')):
        n=os.path.basename(p)[:-4]; big=n.startswith('field'); c,v,al=load(p,.3 if big else .12)
        if big: c=np.stack([median_filter(c[...,i],3) for i in range(3)],-1)*.35+c*.65; v=np.stack([median_filter(v[...,i],3) for i in range(3)],-1)
        I,M,_=compose(paint(c,palette(c[al],56 if big else 22),.05 if big else 0),v,al,(.05,.03,.12),not big); Image.fromarray(b8(I)).quantize(256,method=2,dither=0).save(f'{out}/{n}.png',optimize=True)
        if not n.startswith('face') and n!='crown': Image.fromarray(b8(M)).quantize(160,dither=0).save(f'{out}/{n}-n.png',optimize=True)
        print(n,al.shape[::-1],os.path.getsize(f'{out}/{n}.png')//1024)
if __name__=='__main__': snake(sys.argv[2],sys.argv[3],int(sys.argv[4])) if sys.argv[1]=='snake' else images(sys.argv[2],sys.argv[3])
