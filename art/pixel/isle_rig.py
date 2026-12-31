"""平台爭霸（game19）的兩位角色：赤焰劍士（0）與蒼魂死神（1）。骨架沿用 rig.py 的 body()，造型、武器與布料在這裡。
記憶對戰、節奏大師、冰球、方塊對戰、接歌、成語炸彈與頒獎台也用同一套圖集。"""
from rig import *
def spike(a,b,r,m,n=7): limb(a,b,[(0,r),(.5,r*.72),(1,.004)],m,n=n,smooth=False)
def plate(vs,fs,m,**k): return obj('pl',vs,fs,m,smooth=False,**{'solid':.03,'bevel':.006,**k})
def flameblade(M,glow):
    """熔心大劍：寬刃、鋸齒背、中央一道熔岩"""
    go=mat('gold','#ffb43c',metal=.85,rough=.3); lt=mat('leather','#4a2430',rough=.7); bl=mat('blade','#f1ecf6',metal=.3,rough=.3,emit='#a89ac0',es=.14); b2=mat('blade2','#8b86b4',metal=.35,rough=.4)
    def w_():
        tube([V((-.40,0,0)),V((.16,0,0))],.036,lt); ball((-.44,0,0),.075,go); ball((-.44,-.05,0),.04,emi('rgem','#ff5a1e',5))
        for s in (1,-1): tube([V((.18,0,0)),V((.20,0,s*.20)),V((.30,0,s*.34)),V((.44,0,s*.36))],lambda t:.062*(1-t)+.012,go)
        ball((.2,-.02,0),(.10,.085,.11),go); ball((.2,-.09,0),.055,emi('rgem','#ff5a1e',5))
        prof=[(.26,.12),(.42,.17),(1.10,.15),(1.34,.185),(1.74,0)]
        for side,mm in ((1,bl),(-1,b2)):
            vs=[];fs=[]
            for x,w in prof: vs+=[(x,0,w*side),(x,-.05 if w else 0,0),(x,.05 if w else 0,0)]
            for i in range(4): a=i*3; fs+=[(a,a+1,a+4,a+3),(a+2,a,a+3,a+5)]
            obj('bl',vs,fs,mm,smooth=False)
        hot=emi('core%d'%bool(glow),'#ff6a1e' if not glow else '#ffa03a',3+glow*4)
        obj('core',[(.32,-.056,.03),(.62,-.056,.05),(.70,-.056,.012),(1.28,-.056,.03),(1.5,-.05,0),(1.28,-.056,-.03),(.70,-.056,-.012),(.62,-.056,-.05),(.32,-.056,-.03)],[tuple(range(9))],hot,smooth=False)
        if glow:
            for q in (1,-1): tube([V((x,-.004,w*q)) for x,w in prof],.02,emi('bedge','#ffb04a',7),res=1)
    within(M,w_)
def soulscythe(M,roll,glow):
    """月牙魂鐮：大彎刃、反側短刃、刃根魂火。roll 由 1 到 -1 是繞著柄翻面，中間值用來補翻刃的格子"""
    wf=1; M=M@Rx(90*(1-roll))
    si=mat('silver','#dbe6fb',metal=.7,rough=.3); hf=mat('haft','#3d3468',metal=.3,rough=.5); ice=mat('ice','#e4f8ff',metal=.2,rough=.2,emit='#5fbcff',es=.4+glow*.8); ic2=mat('ice2','#58a8f0',metal=.2,rough=.3,emit='#2f7bff',es=.4)
    def f_():
        tube([V((-.86,0,.03)),V((-.4,0,-.02)),V((.3,0,.02)),V((.9,0,-.01)),V((1.3,0,0))],.036,hf); spike(V((-.84,0,0)),V((-1.06,0,0)),.055,si)
        for q in (-.3,.42,1.08): limb((q,0,0),(q+.09,0,0),[(0,.045),(.5,.064),(1,.045)],si)
        n=24; f=lambda q:V((1.28+.40*math.sin(q*2.0)-.74*q*q,0,wf*-(-.18+1.30*q-.05*q*q)))
        rows=[]
        for i in range(n+1):
            t=i/n; c=f(t); tn=(f(t+.01)-c).normalized(); nr=V((-tn.z,0,tn.x))*(-wf); w=.205*(1-t)**.7*(1+.3*math.sin(t*3))+.004
            if i<3: w*=.6+.13*i
            rows.append((c-nr*w,c,c+nr*w*.8,.045*(1-t)))
        for k,mm in ((0,ice),(1,ic2)):
            vs=[];fs=[]
            for a,b,c,h in rows: p=(a,b) if k==0 else (b,c); vs+=[p[0]+V((0,-h*k,0)),p[1]+V((0,-h*(1-k),0))]
            for i in range(n): fs.append((i*2,i*2+1,i*2+3,i*2+2))
            obj('sc',vs,fs,mm,smooth=False,solid=.02)
        obj('bk',[(1.2,0,wf*.04),(1.36,0,wf*.06),(1.40,0,wf*.34),(1.22,0,wf*.2)],[(0,1,2,3)],si,solid=.045,smooth=False)
        ball((1.28,-.05,0),.085,emi('bgem','#5fe6ff',6+glow*4))
    within(M,f_)
