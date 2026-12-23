"""python g11_pack.py <群組> <exr dir> <圖片資料夾> <json 資料夾>：坦克大戰分色、描邊、拼圖集（顏色＋世界法線）與 JSON"""
import sys,os,json,glob,re,numpy as np
from scipy.ndimage import binary_dilation,label
from scipy.cluster.vq import kmeans2
from PIL import Image
from pack import read,tone
B4=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
W3=np.array([.6,.8,.5]); INK=dict(p1=[.09,.025,.11],p2=[.03,.035,.16])
b=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
def load(p,gap):
    rgb,n,z=read(p); al=rgb[...,3]>.45; L,k=label(al)
    for i in range(1,k+1):
        if (L==i).sum()<4: al[L==i]=False
    c=tone(rgb); z=np.where(al,z,99); line=np.zeros_like(al)
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(z,(dy,dx),(0,1)); line|=al&(q<90)&(z-q>gap)
    return np.where(line[...,None],c*.45+np.array([.03,.015,.08]),c),n,al
def palette(px,n):
    r=np.random.default_rng(1); s=px[r.integers(0,len(px),min(26000,len(px)*2))]; p,_=kmeans2(s*W3,n,iter=30,minit='++',seed=3); return p[np.isfinite(p).all(1)]
def snap(c,pal,k=0):
    H,W=c.shape[:2]; bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W,None]; x=(c+bay*k)*W3; o=np.empty((H,W),int)
    for y in range(H): o[y]=((x[y][:,None]-pal)**2).sum(-1).argmin(-1)
    return (pal/W3)[o]
def main(g,src,out,js):
    os.makedirs(out,exist_ok=True); fs=sorted(glob.glob(src+'/*.exr'))
    if g in('ground','face'):
        for f in fs:
            c,n,al=load(f,.2 if g=='ground' else .1); name=os.path.basename(f)[:-7]
            if g=='ground': g_=c.mean((0,1)); c=g_+(c-g_)*.82; y=c.mean(-1,keepdims=True); c=np.clip((y+(c-y)*.8)*.92,0,1)
            q=snap(c,palette(c[al],40),.045 if g=='ground' else 0); im=np.zeros((*al.shape,4)); im[al,:3]=q[al]; im[al,3]=1
            if g=='face': ol=binary_dilation(al)&~al; im[ol]=[.05,.025,.12,1]
            Image.fromarray(b(im)).quantize(64,method=2,dither=0).save(f'{out}/{name}.png',optimize=True)
            if g=='ground': v=np.round((n*.5+.5)*13)/13; Image.fromarray(b(v)).quantize(96,dither=0).save(f'{out}/{name}-n.png',optimize=True)
            print(name,im.shape,os.path.getsize(f'{out}/{name}.png')//1024)
        return
    D=[load(f,{'tiles':.09}.get(g,.075)) for f in fs]; names=[re.match(r'(.+)_(\d+)\.exr',os.path.basename(f)) for f in fs]
    if g=='tiles':   # 牆與草叢降彩度、壓暗，讓坦克最搶眼
        for m,(c,_,a) in zip(names,D):
            s,v=(.72,.8) if re.search('brick|crack',m[1]) else (.85,.9); y=c.mean(-1,keepdims=True); c[:]=np.clip((y+(c-y)*s)*v,0,1)
    grp=[m[1].split('-')[0] if g=='tiles' else '' for m in names]; pals={k:palette(np.concatenate([c[a] for (c,_,a),h in zip(D,grp) if h==k]),44) for k in set(grp)}; items=[]
    ink=np.array(INK.get(g,[.05,.03,.13]))
    for m,h,(c,n,a) in zip(names,grp,D):
        H,W=a.shape; q=snap(c,pals[h]); ol=binary_dilation(a)&~a
        if g=='tiles' and not m[1].endswith('bush'):
            # 牆要無縫相接：只留 40 像素寬，不描外框，改在最下緣壓一道暗線
            a[:,:W//2-20]=False; a[:,W//2+20:]=False; ol[:]=False; ys=np.where(a.any(1))[0]; q[ys.max()]=ink; q[:,W//2+19]=q[:,W//2+19]*.72
        im=np.zeros((H,W,4)); im[a,:3]=q[a]; im[ol,:3]=ink; im[a|ol,3]=1; nm=np.full((H,W,3),.5); nm[a]=(np.round((n*.5+.5)*15)/15)[a]
        ys,xs=np.where(a|ol); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; items.append((m[1],int(m[2]),im[y0:y1,x0:x1],nm[y0:y1,x0:x1],x0-W//2,H//2-y0))
    SW=512 if len(items)<100 else 1024; pos={}; x=y=rh=0
    for i in sorted(range(len(items)),key=lambda i:-items[i][2].shape[0]):
        h,w=items[i][2].shape[:2]
        if x+w+1>SW: x=0; y+=rh+1; rh=0
        pos[i]=(x,y); x+=w+1; rh=max(rh,h)
    SH=y+rh; A=np.zeros((SH,SW,4)); N=np.full((SH,SW,3),.5); J={}
    for i,(nme,k,im,nm,ox,oy) in enumerate(items):
        x,y=pos[i]; h,w=im.shape[:2]; A[y:y+h,x:x+w]=im; N[y:y+h,x:x+w]=nm; J.setdefault(nme,[]).append([int(v) for v in (x,y,w,h,ox,oy)])
    Image.fromarray(b(A)).quantize(256,method=2,dither=0).save(f'{out}/{g}.png',optimize=True); Image.fromarray(b(N)).quantize(256,dither=0).save(f'{out}/{g}-n.png',optimize=True)
    json.dump({'w':SW,'h':SH,'anims':J},open(f'{js}/{g}.json','w'),separators=(',',':')); print(g,SW,SH,len(items),[os.path.getsize(f'{out}/{g}{e}')//1024 for e in ('.png','-n.png')])
if __name__=='__main__': main(*sys.argv[1:5])
