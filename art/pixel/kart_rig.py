"""python kart_rig.py <輸出資料夾> [part/of] [名稱,名稱…]：卡丁車（game04）的車輛、尾巴、道具與賽道素材。
車輛每 11.25 度算一格，0 號是背對鏡頭，數字越大車頭越往畫面右邊轉。算完用 pack_kart.py 打包。"""
import sys,os
from env import *
from rig import within,ribbon,T,Rx,Ry,Rz
import render_sprites as RS

TEAM=[dict(main='#e0263a',deep='#8a1236',light='#ff7a5a',trim='#f0a838',glow='#ff5a1e',tire='#ffb04a'),
      dict(main='#2c6ae0',deep='#1c3a9a',light='#9fd4ff',trim='#cdd9f2',glow='#3fd0ff',tire='#59d8ff'),
      dict(main='#e8a020',deep='#7a4212',light='#ffe08a',trim='#8a5ae0',glow='#c46aff',tire='#c46aff'),
      dict(main='#2f9a5a',deep='#125a48',light='#a8f08a',trim='#e08a4a',glow='#7aff8a',tire='#7aff8a')]
def mats(w):
    c=TEAM[w]
    return dict(m=mat(f'm{w}',c['main'],metal=.3,rough=.36,coat=.4),d=mat(f'd{w}',c['deep'],metal=.25,rough=.5),l=mat(f'l{w}',c['light'],rough=.5),t=mat(f't{w}',c['trim'],metal=.85,rough=.3),
      s=mat('steel','#4d4a68',metal=.4,rough=.42),k=mat('dark','#241f38',metal=.1,rough=.65),g=emi(f'g{w}',c['glow'],6),r=emi(f'r{w}',c['tire'],3),c=mat(f'c{w}',c['main'],rough=.85),e=emi(f'e{w}',['#ffd23a','#9ff6ff','#ff9aff','#eaff6a'][w],8))
def wheel(x,y,r,w,q):
    s=1 if y>0 else -1; M=T(x,y,r)@Rx(90)
    def f():
        lathe([(r*.7,-w/2),(r*.94,-w/2),(r,-w*.3),(r,w*.3),(r*.94,w/2),(r*.7,w/2)],q['k'])
        for i in range(12):
            a=i/12*math.tau; ball((math.cos(a)*r*.98,math.sin(a)*r*.98,0),(.055,.055,w*.42),q['s'],seg=8)
        z=-s*w/2; lathe([(r*.72,z-.02),(r*.76,z),(r*.72,z+.02)],q['r']); lathe([(r*.68,z-.03),(r*.68,z+.03),(r*.3,z-s*.07),(.02,z-s*.1)],q['t'],n=6,smooth=False)
    within(M,f)