def lantern(at,p):
    """腰間魂燈，跟著布料慢半拍晃"""
    a=D(270+(p['ca']-250)*.55+10*math.sin(p['cp']-1)); d=V((math.cos(a),0,math.sin(a))); e=V(at)+d*.22; si=mat('silver','#dbe6fb',metal=.7,rough=.3)
    tube([V(at),e],.014,si,res=1); M=T(*(e+d*.09))@d.to_track_quat('-Z','Y').to_matrix().to_4x4()
    within(M,lambda:[ball((0,0,0),(.07,.07,.09),emi('soul','#7ff2ff',6)),*[lathe([(.075,z-.02),(.09,z),(.05,z+.03)],si,n=10) for z in (-.09,.08)]])
def knight(p):
    ar=mat('steel','#3f3a5c',metal=.35,rough=.45); rd=mat('red','#ea2c3c',metal=.25,rough=.38); r2=mat('red2','#a3143c',metal=.2,rough=.5); dk=mat('dark','#2a2342',metal=.1,rough=.6); go=mat('gold','#ffb43c',metal=.85,rough=.3); cl=mat('cape','#c81c36',rough=.85); c2=mat('cape2','#7c1238',rough=.9); hot=emi('hot','#ff7a1e',4+p.get('glow',0)*3)
    body(p,dict(th=dk,plate=ar,shin=rd,trim=go,boot=ar,up=ar,fore=rd,glove=dk,torso=rd,belly=dk,rib=r2,belt=go,tk=.92,ak=.98,lk=.96,sw=.31,hs=1.10))
    Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    def chest():
        for s in (-1,1): plate([(.22,s*.03,.20),(.12,s*.24,.19),(.17,s*.21,-.02),(.31,s*.03,-.10)],[(0,1,2,3)],rd,solid=.05)
        tube([V((.16,-.26,.17)),V((.30,-.03,-.10)),V((.30,.03,-.10)),V((.16,.26,.17))],.024,go,res=2); ball((.30,-.01,.05),(.05,.075,.09),hot)
    within(Mc,chest)
    # 肩甲：靠鏡頭側特大、帶龍角；遠側小片
    def big():
        for k,(r,dz) in enumerate([(.31,.07),(.265,-.08),(.21,-.2)]): ball((0,-.06-.045*k,dz),(r,r*.86,r*.78),(rd,r2,rd)[k],rot=(-.5,0,0),cut=lambda c:c.z<-.1)
        ball((0,-.06,.062),(.325,.28,.22),go,rot=(-.5,0,0),cut=lambda c:c.z<-.12 or c.z>.06)
        for x,h,w in ((-.12,.40,.085),(.06,.28,.065)): tube([V((x,-.14,.24)),V((x-.05,-.24,.24+h*.45)),V((x-.17,-.24,.26+h*.8)),V((x-.30,-.18,.26+h))],lambda q:w*(1-q)+.006,go,res=2)
    def small():
        for k,(r,dz) in enumerate([(.22,.05),(.19,-.08)]): ball((0,.05*(k+1),dz),(r,r*.9,r*.8),rd if k==0 else r2,rot=(.5,0,0),cut=lambda c:c.z<-.1)
        tube([V((-.03,.12,.18)),V((-.10,.2,.3)),V((-.2,.2,.4))],lambda q:.06*(1-q)+.006,go,res=2)
    within(T(*p['_sF'])@p['_Rt'],big); within(T(*p['_sB'])@p['_Rt'],small)
    # 前臂與膝蓋的尖甲
    for k in ('_AF','_AB'):
        s,e,h=p[k]; d=(h-e).normalized(); b=e+(V((0,0,1))-d*d.z)*.06; spike(b+d*.12,b-d*.20+V((0,0,.08)),.06,go)
    for k in ('_LF','_LB'):
        a,b,c,_=p[k]; spike(b+V((.10,0,-.02)),b+V((.20,0,.16)),.07,go)
    # 裙甲：分片、跟著身體晃
    for i,a in enumerate((-2.5,-1.75,-1.05,-.35,.4,1.05)):
        d=V((math.cos(a),math.sin(a)*.84,0)); q0=pel+d*.21; sw=.06*math.sin(a*3+p['cp']); q=q0+d*.17+V((-.05+sw,0,-.36)); ax=(q-q0).normalized()
        obj('ta',[(-.12,0,0),(.12,0,0),(.13,0,.21),(0,0,.44),(-.13,0,.21)],[(0,1,2,3,4)],r2 if i%2 else rd,solid=.035,bevel=.01,M=T(*q0)@(Matrix(((-d.y,d.x,0),(-d.x,-d.y,0),ax)).transposed().to_4x4()))
    def head():
        ball((0,0,.02),(.21,.185,.225),rd); ball((-.03,0,.03),(.225,.03,.24),go)
        # 面甲：尖下巴、發光眼縫
        plate([(.08,-.195,.12),(.285,0,.10),(.08,.195,.12),(.05,-.185,-.12),(.32,0,-.10),(.05,.185,-.12),(.20,0,-.27)],[(0,3,4,1),(1,4,5,2),(3,6,4),(4,6,5)],dk)
        plate([(.03,-.205,.10),(.10,-.215,-.02),(.21,-.13,-.24),(.05,-.17,-.24)],[(0,1,2,3)],rd); plate([(.03,.205,.10),(.10,.215,-.02),(.21,.13,-.24),(.05,.17,-.24)],[(0,1,2,3)],rd)
        plate([(.10,-.205,.17),(.34,0,.09),(.10,.205,.17),(.10,0,.26)],[(0,1,3),(1,2,3)],r2); tube([V((.10,-.21,.165)),V((.35,0,.085)),V((.10,.21,.165))],.016,go,res=1)
        for s in (-1,1):
            e=p['eye']; obj('eye',[(.125,s*.205,.055+.035*e),(.30,s*.035,.018+.015*e),(.315,s*.035,-.022),(.125,s*.205,.028)],[(0,1,2,3)],emi('reye','#ffe04a',8),smooth=False,solid=.012)
            tube([V((-.02,s*.17,.14)),V((-.08,s*.33,.20)),V((-.10,s*.37,.38)),V((.02,s*.30,.58))],lambda t:.078*(1-t)+.006,go)
    within(Mh,head)
    # 火焰盔纓
    top=Mh@V((-.10,0,.24)); fl=[emi('fl0','#ff8a22',1.1),mat('fl1','#ff4a24',rough=.8,emit='#ff3a14',es=.6),mat('plume','#e8283a',rough=.8,emit='#d01a2a',es=.25)]
    for k in range(6):
        a=k/5; ribbon(top+V((-.05*a,(a-.5)*.05,-.04*a)),140-35*a,p['ca']+a*26-26,(.80+.20*math.sin(k*2.3)),.085,17+p['cw'],p['cp']+k*.45,fl[k%3],nu=6,nv=18,spread=.35,fold=.02)
    # 雙片披風
    for k,(y,w,l) in enumerate(((.12,.28,1.14),(-.10,.27,1.28))): ribbon(Mc@V((-.18,y,.2)),236,p['ca']+(7 if k else -5),l*p['cl'],w,12+p['cw'],p['cp']+k*.7,cl if k else c2,jag=.18,spread=1.7,nu=20)
    flameblade(p['_Mw'],p.get('glow',0))
