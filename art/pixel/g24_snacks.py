"""雙塔大戰的七種小吃士兵。python g24_snacks.py <out dir> [part/of] [種類,種類] [動作,動作]
每種各算紅、藍兩隊（隊伍色在頭巾、披風、圍巾等配件上）。面向 +x；腳底 z=0，棉花糖的 z=0 是繩子下端。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from render_sprites import setup
W,H,FOOT,PPM=152,136,30,54   # 比場景的 40 像素大一號，小兵的表情才看得清楚
S=math.sin; C=math.cos; TAU=math.tau
TEAM=[('#f0383c','#a01838','#ff8a70'),('#2f86ff','#1c48b8','#86ccff')]
BASE=dict(sq=1,lean=0,x=0,z=0,yaw=27,eye='o',mouth=0,step=None,arm=0,k=0,wob=0,die=0,puff=1,roll=0)
def cube(c,s,m,e=.32,n=36):   # 圓角方塊（超橢球）
    g=lambda v:math.copysign(abs(v)**e,v); vs=[];fs=[]
    for j in range(n//2+1):
        b=-math.pi/2+math.pi*j/(n//2)
        for i in range(n): a=i/n*TAU; vs.append((c[0]+s[0]/2*g(C(b))*g(C(a)),c[1]+s[1]/2*g(C(b))*g(S(a)),c[2]+s[2]/2*g(S(b))))
    for j in range(n//2):
        for i in range(n): fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    return obj('cube',vs,fs,m)
def ring(c,r,w,m,sy=1,tz=0,n=26): return tube([V((c[0]+C(a)*r,c[1]+S(a)*r*sy,c[2]+tz*S(a))) for a in [i/n*TAU for i in range(n+1)]],w,m)
def tri(pts,m,solid=.05): return obj('tri',pts,[tuple(range(len(pts)))],m,smooth=False,solid=solid,bevel=.012)
def face(p,surf,z,gap,r,blush='#ff7f9a',mz=-.13,brow='#3a1c1c'):
    """大眼睛、腮紅與嘴。surf(x,z) 回傳身體表面的 y"""
    bk=mat('eye','#1a0c20',rough=.18,coat=.6); hi=emi('hi','#ffffff',3.2); bl=mat('bl'+blush,blush,rough=.8,emit=blush,es=.35); ln=mat('ln'+brow,brow,rough=.7); e=p['eye']
    for s in (-1,1):
        x=s*gap; y=surf(x,z)-.012
        if e in 'oa':
            ball((x,y,z),(r*.98,.04,r*1.34),bk,seg=20); ball((x-r*.26,y-.038,z+r*.5),(r*.34,.015,r*.38),hi,seg=12); ball((x+r*.34,y-.036,z-r*.55),(r*.17,.012,r*.17),hi,seg=10)
            if e=='a': tube([V((x+s*r*1.1,y-.035,z+r*1.75)),V((x-s*r*.9,y-.04,z+r*1.1))],.022,ln)
        elif e=='c': tube([V((x+r*q,surf(x+r*q,z)-.02,z-r*.45*(1-q*q))) for q in np.linspace(-1.1,1.1,7)],.022,ln)
        else:
            tube([V((x+s*r,y-.02,z+r*.8)),V((x-s*r*.8,y-.03,z))],.024,ln); tube([V((x-s*r*.8,y-.03,z)),V((x+s*r,y-.02,z-r*.8))],.024,ln)
        bx=x+s*r*1.55; bz=z-r*1.35; ball((bx,surf(bx,bz)-.005,bz),(r*.62,.02,r*.36),bl,seg=12)
    m=p['mouth']; q=z+mz
    if m>0: ball((0,surf(0,q)-.005,q),(.045+.035*m,.03,.035+.065*m),mat('mo','#7a1a30',rough=.6),seg=14); ball((0,surf(0,q)-.03,q-.03*m-.012),(.03+.02*m,.02,.018+.02*m),mat('to','#ff7a86',rough=.5),seg=10)
    elif m<0: tube([V((x,surf(x,q)-.02,q+.018*S(x*75))) for x in np.linspace(-.075,.075,9)],.017,ln)
    else: tube([V((x,surf(x,q)-.02,q-.03*(1-(x/.06)**2))) for x in np.linspace(-.06,.06,7)],.017,ln)
def feet(p,gap,r,m,z=.07,l=.11):
    for s in (-1,1):
        a=0 if p['step'] is None else p['step']+(0 if s>0 else math.pi); dx=S(a)*l; dz=max(0,C(a))*l*.75 if p['step'] is not None else 0
        # 前進方向是 +x，轉回身體座標
        f=V((C(D(-p['yaw']))*dx,S(D(-p['yaw']))*dx,0)); ball(V((s*gap,-.03,z+dz))+f,(r,r*1.25,r*.8),m,seg=16)
def hand(p,pos,r,m): ball(pos,r,m,seg=14)
def mats(t):
    c=TEAM[t]; return mat('tm%d'%t,c[0],rough=.55,emit=c[0],es=.14),mat('td%d'%t,c[1],rough=.6,emit=c[1],es=.12),mat('tl%d'%t,c[2],rough=.5,emit=c[2],es=.12)
def tails(a,m,wave,ln=.3,w=.055,n=2):
    for i in range(n):
        pts=[V(a)+V((-.35*q*(1 if i else -.6)*.3,.02+q*ln,(.06 if i else -.03)*q*2-.10*q*q+.05*S(q*5+wave+i*1.5)*q*2)) for q in np.linspace(0,1,7)]
        obj('tail',[v+V((0,0,s*w*(.8+.5*j/6))) for j,v in enumerate(pts) for s in (-1,1)],[(2*j,2*j+1,2*j+3,2*j+2) for j in range(6)],m,solid=.03)
# ---------- 地瓜球 ----------
def ball_(p,t):
    m,d,l=mats(t); sk=mat('ybl','#f59a2c',rough=.42,coat=.45,bump=.25,scale=5,col2='#ffb84a'); hi=mat('ybh','#ffd98a',rough=.4,coat=.5); ft=mat('ybf','#c8661c',rough=.6); se=mat('ses','#4a2c1c',rough=.7); wh=mat('sew','#fff0cc',rough=.6)
    r=.37; c=V((0,0,.44)); surf=lambda x,z:-math.sqrt(max(.01,r*r-x*x-(z-.44)**2))
    feet(p,.15,.095,ft); ball(c,r,sk)
    for x,y,z in ((-.2,-.17,.66),(.23,-.12,.63),(.05,.2,.74),(-.29,-.13,.40),(.27,-.2,.27)): ball((x,y,z),(.03,.03,.022),wh,seg=8)
    for a,h in ((-.5,.14),(0,.19),(.55,.13)): limb((a*.09,0,.78),(a*.26,.02,.80+h),[(0,.03),(.45,.045),(1,.008)],se,n=8)
    ring((0,.0,.62),.335,.048,m,tz=.03); ball((.02,.33,.64),.07,d,seg=12); tails((.02,.36,.64),m,p['wob'],.34)
    ball((0,-.335,.655),(.055,.03,.045),l,seg=12); face(p,surf,.45,.135,.085)
# ---------- 茶葉蛋 ----------
def egg_(p,t):
    m,d,l=mats(t); sh=mat('egg','#b06a34',rough=.38,coat=.4,bump=.2,scale=4,col2='#c98446'); cr=mat('crk','#57290f',rough=.8); wt=mat('ewh','#fbeed4',rough=.5); ft=mat('ef','#7a4220',rough=.6); mu=mat('mus','#ffffff',rough=.7,emit='#fff0e0',es=.2)
    def R_(z): q=(z-.68)/(.58 if z>.68 else .52); return .45*math.sqrt(max(.0,1-q*q))*(1-.13*max(0,q))
    surf=lambda x,z:-math.sqrt(max(.01,R_(z)**2-x*x))
    if p['die']>=2:   # 殼裂成兩半，蛋黃滾出來敬禮
        k=p['die']-2; yo=mat('yolk','#ffbe2a',rough=.35,coat=.6,emit='#ff9a10',es=.12)
        for s in (-1,1): within(T(s*(.34+.10*k),.1,.12)@Ry(s*(62+12*k)),lambda:[ball((0,0,.22),(.42,.42,.5),sh,cut=lambda v:v.z>.12+.10*S(math.atan2(v.y,v.x)*7)),ball((0,0,.2),(.36,.36,.4),wt,cut=lambda v:v.z>.05)])
        ball((0,-.12,.30),.27,yo); f=lambda x,z:-.12-math.sqrt(max(.01,.073-x*x-(z-.3)**2)); face({**p,'eye':'o' if k else 'x','mouth':0},f,.33,.10,.065,mz=-.10); hand(p,(-.25,-.2,.45 if k else .3),.06,yo); hand(p,(.27,-.18,.22),.06,yo); return
    feet(p,.17,.115,ft,l=.09); prof=[(max(.004,R_(z)),z) for z in np.linspace(.165,1.255,30)]; lathe(prof,sh,n=36)
    n=11; vs=[];fs=[]   # 下半身的碎殼圈
    for i in range(n*2): a=i/(n*2)*TAU; z=.52 if i%2 else .38; vs+=[(C(a)*.40,S(a)*.40,.14),(C(a)*.485,S(a)*.485,.30),(C(a)*.50,S(a)*.50,z)]
    for i in range(n*2): j=(i+1)%(n*2); fs+=[(i*3,j*3,j*3+1,i*3+1),(i*3+1,j*3+1,j*3+2,i*3+2)]
    obj('ring',vs,fs,wt,smooth=False,solid=.04)
    for L in ([(-.34,1.0),(-.22,.93),(-.25,.83),(-.10,1.02),(-.02,1.12)],[(.36,.86),(.27,.94),(.17,1.05),(.21,1.13)],[(-.22,.93),(-.12,.90)],[(.38,.62),(.28,.58),(.33,.5)]): tube([V((x,surf(x,z)-.004,z)) for x,z in L],.018,cr)
    f=lambda u,v:V(((u-.5)*(.62+.5*v),.30+.16*v+.05*S(u*9+p['wob'])*v-.22*abs(u-.5)**2*4*(1-v),.98-.72*v+.03*S(v*6+p['wob'])))   # 披風
    sheet(f,m,nu=12,nv=10,solid=.03); tube([V((x,surf(x,.93-.25*abs(x))*(-1 if abs(x)>.36 else 1) if 0 else (.05-1.9*(.42-abs(x))*0+ (abs(x)<.3)*0),.99)) for x in (-.36,.36)],.05,d)
    for s in (-1,1): ball((s*.38,-.02,.93),(.10,.12,.09),d,seg=14); ball((s*.38,-.12,.93),.045,mat('gold','#ffc23a',metal=.6,rough=.3),seg=10)
    face(p,surf,.80,.15,.075,mz=-.23,brow='#ffffff')
    for s in (-1,1):   # 白鬍子與白眉毛
        tube([V((s*x,surf(x,z)-.05,z)) for x,z in ((.0,.675),(.10,.695),(.20,.65),(.30,.68))],lambda q:.052*(1-q)+.012,mu); tube([V((s*(.15+q*.09),surf(.15,.92)-.03,.935+(-.03 if p['eye']=='a' else .01)*(-q)*s**2)) for q in (-1,0,1)],.028,mu)
        a=p['arm']; hand(p,(s*.43,-.16-.12*a,.60+.16*a),.085,sh)
# ---------- 烤魷魚 ----------
def skewer(M,m,l=.62):
    within(M,lambda:[limb((-l*.55,0,0),(l*.45,0,0),[(0,.020),(.9,.020),(1,.004)],m,n=8),ball((-l*.55,0,0),.034,m,seg=8)])
def squid_(p,t):
    m,d,l=mats(t); sk=mat('sq','#f58a62',rough=.45,coat=.3,bump=.15,scale=5,col2='#ffa67c'); gr=mat('sqg','#8c3f2a',rough=.8); wd=mat('stick','#e8c080',rough=.7,emit='#e8c080',es=.12); b=.235
    surf=lambda x,z:-math.sqrt(max(.01,b*b-x*x)); a0=p['step'] if p['step'] is not None else p['wob']; k=p['k']   # k：觸手炸開
    for i in range(6):   # 觸手腳
        q=i/6*TAU+.5; w=S(a0+i*2.1)*.07; R0=.13; R1=.27+.12*k; tube([V((C(q)*R0,S(q)*R0,.36)),V((C(q)*(R0+.08)+w*.5,S(q)*(R0+.07),.22+.1*k)),V((C(q)*R1+w,S(q)*R1*.9,.05+.1*k)),V((C(q)*(R1+.09)+w,S(q)*(R1+.07)*.9,.085+.25*k))],lambda u:.062*(1-u*.65),sk)
    lathe([(.17,.30),(b,.40),(b*1.02,.62),(b*.96,.82),(.17,.90)],sk,n=26)
    vs=[(-.36,0,.80),(0,-.13,.86),(.36,0,.80),(0,.13,.86),(0,0,1.28),(-.2,-.09,1.0),(.2,-.09,1.0)]   # 三角形的尖頭
    lathe([(.36,.78),(.37,.82),(.25,.98),(.12,1.15),(.012,1.28)],sk,n=26,sy=.55)
    for z,s in ((.90,1),(1.02,-1)): tube([V((x,-.55*math.sqrt(max(0,(.37-(z-.82)*.75)**2-x*x))-.004,z+.10*x*s)) for x in np.linspace(-.19,.19,8)],.021,gr)
    tube([V((x,surf(x,.45)-.002,.475+.06*x)) for x in np.linspace(.05,.2,5)],.02,gr)
    tube([V((-.02,-.24,.84)),V((-.12,-.29,.80)),V((-.17,-.28,.72)),V((-.13,-.29,.69))],lambda u:.05*(1-u*.7),gr)   # 瀏海
    ring((0,0,.40),.235,.062,m); tails((.03,.24,.41),m,p['wob'],.36,.06); face(p,surf,.625,.105,.07,mz=-.105)
    A=p['arm']   # 0 舉著、1 後拉、2 已射出
    fw=lambda x,y,z:Rz(-p['yaw'])@V((x,y,z)); h=fw(*[(.28,-.16,.56),(-.22,-.24,.84),(.46,-.10,.60)][int(A)])
    tube([V((.15,-.12,.52)),(V((.15,-.12,.52))+h)/2+V((0,-.05,-.04)),h],.045,sk); ball(h,.06,sk,seg=12)
    if A<2: skewer(T(*h)@Rz(-p['yaw'])@Ry([-35,-6][int(A)]),wd,.74)
    h2=fw(-.26,-.05,.42+.1*k); tube([V((-.17,-.05,.50)),(V((-.17,-.05,.5))+h2)/2+V((0,0,.02)),h2],.042,sk)
# ---------- 香腸狗（沿 +x 橫放） ----------
def dog_(p,t):
    m,d,l=mats(t); sk=mat('ssg','#c4562c',rough=.3,coat=.6,bump=.1,scale=4,col2='#d96a38'); cut=mat('cut','#ffc890',rough=.6); er=mat('ear','#7d3420',rough=.6); wd=mat('stick','#e8c080',rough=.7,emit='#e8c080',es=.12); wh=mat('ybh2','#ffe0b8',rough=.5); st=p['k']   # st：身體拉長
    L=.46*(1+st); bend=.05*S(p['wob']); a0=p['step']
    for i,(x,y) in enumerate(((-.30,-.12),(.24,-.12),(-.24,.12),(.30,.12))):
        q=0 if a0 is None else a0+(0 if i in(0,3) else math.pi); limb((x*(1+st),y,.30),(x*(1+st)+S(q)*.13,y,.05+max(0,C(q))*.09*(a0 is not None)),[(0,.075),(.7,.065),(1,.075)],sk,n=12); ball((x*(1+st)+S(q)*.13+.02,y,.045+max(0,C(q))*.09*(a0 is not None)),(.085,.07,.05),er,seg=12)
    pts=[V((x,0,.37+bend*(1-(x/L)**2)+.05*(x/L)**2)) for x in np.linspace(-L,L,9)]; tube(pts,.20,sk,res=8); [ball((s*L,0,pts[0].z),(.17,.198,.198),sk) for s in (-1,1)]
    for i in range(4): x=-.31+i*.17; tube([V((x+q*.07,-S(q*.9+1.0)*.205,.37+bend+C(q*.9+1.0)*.205)) for q in np.linspace(-.8,.55,7)],.024,cut)
    w=S(p['wob']*2)*.10; limb((-L-.12,0,.42),(-L-.36,w,.62),[(0,.028),(1,.024)],wd,n=8)   # 竹籤尾巴
    hx,hz=L+.06,.60+p['z']*0; ring((hx-.08,0,.50),.175,.05,m); tri([V((hx-.16,-.19,.50)),V((hx+.08,-.21,.48)),V((hx-.06,-.24,.27))],m)
    def head():
        ball((0,0,0),(.235,.225,.215),sk); surf=lambda x,z:-math.sqrt(max(.01,.05-x*x*.9-z*z)); ball((0,-.21,-.07),(.105,.10,.08),wh,seg=16); ball((0,-.305,-.035),(.048,.035,.036),mat('eye','#1a0c20',rough=.18,coat=.6),seg=12)
        P={**p,'mouth':0}; face(P,surf,.055,.105,.062,mz=99)
        if p['mouth']>0: ball((0,-.27,-.14),(.06,.05,.045),mat('mo','#7a1a30',rough=.6),seg=12); tube([V((.01,-.28,-.14)),V((.02,-.32,-.20)),V((.03,-.31,-.29))],lambda u:.042*(1-u*.3),mat('to','#ff7a86',rough=.5))
        for s in (-1,1): f=p['arm']; within(T(s*.20,.0,.12)@Ry(s*(-18-70*f)),lambda:ball((s*.03,0,-.13),(.06,.09,.17),er,seg=16))
    within(T(hx,0,hz)@Rz(52),head); limb((hx+.05,-.02,hz+.15),(hx+.46,-.05,hz+.30),[(0,.036),(.75,.032),(1,.003)],wd,n=8); ball((hx+.09,-.02,hz+.17),(.07,.07,.05),cut,seg=12)
# ---------- 臭豆腐 ----------
def tofu_(p,t):
    m,d,l=mats(t); hot=p['k']; sk=mat('tofu%d'%hot,['#eaa83e','#f0b040','#ff8a3a'][hot],rough=.55,bump=.5,scale=6,col2=['#d08a2c','#e0902c','#ff5a2a'][hot],emit='#ff5a1a',es=[0,.12,.45][hot]); pit=mat('pit','#8e5418',rough=.8); pk=mat('pick','#fdf6d0',rough=.4,coat=.4); pg=mat('pickg','#b8d868',rough=.5); ch=mat('chi','#f03a2a',rough=.4); st=emi('stink','#8ee03a',1.0); st2=emi('stink2','#d8f47a',1.2); ft=mat('tof','#8a5420',rough=.7)
    feet(p,.16,.09,ft); f=p['puff']; h=.31
    def body():
        cube((0,0,.44),(.66,.58,.62),sk); surf=lambda x,z:-.292
        for x,z,r in ((-.23,.26,.045),(.22,.63,.04),(.25,.30,.05),(-.10,.21,.03),(-.24,.62,.035)): ball((x,-.275,z),(r,.018,r*.8),pit,seg=12)
        for y,z,r in ((-.1,.6,.05),(.1,.35,.06)): ball((.322,y,z),(.014,r,r*.8),pit,seg=12)
        for i in range(8): a=i*2.4; tube([V((C(a)*.2,S(a)*.16,.75)),V((C(a+.8)*.17,S(a+.8)*.13,.83+.02*(i%3))),V((C(a+1.9)*.23,S(a+1.9)*.18,.78))],.036,pk if i%3 else pg)
        for x,y in ((-.08,-.12),(.12,-.05)): ball((x,y,.87),(.05,.035,.03),ch,seg=10)
        face(p,surf,.47,.135,.078)
    within(T(0,0,.12)@Matrix.Scale(f,4)@T(0,0,-.12),body)
    z0=.12+(.74-.12)*f; limb((.19,.1,z0),(.24,.12,z0+.40),[(0,.018),(1,.018)],mat('stick','#e8c080',rough=.7),n=7); w=.05*S(p['wob']); tri([V((.235,.12,z0+.40)),V((-.09,.13+w,z0+.33)),V((.22,.12,z0+.18))],m,.03)
    if p['die']<2:
        for i,(x,mm) in enumerate(((-.24,st),(-.02,st2))): tube([V((x*f+.05*S(q*6+p['wob']+i*2),.12,z0+.12+q*(.30+.12*hot))) for q in np.linspace(0,1,8)],lambda u:.034*(1-u*.75),mm)
# ---------- 棉花糖 ----------
def cloud_(p,t):
    m,d,l=mats(t); A=mat('cl1','#ff8cc0',rough=.95,bump=.5,scale=9,col2='#ffa6d2'); B=mat('cl2','#bc98f8',rough=.95,bump=.5,scale=9,col2='#d0b4ff'); wt=mat('str','#fff2dc',rough=.8); q=p['puff']; w=p['wob']
    c=V((0,0,.74)); r0=.31*q; surf=lambda x,z:-.03-math.sqrt(max(.01,.105*q*q-x*x-(z-.70)**2))
    if q>.05:
        for i,(x,y,z,r) in enumerate(((0,0,.70,.32),(-.27,.05,.68,.21),(.27,.05,.70,.22),(-.13,.05,.93,.22),(.14,.04,.95,.20),(.02,.02,1.10,.13))): ball(c+(V((x,y,z))-c)*q*(1+.02*S(w+i)),r*q*(1+.03*S(w*1+i*2)),(A,B)[i%2],seg=24)
        if p['k']: ball((.26,-.2,.9),.13,mat('bite','#fff4fa'),seg=12)
        a=p['arm']
        for s in (-1,1): ball((s*.30*q,-.22-.10*a,.52*1+.26*a*(s>0)),.07*max(.5,q),A,seg=12)
        if q>.5: face(p,surf,.72,.12,.075,blush='#ff5f9a')
    g=.56*max(.4,q)*(1-.0)+.0; tube([V((.02*S(w+z*8),0,z)) for z in np.linspace(.10,.46,7)],.020,wt)
    def bow(x,y,z,k):
        for s in (-1,1): ball((x+s*.085*k,y,z+.01),(.085*k,.04*k,.06*k),m,rot=(0,s*.35,0),seg=14); tri([V((x+s*.015,y-.01,z)),V((x+s*.12*k,y-.01,z-.13*k)),V((x+s*.03*k,y-.01,z-.13*k))],d,.025)
        ball((x,y-.03,z),.042*k,l,seg=10)
    bow(.02*S(w+1),-.02,.13,1.15)
    if q>.5: bow(.10,-.20,.74+(1.06-.74)*q,.95)
# ---------- 珍奶 ----------
def tea_(p,t):
    m,d,l=mats(t); cu=mat('cup','#e6b27c',rough=.18,coat=.9,col2='#dba069',scale=2.2,emit='#e0a060',es=.08); pl=mat('pearl','#2c1812',rough=.15,coat=1); lid=mat('lid','#fff8ee',rough=.25,coat=.6,emit='#fff0e0',es=.12); ft=mat('tef','#a8683c',rough=.6); foam=mat('foam','#fff0d8',rough=.5)
    R_=lambda z:.215+.125*(z-.08)/.76; surf=lambda x,z:-math.sqrt(max(.01,R_(z)**2-x*x)); a0=p['wob']
    feet(p,.13,.08,ft); lathe([(.19,.08),(.215,.10),(R_(.80),.80)],cu,n=30); lathe([(R_(.70)+.004,.70),(R_(.80)+.004,.80)],foam,n=30)
    lathe([(.375,.80),(.385,.83),(.375,.87),(.30,.93),(.16,.965)],lid,n=30)
    for i in range(15):   # 沉在杯底的珍珠
        a=-math.pi*(.04+.92*((i*.381966+a0*.06)%1)); z=.155+.075*(i%3)+.015*S(a0+i); ball((C(a)*(R_(z)-.012),S(a)*(R_(z)-.012),z),.047,pl,seg=12)
    vs=[];fs=[]; n=28   # 杯套（隊伍色）
    lathe([(R_(.37)+.006,.37),(R_(.37)+.022,.375),(R_(.475)+.022,.47),(R_(.475)+.006,.475)],m,n=30); [ball((x,surf(x,.42)-.022,.42),(.03,.015,.03),l,seg=10) for x in (-.14,0,.14)]
    s0=V((.05,.02,.90)); tip=V((.17,0,1.27)); j=p['k']   # k：吸管前傾
    if j: tip=Rz(-p['yaw'])@V((.46,0,1.10)); tip=V(tip)
    limb(s0,tip,[(0,.062),(1,.062)],m,n=14); 
    for q in (.25,.55,.85): c=s0.lerp(tip,q); limb(c,c+(tip-s0).normalized()*.045,[(0,.066),(1,.066)],lid,n=14)
    ball(tip,(.05,.05,.02),pl,seg=10); face(p,surf,.625,.125,.072,mz=-.10); a=p['arm']
    for s in (-1,1): hand(p,(s*.35,-.14-.08*a,.50+.20*a),.065,cu)
KIND=dict(ball=ball_,egg=egg_,squid=squid_,dog=dog_,tofu=tofu_,cloud=cloud_,tea=tea_)
def frames(k):
    L=[]; A=lambda n,l:[L.append((n,i,q)) for i,q in enumerate(l)]; ph=lambda n:[TAU*i/n for i in range(n)]
    if k=='ball':
        A('idle',[dict(sq=[.92,1.06,1.02,.97][i],z=[0,.05,.08,.02][i],wob=a) for i,a in enumerate(ph(4))])
        A('walk',[dict(sq=[.80,1.10,1.06,1.02,1.08,.94][i],z=[0,.12,.24,.27,.18,.05][i],lean=[4,12,8,4,0,0][i],step=a,wob=a) for i,a in enumerate(ph(6))])
        A('atk',[dict(sq=.80,lean=-16,x=-.10,eye='a',wob=1),dict(sq=.74,lean=-22,x=-.14,eye='a',wob=2),dict(sq=1.05,lean=38,x=.30,z=.10,eye='a',mouth=1,wob=3),dict(sq=.90,lean=22,x=.20,eye='a',mouth=1,wob=4),dict(sq=1,lean=0,x=.04,wob=5)])
        A('hurt',[dict(sq=.72,lean=-14,eye='x',mouth=-1,wob=3)]); A('die',[dict(sq=1.2,lean=-40,z=.2,eye='x',mouth=1,wob=1),dict(sq=.8,lean=-120,z=.75,eye='x',mouth=1,wob=2),dict(sq=.42,eye='x',mouth=-1,wob=3),dict(sq=.22,eye='x',mouth=-1,wob=4)])
    if k=='egg':
        A('idle',[dict(sq=[1,.98,.96,.98][i],lean=[0,3,6,3][i],eye='c',wob=a) for i,a in enumerate(ph(4))])
        A('walk',[dict(roll=9*S(a),z=.03*abs(S(a)),step=a,wob=a,arm=.3) for a in ph(6)])
        A('atk',[dict(lean=-12,sq=1.04,eye='a',arm=.8,wob=1),dict(lean=-18,sq=1.06,eye='a',arm=1,mouth=1,wob=2),dict(lean=40,sq=.95,x=.12,eye='a',arm=1,mouth=1,wob=3),dict(lean=46,sq=.90,x=.14,eye='a',arm=1,wob=4),dict(lean=14,x=.04,wob=5)])
        A('hurt',[dict(lean=-12,sq=.93,eye='x',mouth=-1,wob=3)]); A('die',[dict(lean=-16,eye='x',mouth=1,wob=2),dict(lean=10,sq=.9,eye='x',mouth=-1,wob=3),dict(die=2,eye='x'),dict(die=3)])
    if k=='squid':
        A('idle',[dict(sq=1+.025*S(a),lean=3*S(a),wob=a) for a in ph(4)]); A('walk',[dict(lean=8+3*S(a),z=.03+.03*S(2*a),step=a,wob=a) for a in ph(6)])
        A('atk',[dict(arm=1,lean=-8,eye='a',wob=1),dict(arm=1,lean=-17,x=-.05,eye='a',wob=2),dict(arm=2,lean=18,x=.08,eye='a',mouth=.7,wob=3),dict(arm=2,lean=10,x=.04,eye='a',wob=4),dict(arm=2,lean=0,wob=5)])
        A('hurt',[dict(sq=.9,lean=-16,eye='x',mouth=-1,k=1,wob=2)]); A('die',[dict(arm=2,lean=-30,z=.1,eye='x',mouth=1,k=1,wob=1),dict(arm=2,lean=-62,z=.12,eye='x',mouth=-1,k=.6,wob=2),dict(arm=2,lean=-90,z=.24,eye='x',mouth=-1,sq=.85,wob=3),dict(arm=2,lean=-90,z=.24,eye='x',mouth=-1,sq=.62,wob=4)])
    if k=='dog':
        Y=dict(yaw=-16); A('idle',[dict(**Y,wob=a,mouth=1,z=.0) for a in ph(4)]); A('walk',[dict(**Y,step=a,wob=a,lean=-2+4*S(a),z=.05*abs(S(a)),mouth=1,arm=.3+.3*S(a)) for a in ph(6)])
        A('atk',[dict(**Y,x=-.16,lean=-9,eye='a',k=-.08,wob=1),dict(**Y,x=-.24,lean=10,eye='a',k=-.16,wob=2),dict(**Y,x=.24,lean=4,eye='a',k=.24,arm=1,mouth=1,step=1.5,wob=3),dict(**Y,x=.20,eye='a',k=.12,arm=.8,wob=4),dict(**Y,x=.04,wob=5)])
        A('hurt',[dict(**Y,lean=-12,eye='x',k=.22,arm=.7,wob=2)]); A('die',[dict(**Y,lean=-24,z=.18,eye='x',k=.1,arm=.8,mouth=1),dict(**Y,roll=-100,z=.55,eye='x',mouth=1),dict(**Y,roll=-172,z=.72,eye='x',mouth=1,wob=1),dict(**Y,roll=-180,z=.70,eye='x',mouth=1,wob=2.5)])
    if k=='tofu':
        A('idle',[dict(roll=3*S(a),wob=a,eye='oocc'[i]) for i,a in enumerate(ph(4))]); A('walk',[dict(roll=11*S(a),lean=8,z=.05*abs(S(a)),step=a,wob=a,mouth=.5) for a in ph(6)])
        A('atk',[dict(puff=1.1,k=1,eye='c',wob=1),dict(puff=1.28,k=1,eye='c',mouth=-1,wob=2),dict(puff=1.42,k=2,eye='x',mouth=-1,wob=3),dict(puff=1.52,k=2,eye='x',mouth=1,wob=4)])
        A('hurt',[dict(roll=9,sq=.86,lean=-10,eye='x',mouth=-1,wob=2)]); A('die',[dict(sq=.85,lean=-14,eye='x',mouth=-1),dict(sq=.58,eye='x',mouth=-1,wob=2),dict(sq=.36,eye='x',mouth=-1,die=2,wob=3),dict(sq=.26,eye='x',mouth=-1,die=2,wob=3)])
    if k=='cloud':
        A('idle',[dict(z=.05*S(a),wob=a,eye='ooco'[i]) for i,a in enumerate(ph(4))]); A('walk',[dict(z=.05*S(a),lean=10+3*S(a),wob=a) for a in ph(6)])
        A('atk',[dict(lean=-14,arm=1,eye='a',puff=1.06,wob=1),dict(lean=-20,arm=1,z=.06,eye='a',puff=1.1,wob=2),dict(lean=26,x=.16,z=-.12,eye='a',mouth=1,puff=.96,wob=3),dict(lean=16,x=.10,z=-.06,eye='a',wob=4),dict(lean=4,wob=5)])
        A('hurt',[dict(lean=-16,sq=.92,eye='x',mouth=-1,k=1,wob=2)]); A('die',[dict(eye='x',mouth=1,sq=.85,wob=1),dict(eye='x',mouth=-1,puff=.7,sq=.7,wob=2),dict(puff=.4,sq=.6,wob=3),dict(puff=0,sq=.8,wob=4)])
    if k=='tea':
        A('idle',[dict(roll=4*S(a),wob=a,arm=.2) for a in ph(4)]); A('walk',[dict(roll=5*S(a),lean=5,z=.04*abs(S(a)),step=a,wob=a*1.0,arm=.2+.2*S(a)) for a in ph(6)])
        A('atk',[dict(sq=.92,lean=-8,arm=.5,eye='c',wob=1),dict(sq=.86,lean=-12,arm=.8,eye='c',wob=2),dict(sq=1.08,lean=12,k=1,arm=1,mouth=.8,wob=3),dict(sq=1.02,lean=8,k=1,arm=.8,mouth=.4,wob=4),dict(wob=5,arm=.3)])
        A('hurt',[dict(lean=-15,sq=.93,eye='x',mouth=-1,wob=4)]); A('die',[dict(lean=-20,sq=.9,eye='x',mouth=1),dict(lean=-8,sq=.66,eye='x',mouth=-1,wob=2),dict(sq=.44,roll=5,eye='x',mouth=-1,wob=3),dict(sq=.32,roll=8,eye='x',mouth=-1,wob=4)])
    return L
def clear():
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
def pose(kind,team,**k):
    clear(); p={**BASE,**k}; q=1/math.sqrt(p['sq']); bpy.context.view_layer.update()
    M=T(p['x'],0,p['z'])@Ry(p['lean'])@Matrix.Diagonal((q,q,p['sq'],1))@(Rx(p['roll']) if kind=='dog' else Ry(p['roll']))@Rz(p['yaw'])
    if kind=='cloud': M=T(p['x'],0,p['z']+.7)@Ry(p['lean'])@Matrix.Diagonal((q,q,p['sq'],1))@Rz(p['yaw'])@T(0,0,-.7)
    def go():
        KIND[kind](p,team)
    within(M,go)
if __name__=='__main__':
    out=sys.argv[1]; part,of=[int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '0/1').split('/')]; flt=sys.argv[3].split(',') if len(sys.argv)>3 else list(KIND); only=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); setup(int(os.environ.get('TH','1'))); sc=bpy.context.scene; r=sc.render; r.resolution_x=W; r.resolution_y=H; c=sc.camera; c.data.ortho_scale=W/PPM; e=D(9); cz=(H/2-FOOT)/PPM; c.location=(0,-20*C(e),cz+20*S(e)); c.rotation_euler=(math.pi/2-e,0,0)
    L=[(k,t,*f) for k in flt for t in (0,1) for f in frames(k) if not only or f[0] in only]
    if os.environ.get('RED'): L=[f for f in L if f[1]==0]
    for i,(kind,t,n,k,ps) in enumerate(L):
        if i%of==part: pose(kind,t,**ps); r.filepath=f'{out}/{kind}{t+1}-{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
