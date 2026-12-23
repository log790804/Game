"""打地鼠的角色與木槌。python g09_moles.py <out dir> [part/of] [類型,類型]
類型：normal 礦工地鼠、helmet 鐵盔地鼠、gold 黃金地鼠、king 地鼠王、chick 小雞、ham1 熔金巨槌、ham2 霜晶槌。
面向鏡頭（-y）；z=0 是洞口平面，以下會被遊戲裁掉。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from render_sprites import setup
W,H,FOOT,PPM=160,144,36,40
S=math.sin; C=math.cos
FUR=dict(normal=('#a8683e','#7a4428','#f2c898'),helmet=('#7d6a8c','#54456a','#d8c4d8'),gold=('#ffb52e','#d87a1a','#fff0a8'),king=('#8a4ae0','#5a2aa8','#e8c0ff'),twin=('#22b0b8','#146a90','#d0fff0'),thief=('#4a4668','#2c2844','#c8bcd8'))
_block=block
def block(*a,**k):   # block 只設了 location，within 需要同步的矩陣
    o=_block(*a,**k); o.matrix_world=o.matrix_basis.copy(); return o
BASE=dict(sq=1,tilt=0,look=0,armL=0,armR=0,eye=1,mood=-.4,jaw=.1,tongue=0,z=0,bare=0,flap=0,x=0)
def cone(p,q,r,m,n=7): limb(p,q,[(0,r),(.35,r*.82),(1,.006)],m,n=n,smooth=n>8)
def ring(c,r,w,m,sy=1,n=28,tz=0): tube([V((c[0]+C(a)*r,c[1]+S(a)*r*sy,c[2]+tz*S(a))) for a in [i/n*math.tau for i in range(n+1)]],w,m)
def eyes(p,x,y,z,r,iris):
    wh=mat('eyew','#fff6e8',rough=.3,emit='#fff0e0',es=.45); bk=mat('pupil','#140a24',rough=.2); lid=mat('lid','#1a0c2c',rough=.8); hi=emi('hi','#ffffff',3)
    for s in (-1,1):
        c=V((s*x,y,z))
        if p['eye']>.2:
            e=p['eye']; k=p['look']*r*.35
            ball(c,(r,.06,r*1.15*e),wh); ball(c+V((k,-.045,-.01)),(r*.70,.04,r*.88*e),iris); ball(c+V((k,-.075,-.01)),(r*.38,.03,r*.62*e),bk); ball(c+V((k-r*.3,-.105,r*.35)),(r*.24,.015,r*.24),hi)
            a=p['mood']; tube([c+V((s*r*1.25,-.05,r*(1.05-a*.5))),c+V((0,-.09,r*1.18)),c+V((-s*r*1.15,-.05,r*(1.05+a*.8)))],.045,lid)
        else:  # 痛到擠成 > <
            tube([c+V((s*r*1.1,-.05,r*.8)),c+V((-s*r*.8,-.09,0))],.045,lid); tube([c+V((-s*r*.8,-.09,0)),c+V((s*r*1.1,-.05,-r*.8))],.045,lid)
def crown(z,k=1):
    go=mat('crown','#ffc02e',metal=.7,rough=.28,emit='#ff9a1a',es=.12); M=T(0,0,z)@Matrix.Scale(k,4)
    def f():
        lathe([(.40,0),(.43,.05),(.40,.12),(.43,.17),(.36,.17),(.34,0)],go,n=32)
        for i in range(7):
            a=i/7*math.tau-math.pi/2; p=V((C(a)*.41,S(a)*.41,.14)); h=.42 if i==0 else .32; cone(p,p+V((C(a)*.10,S(a)*.10,h)),.13,go); ball(p+V((C(a)*.11,S(a)*.11,h+.02)),.055,emi('cg%d'%(i%2),['#ff3a5a','#4ad8ff'][i%2],2.2))
        ball((0,-.43,.08),(.09,.05,.08),emi('cg0','#ff3a5a',2.2))
    within(M,f)
def helm(z=0):
    ir=mat('steel','#9aa6c8',metal=.65,rough=.32,bump=.15,scale=9); dk=mat('steeld','#4a5078',metal=.6,rough=.4); go=mat('gold','#f0a838',metal=.85,rough=.32); bo=mat('horn','#ffe2b0',rough=.45)
    def f():
        lathe([(.60,0),(.62,.10),(.57,.30),(.42,.50),(.20,.62),(.01,.66)],ir,sy=.92,n=32); lathe([(.61,-.02),(.68,.03),(.68,.10),(.61,.13)],go,sy=.92,n=32)
        limb((0,-.60,.05),(0,-.05,.68),[(0,.07),(.5,.09),(1,.05)],go,n=8)
        for i in range(8): a=i/8*math.tau+.2; ball((C(a)*.66,S(a)*.61,.07),.04,dk)
        for s in (-1,1): tube([V((s*.5,0,.24)),V((s*.78,-.02,.28)),V((s*.92,-.04,.50)),V((s*.88,-.04,.76))],lambda t:.13*(1-t)+.012,bo); limb((s*.48,0,.22),(s*.64,0,.26),[(0,.16),(.6,.17),(1,.14)],go)
    within(T(0,0,z),f)
def mole(kind,p):
    a,b,c=FUR[kind]; sh=dict(gold=dict(metal=.35,rough=.35,emit='#ff8a1a',es=.10)).get(kind,dict(rough=.75))
    fu=mat('fur'+kind,a,bump=.5,scale=11,col2=None if kind=='gold' else b,**sh); f2=mat('fur2'+kind,b,rough=.8); be=mat('belly'+kind,c,rough=.8,bump=.2,scale=12); pk=mat('pink','#ff7a96',rough=.4,coat=.4); cl=mat('claw','#fff0d0',rough=.4); mo=mat('mouth','#5a0f30',rough=.8)
    go=mat('gold','#f0a838',metal=.85,rough=.32)
    def body():
        limb((0,.02,-.75),(0,0,1.55),[(0,.56),(.35,.63),(.62,.60),(.80,.52),(.93,.34),(1,.02)],fu,n=36)
        ball((0,-.22,.22),(.43,.44,.62),be)
        sc=mat('scarf'+kind,dict(normal='#1fae8a',helmet='#d83a4a',gold='#d8304a',king='#e0263a',twin='#ff5aa0',thief='#1c1830')[kind],rough=.65); ring((0,-.02,.62),.585,.10,sc,sy=1)
        if kind=='normal': cone((.22,-.62,.60),(.34,-.72,.22),.13,sc); cone((.12,-.64,.60),(.06,-.74,.26),.12,sc)
        if kind in('gold','king'): ball((0,-.66,.56),(.13,.07,.14),emi('gem'+kind,'#ff3a6a' if kind=='gold' else '#4ae0ff',2.6)); ring((0,-.02,.72),.56,.045,go)
        if kind=='thief':   # 橫條衣與贓物袋
            wt=mat('stripe','#f0ecff',rough=.8)
            for z in (.02,.26): ring((0,0,z),.615,.055,wt)
            sk=mat('sack','#d8a860',rough=.9,bump=.4,scale=9,col2='#a87838'); ball((.62,.30,.80),(.46,.36,.50),sk); limb((.40,.05,1.15),(.30,-.02,1.36),[(0,.16),(.5,.08),(1,.14)],sk); within(T(.72,-.06,.82),lambda:lathe([(.17,-.03),(.17,.03),(.02,.03)],go,Matrix.Rotation(D(90),4,'X'),n=20))
        if kind=='king':
            cp=mat('cape','#c81e3e',rough=.7,bump=.2)
            for s in (-1,1): ball((s*.60,.16,.25),(.30,.26,.70),cp); ball((s*.50,-.08,.68),(.24,.28,.12),mat('ermine','#fff0e8',rough=.9,bump=.6,scale=14))
        for s,k in ((-1,p['armL']),(1,p['armR'])):
            sh_=V((s*.52,-.12,.42)); hd=V((s*.60,-.60,.10)).lerp(V((s*.92,-.22,1.02)),k); el=sh_.lerp(hd,.5)+V((s*.14,0,-.05)); tube([sh_,el,hd],.15,fu); ball(hd,(.20,.15,.17),pk)
            d=V((s*.05,-.34,-.94)).lerp(V((s*.30,-.2,.93)),k).normalized()
            for j in (-1.5,-.5,.5,1.5): q=hd+V((j*.095,-.07,0)); cone(q+d*.05,q+d*.29+V((j*.03,0,0)),.058,cl)
    def head():
        for s in (-1,1): ball((s*.47,.04,1.30),(.16,.09,.17),fu); ball((s*.48,-.04,1.30),(.09,.05,.10),pk)
        if not(kind in('king','gold','thief') or (kind=='helmet' and not p['bare'])):
            for x,h in ((-.12,.22),(.02,.32),(.15,.2)): cone((x*.6,0,1.46),(x*1.4,.0,1.52+h),.08,f2)
        for s in (-1,1): ball((s*.15,-.52,.93),(.23,.24,.17),be)
        ball((0,-.80,1.03),(.155,.11,.115),pk); ball((-.05,-.89,1.07),(.045,.03,.035),emi('hi','#ffffff',3))
        j=p['jaw']; ball((0,-.55,.80-j*.10),(.18+.05*j,.15,.05+.15*j),mo)
        if p['tongue']: tube([V((.03,-.62,.78)),V((.05,-.80,.70)),V((.08,-.84,.48+.08*p['tongue']))],.075,mat('tong','#ff4a78',rough=.4,coat=.4))
        else:
            for s in (-1,1): block((s*.062,-.72,.80),(.105,.05,.17),mat('tooth','#fffbea',rough=.3,emit='#fff6d8',es=.3),bev=.015,jit=0,sub=1)
        eyes(p,.255,-.475 if kind!='king' else -.50,1.17,.145,emi('ir'+kind,dict(normal='#ffb02e',helmet='#ff5a3a',gold='#ff3a6a',king='#4ae0ff',twin='#ff5aa0',thief='#fff04a')[kind],1.2))
        if kind=='normal':  # 礦工護目鏡推到額頭
            lt=mat('leather','#4a2a30',rough=.7); ring((0,0,1.40),.43,.055,lt,sy=1)
            for s in (-1,1): within(T(s*.19,-.42,1.45)@Rx(68),lambda:lathe([(.17,-.05),(.18,.05),(.13,.07),(.12,.0)],go,n=20)); ball((s*.19,-.44,1.46),(.13,.07,.12),mat('lens','#3fd0ff',rough=.1,emit='#1f9dff',es=.8,coat=1))
        if kind=='twin':
            ring((0,0,1.40),.47,.055,mat('bandt','#ff5aa0',rough=.6)); st=emi('star','#ffe85a',2)
            obj('star',[(C(math.pi/2+i*math.pi/5)*(.17 if i%2==0 else .075),-.52,1.45+S(math.pi/2+i*math.pi/5)*(.17 if i%2==0 else .075)) for i in range(10)],[tuple(range(10))],st,smooth=False,solid=.05)
        if kind=='thief':
            bk=mat('mask','#120c20',rough=.6)
            for s in (-1,1): ball((s*.24,-.40,1.17),(.27,.10,.17),bk)
            ring((0,.02,1.17),.49,.06,bk); lathe([(.50,1.30),(.52,1.38),(.46,1.54),(.28,1.68),(.02,1.72)],mat('bean','#c8324a',rough=.9,bump=.3,scale=16),n=32); ring((0,0,1.34),.50,.06,mat('stripe','#f0ecff',rough=.8)); ball((0,0,1.76),.09,mat('stripe','#f0ecff'))
        if kind=='helmet' and not p['bare']: helm(1.24)
        if kind=='gold': within(T(0,-.05,1.40),lambda:[cone((x*.7,0,0),(x*1.5,0,h),.10,mat('gc','#ffe88a',metal=.3,rough=.2,emit='#ffc83a',es=1.2),n=6) for x,h in ((-.26,.30),(-.12,.46),(.03,.60),(.17,.44),(.29,.28))])
        if kind=='king':
            wm=mat('must','#fff0e8',rough=.9,bump=.3,scale=14)
            for s in (-1,1): tube([V((s*.05,-.80,.90)),V((s*.25,-.80,.80)),V((s*.48,-.66,.84)),V((s*.60,-.54,1.02))],lambda t:.10*(1-t)+.02,wm)
            crown(1.42,.92)
    body(); within(T(0,0,.7)@Ry(p['tilt'])@T(0,0,-.7),head)
def chick(p):
    yl=mat('yel','#ffd83a',rough=.8,bump=.4,scale=12,emit='#ffb81a',es=.12); y2=mat('yel2','#fff2a0',rough=.85); og=mat('beak','#ff7a1e',rough=.35,coat=.3); bl=mat('bow','#ff3a5a',rough=.6); wh=mat('flagw','#ffffff',rough=.7,emit='#ffffff',es=.4)
    limb((0,0,-.7),(0,0,1.22),[(0,.50),(.4,.60),(.7,.58),(.88,.42),(.97,.2),(1,.02)],yl,n=36); ball((0,-.24,.22),(.42,.40,.50),y2)
    def head():
        for x,h in ((-.1,.18),(.02,.28),(.13,.17)): cone((x*.5,0,1.14),(x*1.6,0,1.2+h),.07,yl)
        cone((0,-.50,.74),(0,-.86,.70-.05*p['jaw']),.15,og,n=10)
        if p['jaw']>.4: ball((0,-.56,.60),(.12,.13,.10),mat('mouth','#5a0f30'))
        eyes({**p,'mood':max(p['mood'],.6)},.25,-.50,.90,.15,mat('ce','#5a2a28',rough=.2))
        for s in (-1,1): ball((s*.42,-.42,.72),(.09,.05,.06),mat('cheek','#ff8a6a',rough=.8))
    within(T(0,0,.4)@Ry(p['tilt'])@T(0,0,-.4),head)
    ring((0,0,.44),.60,.085,bl); 
    for s in (-1,1): ball((s*.17,-.66,.42),(.16,.08,.12),bl)
    ball((0,-.70,.42),.075,bl)
    for s in (-1,1): f=p['flap']; within(T(s*.54,0,.34)@Ry(-s*(20+f*95)),lambda:ball((0,-.05,-.20),(.12,.24,.30),yl))
def hammer(kind,p):
    """槌面朝下敲在原點；握把往外（ham1 往左、ham2 往右）"""
    s=-1 if kind=='ham1' else 1; piv=V((s*1.45,0,.55)); M=T(p['x'],0,p['z'])@Matrix.Translation(piv)@Ry(s*p['tilt'])@Matrix.Translation(-piv)
    def one():
        go=mat('gold','#ffb83a',metal=.75,rough=.3); lt=mat('leather','#5a2a34',rough=.7)
        limb((0,0,.55),(s*1.5,0,.55),[(0,.085),(1,.075)],lt if kind=='ham1' else mat('hs','#5a78c8',metal=.4,rough=.4)); ball((s*1.55,0,.55),.13,go if kind=='ham1' else mat('ic','#7df0ff',rough=.1,emit='#2fd0ff',es=.9,coat=1))
        for x in (.75,1.0,1.25): limb((s*x,0,.55),(s*(x+.08),0,.55),[(0,.10),(1,.10)],go if kind=='ham1' else mat('silver','#dbe8ff',metal=.55,rough=.28))
        if kind=='ham1':
            rd=mat('red','#ee2a34',metal=.2,rough=.35,coat=.4); la=emi('lava','#ff8a1e',3.2); block((0,0,.55),(.72,.66,.80),rd,bev=.09,jit=.01)
            for z in (.13,.97): block((0,0,z),(.86,.80,.22),go,bev=.06,jit=.008)
            ball((0,-.35,.55),(.17,.06,.17),la)
            for q in (-1,1): cone((q*.30,0,1.05),(q*.42,0,1.30),.10,go)
            cone((-s*.36,0,.55),(-s*.68,0,.55),.16,go)
        else:
            si=mat('silver','#dbe8ff',metal=.55,rough=.28); ic=mat('ic','#7df0ff',rough=.1,emit='#2fd0ff',es=.9,coat=1); bl=mat('blue','#2a6cf0',metal=.25,rough=.35,coat=.4)
            lathe([(.30,.02),(.44,.10),(.44,.30),(.33,.42),(.33,.68),(.44,.80),(.44,1.0),(.30,1.08)],bl,n=8,smooth=False); lathe([(.45,.14),(.49,.20),(.45,.26)],si,n=8,smooth=False); lathe([(.45,.84),(.49,.90),(.45,.96)],si,n=8,smooth=False)
            for a,h in ((0,.42),(2.1,.32),(4.2,.34)): cone((C(a)*.14,S(a)*.14,1.02),(C(a)*.26,S(a)*.22,1.05+h),.12,ic,n=6)
            ball((0,-.35,.55),(.13,.06,.17),emi('fro','#6ff4ff',3.2)); cone((-s*.30,0,.55),(-s*.66,0,.66),.13,ic,n=6)
    within(M,one)
def spiral(m,r,z,w=.03): tube([V((C(a*.9)*r*a/9,-.02-S(a*.9)*0,z+S(a*.9)*r*a/9)) for a in [i/3 for i in range(28)]],w,m)
def prop(kind,p):
    go=mat('gold','#ffb83a',metal=.75,rough=.3); wh=emi('ew','#fff4e0',1.3); red=emi('er','#ff3a2a',2.6)
    if kind=='bomb':
        h=p['hot']; sk=mat('bsk%d'%h,'#2c2450' if not h else '#e0263a',rough=.25,coat=.7,emit='#ff2a1a',es=.5*h); ball((0,0,.62),.60,sk,seg=48)
        within(T(0,0,.62)@Ry(18)@T(0,0,-.62),lambda:[lathe([(.24,1.12),(.26,1.18),(.22,1.32),(.10,1.32)],go,n=24),tube([V((0,0,1.30)),V((.04,0,1.46)),V((.18,-.04,1.54))],.05,mat('rope','#e8c89a',rough=.8))]); 
        for s in (-1,1):
            obj('eye',[(s*.08,-.60,.60),(s*.40,-.52,.86),(s*.40,-.55,.58),(s*.18,-.62,.52)],[(0,1,2,3)],red if not h else wh,smooth=False,solid=.02); ball((s*.24,-.64,.65),(.05,.03,.07),mat('pp','#1a0820'))
        n=5
        tube([V((-.30+.6*i/(2*n),-.60+.04*abs(i-n)/n,.36+.07*(i%2))) for i in range(2*n+1)],.03,wh)
    if kind=='mudball':
        md=mat('md','#8a5230',rough=.35,coat=.6,bump=.5,scale=5,col2='#5a3018'); rock((0,0,.6),(.56,.5,.56),md,disp=.25,sub=5,seed=3)
        for a,r in ((.5,.62),(1.7,.6),(2.8,.66),(3.9,.6),(5.2,.64)): ball((C(a)*r,0,.6+S(a)*r),.13,md)
    if kind=='potion':
        gl=mat('pot','#b04aff',rough=.05,emit='#a03aff',es=1.1,coat=1); lathe([(.02,0),(.34,.02),(.52,.24),(.50,.50),(.28,.74),(.17,.84),(.17,1.0)],gl,n=36); lathe([(.21,.98),(.23,1.04),(.20,1.10),(.02,1.10)],go,n=24); limb((0,0,1.08),(0,0,1.28),[(0,.13),(1,.16)],mat('cork','#c8925a',rough=.9))
        obj('bolt',[(.10,-.56,.62),(-.20,-.58,.30),(-.02,-.58,.30),(-.10,-.58,.02),(.22,-.58,.38),(.04,-.58,.38)],[(0,1,2,5),(2,3,4,5)],emi('bo','#fff27a',3),smooth=False,solid=.05)
    if kind=='egg':
        ball((0,0,.62),(.50,.46,.62),mat('eg','#fff0c8',rough=.4,coat=.3))
        for a,z,r in ((-.7,.55,.13),(.2,.8,.10),(.5,.36,.14),(-.2,.28,.08),(-.3,1.0,.08)): ball((S(a)*.42,-C(a)*.40,z),(r,.08,r),mat('sp','#ff8a2e',rough=.5))
    if kind=='mud':
        md=mat('md','#8a5230',rough=.3,coat=.8,bump=.5,scale=5,col2='#5a3018'); q=p['k']
        rock((0,-.05,.12),(1.0*q,.95*q,.34*q),md,disp=.35,sub=6,seed=5)
        for a,r,s in ((.2,.95,.24),(1.3,.8,.2),(2.6,.98,.26),(3.6,1.0,.22),(4.6,1.0,.26),(5.5,1.02,.2)): ball((C(a)*r*q,S(a)*r*q,.06),(s*q,s*q,.13),md)
        for a,r in ((4.2,.45),(5.1,.5),(1,.3)): ball((C(a)*r*q,S(a)*r*q,.40*q),.13*q,md)
    if kind=='dirt':
        dm=mat('dirtm','#b07a50',rough=.95,bump=.8,scale=5,col2='#7a4c44'); q=p['k']; rock((0,-.05,.05),(.62,.55,.34*q),dm,disp=.4,sub=5,seed=int(q*10))
        for i in range(6): a=i*1.05+q; rock((C(a)*.6,S(a)*.5-.05,.10+.12*q*(i%2)),(.13,.12,.11),dm,disp=.3,sub=2,seed=i)
    if kind=='link': tube([V((C(a)*.17,0,S(a)*.11)) for a in [i/16*math.tau for i in range(17)]],.045,go)
    if kind=='mini': crown(0,.52)
    if kind=='helm': within(T(0,0,.2),helm)
    if kind=='crown': crown(.3,1.15)
PROPS=dict(bomb=[('idle',dict(hot=0)),('idle',dict(hot=1))],mudball=[('fly',{})],potion=[('fly',{})],egg=[('fly',{})],mud=[('on',dict(k=.45)),('on',dict(k=.75)),('on',dict(k=1))],helm=[('fly',{})],crown=[('fly',{})],dirt=[('on',dict(k=.7)),('on',dict(k=1.1)),('on',dict(k=1.4))],link=[('on',{})],mini=[('on',{})])
def clear():
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
def pose(kind,**k):
    clear(); p={**BASE,**k}
    if kind in PROPS: return prop(kind,p)
    if kind[:3]=='ham': return hammer(kind,p)
    q=1/math.sqrt(p['sq']); k=1.12 if kind=='king' else 1; M=T(p['x'],0,p['z'])@Matrix.Diagonal((q*k,q*k,p['sq']*k,1))
    within(M,lambda:chick(p) if kind=='chick' else mole(kind,p))
def frames(kind):
    L=[]; A=lambda n,l:[L.append((n,i,q)) for i,q in enumerate(l)]; t=math.tau
    if kind in PROPS: return [(n,sum(a[0]==n for a in PROPS[kind][:i]),q) for i,(n,q) in enumerate(PROPS[kind])]
    if kind[:3]=='ham':
        A('swing',[dict(tilt=0),dict(tilt=22),dict(tilt=48),dict(tilt=66)]); A('stun',[dict(tilt=-28)]); return L
    A('pop',[dict(sq=1.16,armL=.9,armR=.9,jaw=.8,mood=.4,flap=.8)])
    A('idle',[dict(sq=1+.03*S(t*i/4),tilt=3*S(t*i/4),look=[-1,0,1,0][i],flap=.1*(i%2)) for i in range(4)])
    A('taunt',[dict(sq=1+.03*(i%2),tilt=[-9,0,9,0][i],armL=[1,.4,.1,.6][i],armR=[.1,.6,1,.4][i],tongue=.1+(i%2)*.9,jaw=.7,mood=-.7,flap=[.9,.4,.9,.4][i]) for i in range(4)])
    A('worry',[dict(sq=.94+.04*i,look=0,mood=1,jaw=.45,tilt=[-3,3][i],flap=.3) for i in range(2)])
    A('hit',[dict(sq=.42,eye=.1,jaw=.8,armL=.55,armR=.55,mood=-1,flap=.9),dict(sq=.62,eye=.1,jaw=.7,armL=.7,armR=.7,flap=.9,tilt=-5),dict(sq=1.14,eye=.1,jaw=.7,armL=.95,armR=.95,tongue=.8,flap=1,tilt=7),dict(sq=.96,eye=.1,jaw=.5,armL=.5,armR=.5,tongue=.3,tilt=-9,flap=.6)])
    if kind=='helmet': L+=[('bare_'+n,i,{**q,'bare':1}) for n,i,q in list(L)]
    return L
KINDS=['normal','helmet','gold','king','twin','thief','chick','ham1','ham2',*PROPS]
if __name__=='__main__':
    out=sys.argv[1]; part,of=[int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '0/1').split('/')]; flt=sys.argv[3].split(',') if len(sys.argv)>3 else KINDS; only=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); setup(int(os.environ.get('TH','1'))); sc=bpy.context.scene; r=sc.render; r.resolution_x=W; r.resolution_y=H; c=sc.camera; c.data.ortho_scale=W/PPM; e=D(20); up=V((0,S(e),C(e))); c.rotation_euler=(math.pi/2-e,0,0); c.location=up*((H/2-FOOT)/PPM)+V((0,-20*C(e),20*S(e)))
    L=[(k,*f) for k in flt for f in frames(k) if not only or f[0] in only]
    for i,(kind,n,k,ps) in enumerate(L):
        if i%of==part: pose(kind,**ps); r.filepath=f'{out}/{kind}-{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