def plate(pts,m,th=.05,bev=.015): return obj('pl',pts,[tuple(range(len(pts)))],m,smooth=False,solid=th,bevel=bev)
def kart(w):
    q=mats(w); k=.12
    limb((-1.02,0,.44),(1.32,0,.4),[(0,.34),(.15,.46),(.45,.44),(.75,.32),(.92,.2),(1,.05)],q['s'],sy=.62 if 0 else .8)
    limb((-.7,0,.56),(1.5,0,.44),[(0,.3),(.2,.4),(.6,.34),(.85,.2),(1,.02)],q['m'],sy=.95)
    for y in (-1,1):
        limb((-.62,y*.55,.42),(.66,y*.5,.36),[(0,.05),(.12,.2),(.5,.22),(.85,.14),(1,.02)],q['m']); tube([V((-.7,y*.74,.44)),V((-.1,y*.79,.42)),V((.5,y*.66,.38)),V((.95,y*.36,.4)),V((1.5,y*.04,.46))],.032,q['t'])
        tube([V((.2,y*.765,.4)),V((-.45,y*.79,.44))],.026,q['g'])
        # 排氣管
        limb((-.75,y*.3,.52),(-1.38,y*.36,.66),[(0,.1),(.7,.13),(.8,.17),(1,.17)],q['t']); ball((-1.385,y*.36,.662),(.05,.13,.13),q['g'],seg=16)
        # 前方撞角
        if w==0: limb((1.0,y*.3,.45),(1.66,y*.42,.62),[(0,.12),(.5,.08),(1,.004)],q['t'],n=10)
        if w==1: limb((.95,y*.28,.42),(1.7,y*.2,.3),[(0,.12),(.4,.09),(1,.004)],q['l'],n=6,smooth=False)
        if w>1: tube([V((1.0,y*.25,.42)),V((1.35,y*.5,.45)),V((1.62,y*.42,.5)),V((1.68,y*.12,.52))],lambda t:.085*(1-t)+.01,q['t'])
    ball((-1.02,0,.52),(.1,.2,.17),q['g'],seg=16); lathe([(.24,-.03),(.28,0),(.24,.03)],q['t'],T(-1.02,0,.52)@Ry(90),sx=.85)
    # 尾翼
    for y in (-1,1): plate([(-1.0,y*.34,.62),(-.82,y*.34,.62),(-1.12,y*.44,1.12),(-1.3,y*.44,1.12)],q['s'],.06)
    wing=lambda u,v:V((-1.36+.34*v-.16*abs(u*2-1)**2,(u-.5)*1.86,1.13+.10*math.sin(v*2.6)+.2*abs(u*2-1)**2.5))
    sheet(wing,q['m'],nu=24,nv=8,solid=.06); tube([wing(i/12,0)+V((-.02,0,0)) for i in range(13)],.036,q['t'])
    for y in (-1,1): ball((-1.38,y*.9,1.34),(.16,.05,.15),q['t'],seg=16)
    wheel(.84,-.82,.36,.32,q); wheel(.84,.82,.36,.32,q); wheel(-.72,-.86,.47,.44,q); wheel(-.72,.86,.47,.44,q)
    # 座椅
    sheet(lambda u,v:V((-.66-.16*v-.05*math.cos((u-.5)*3),(u-.5)*.86*(1-.25*v*v),.6+.7*v)),q['d'],nu=12,nv=12,solid=.09); tube([V((-.66-.16*v-.05,(u-.5)*.88*(1-.25*v*v),.6+.72*v)) for u,v in ((0,0),(0,.5),(.06,.93),(.5,1.04),(.94,.93),(1,.5),(1,0))],.035,q['t'])
    # 駕駛：一節一節的蟲身
    for i,(z,r) in enumerate([(.72,.33),(.95,.31),(1.16,.27)]): ball((-.28+i*.04,0,z),(r*.95,r,r*.62),q['l'] if i%2 else q['m']); 
    for y in (-1,1): limb((-.2,y*.24,1.1),(.22,y*.2,.92),[(0,.09),(.5,.1),(1,.07)],q['m']); ball((.24,y*.19,.92),.1,q['k'])
    tube([V((.28+.0*a,.2*math.cos(a),.92+.2*math.sin(a))) for a in [i/10*math.tau for i in range(11)]],.03,q['k'])
    def head():
        ball((0,0,0),(.37,.36,.35),q['m']); ball((.2,0,-.08),(.24,.25,.2),q['l'])
        for y in (-1,1):
            obj('e',[(.27,y*.25,.1),(.40,y*.05,.05),(.42,y*.06,-.06),(.32,y*.24,-.02)],[(0,1,2,3)],q['e'],smooth=False,solid=.03)
        if w==0:
            sheet(lambda u,v:V((math.cos((u-.5)*3.6+math.pi)*(.41+.03*v)*math.sin(.35+v*1.35),math.sin((u-.5)*3.6+math.pi)*(.41+.02*v)*math.sin(.35+v*1.35),.40*math.cos(.35+v*1.35)+.01)),q['s'],nu=24,nv=14,solid=.04)
            ball((-.04,0,.05),(.39,.06,.40),q['t'])
            for y in (-1,1): tube([V((-.05,y*.3,.16)),V((-.12,y*.56,.24)),V((-.04,y*.68,.5)),V((.16,y*.58,.76))],lambda t:.105*(1-t)+.008,q['t'])
            for i in range(6): ribbon(V((-.1-.05*i,(i%3-1)*.03,.36-.02*i)),140-14*i,205+i*7,.75,.05,14,i*.7,q['c'],nu=5,nv=14,spread=.3,fold=.01)
        if w==1:
            sheet(lambda u,v:V((math.cos((u-.5)*4.2+math.pi)*.43*math.sin(.05+v*1.75)-.1*(1-v)**2,math.sin((u-.5)*4.2+math.pi)*.42*math.sin(.05+v*1.75),.44*math.cos(.05+v*1.75)+.03)),q['d'],nu=32,nv=18,solid=.045)
            for y in (-1,1): limb((-.06,y*.26,.26),(-.26,y*.56,.8),[(0,.1),(.3,.12),(1,.004)],mat('ice','#d8f4ff',metal=.2,rough=.2,emit='#4fb4ff',es=.8),n=6,smooth=False)
            limb((-.3,0,.24),(-.62,0,.62),[(0,.09),(.3,.1),(1,.004)],mat('ice'),n=6,smooth=False)
        if w==2:
            tube([V((.1,0,.3)),V((.28,0,.62)),V((.56,0,.8)),V((.72,0,1.02))],lambda t:.12*(1-t)+.015,q['t'])
            for y in (-1,1): ball((-.16,y*.2,.2),(.2,.16,.2),q['d'])
        if w==3:
            for y in (-1,1): ball((.06,y*.32,.16),(.15,.12,.18),q['e'],seg=16); tube([V((.05,y*.12,.32)),V((-.08,y*.26,.66)),V((-.36,y*.4,.82))],lambda t:.04*(1-t)+.012,q['d']); ball((-.37,y*.4,.82),.07,q['g'],seg=12)
    within(T(-.12,0,1.5)@Matrix.Scale(1.12,4),head)
    if w==0: ribbon(V((-.5,0,1.28)),200,196,.98,.36,13,.6,q['c'],spread=1.5,jag=.12)
    if w==1:
        for i,y in enumerate((-.2,.2)): ribbon(V((-.5,y,1.26)),200,190+i*10,1.0,.16,15,i*1.4,q['c'],spread=1.3,jag=.2,nu=12)
    if w>1:
        for y in (-1,1): sheet(lambda u,v:V((-.42-v*.85,y*(.12+.5*v*(.4+u)),1.12+.42*v*math.sin(u*2.4)+.12*v)),mat(f'wing{w}',TEAM[w]['light'],rough=.25,emit=TEAM[w]['glow'],es=.35),nu=10,nv=14,solid=.02)
