"""python g16_sky.py <輸出資料夾>：投籃對決的遠景，直接逐像素畫：sky（夜空、月亮、遠樓）、mid（近樓、招牌燈）、fence（鐵網）、net（籃網各種拉伸）。"""
import sys,os,json,numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as gf,zoom
B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
hx=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)])/255
def bay(H,W): return np.tile(B,(H//4+1,W//4+1))[:H,:W]
def fbm(r,H,W,sx,sy,n=5):
    o=np.zeros((H,W)); a=1; t=0
    for i in range(n): h,w=max(2,int(H/sy*2**i)+2),max(2,int(W/sx*2**i)+2); g=zoom(r.random((h,w)),(H/h*1.01+.01,W/w*1.01+.01),order=3)[:H,:W]; o+=a*g; t+=a; a*=.5
    return o/t
def ramp(v,cs,d):   # 抖色階梯
    k=np.clip(v*(len(cs)-1)+d,0,len(cs)-1); return np.array([hx(c) for c in cs])[np.round(k).astype(int)]
def save(im,p): Image.fromarray((np.clip(im,0,1)*255+.5).astype('uint8')).quantize(256,method=2,dither=0).save(p,optimize=True)
def tower(im,r,x,w,top,H,cs,win,dens,neon=None,a=None):
    """一棟樓：正面、亮側、屋頂線與窗；cs=[亮側,正面,暗側,窗框]"""
    side=max(3,w//5); W=im.shape[1]
    def rect(x0,y0,x1,y1,c):
        x0,x1=max(0,x0),min(W,x1); y0=max(0,y0)
        if x1>x0 and y1>y0: im[y0:y1,x0:x1,:3]=c; im[y0:y1,x0:x1,3:]=1
    fog=lambda c,y:c*(1-min(.75,max(0,(y-top)/(H-top))**1.3*.75))+hx('#6a3f8c')*min(.75,max(0,(y-top)/(H-top))**1.3*.75)
    for y in range(max(0,top),H,4): rect(x,y,x+w,min(H,y+4),fog(cs[1],y)); rect(x,y,x+side,min(H,y+4),fog(cs[0],y)); rect(x+w-2,y,x+w,min(H,y+4),fog(cs[2],y))
    rect(x-1,top,x+w+1,top+2,cs[0]*1.25); rect(x-1,top+2,x+w+1,top+3,cs[2])
    gx,gy=r.choice([5,6,7]),r.choice([6,7,8]); ww=r.choice([2,3]); col=hx(win[r.integers(len(win))])
    for yy in range(top+8,H-6,gy):
        for xx in range(x+side+3,x+w-4,gx):
            q=r.random(); lit=q<dens*(1-.5*(yy-top)/(H-top)); rect(xx,yy,xx+ww,yy+3,col*(.72+.28*r.random()) if lit else fog(cs[2],yy))
    k=r.integers(5)   # 屋頂：天線、水塔、機房
    if k==0: rect(x+w//2,top-22,x+w//2+1,top,cs[2]); rect(x+w//2-3,top-14,x+w//2+4,top-13,cs[2]); rect(x+w//2,top-24,x+w//2+1,top-22,hx('#ff5a6a'))
    if k==1: rect(x+w//3,top-14,x+w//3+12,top-4,cs[1]); rect(x+w//3,top-14,x+w//3+3,top-4,cs[0]); rect(x+w//3+2,top-17,x+w//3+10,top-14,cs[2]); rect(x+w//3+1,top-4,x+w//3+2,top,cs[2]); rect(x+w//3+10,top-4,x+w//3+11,top,cs[2])
    if k in(2,3): rect(x+w//2,top-8,x+w-4,top,cs[1]); rect(x+w//2,top-9,x+w-4,top-8,cs[0])
    if neon is not None:
        c=hx(neon); nx=x+w-9; ny=top+12; n=r.integers(4,6); rect(nx-2,ny-3,nx+9,ny+n*10+1,hx('#1a1236')); rect(nx-2,ny-3,nx+9,ny-2,c); rect(nx-2,ny+n*10,nx+9,ny+n*10+1,c); rect(nx-2,ny-3,nx-1,ny+n*10+1,c); rect(nx+8,ny-3,nx+9,ny+n*10+1,c)
        for i in range(n):   # 虛構字形
            for a_,b_ in [(0,0),(0,3),(0,6)]: 
                if r.random()<.8: rect(nx+1,ny+i*10+a_+b_,nx+6,ny+i*10+a_+b_+1,c*.6+.4)
            for xx in(1,3,5):
                if r.random()<.6: rect(nx+xx,ny+i*10+r.integers(0,3),nx+xx+1,ny+i*10+7,c*.6+.4)
def sky(out):
    H,W=560,1100; r=np.random.default_rng(16); Y,X=np.mgrid[0:H,0:W]; d=bay(H,W); hz=430
    v=Y/hz+.10*(fbm(r,H,W,420,120)-.5); im=np.ones((H,W,4)); im[...,:3]=ramp(np.clip(v,0,1),['#0c0e34','#12123f','#1c174e','#2b1e60','#3f2874','#5b3488','#7d4296','#a4559c','#cf6f9c','#f0918e'],d*.95)
    st=r.random((H,W))<.0016*(1-np.clip(Y/300,0,1)); im[st,:3]=hx('#c8c4ff'); 
    for x,y in zip(r.integers(0,W,26),r.integers(0,230,26)): im[y,max(0,x-1):x+2,:3]=hx('#8f88e0'); im[max(0,y-1):y+2,x,:3]=hx('#8f88e0'); im[y,x,:3]=1
    mx,my,mr=752,196,46; q=np.hypot(X-mx,Y-my)/mr; g=np.clip(1-(q-1)/2.6,0,1)**2; im[...,:3]+=(np.round((g*.34+d*.05)*8)/8).clip(0)[...,None]*hx('#d880c8')*(q>1)[...,None]
    t=np.hypot(X-mx+mr*.35,Y-my+mr*.32)/mr+d*.12; M=q<1; mo=ramp(np.clip((t-.45)/.95,0,1),['#fff6e4','#ffe8d8','#f6cfd8','#d8a4cc','#a878b8'],d*0); im[M,:3]=mo[M]
    for a,b,c in((-.3,-.2,.17),(.2,-.42,.1),(.3,.12,.2),(-.12,.34,.12),(-.55,.2,.08),(.02,-.05,.07),(.12,.62,.09)):
        h=np.hypot(X-mx-a*mr,Y-my-b*mr)/(c*mr); im[M&(h<1),:3]*=.89; im[M&(h<1)&(np.hypot(X-mx-a*mr-1.5,Y-my-b*mr-1.5)/(c*mr)>.98),:3]=hx('#fff8ee')
    c=fbm(r,H,W,260,46,6)-.5+.16*np.exp(-((Y-250)/95.)**2)-.12+.10*np.exp(-((Y-360)/60.)**2); up=np.roll(c,5,0)   # 雲
    k=np.clip(c*7,0,1); al=k>.12; sh=np.clip((c-up)*16+.45,0,1); lo=np.clip((Y-120)/280,0,1)
    cl=ramp(sh,['#2a1c5a','#46287a','#6c3a92','#a0549e','#e58aa8'],d*.9)*(.62+.5*lo)[...,None]; im[al,:3]=(cl*.86+im[...,:3]*.14)[al]
    cs=[hx('#7a4a9c'),hx('#5c3a8a'),hx('#4a3080')]; x=-10
    while x<W: w=int(r.integers(18,44)); tower(im,r,x,w,int(hz-40-r.integers(0,95)-34*abs(x/W-.5)),H,cs,['#ffb08a','#e88ab0'],.13); x+=w-int(r.integers(0,8))
    save(im[...,:3],out+'/sky.png')
def mid(out):
    H,W=420,1240; r=np.random.default_rng(7); im=np.zeros((H,W,4)); neon=['#ff5a9a','#4ae0ff','#ffc84a','#a070ff']
    for cs,lo,hi,dn,n,wmin in (([hx('#4e3a90'),hx('#3c2f7c'),hx('#2f266a')],70,190,.26,3,34),([hx('#3a3280'),hx('#28245e'),hx('#1d1a4a')],170,275,.30,2,48)):
        x=-20; i=0
        while x<W: w=int(r.integers(wmin,wmin*2)); e=1-abs(x/W-.5)*2; tower(im,r,x,w,int(r.integers(lo,hi)+36*e),H,cs,['#ffd48a','#ffb06a','#8fe0ff','#ffe6b0'],dn,neon[(i//n)%4] if i%n==1 else None); x+=w+int(r.integers(-6,14)); i+=1
    al=im[...,3]>0; o=np.zeros((H,W,4)); o[al]=im[al]; b=(np.clip(o,0,1)*255+.5).astype('uint8'); Image.fromarray(b).quantize(256,method=2,dither=0).save(out+'/mid.png',optimize=True)
def fence(out):
    H,W=150,1040; im=np.zeros((H,W,4)); Y,X=np.mgrid[0:H,0:W]; top=8
    def put(m,c): im[m,:3]=hx(c); im[m,3]=1
    put((Y>top)&(((X+Y)%10==0)|((X-Y)%10==0)),'#4b4590'); put((Y>top)&((X+Y)%10==0)&((X-Y)%10==0),'#7a74c4')
    for y in(top,78,H-6): put((Y>=y)&(Y<y+4),'#2a2660'); put((Y>=y+1)&(Y<y+2),'#8a84d8'); put((Y==y+2),'#5a54a8')
    for x in range(20,W,125): put((abs(X-x)<=3)&(Y>top-6),'#1a1746'); put((abs(X-x)<=2)&(Y>top-5),'#5a54a8'); put((X==x-1)&(Y>top-5),'#a49ef0'); put((abs(X-x)<=3)&(abs(Y-top+6)<2),'#b0a8f4')
    Image.fromarray((im*255+.5).astype('uint8')).quantize(64,method=2,dither=0).save(out+'/fence.png',optimize=True)
def net(out):
    """9 格：0 靜止，1～5 越拉越長、越收越窄，6～8 往上翻捲。每格 56x64，頂邊置中"""
    A=Image.new('RGBA',(56*9,64)); from PIL import ImageDraw
    for f in range(9):
        k=f/5 if f<6 else -(f-5)/3; L=26*(1+k*.55) if k>=0 else 26*(1+k*.72); nk=.5+(.12*-k if k>0 else -.28*k); im=Image.new('RGBA',(56,64)); d=ImageDraw.Draw(im)
        def P(i,v,b): u=i/2.5-1; w=1-(1-nk)*min(1,v*1.25)+max(0,v-.8)*.5; return (28+u*19*w,1+v*L+(1-u*u)**.5*(-3 if b else 3)*w)
        for b in(1,0):
            for c,o in((('#2a2050',1) if not b else ('#2a2050',0)),(('#fff6ee',0) if not b else ('#8f84c0',0))):
                for r_ in range(3):
                    for i in range(6):
                        for j in(i-1,i+1):
                            if 0<=j<=5: a=P(i,r_/3,b); e=P((i+j)/2,(r_+1)/3,b); d.line([(round(a[0]),round(a[1])+o),(round(e[0]),round(e[1])+o)],fill=c)
        A.paste(im,(56*f,0))
    A.save(out+'/net.png',optimize=True)
if __name__=='__main__':
    o=sys.argv[1]; os.makedirs(o,exist_ok=True); [f(o) for f in(sky,mid,fence,net)]
