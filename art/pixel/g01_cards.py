"""python g01_cards.py <名稱> <out.exr>：翻牌（game01）的卡牌、符文、石板與占星書庫。cards、runes 是整張格子圖，由 g01_pack.py 切格"""
import sys; from env import *
import env
# 盤面：每格 1.15 x 1.3 公尺
BOARDS=dict(board4x4=(4,4),board6x4=(6,4),board6x6=(6,6),board8x8=(8,8)); CW,CH=1.15,1.3
RIMS=['#d8323c','#3fae4a','#2f86e0','#e0962a','#8a48d8']   # 攻擊、治療、冰凍、護盾、秘法
ANG=[0,30,52,70,83]; CELL=(52,60); ICON=40
SIZE=dict(cards=(520,360,0,0),runes=(320,80,0,0),hall=(1160,640,0,8),floor=(1160,120,0,-.75))
for k,(c,r) in BOARDS.items(): SIZE[k]=(int(c*46+72)//2*2,int(r*52+84)//2*2,0,-.05)
gold=lambda:mat('gold','#ffc850',metal=.6,rough=.32)
def ex(pts,m,d=.12,bev=.03,M=None,y=0):
    """XZ 平面上的多邊形擠出成浮雕"""
    return obj('ex',[(x,y,z) for x,z in pts],[tuple(range(len(pts)))],m,smooth=False,solid=d,bevel=bev,M=M)
def arc(r,a,b,n=18,cx=0,cz=0,sx=1): return [(cx+math.cos(D(a+(b-a)*i/(n-1)))*r*sx,cz+math.sin(D(a+(b-a)*i/(n-1)))*r) for i in range(n)]
def rrect(w,h,r): return arc(r,0,90,6,w/2-r,h/2-r)+arc(r,90,180,6,-w/2+r,h/2-r)+arc(r,180,270,6,-w/2+r,-h/2+r)+arc(r,270,360,6,w/2-r,-h/2+r)
def ngon(n,r,r2=None,rot=90): return [(math.cos(D(rot+180*i/n))*(r2 if r2 and i%2 else r),math.sin(D(rot+180*i/n))*(r2 if r2 and i%2 else r)) for i in range(0,2*n,1 if r2 else 2)]
# ---- 卡牌 ----
def card(M,skin):
    back=skin==0; W,H=1.0,1.18; dark=skin>5; rim=gold() if back else mat(f'rim{(skin-1)%5}',RIMS[(skin-1)%5],metal=.35,rough=.35)
    ex(rrect(W,H,.12),mat('core','#d8a850',metal=.6,rough=.4) if back else mat('paper2','#b89a78',rough=.7),.08,.02,M)
    face=mat('indigo','#332a8a',rough=.45,coat=.4) if back else mat('obs','#2c2150',rough=.4,coat=.3) if dark else mat('parch','#f6e4c4',rough=.7)
    ex(rrect(W-.05,H-.05,.1),rim,.05,.015,M,y=-.04); ex(rrect(W-.2,H-.2,.06),face,.03,.008,M,y=-.066)
    if back:
        ex(ngon(8,.33,.13),gold(),.04,.012,M,y=-.09); ex(ngon(4,.19),emi('gem','#45d8ff',1.7),.05,.0,M,y=-.12)
        for sx in(-1,1):
            for sz in(-1,1): ex([(sx*.33+a,sz*.42+b) for a,b in ngon(4,.055)],gold(),.03,.0,M,y=-.09)
    else:
        for sx in(-1,1):
            for sz in(-1,1): ex([(sx*.38+a,sz*.47+b) for a,b in ngon(4,.075)],gold(),.05,.0,M,y=-.09)
        ex(arc(.34,0,360,33)[:-1],mat('halo2','#453a78') if dark else mat('halo','#fff6e0'),.01,.0,M,y=-.084)
def cards():
    for s in range(11):
        for i,a in enumerate(ANG):
            x=(s%2*5+i-4.5)*CELL[0]/PPM; z=(2.5-s//2)*CELL[1]/PPM; card(Matrix.Translation((x,0,z))@Matrix.Rotation(D(a),4,'Z'),s)
# ---- 符文圖示，順序同 runes.js ----
def runes():
    st=mat('steel','#dfe8ff',metal=.55,rough=.25); rd=mat('red','#f0303c',rough=.3,coat=.6); go=gold(); wood=mat('wood','#8a4a2c'); gr=mat('leaf','#3fc04a',rough=.35,coat=.4); bl=mat('blue','#3f9cff',rough=.15,coat=1,emit='#2a7cff',es=.4); vi=mat('vio','#9a58f0',rough=.3,coat=.5); wh=mat('wh','#fff4e0',rough=.4); dk=mat('dk','#2a1a40'); or_=mat('or','#ff7a22',emit='#ff5a10',es=.5); ye=mat('ye','#ffd23a',rough=.3,emit='#ffa010',es=.35)
    def sword(M):
        T=M@Matrix.Rotation(D(40),4,'Y'); ex([(-.085,-.12),(-.085,.3),(0,.43),(.085,.3),(.085,-.12)],st,.1,.04,T); ex([(-.2,-.19),(-.2,-.11),(.2,-.11),(.2,-.19)],go,.14,.02,T); ex([(-.045,-.36),(-.045,-.18),(.045,-.18),(.045,-.36)],wood,.1,.02,T); ball(T@V((0,0,-.39)),.07,rd)
    def flame(M): ex([(0,-.36),(-.2,-.31),(-.3,-.12),(-.24,.08),(-.14,.0),(-.13,.2),(.04,.42),(.07,.18),(.17,.06),(.22,.16),(.3,-.08),(.22,-.3)],mat('fr','#f0342a',emit='#e02a10',es=.4),.12,.05,M); ex([(0,-.3),(-.14,-.24),(-.17,-.08),(-.07,-.04),(.02,.16),(.08,-.02),(.16,-.12),(.13,-.25)],ye,.1,.03,M,y=-.09)
    def bolt(M): ex([(.08,.42),(-.24,-.02),(-.05,-.02),(-.12,-.42),(.25,.1),(.05,.1),(.2,.42)],ye,.14,.03,M)
    def sun(M): ex(ngon(8,.42,.26),or_,.08,.02,M); ball(M@V((0,-.04,0)),(.23,.12,.23),ye)
    def star(M): ex(ngon(5,.42,.18),ye,.14,.06,M)
    def paw(M):
        m=mat('pawm','#ff8a5a',rough=.4,coat=.3); ball(M@V((0,0,-.13)),(.23,.12,.19),m)
        for x,z,r in((-.27,.1,.09),(-.1,.25,.1),(.1,.25,.1),(.27,.1,.09)): ball(M@V((x,0,z)),(r,.1,r*1.2),m)
    def heart(M): ex([(16*math.sin(t)**3*.022,(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t))*.022+.03) for t in np.linspace(0,math.tau,33)[:-1]],rd,.16,.07,M); ball(M@V((-.15,-.13,.13)),(.06,.03,.05),wh)
    def potion(M): ball(M@V((0,0,-.12)),(.26,.2,.25),mat('pot','#ff4a8a',rough=.1,coat=1,emit='#ff2a6a',es=.35)); limb(M@V((0,0,.08)),M@V((0,0,.27)),[(0,.09),(.8,.08),(.85,.12),(1,.12)],mat('gls','#bfe8ff',rough=.1)); limb(M@V((0,0,.26)),M@V((0,0,.4)),[(0,.07),(1,.09)],wood); ball(M@V((-.1,-.17,-.04)),(.05,.03,.07),wh)
    def clover(M):
        for a in(0,90,180,270): ex([(math.cos(D(a+45))*.2+x*.55*1,math.sin(D(a+45))*.2+z*.55+.04) for x,z in arc(.32,0,360,13)[:-1]],gr,.12,.04,M)
        tube([M@V((0,-.02,0)),M@V((.03,-.02,-.22)),M@V((.12,-.02,-.4))],.035,mat('stem','#1f7a3a')); ball(M@V((0,-.08,.04)),.06,ye)
    def crystal_(M):
        for dx,rot,k in((-.17,-20,.66),(.18,22,.6),(0,0,1)): T=M@Matrix.Translation((dx,-.1 if k==1 else 0,-.34))@Matrix.Rotation(D(rot),4,'Y'); lathe([(.1*k,0),(.15*k,.45*k),(.005,.76*k)],bl,T,n=6,smooth=False)
    def moon(M): ex(arc(.38,60,300,20)+arc(.31,285,75,18,.15,0),mat('moon','#bfe0ff',rough=.3,emit='#6fb0ff',es=.35),.14,.04,M); ex([(.17+a,.1+b) for a,b in ngon(4,.12,.04)],wh,.06,0,M)
    def shield(M):
        p=[(-.31,.3),(0,.4),(.31,.3),(.29,-.04),(.17,-.26),(0,-.41),(-.17,-.26),(-.29,-.04)]; ex(p,go,.1,.03,M); ex([(x*.72,z*.72) for x,z in p],mat('shb','#3466d8',rough=.35,metal=.2),.08,.02,M,y=-.07); ex(ngon(4,.17,.06),go,.05,0,M,y=-.13)
    def crown(M):
        ex([(-.33,-.28),(-.38,.2),(-.18,.0),(0,.33),(.18,.0),(.38,.2),(.33,-.28)],go,.14,.03,M)
        for x,z,m in((-.36,.24,rd),(0,.37,rd),(.36,.24,rd),(-.18,-.16,bl),(0,-.14,rd),(.18,-.16,bl)): ball(M@V((x,-.06,z)),.065,m)
    def eye(M): ex(arc(.52,35,145,14,0,-.24)+arc(.52,215,325,14,0,.24),wh,.08,.02,M); ball(M@V((0,-.05,0)),(.2,.08,.2),vi); ball(M@V((0,-.11,0)),(.09,.06,.13),dk); ball(M@V((-.06,-.17,.07)),.035,wh); tube([M@V((x,-.05,z)) for x,z in arc(.52,30,150,10,0,-.21)],.035,go)
    def key(M):
        T=M@Matrix.Rotation(D(35),4,'Y'); tube([T@V((x,0,z)) for x,z in arc(.15,0,360,17,0,.24)],.055,go); ball(T@V((0,0,.24)),.07,vi); limb(T@V((0,0,.1)),T@V((0,0,-.42)),[(0,.055),(1,.055)],go)
        for z in(-.38,-.24): ex([(.02,z-.04),(.02,z+.04),(.19,z+.04),(.19,z-.04)],go,.09,.01,T)
    def skull(M):
        b=mat('bone','#e6d8ff',rough=.5); ball(M@V((0,0,.08)),(.31,.2,.29),b); ex([(-.17,-.36),(-.2,-.1),(.2,-.1),(.17,-.36)],b,.2,.04,M); ball(M@V((-.12,-.17,.02)),(.09,.07,.1),dk); ball(M@V((.12,-.17,.02)),(.09,.07,.1),dk); ex([(-.04,-.14),(0,-.05),(.04,-.14)],dk,.04,0,M,y=-.19)
        for x in(-.07,.07): ex([(x-.018,-.36),(x-.018,-.22),(x+.018,-.22),(x+.018,-.36)],dk,.02,0,M,y=-.11)
        for x in(-.12,.12): ball(M@V((x,-.24,.02)),.035,emi('sk','#d060ff',4))
    for i,f in enumerate([sword,flame,bolt,sun,star,paw,heart,potion,clover,crystal_,moon,shield,crown,eye,key,skull]): f(Matrix.Translation(((i%8-3.5),0,.5-i//8)))
# ---- 石板盤面 ----
def board(c,r):
    W,H=c*CW+.16,r*CH+.16; st=mat('slab','#46508a',rough=.75,bump=.7,scale=3,col2='#5d68a4',edge='#a8b2e8'); dk=mat('sock','#1b1744',rough=.85,bump=.4,scale=4,col2='#241e58'); gl=emi('gl','#4fc8ff',2.2)
    obj('b',[(-W/2-.1,.2,-H/2-.1),(W/2+.1,.2,-H/2-.1),(W/2+.1,.2,H/2+.1),(-W/2-.1,.2,H/2+.1)],[(0,1,2,3)],dk,smooth=False)
    for i in range(c):
        for j in range(r):
            x,z=(i-(c-1)/2)*CW,((r-1)/2-j)*CH; tube([V((a,.16,b)) for a,b in [(p+x,q+z) for p,q in rrect(1.05,1.2,.13)]+[(x+.525,z)]],.02,mat('ln','#4a42a0',rough=.5),res=1); ex([(x+a,z+b) for a,b in ngon(4,.14)],mat('ln2','#342c80'),.02,0,y=.16)
    def side(ax,s):
        L=(W if ax else H)+.5; n=round(L/.95); w=L/n
        for i in range(n):
            t=-L/2+w*(i+.5); block((t,0,s*(H/2+.17)) if ax else (s*(W/2+.17),0,t),((w-.03),.5,.32) if ax else (.32,.5,w-.03),st,bev=.05,jit=.02)
    for s in(-1,1): side(1,s); side(0,s)
    tube([V((a,-.12,b)) for a,b in [(-W/2,-H/2),(W/2,-H/2)]],.035,gold()); tube([V((a,-.12,b)) for a,b in [(-W/2,H/2),(W/2,H/2)]],.035,gold())
    for s in(-1,1): tube([V((s*W/2,-.12,-H/2)),V((s*W/2,-.12,H/2))],.035,gold())
    for sx in(-1,1):
        for sz in(-1,1): T=Matrix.Translation((sx*(W/2+.16),-.3,sz*(H/2+.16))); ex(ngon(4,.36),gold(),.12,.03,T); ex(ngon(4,.19),emi('r' if sx<0 else 'b','#ff5a4a' if sx<0 else '#4aa8ff',1.8),.1,0,T,y=-.1)
    T=Matrix.Translation((0,-.3,H/2+.2)); ex(ngon(8,.4,.24),gold(),.12,.03,T); ball(T@V((0,-.1,0)),.17,gl)
    for i in range(round(W/1.3)): x=(i-(round(W/1.3)-1)/2)*1.3; block((x,.1,-H/2-.52),(1.26,.9,.42),st,bev=.06,jit=.03)
# ---- 占星書庫 ----
BOOK=['#7a2f5a','#2f4a8a','#3a6a6a','#6a4a8a','#8a5a3a','#44407a','#5a3a6a']
def shelf(x0,x1,z0,z1,y=0,n=None):
    wd=mat('shelf','#4a2f58',rough=.8,bump=.4,scale=4,col2='#5a3a60',edge='#9a70a0'); dk=mat('shin','#1c1440',rough=.95); W=x1-x0
    obj('bk',[(x0,y+.35,z0),(x1,y+.35,z0),(x1,y+.35,z1),(x0,y+.35,z1)],[(0,1,2,3)],dk,smooth=False); n=n or round((z1-z0)/.95); h=(z1-z0)/n
    for x in(x0,x1): block((x,y,(z0+z1)/2),(.16,.8,z1-z0+.1),wd,bev=.03,jit=.01)
    for i in range(n+1): block(((x0+x1)/2,y,z0+i*h),(W,.8,.1),wd,bev=.02,jit=.01)
    for i in range(n):
        x=x0+.12
        while x<x1-.2:
            if R.random()<.12: 
                if R.random()<.4: ball((x+.15,y,z0+i*h+.2),.14,emi('orb','#ffb060',1.2) if R.random()<.4 else mat('globe','#3f6a9a',rough=.3))
                x+=.34; continue
            w=R.uniform(.1,.2); hh=h*R.uniform(.55,.84); m=mat('bk'+(c:=R.choice(BOOK)),c,rough=.7); o=block((x+w/2,y,z0+i*h+.05+hh/2),(w-.015,.5,hh),m,bev=.02,jit=0,sub=1)
            if R.random()<.12: o.rotation_euler[1]=.18
            if R.random()<.6: block((x+w/2,y-.02,z0+i*h+.05+hh*.75),(w-.01,.5,.05),mat('trim','#b08a50',metal=.5,rough=.5),bev=.005,jit=0,sub=1)
            x+=w
def window(x,z,w,h,W,top,base=0,y=.6):
    """寬 W 的牆面，中間開一扇尖拱窗（窗外是透明的，會看到天空）"""
    wl=mat('wall','#2e2c5c',rough=.95,bump=.8,scale=2.2,col2='#3f3c74'); tr=mat('tracery','#565090',rough=.7,bump=.4,edge='#9a90d0'); zs=h-w*1.5
    L=[(-w,z),(-w,z+zs)]+[(-w+2*w*(1-math.cos(D(a))),z+zs+2*w*math.sin(D(a))*.87) for a in np.linspace(0,60,10)][1:]
    for s in(-1,1):
        v=[];f=[]
        for i,(a,b) in enumerate(L): v+=[(x+s*a,y,b),(x-s*W/2,y,b)]
        for i in range(len(L)-1): f.append((2*i,2*i+1,2*i+3,2*i+2))
        obj('wall',v,f,wl,smooth=False,solid=.5); tube([V((x+s*a,y-.3,b)) for a,b in L],.12,tr)
        c=[(-w*.5+(a+w)*.5,z+zs*.98+(b-z-zs)*.5) for a,b in L[1:]]; tube([V((x+s*w*.5+q,y-.1,b)) for a,b in c for q in [a+w*.0]],.05,tr); tube([V((x+s*w*.5-a-w*0,y-.1,b)) for a,b in c],.05,tr)
    apex=L[-1][1]; obj('wt',[(x-W/2,y,apex),(x+W/2,y,apex),(x+W/2,y,top),(x-W/2,y,top)],[(0,1,2,3)],wl,smooth=False,solid=.5); obj('wb',[(x-W/2,y,base),(x+W/2,y,base),(x+W/2,y,z),(x-W/2,y,z)],[(0,1,2,3)],wl,smooth=False,solid=.5)
    tube([V((x,y-.1,z)),V((x,y-.1,z+zs+w*.4))],.06,tr); block((x,y-.35,z-.08),(2*w+.6,.5,.2),tr,bev=.04,jit=.02)
    for k in range(1,int(zs/1.1)+1): tube([V((x-w,y-.1,z+k*1.1)),V((x+w,y-.1,z+k*1.1))],.035,tr)
def hall():
    st=mat('pil','#343268',rough=.9,bump=.8,scale=2.4,col2='#4a4684',edge='#8a84c4'); ir=mat('iron','#5b5870',metal=.7,rough=.4)
    for i in range(-3,4):
        x=i*4.6; window(x,3.1,1.25,5.6,4.6,9.6); shelf(x-1.75,x+1.75,.1,2.75,y=.0); window(x,10.6,1.25,4.4,4.6,16.5,9.6); block((x,.2,9.75),(4.6,1.4,.34),st,bev=.06,jit=.03)
        for k in range(8): limb((x-2.0+k*.57,-.3,9.9),(x-2.0+k*.57,-.3,10.5),[(0,.09),(.5,.05),(1,.09)],st)
        tube([V((x-2.3,-.3,10.55)),V((x+2.3,-.3,10.55))],.09,st)
    for i in range(-3,3):
        x=(i+.5)*4.6; z=0
        while z<16: h=R.uniform(1.0,1.5); block((x,-.25,z+h/2),(.95,.95,h-.03),st,bev=.08,jit=.03); z+=h
        block((x,-.3,.3),(1.3,1.2,.6),st,bev=.07,jit=.03); block((x,-.3,9.5),(1.35,1.2,.4),st,bev=.07,jit=.03)
        banner_c='#a02a4a' if i<0 else '#2a5ab0'; b=mat('bn'+banner_c,banner_c,rough=.9)
        if i not in(-1,0) or True:
            def f(u,v,x=x): s=(u-.5)*2; return V((x+s*.42,-.9+.06*math.sin(s*5+v*4+x),8.6-v*2.6-(.3*(1-abs(s)) if v>.95 else 0)))
            sheet(f,b,nu=14,nv=20,solid=.03); tube([V((x-.55,-.9,8.63)),V((x+.55,-.9,8.63))],.05,gold()); ex([(x+p,7.4+q) for p,q in ngon(4,.26,.09)],emi('bs','#ffc070',.8),.03,0,y=-1.0)
        limb((x,-.75,4.1),(x,-1.15,4.35),[(0,.06),(1,.06)],ir); lathe([(.1,0),(.24,.12),(.26,.2)],ir,Matrix.Translation((x,-1.2,4.35))); ball((x,-1.2,4.72),(.12,.12,.2),emi('fl','#ffb45a',5)); light('POINT',(x,-1.7,4.9),'#ff9440',150,.3)
    for x,z in((-9.2,6.3),(9.2,6.3),(-4.6,12.2),(4.6,12.2),(0,13.2)):   # 吊掛的星象儀
        tube([V((x,-1.4,z)),V((x,-1.4,16.5))],.03,ir); ball((x,-1.4,z),.3,emi('glo','#ffd890',2.2)); light('POINT',(x,-2,z),'#ffc070',120,.4)
        for a in(20,-35,80): M=Matrix.Translation((x,-1.4,z))@Matrix.Rotation(D(a),4,'Y')@Matrix.Rotation(D(68),4,'X'); tube([M@V((math.cos(t)*.75,math.sin(t)*.75,0)) for t in np.linspace(0,math.tau,33)],.035,gold())
def books(x,y,z,n):
    for i in range(n): c=R.choice(['#a8324a','#3a64b0','#4a8a6a','#8a5ab0','#c08a3a']); w=R.uniform(.5,.7); o=block((x+R.uniform(-.06,.06),y,z+.08+i*.16),(w,.45,.14),mat('fb'+c,c,rough=.6),bev=.02,jit=0,sub=1,rot=R.uniform(-.3,.3)); block((x,y-.03,z+.08+i*.16),(w*.94,.45,.08),mat('pg','#e8d8c0'),bev=.01,jit=0,sub=1)
def candle(x,y,z,h): limb((x,y,z),(x,y,z+h),[(0,.08),(1,.07)],mat('wax','#f0dcc0',sss=.3)); ball((x,y,z+h+.12),(.05,.05,.11),emi('fl','#ffb45a',6)); light('POINT',(x,y-.4,z+h+.3),'#ff9440',26,.1)
def floor():
    st=mat('tile','#4a5290',rough=.5,bump=.4,scale=3,col2='#5c64a6',edge='#a8b0e8'); dk=mat('dkst','#2c2a5c',rough=.9,bump=.8,scale=2.4,col2='#3c3a74',edge='#7a78bc'); cp=mat('carpet','#7a2456',rough=.95,bump=.3,scale=20)
    for y,h in((-.8,1.0),(.3,1.1),(1.5,1.2)):
        x=-14.8+R.uniform(-.6,0)
        while x<14.8: w=R.uniform(1.2,1.7); block((x+w/2,y,-.14),(w-.035,h-.03,.28),st,bev=.025,jit=.008,sub=3); x+=w
    block((0,.1,.02),(30,1.2,.03),cp,bev=.01,jit=0,sub=1)
    for y in(-.46,.66): block((0,y,.03),(30,.09,.03),gold(),bev=.01,jit=0,sub=1)
    block((0,-1.33,-.2),(30,.12,.1),gold(),bev=.02,jit=0,sub=1); x=-14.8
    while x<14.8: w=R.uniform(1.2,2.0); block((x+w/2,-1.1,-.6),(w-.05,.5,.62),dk,bev=.06,jit=.04); block((x+w/2+.4,-1.0,-1.25),(w-.05,.5,.62),dk,bev=.06,jit=.05); x+=w
    for i in range(12): x=(i-5.5)*2.5; ex([(x+a,-.6+b) for a,b in ngon(4,.13)],emi('gl','#4fc8ff',2.2),.04,0,y=-1.38)
    for x in(-13.6,-10.9,10.5,13.2): books(x,1.2,0,R.randint(3,6)); candle(x+.55,1.0,0,.4); candle(x+.8,1.2,0,.25)
def render_flat(n,out,size,build):
    """正面鏡頭（不前傾）：牌面與盤面要對齊格子"""
    cam=lambda:bpy.context.scene.camera
    def b():
        W,H,cx,cz=size; o=cam(); o.location=(cx,-30,cz); o.rotation_euler=(math.pi/2,0,0); light('SUN',(-3.5,-7,7),'#fff0dc',2.6 if n in('cards','runes') else 1.0,.15,target=(0,0,0)); build()
    render(n,out,size,b,key=.9)
if __name__=='__main__':
    n,out=sys.argv[1],sys.argv[2]
    if n in BOARDS: render_flat(n,out,SIZE[n],lambda:board(*BOARDS[n]))
    elif n in('cards','runes'): render_flat(n,out,SIZE[n],dict(cards=cards,runes=runes)[n])
    else: render(n,out,SIZE[n],dict(hall=hall,floor=floor)[n],key=.7 if n=='hall' else 1.4)