def fly(w,up):
    # 飛越時從背上張開的蝶翼：up=1 翅膀上揚、車頭抬起；up=0 翅膀下壓
    q=mats(w); c=TEAM[w]; fm=mat(f'wg{w}',c['main'],rough=.3,emit=c['glow'],es=.5,coat=.6); hm=mat(f'wh{w}',c['light'],rough=.3,emit=c['glow'],es=.7,coat=.6); vein=emi(f'wv{w}',c['light'],4)
    def body():
        kart(w)
        for y in(-1,1):
            a=D(48 if up else -4)
            def wing(L,C,sw,z0,m):
                ch=lambda u:C*(.22+.95*math.sin(math.pi*min(1,.12+u*.86))**.8)*(1 if u<.8 else 1-(u-.8)*1.6)
                P=lambda u,v:V((-.42+sw*u*L+ch(u)*(v-.5),y*(.12+L*u*math.cos(a+(.25-u*.5))),z0+L*u*math.sin(a+(.25-u*.5))))
                sheet(P,m,nu=16,nv=10,solid=.05)
                for v in(.12,.38,.64,.9): tube([P(t/8,.5+(v-.5)*(t/8)) for t in range(9)],lambda t:.045*(1-t)+.012,vein)
                tube([P(t/12,1) for t in range(13)],.04,q['k']); tube([P(1,t/6) for t in range(7)],.05,q['k'])
                for t in(.55,.75): ball(P(t,.5),(.11,.05,.11),vein,seg=12)
            wing(2.25,1.35,.22,1.12,fm); wing(1.5,1.1,-.42,.95,hm)
    within(T(0,0,.35)@Ry(-15 if up else -3)@T(0,0,-.35),body)
