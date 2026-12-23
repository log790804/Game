"""python kart_fx.py <圖檔輸出> <json 輸出>：卡丁車（game04）的逐格特效。用雜訊場算出火球、煙塵與光柱，再套上固定色階。
中性色的特效（ring、sigil、pillar、aura、spark、puff）在遊戲裡再染色。"""
import sys,json,math,numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter,zoom
out,js=sys.argv[1:3]; RNG=np.random.default_rng(7); items=[]; META={}
hexs=lambda *c:np.array([[int(x[i:i+2],16) for i in(1,3,5)] for x in c],float)
FIRE=hexs('#3a1a3a','#7a2438','#c83a2a','#ff7a2a','#ffc03a','#fff08a','#ffffff'); PURP=hexs('#241650','#4a2290','#8a3ae0','#c46aff','#f09aff','#ffd8ff','#ffffff')
GOLD=hexs('#6a3a1a','#b0641e','#e89a2a','#ffc83a','#ffe27a','#fff6b8','#ffffff'); GREEN=hexs('#0e3a4a','#12705a','#1fb87a','#5affa8','#b0ffd0','#e8fff0','#ffffff')
NEU=hexs('#5a5a78','#8a8aa8','#b8b8d0','#dcdcec','#ffffff')
def noise(t,h,w,s,st=2):
    v=RNG.standard_normal((t+4,h,w)); v=gaussian_filter(v,(st,s,s),mode='wrap')[2:-2]; return v/v.std()