def reaper(p):
    cl=mat('cloth','#2a6fd6',rough=.8); c2=mat('cloth2','#1b3488',rough=.85); si=mat('silver','#dbe6fb',metal=.7,rough=.3); s2=mat('silver2','#8492cc',metal=.5,rough=.4); dk=mat('dark','#231d44',metal=.1,rough=.6); bb=emi('bband','#59d8ff',4); bone=mat('bone','#eef2fb',rough=.5,emit='#9fc4ff',es=.12)
    body(p,dict(th=c2,plate=c2,shin=si,trim=s2,boot=dk,up=cl,fore=si,glove=bone,torso=cl,belly=c2,rib=s2,belt=si,tk=.78,ak=.80,lk=.84,sw=.27,hs=1.16,band=bb)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    within(Mc,lambda:[ball((.23,-.02,.02),(.06,.06,.09),emi('bgem','#5fe6ff',6)),*[tube([V((.05,s*.25,.2)),V((.21,s*.09,.10)),V((.19,s*.06,-.16))],.02,si,res=2) for s in (-1,1)]])
    for s,y in ((p['_sF'],-1),(p['_sB'],1)):
        def pad():
            for k,(r,dz) in enumerate([(.21,.06),(.175,-.06)]): ball((0,y*.05*(k+1),dz),(r,r*.9,r*.8),si if k==0 else s2,rot=(y*.5,0,0),cut=lambda c:c.z<-.08)
            for k in range(2): tube([V((-.03-.06*k,y*.12,.16-.10*k)),V((-.16-.05*k,y*.22,.26-.10*k)),V((-.34-.04*k,y*.2,.30-.12*k))],lambda q:.055*(1-q)+.005,bone,res=2)
        within(T(*s)@p['_Rt'],pad)
    # 袍尾：四片長短不一
    for k,(y,l,w) in enumerate(((-.19,1.02,.17),(.19,.94,.17),(-.07,1.22,.19),(.07,1.12,.18))): ribbon(pel+V((-.07-.03*(k>1),y,.07)),250,p['ca']+(k-1.5)*8,l*p['cl'],w,15+p['cw'],p['cp']+k*.8,cl if k%3 else c2,nu=14,nv=24,jag=.2,spread=1.55)
    ribbon(pel+V((.16,0,.03)),282,(p['ca']+270)/2+8,.50,.11,6+p['cw']*.4,p['cp']+2,c2,nu=8,nv=12,spread=1.2,jag=.2)
    def mantle(u,v):
        a=u*math.tau; r=.12+.30*v; return V((-.03+math.cos(a)*r,math.sin(a)*r*1.08,.34-.27*v**1.5-(.13*abs(math.sin(a*4)) if v>.93 else 0)))
    within(Mc,lambda:sheet(mantle,cl,nu=64,nv=14)); lantern(pel+V((.05,-.23,.02)),p)
    def head():
        def hood(u,v):
            a=(u-.5)*4.2; t=v*math.pi*.93; r=math.sin(t); x=math.cos(a)*r; y=math.sin(a)*r; z=math.cos(t)
            return V((-(x*.27+.30*max(0,1-t/1.3)**1.6)-.03,y*.245,z*.28+.03+.07*max(0,1-t/1.2)**2))
        sheet(hood,cl,nu=40,nv=28,solid=.035); ball((-.02,0,-.01),(.19,.19,.22),mat('void','#070a24',rough=1))
        tube([V((.02,.245*math.sin(D(w)),.03+.28*math.cos(D(w)))) for w in range(-140,141,20)],.026,si,res=2)
        # 骨面具
        plate([(.12,-.155,.12),(.20,0,.15),(.12,.155,.12),(.13,-.165,-.02),(.235,0,.0),(.13,.165,-.02),(.16,-.085,-.15),(.215,0,-.20),(.16,.085,-.15)],[(0,3,4,1),(1,4,5,2),(3,6,7,4),(4,7,8,5)],bone)
        for s in (-1,1): e=p['eye']; obj('e',[(.165,s*.155,.10+.02*e),(.240,s*.022,.025+.012*e),(.250,s*.03,-.055),(.180,s*.145,-.035)],[(0,1,2,3)],mat('socket','#0a1038',rough=1),smooth=False,solid=.02); obj('e2',[(.185,s*.128,.048+.02*e),(.258,s*.05,.012+.008*e),(.262,s*.055,-.024),(.195,s*.12,-.004)],[(0,1,2,3)],emi('beye','#4fe4ff',5),smooth=False,solid=.02)
    within(Mh,head); b=Mh@V((-.30,0,.26))
    for k in range(2): ribbon(b,165-15*k,p['ca']+(10 if k else -6),.62+.10*k,.07,18+p['cw'],p['cp']+k,cl if k else c2,nu=6,nv=18,spread=.35,fold=.012)
    soulscythe(p['_Mw'],p['wf'],p.get('glow',0))
def pose(who,**k):
    """清掉上一格，生成新的一格"""
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,**k,'who':'isle'}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted()
    within(M,lambda:(knight if who==0 else reaper)(p))