def seg(w):
    q=mats(w); ball((0,0,.5),(.42,.44,.42),q['m']); lathe([(.4,-.12),(.47,-.06),(.47,.06),(.4,.12)],q['t'],T(0,0,.5)@Ry(90)); ball((-.02,0,.52),(.36,.47,.3),q['l'])
    limb((-.02,0,.84),(-.26,0,1.2),[(0,.13),(.4,.11),(1,.004)],q['t'],n=8)
    for y in (-1,1): ball((0,y*.42,.5),(.08,.07,.08),q['g'],seg=12); limb((0,y*.3,.28),(.06,y*.46,.04),[(0,.1),(.6,.08),(1,.05)],q['k'])
# ---- 路上的物件 ----
def box(_):
    go=mat('gold','#f0a838',metal=.85,rough=.3); gl=mat('boxg','#6a2ad0',rough=.15,emit='#8a3aff',es=1.1,coat=1); h=.62
    obj('c',[(x*h*.9,y*h*.9,z*h*.9+.75) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],gl,smooth=False)
    P=lambda x,y,z:V((x*h,y*h,z*h+.75))
    for a in(-1,1):
        for b in(-1,1): tube([P(-1,a,b),P(1,a,b)],.075,go); tube([P(a,-1,b),P(a,1,b)],.075,go); tube([P(a,b,-1),P(a,b,1)],.075,go); [ball(P(a,b,c),.13,go,seg=12) for c in(-1,1)]
    y=emi('q','#fff0a0',5)
    for r in range(4):
        def mark():
            tube([V((-.2,-h*.95,.2)),V((-.1,-h*.95,.33)),V((.12,-h*.95,.33)),V((.2,-h*.95,.18)),V((.04,-h*.95,.02)),V((0,-h*.95,-.12))],.055,y); ball((0,-h*.95,-.3),.07,y,seg=12)
        within(T(0,0,.75)@Rz(90*r),mark)
def leaf(_):
    g=mat('lf','#7ae04a',rough=.35,emit='#3aa82a',es=.6,coat=.5); go=emi('lfv','#f4ffb0',3)
    sheet(lambda u,v:V(((u-.5)*.66*math.sin(math.pi*min(1,v*1.02)**.8),.05*math.cos(u*3),.25+v*.85)),g,nu=14,nv=16,solid=.08); tube([V((0,-.05,.1)),V((0,-.07,1.0))],.03,go); tube([V((0,.1,.1)),V((0,.12,1.0))],.03,go)
def orb(_):
    ball((0,0,.55),.4,mat('orb','#ffb02a',rough=.2,emit='#ff8a1a',es=1.4,coat=1)); lathe([(.4,-.06),(.47,0),(.4,.06)],mat('gold'),T(0,0,.55)@Rx(24)); mat('gold','#f0a838',metal=.85,rough=.3)
def peel(_):
    y=mat('pl','#ffd42a',rough=.45); i=mat('pli','#fff2b8',rough=.6); 
    for a in range(4):
        within(Rz(a*90+35),lambda:[sheet(lambda u,v:V((.06+.62*v,(u-.5)*.34*(1-v*.75),.12+.62*(1-v)**1.6+.05*math.sin(v*9))),y if a%2 else y,nu=8,nv=16,solid=.07)])
    limb((0,0,.55),(.05,.02,.98),[(0,.13),(.6,.08),(1,.07)],y); ball((.05,.02,1.0),.075,mat('plt','#5a3418'),seg=12)