def add(n,k,rgb,a,ppm,ay):
    ys,xs=np.where(a)
    if not len(ys): ys=xs=np.array([a.shape[0]//2])
    y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; im=np.dstack([rgb,a*255]).astype('uint8')[y0:y1,x0:x1]; META[n]=ppm; items.append((n,k,im,int(x0-a.shape[1]//2),int(a.shape[0]-y1-ay)))
def ramp(v,R): return R[np.clip((v*len(R)).astype(int),0,len(R)-1)]
def grid(h,w): y,x=np.mgrid[0:h,0:w]; x=x-w/2+.5; y=h/2-.5-y; return x,y,np.hypot(x,y),np.arctan2(y,x)
def boom(n,R,F=13,S=132):
    x,y,r,a=grid(S,S); big=noise(F,S,S,9); fine=noise(F,S,S,3.2)
    for k in range(F):
        t=k/(F-1); rad=S*.46*(1-(1-t)**3)*.86+9; y2=y-t*S*.05; q=np.hypot(x,y2)/rad
        body=1-q+big[k]*.16+fine[k]*.07                          # 外形
        hole=(t-.3)*1.5+big[k]*.22+fine[k]*.16                    # 從裡面燒穿
        al=(body>.08)&(1-q*.55>hole) if t>.25 else body>.08
        heat=np.clip(body*1.25+.42-t*1.05+fine[k]*.09,0,.999)
        if k<3:                                                   # 開頭的放射光芒
            sp=np.abs(np.cos(a*6+k))**18; ray=(r<S*(.3+.09*k))&(sp>.35+r/S); al|=ray; heat=np.where(ray,.99,heat)
        add(n,k,ramp(heat,R),al,20,S//2)
boom('boom',FIRE); boom('hex',PURP); boom('dust',GOLD); boom('warp',GREEN)
S=120; x,y,r,a=grid(S,S); L=np.array([1,.55,.8,.5,.95,.6,.75,.5,.9,.55,.85,.6])
for k in range(6):                                                # 命中閃光
    t=k/5; seg=(a+math.pi)/(2*math.pi)*12; i=seg.astype(int)%12; f=np.abs(seg%1-.5)*2; edge=S*.48*L[i]*min(1,.55+t)*(1-f)**1.7+S*.10*(1-t); al=r<edge; inner=r<edge*(t*1.25-.25); al&=~inner
    add('spark',k,ramp(np.clip(1.15-r/np.maximum(edge,1)*.6,0,.999),NEU),al,26,S//2)
S=144; x,y,r,a=grid(S,S); nz=noise(8,S,S,4)
for k in range(8):                                                # 貼地震波
    t=k/7; rad=S*(.16+.32*(1-(1-t)**2)); w=13*(1-t)+2; d=np.abs(r-rad)/w+nz[k]*.18; al=(d<1)&(nz[k]>-2.2+t*2.3); add('ring',k,ramp(np.clip(1.05-d*.7-t*.2,0,.999),NEU),al,20,S//2)
S=132; x,y,r,a=grid(S,S)                                          # 施法陣
al=(np.abs(r-62)<1.8)|(np.abs(r-52)<1)|(np.abs(r-26)<1.2)
for tri in(0,1):
    for s in range(3):
        c=a-(s*2*math.pi/3+tri*math.pi/3+math.pi/6); al|=(np.abs(r*np.cos(c)-26)<1.1)&(r<52)
seg=(a+math.pi)/(2*math.pi)*24; al|=(np.abs(r-57)<3)&(np.abs(seg%1-.5)<.16+.12*(seg.astype(int)%3))
add('sigil',0,ramp(np.clip(1.1-np.abs(r-52)/90,0,.999),NEU),al,20,S//2)
H,W=190,84; x,y,r,a=grid(H,W); yy=(y+H/2)/H; nz=noise(9,H*2,W,3);
for k in range(9):                                                # 光柱
    t=k/8; hw=W*.42*min(1,.35+t*3)*(1-max(0,t-.55)*2); s=np.stack([gaussian_filter(np.roll(nz[0],k*16,0),(9,0))[:H]])[0]; s/=s.std(); d=np.abs(x)/max(hw,1); al=(d+s*.14<1)&(yy<min(1,.35+t*3))&(s>-2+max(0,t-.45)*4.4)&(yy>0); al&=~((yy>.6)&(s<(yy-.6)*4-1)); add('pillar',k,ramp(np.clip(1.15-d*.85+s*.1,0,.999),NEU),al,30,0)
S=112; x,y,r,a=grid(S,S)
B=hexs('#2a7ad8','#4ab8ff','#8af0ff','#d8fcff','#ffffff')
for k in range(6):                                                # 護盾
    p=k/6*2*math.pi; R=50+1.5*np.sin(a*3+p); hx=np.abs(np.cos(x*.22))+np.abs(np.cos((x*.5+y*.87)*.22))+np.abs(np.cos((x*.5-y*.87)*.22)); al=(np.abs(r-R)<2.6)|((np.abs(r-R+6)<1.2)&(np.sin(a*4+p)>-.2)); al|=(r<R)&(r>26)&(hx<.62+.25*np.sin(a*2-p)); hi=(np.abs(r-38)<4)&(np.abs(a-2.2)<.42); al|=hi|((np.abs(r-38)<3.5)&(np.abs(a-1.6)<.08))
    add('bubble',k,ramp(np.where(hi,.99,np.clip(.35+.5*np.cos(a-2.2)*.6+(r/R-.6)*.8,0,.999)),B),al,28,S//2)
nz=noise(6,S,S,3)
for k in range(6):
    t=k/5; R=50+t*5; al=(np.abs(r-R)<4*(1-t)+1)&(np.sin(a*9)>-.6+t*1.4)|((np.abs(r-R*(.8+.3*t))<3)&(np.sin(a*14+2)>.5+t*.45)); add('bubblepop',k,ramp(np.clip(.95-t*.3+nz[k]*.05,0,.999),B),al,28,S//2)
S=100; x,y,r,a=grid(S,S); W8=hexs('#8a86b8','#d0d0f0','#ffffff')  # 蜘蛛網狀的蠶絲
f=(a+math.pi)/(2*math.pi)*10; g=np.abs(f%1-.5); al=(r*np.abs(np.sin((f-np.round(f))*2*math.pi/10))<1.3)&(r<48)
for R in(12,23,35,46): al|=np.abs(r-R*(1-.16*np.cos((f%1-.5)*math.pi)))<1.2
add('web',0,ramp(np.clip(1-r/70,0,.999),W8),al,34,S//2)
S=132; x,y,r,a=grid(S,S)
for k in range(6):                                                # 無敵光芒
    p=k/6*2*math.pi/9; q=np.cos((a+p)*9)*.5+.5; e=S*.3+S*.17*q**2; al=(r<e)&(r>S*.2)&(q>.45); add('aura',k,ramp(np.clip(1.1-(r-S*.2)/(S*.34),0,.999),NEU),al,24,S//2)
S=26; x,y,r,a=grid(S,S)
for k,m in enumerate((1,.75,.45,.75)): q=np.abs(x)**.55+np.abs(y)**.55; al=q<(12.5*m)**.55; add('twinkle',k,ramp(np.clip(1.1-r/18,0,.999),NEU),al,30,S//2)
S=60; x,y,r,a=grid(S,S); nz=noise(8,S,S,5); fz=noise(8,S,S,2.4)
for k in range(8):                                                # 塵煙
    t=k/7; R=13+15*(1-(1-t)**2); al=(1-r/R+nz[k]*.16>.05)&(nz[k]*.3+fz[k]*.2+1-r/R*.4>t*1.25); add('puff',k,ramp(np.clip(.62+y/S*.8+nz[k]*.1-t*.12,0,.999),NEU),al,26,S//2)
SW=1536; px=py=row=0; J={}; items.sort(key=lambda i:-i[2].shape[0]); pos=[]
for it in items:
    h,w=it[2].shape[:2]
    if px+w+2>SW: px=0; py+=row+2; row=0
    pos.append((px,py)); px+=w+2; row=max(row,h)
A=np.zeros((py+row,SW,4),'uint8')
for (n,k,im,ox,oy),(px,py) in zip(items,pos): h,w=im.shape[:2]; A[py:py+h,px:px+w]=im; J.setdefault(n,{'ppm':META[n],'f':{}})['f'][k]=[px,py,w,h,ox,oy]
for v in J.values(): v['f']=[v['f'][k] for k in sorted(v['f'])]
Image.fromarray(A).quantize(128,method=2,dither=0).save(out,optimize=True); json.dump({'w':SW,'h':A.shape[0],'s':J},open(js,'w'),separators=(',',':')); print(A.shape,len(items))
