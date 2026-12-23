"""python g08_pack.py <exr dir> <out dir> <items.json>：接水果場景分色、水果圖集，以及影子、果汁等逐像素小圖"""
import sys,os,glob,json,shutil,tempfile,numpy as np; from PIL import Image; from scipy.cluster.vq import kmeans2; from scipy.ndimage import binary_dilation
from pack_env import go,B4; from pack import sprite
SMALL='bback bfront1 bfront2 ice melon0 melon1 melon2 melon3 chute'.split(); b8=lambda q:(np.clip(q,0,1)*255+.5).astype('uint8')
hexa=lambda h:[int(h[i:i+2],16)/255 for i in (1,3,5)]
def layers(src,out):
    for f in sorted(glob.glob(src+'/*.exr')):
        n=os.path.basename(f)[:-4]; a='bomb' if n in SMALL else 'mid' if n in('sky','mid') else n; d=tempfile.mkdtemp(); shutil.copy(f,f'{d}/{a}.exr'); go(f'{d}/{a}.exr',d)
        for e in ('','-n'):
            if os.path.exists(f'{d}/{a}{e}.png'): shutil.move(f'{d}/{a}{e}.png',f'{out}/{n}{e}.png')
        shutil.rmtree(d)
def items(src,out,js):
    J={}; tiles=[]; w=np.array([.6,.8,.5]); groups={}
    for f in sorted(glob.glob(src+'/item/*.exr')): n,k=os.path.basename(f)[:-4].rsplit('_',1); groups.setdefault(n,[]).append(sprite(f))
    for n,D in groups.items():
        px=np.concatenate([c[a] for c,_,a in D]); pal,_=kmeans2(px*w,14,iter=30,minit='++',seed=3); pal=pal[np.isfinite(pal).all(1)]
        for c,nm,a in D:
            q=(pal/w)[(((c*w)[:,:,None]-pal)**2).sum(-1).argmin(-1)]; ol=binary_dilation(a)&~a; im=np.zeros((*a.shape,4)); im[a,:3]=q[a]; im[ol,:3]=[.06,.03,.12]; im[a|ol,3]=1; tiles.append((n,im))
    S=48; N=16; W=S*N; H=S*-(-len(tiles)//N); A=np.zeros((H,W,4))
    for i,(n,im) in enumerate(tiles): x,y=i%N*S,i//N*S; A[y:y+S,x:x+S]=im; J.setdefault(n,[]).append([x,y,S,S,-S//2,S//2])
    Image.fromarray(b8(A)).quantize(256,method=2,dither=0).save(out+'/items.png',optimize=True); json.dump({'w':W,'h':H,'anims':J},open(js,'w'),separators=(',',':'))
def ellipse(w,h,ring=0):
    Y,X=np.mgrid[0:h,0:w]; d=np.hypot((X-w/2+.5)/(w/2),(Y-h/2+.5)/(h/2)); return d
def small(out):
    save=lambda n,im:Image.fromarray(b8(im)).save(f'{out}/{n}.png',optimize=True)
    # 影子：棋盤抖色的橢圓；圈：危險（紅）、黃金（金）、兩位玩家
    d=ellipse(48,10); X,Y=np.meshgrid(np.arange(48),np.arange(10)); im=np.zeros((10,48,4)); im[...,:3]=[.05,.05,.14]; im[...,3]=(d<.72)|((d<1)&((X+Y)%2==0)); save('shadow',im)
    for n,c,k in (('ringred','#ff3a30','#ffc0a0'),('ringgold','#ffc02a','#fff6c0'),('mark1','#ff3a4a','#ffb0a0'),('mark2','#3a9cff','#b8f0ff')):
        W,H=(60,14); d=ellipse(W,H); di=ellipse(W-8,H-4); in_=np.full((H,W),9.); in_[2:-2,4:-4]=di; im=np.zeros((H,W,4)); r=(d<=1)&(in_>1); im[r,:3]=hexa(c); im[r&(np.arange(H)[:,None]<H//2-2),:3]=hexa(k); im[...,3]=r; save(n,im)
    # 果汁：直條明暗＋氣泡，表面一條亮邊；高度由遊戲裁切
    for i,ramp in enumerate((['#6a1040','#b01c48','#e8324e','#ff6a5a','#ffb08a'],['#1c2a7a','#2450b8','#3a86ee','#62b8ff','#b4ecff'])):
        W,H=42,58; im=np.zeros((H,W,4)); u=np.linspace(-1,1,W); v=1-(u+.35)**2*.9; bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W]; q=np.clip(np.round(v*3+.4+bay*.9),0,3).astype(int); im[...,:3]=np.array([hexa(h) for h in ramp])[q]; im[...,3]=1; im[-1,:3,3]=im[-1,-3:,3]=0; im[-2,[0,-1],3]=0
        r=np.random.default_rng(i)
        for _ in range(13): x,y=r.integers(4,W-5),r.integers(3,H-4); im[y,x:x+2,:3]=hexa(ramp[4]); im[y+1,x,:3]=hexa(ramp[4])
        save(f'juice{i+1}',im); t=np.zeros((4,W,4)); t[...,:3]=hexa(ramp[4]); t[2:,:,:3]=hexa(ramp[3]); t[1:3,:,3]=1; t[0,4:-4,3]=1; t[3,4:-4,3]=1; save(f'top{i+1}',t)
    im=np.zeros((62,48,4)); im[...,:3]=1
    for y in range(5,54): im[y,6:9,3]=1; im[y,11,3]=y%2 if y<40 else 0
    im[4:16,38:40,3]=1; save('glare',im)
    # 點單木牌與進度燈
    W,H=78,54; im=np.zeros((H+22,W,4)); bay=np.tile(B4,(H//4+1,W//4+1))[:H,:W]; r=np.random.default_rng(7); g=np.cumsum(r.normal(0,.5,H)); g=(g-g.min())/(np.ptp(g)+.01)
    ramp=np.array([hexa(h) for h in ('#4a2a44','#6a3e4e','#8a5658','#a87068')]); q=np.clip(np.round(1.3+g[:,None]*1.1+bay*1.1+np.sin(np.arange(W)*.16+np.arange(H)[:,None]*.05)*.3),0,3).astype(int); b=im[22:]; b[...,:3]=ramp[q]; b[...,3]=1
    b[[0,-1]]=b[:,[0,-1]]=[*hexa('#120a24'),1]; b[1,1:-1,:3]=hexa('#e0a884'); b[-2,1:-1,:3]=hexa('#3a1e3a'); b[1:-1,1,:3]=hexa('#c08a74'); b[1:-1,-2,:3]=hexa('#3a1e3a')
    for x,y in ((0,0),(0,-1),(-1,0),(-1,-1)): b[y,x,3]=0
    b[5:35,24:54,:3]=hexa('#2a1a44'); b[6:34,25:53,:3]=hexa('#3c2a62'); b[6,25:53,:3]=hexa('#241438')
    for x in (12,W-13):
        for y in range(23): im[y,x-1:x+2,:3]=hexa('#120a24'); im[y,x-1:x+2,3]=1; im[y,x,:3]=hexa('#d0a884' if y%4<2 else '#a87a68')
        im[24:27,x-1:x+2,:3]=hexa('#ffc44a')
    save('sign',im)
    for n,c,k in (('pip0','#2a1a44','#4a3866'),('pip1','#ff4a4a','#ffd0b0'),('pip2','#3a9cff','#d0f4ff')):
        p=np.zeros((8,8,4)); d=ellipse(8,8); p[d<=1.05]=[*hexa('#120a24'),1]; p[d<.8]=[*hexa(c),1]; p[2:4,2:4]=[*hexa(k),1]; save(n,p)
    # 護盾泡泡：雙層抖色圓框
    S=104; Y,X=np.mgrid[0:S,0:S]; d=np.hypot(X-S/2+.5,Y-S/2+.5); im=np.zeros((S,S,4)); a=(d<50)&(d>47.4); b=(d<=47.4)&(d>42)&((X+Y)%2==0); c=(d<=42)&(d>34)&(X%4==0)&(Y%4==0); im[a,:3]=hexa('#fff0b0'); im[b,:3]=hexa('#ffc84a'); im[c,:3]=hexa('#ffb02a'); im[...,3]=a|b|c
    g=(np.abs(d-39)<1.6)&(X<S/2-8)&(Y<S/2-12); im[g]=[1,1,1,1]; save('bubble',im)
if __name__=='__main__':
    src,out,js=sys.argv[1:4]; os.makedirs(out,exist_ok=True); layers(src,out); items(src,out,js); small(out)