def beetle(_):
    c=mat('bt','#8a2ae0',metal=.4,rough=.25,coat=1); k=mat('dark','#241f38',metal=.1,rough=.65); go=mat('gold','#f0a838',metal=.85,rough=.3); g=emi('btg','#ff5aff',6)
    for y in(-1,1): ball((-.1,y*.05,.55),(.78,.5,.46),c,cut=lambda p,y=y:p.y*y<-.02 or p.z<-.35); [tube([V((x,y*.4,.4)),V((x+.05,y*.85,.5)),V((x,y*1.0,.02))],.05,k) for x in(-.45,0,.45)]
    tube([V((-.85,0,.6)),V((-.3,0,1.02)),V((.5,0,.86))],.04,g); ball((.72,0,.5),(.3,.36,.28),k); [ball((.9,y*.2,.58),.08,g,seg=12) for y in(-1,1)]
    tube([V((.85,0,.65)),V((1.2,0,1.0)),V((1.5,0,1.02)),V((1.62,0,1.3))],lambda t:.13*(1-t)+.03,go)
def snail(_):
    b=mat('sn','#8a6ad8',rough=.4,coat=.6); s=mat('sh','#3a3f6a',rough=.7,bump=.8,scale=4,col2='#565c90'); go=mat('gold','#f0a838',metal=.85,rough=.3)
    limb((-1.0,0,.18),(1.0,0,.22),[(0,.03),(.25,.24),(.7,.3),(1,.22)],b,sy=1.3); limb((.8,0,.25),(1.15,0,.9),[(0,.26),(.6,.2),(1,.22)],b)
    for y in(-1,1): tube([V((1.15,y*.1,1.0)),V((1.3,y*.2,1.4))],.045,b); ball((1.3,y*.2,1.42),.1,emi('sne','#ffe07a',6),seg=12)
    n=60; tube([V((-.15+math.cos(i/n*13)*.72*(i/n)**.8,(1-i/n)*.0,.95+math.sin(i/n*13)*.72*(i/n)**.8)) for i in range(4,n)],lambda t:.12+.24*t,s); [crystal(x,y,z,.5,n=4,lit=0) for x,y,z in((-.5,0,1.65),(.1,0,1.75))]
def stump(_):
    st=stone(); lathe([(1.25,0),(1.3,.1),(1.2,.2),(1.12,.3),(1.12,1.0),(1.25,1.1),(1.2,1.25),(.3,1.3)],st,n=18); [obj('r',[(-.14,-1.18,.62),(0,-1.18,.84),(.14,-1.18,.62),(0,-1.18,.4)],[(0,1,2,3)],emi('glyph','#ff5a3a',4),M=Rz(a*60)) for a in range(6)]; grass(-.9,.9,-.9,.9,1.28,60,.25,gap=-1)
# ---- 佈景 ----
def foliage(c,r,n,cols,size=.34):
    ms=[mat(f'fo{x}',x,rough=.6) for x in cols]; ball(c,[v*.82 for v in r],mat('fod'+cols[-1],cols[-1],rough=1))
    for k,m in enumerate(ms):
        vs=[];fs=[]
        for _ in range(n//len(ms)):
            z=R.uniform(-1,1); a=R.random()*math.tau; s=math.sqrt(1-z*z); d=V((s*math.cos(a),s*math.sin(a),z))
            if z<-.2 and k==0: continue
            p=V(c)+V((d.x*r[0],d.y*r[1],d.z*r[2]))*R.uniform(.8,1.08); t=V((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-1.2,.2))).normalized(); b=d.cross(t).normalized(); h=size*R.uniform(.6,1.2); i=len(vs)
            vs+=[p,p+t*h*.5+b*h*.28+d*.05,p+t*h,p+t*h*.5-b*h*.28+d*.05]; fs.append((i,i+1,i+2,i+3))
        obj('fo',vs,fs,m,smooth=False)
def tree(cols,seed):
    R.seed(seed); bk=mat('bark','#3a2a48',rough=.9,bump=1,scale=3,col2='#5a4058')
    tube([V((0,0,-.1)),V((.25,0,1.2)),V((-.15,0,2.4)),V((.1,0,4.2))],lambda t:.5*(1-t)**.7+.14,bk); [tube([V((0,0,.35)),V((math.cos(a)*.5,math.sin(a)*.5,.15)),V((math.cos(a)*1.05,math.sin(a)*1.05,-.05))],lambda t:.2*(1-t)+.04,bk) for a in(0.3,1.9,3.4,4.8)]
    for x,z,r in((0,5.6,1.7),(-1.35,4.2,1.3),(1.45,4.5,1.35),(.2,3.9,1.2),(-.4,6.7,1.1)): foliage((x,R.uniform(-.4,.4),z),(r,r,r*.72),520,cols)
def shroom(cap,gl,seed):
    R.seed(seed); st=mat('stm','#b8a8d8',rough=.6,bump=.4,sss=.2); cp=mat('cap'+cap,cap,rough=.35,coat=.6,emit=cap,es=.25); g=emi('gl'+gl,gl,4)
    def one(x,y,h,r):
        tube([V((x,y,-.1)),V((x+.15,y,h*.4)),V((x-.05,y,h*.75)),V((x,y,h))],lambda t:r*(.26-.1*t),st)
        lathe([(r*.16,-.05),(r*.9,-.12),(r,-.02),(r*.96,.12*r),(r*.72,.42*r),(r*.36,.62*r),(.02,.68*r)],cp,T(x,y,h)@Rx(R.uniform(-6,6))); lathe([(r*.86,-.13),(r*.9,-.16),(r*.2,-.07),(r*.18,-.05)],g,T(x,y,h))
        for i in range(9): a=i*2.4; q=.25+.6*(i%3)/2; ball((x+math.cos(a)*r*q*.92,y+math.sin(a)*r*q*.92,h+r*.66*(1-q**2.2)+.0),(r*.11,r*.11,r*.06),g,seg=12)
        light('POINT',(x,y-r*.6,h-.5),gl,90,.4)
    one(0,0,3.4,1.9); one(-1.5,-.4,1.5,.85); one(1.35,-.5,2.0,1.0); grass(-2,2,-1,.6,0,160,.35,gap=-1)
def crys(col,em,seed):
    R.seed(seed); cy=mat('cry',col,rough=.08,emit=em,es=.45,coat=1); rock((0,0,.1),(1.7,1.0,.5),rockm(),disp=.4,sub=5,seed=seed); 
    for i in range(11):
        a=R.uniform(-.75,.75); h=R.uniform(1.2,3.6)*(1-abs(a)*.6); d=V((math.sin(a),R.uniform(-.35,.1),1)).normalized(); p=V((a*1.4,R.uniform(-.4,.4),0)); M,l=frame(p,p+d*h); r=.13+h*.1; lathe([(r*.8,0),(r,h*.72),(.005,h)],cy,M,n=6,smooth=False)
    light('POINT',(0,-1.2,1.4),col,160,.4)
def ruin(h,b,seed): 
    R.seed(seed); pillar(0,0,h,r=.6,broken=b); grass(-1,1,-1,.9,0,120,.3,gap=-1); [vine(R.uniform(-.7,.7),-.72,h*R.uniform(.7,1),h*R.uniform(.3,.6)) for _ in range(7)]
    obj('ru',[(-.2,-.66,h*.5),(0,-.66,h*.5+.36),(.2,-.66,h*.5),(0,-.66,h*.5-.36)],[(0,1,2,3)],emi('glyph','#35d0ff',3))
def lamp(_):
    ir=mat('iron','#5b5870',metal=.6,rough=.45); st=stone2(); block((0,0,.2),(.9,.9,.5),st); lathe([(.12,.4),(.08,1.9),(.13,1.95),(.4,2.1),(.46,2.35),(.38,2.35)],ir)
    f=lambda c,s,z,r:limb((0,0,z),(.06,0,z+s),[(0,r*.7),(.3,r),(.7,r*.5),(1,.01)],c,n=12); f(emi('f1','#ff6a1a',4),1.15,2.2,.36); f(emi('f2','#ffd45a',7),.75,2.22,.22); light('POINT',(0,-.7,2.7),'#ff9440',200,.2)
def tuft(cols,seed):
    global R; R.seed(seed); [MATS.pop(f'grass{i}',None) for i in range(4)]; [mat(f'grass{i}',c,rough=.6) for i,c in enumerate(cols)]; grass(-.7,.7,-.3,.3,0,90,.5,gap=-1)
    for i in range(3): x=(i-1)*.45; tube([V((x,-.2,0)),V((x+.05,-.2,.6))],.025,MATS['grass0'],res=1); ball((x+.05,-.22,.66),(.11,.11,.09),emi('fl',['#ff8ad8','#8af0ff','#ffd45a'][seed%3],4),seg=10)
GT=['#1f6a5e','#2f8f6a','#6ac88a','#164a52']; GR=['#7a2a4a','#a83a4a','#f07a4a','#4a1a42']; GB=['#2a4a9a','#3a6ac0','#7ac0ff','#1c2a6a']
# 名稱:(寬,高,腳底離下緣,每公尺像素,仰角,格數,每格度數,建模)
OBJ={**{f'kart{w}':(150,142,30,42,20,32,11.25,lambda _,w=w:kart(w)) for w in range(4)},**{f'seg{w}':(56,66,16,42,20,8,45,lambda _,w=w:seg(w)) for w in range(4)},
 **{f'fly{"BA"[u]}{w}':(230,200,46,42,20,16,22.5,lambda _,w=w,u=u:fly(w,u)) for w in range(4) for u in(0,1)},
 'box':(126,126,33,63,14,6,15,box),'leaf':(66,81,9,63,10,8,45,leaf),'orb':(75,81,12,63,16,1,0,orb),'peel':(108,87,21,63,20,1,0,peel),'beetle':(180,135,39,63,18,8,45,beetle),'snail':(170,150,33,53,14,8,45,snail),'stump':(130,100,30,42,16,1,0,stump),
 'treeA':(210,240,14,28,8,1,0,lambda _:tree(['#3aa08a','#23786e','#17505c','#123a50'],3)),'treeB':(210,240,14,28,8,1,0,lambda _:tree(['#ff8a4a','#d84a4a','#8a2a5a','#5a1c4e'],5)),'treeC':(210,240,14,28,8,1,0,lambda _:tree(['#8ac0ff','#4a78d8','#2f4aa8','#232f7a'],8)),
 'shroomA':(180,170,14,30,8,1,0,lambda _:shroom('#d83a9a','#ff9af0',4)),'shroomB':(180,170,14,30,8,1,0,lambda _:shroom('#2a7ae0','#7af0ff',6)),'shroomC':(180,170,14,30,8,1,0,lambda _:shroom('#e0502a','#ffc85a',9)),
 'crysA':(130,130,12,30,8,1,0,lambda _:crys('#2fb8ff','#1f9dff',2)),'crysB':(130,130,12,30,8,1,0,lambda _:crys('#ff7a2a','#ff4a1a',7)),'crysC':(130,130,12,30,8,1,0,lambda _:crys('#c45aff','#a03aff',11)),
 'ruinA':(110,220,12,30,8,1,0,lambda _:ruin(5.6,0,3)),'ruinB':(110,170,12,30,8,1,0,lambda _:ruin(3.0,1,5)),'lamp':(56,130,8,34,8,1,0,lamp),
 'tuftA':(80,48,6,40,10,1,0,lambda _:tuft(GT,0)),'tuftB':(80,48,6,40,10,1,0,lambda _:tuft(GR,2)),'tuftC':(80,48,6,40,10,1,0,lambda _:tuft(GB,1)),
 'face0':(64,64,-56,54,4,1,146,lambda _:kart(0)),'face1':(64,64,-56,54,4,1,146,lambda _:kart(1))}
# ---- 可無縫重複的貼圖：物件在邊界外各複製一份 ----
def wrap(P,Q=None):
    Q=Q or P; bpy.context.view_layer.update(); c=bpy.context.scene.collection.objects
    for o in [o for o in c if o.type in('MESH','CURVE')]:
        for i in(-1,0,1):
            for j in(-1,0,1):
                if i or j: n=o.copy(); c.link(n); n.matrix_world=T(i*P,j*Q,0)@o.matrix_world
def t_road():
    R.seed(5); ms=[mat(f'rd{i}',a,rough=.8,bump=.5,scale=5,col2=b) for i,(a,b) in enumerate([('#5a5a88','#6c6c9c'),('#4c4c78','#5e5e8c'),('#66648e','#7a78a4')])]; ball((3.2,3.2,-9),(9,9,8.9),mat('gr','#1c1838'))
    for r in range(8):
        y=r*.8+.4; x=(r%2)*.5; e=x+6.4
        while x<e-.05: w=min(R.choice([.9,1.1,1.35]),e-x); w=w if e-x-w>.5 else e-x; block((x+w/2,y,R.uniform(-.04,.02)),(w-.07,.73,.3),R.choice(ms),bev=.09,jit=.035,sub=3); x+=w
    wrap(6.4)
def t_grass(cols):
    R.seed(8); [mat(f'grass{i}',c,rough=.7) for i,c in enumerate(cols)]; ball((3.2,3.2,-40),(60,60,40),mat('so',cols[3],rough=1)); grass(0,6.4,0,6.4,0,2600,.34,gap=-.5); [ball((R.uniform(0,6.4),R.uniform(0,6.4),.1),.07,emi('fw','#fff0b0',3),seg=8) for _ in range(9)]; wrap(6.4)
def t_wall():
    R.seed(3); st=mat('wl','#4d5478',rough=.75,bump=.7,scale=3,col2='#6c7298'); ball((1.6,.6,-9),(9,9,8.9),mat('gr','#1c1838'))
    for r in range(3):
        x=(r%2)*.4; e=x+3.2
        while x<e-.05: w=min(R.uniform(.6,1.0),e-x); w=w if e-x-w>.4 else e-x; block((x+w/2,.2+r*.4,0),(w-.05,.37,.3),st,bev=.07,jit=.04,sub=3); x+=w
    wrap(3.2,1.2)
TILE=dict(road=(256,256,6.4,t_road),grassA=(256,256,6.4,lambda:t_grass(GT)),grassB=(256,256,6.4,lambda:t_grass(GR)),grassC=(256,256,6.4,lambda:t_grass(GB)),wall=(128,48,3.2,t_wall))
def cam(W,H,ppm,foot,el):
    o=bpy.context.scene.camera; c=o.data; c.ortho_scale=max(W,H)/ppm; e=D(el); r=bpy.context.scene.render; r.resolution_x,r.resolution_y=W,H
    up=(H/2-foot)/ppm; o.location=V((0,-30*math.cos(e),30*math.sin(e)))+V((0,math.sin(e),math.cos(e)))*up; o.rotation_euler=(math.pi/2-e,0,0)
if __name__=='__main__':
    out=sys.argv[1]; part,of=[int(x) for x in(sys.argv[2] if len(sys.argv)>2 else '0/1').split('/')]; only=sys.argv[3].split(',') if len(sys.argv)>3 else None; os.makedirs(out,exist_ok=True); i=0
    for n in [*OBJ,*TILE]:
        if only and n not in only: continue
        fr=OBJ[n][5] if n in OBJ else 1; mine=[k for k in range(fr) if (i+k)%of==part]; i+=fr
        if not mine: continue
        MATS.clear(); RS.setup(int(os.environ.get('TH','1'))); r=bpy.context.scene.render
        if n in TILE:
            W,H,P,fn=TILE[n]; fn(); cam(W,H,W/P,H/2,0); o=bpy.context.scene.camera; o.location=(P/2,P/2*H/W,20); o.rotation_euler=(0,0,0); [setattr(l.data,'energy',0) for l in bpy.data.objects if l.type=='LIGHT']; light('SUN',(-3,4,6),'#fff0dc',3.4,.1,target=(0,0,0))
            r.filepath=f'{out}/{n}_00.exr'; bpy.ops.render.render(write_still=True); continue
        W,H,foot,ppm,el,fr,st,fn=OBJ[n]; fn(0); bpy.context.view_layer.update(); L=[(o,o.matrix_world.copy()) for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]; cam(W,H,ppm,foot,el)
        yaw=lambda k:(90-k*st) if st>=0 and n[:4] in('kart','flyA','flyB','seg0','seg1','seg2','seg3','beet','snai') else -k*st if n[:4]!='face' else 90-st
        for k in mine:
            for o,M in L: o.matrix_world=Rz(yaw(k))@M
            r.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
