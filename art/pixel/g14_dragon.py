"""泡泡龍的兩隻小龍。python g14_dragon.py <ember|frost> <out dir> [part/of] [動作,動作]
熔甲龍：圓壯、短角、金色胸甲與熔岩裂紋；霜晶龍：修長、長晶角、背上一排冰晶。面向 +x，鏡頭在 -y。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from render_sprites import setup
S=math.sin
BASE=dict(z=0,x=0,lean=4,head=0,turn=0,jaw=.06,aF=-38,aB=-30,rF=.36,rB=.36,wing=0,tail=0,eye=1,mood=0,sq=1,rot=0,step=0,glow=0,yaw=-34)
def cone(p,q,r,m,n=7): limb(p,q,[(0,r),(.35,r*.82),(1,.006)],m,n=n,smooth=n>8)
def plate(c,s,m,rot=(0,0,0)): return ball(c,s,m,rot=rot,seg=24)
def wing(side,up,big,mem,bone):
    a=V((-.2,side*.16,.82)); k=big; f=D(38+up)
    tip=[V((-.30-.32*k*math.cos(f+j*.55),side*(.30+.46*k*math.cos(j*.35)),.86+.72*k*S(f-j*.62))) for j in range(3)]
    el=a+V((-.10,side*.2*k,.34*k*S(f)+.08)); tube([a,el,tip[0]],lambda t:.045*(1-t*.6),bone)
    for t in tip[1:]: tube([el,t],.02,bone)
    root=V((-.24,side*.13,.58)); P=[tip[0],tip[0].lerp(tip[1],.5).lerp(el,.24),tip[1],tip[1].lerp(tip[2],.5).lerp(el,.24),tip[2],tip[2].lerp(root,.5).lerp(el,.15),root]
    obj('mem',[el,*P,a],[(0,i,i+1) for i in range(1,8)],mem,smooth=False,solid=.02)
def eyes(p,Mx,x,y,z,r,iris):
    wh=mat('eyew','#fff6e8',rough=.3,emit='#fff0e0',es=.35); bk=mat('pupil','#140a24',rough=.2); lid=mat('lid','#1a0c2c',rough=.8); hi=emi('hi','#ffffff',3)
    for s in (-1,1):
        n=V((.80,s*.60,.08)).normalized(); c=V((x,s*y,z)); t=V((-n.y,n.x,0)).normalized(); u=n.cross(t)
        if u.z<0: u=-u
        if p['eye']>.2:
            M=Matrix((n,t,u)).transposed().to_4x4(); M.translation=c; e=p['eye']
            def one():
                ball((0,0,0),(.05,r,r*1.18*e),wh); ball((.034,0,-.004),(.035,r*.74,r*.95*e),iris); ball((.058,0,-.004),(.022,r*.42,r*.72*e),bk); ball((.078,-r*.28,r*.38*e),(.012,r*.24,r*.24),hi)
            within(Mx@M,one)
        else:   # 閉眼：上彎（開心）或下彎
            q=[c+t*(r*1.05*w)+u*((1 if p['mood']>=0 else -1)*r*.5*(1-w*w)-.02)+n*.03 for w in (-1,-.5,0,.5,1)]
            within(Mx,lambda:tube(q,.028,lid))
        # t 指向內側或外側取決於左右眼，g 讓眉頭固定朝向鼻子
        g=-1 if (t.x>0)==(s>0) else 1
        # 眉骨：mood<0 兇、>0 驚慌
        a=.42*(p['mood']-.35); w0,w1=c-t*(s*r*1.15)*g+u*(r*(.98+a))+n*.05,c+t*(s*r*1.15)*g+u*(r*(.98-a*.7))+n*.05
        if s<0: within(Mx,lambda:tube([w0,w0.lerp(w1,.5)+u*.03,w1],.045,p['_brow']))  # 遠側眉毛會突出輪廓，所以只畫近側
def limbs(p,m,claw,k,sh,hip):
    for s,a,r in ((-1,p['aF'],p['rF']),(1,p['aB'],p['rB'])):
        o=V((sh[0],s*sh[1],sh[2])); d=V((math.cos(D(a)),s*.35,S(D(a)))).normalized(); h=o+d*r; e=o.lerp(h,.5)+V((-.05,s*.06,-.05))
        limb(o,e,[(0,.10*k),(1,.085*k)],m); limb(e,h,[(0,.085*k),(.7,.10*k),(1,.08*k)],m); ball(h,.095*k,m); ball(e,.085*k,m)
        for j in (-1,0,1): cone(h+d*.05+V((0,j*.045,0)),h+d*.17+V((0,j*.07,-.02)),.03,claw)
    for s in (-1,1):
        st=p['step']*s; ball((hip[0],s*hip[1],hip[2]),(.17*k,.13*k,.21*k),m); f=V((hip[0]+.05+max(0,st)*.1,s*(hip[1]+.03),.07+max(0,st)*.12))
        ball(f+V((.06,0,0)),(.19*k,.115*k,.085),m)
        for j in (-1,0,1): cone(f+V((.2*k,j*.06,-.01)),f+V((.31*k,j*.075,-.045)),.034,claw)
def tail(p,pts,r,m,spike,tip):
    w=p['tail']; q=[V((x,y+.16*S(w+i*.7)*i/len(pts),z+.05*S(w*1.0+i)*i/len(pts))) for i,(x,y,z) in enumerate(pts)]; tube(q,lambda t:r*(1-t)**.8+.03,m)
    for i in range(1,len(q)-1): spike(q[i]+V((0,0,r*(1-i/len(q))**.8*.7)),i)
    tip(q[-1],(q[-1]-q[-2]).normalized())
def jaws(p,skin,low,teeth,x,z,w,l,fire):
    """上吻、下顎、口腔與牙齒"""
    ball((x,0,z),(l,w,.135),skin); mo=mat('mouth','#5a0f30',rough=.8); j=p['jaw']
    if j>.12: ball((x-.03,0,z-.09-.05*j),(l*.82,w*.80,.06+.13*j),mo)
    if p['glow']: ball((x+.10,0,z-.11-.06*j),(.10,.10,.05+.09*j),emi('maw'+fire,fire,5*p['glow']))
    Mj=T(x-l*.7,0,z-.07)@Ry(46*j)
    within(Mj,lambda:ball((l*.66,0,-.045),(l*.84,w*.86,.075),low))
    if j>.12:
        for s in (-1,1):
            for k in (.35,.75): cone((x+l*k*.8,s*w*(.92-.35*k),z-.07),(x+l*k*.8,s*w*(.92-.35*k),z-.17),.03,teeth)
def ember(p):
    sk=mat('sk','#e8313a',rough=.45,coat=.3,bump=.12,scale=9); s2=mat('sk2','#a3143e',rough=.55); go=mat('gold','#f5ac34',metal=.8,rough=.3); g2=mat('gold2','#b8641e',metal=.6,rough=.4); bo=mat('horn','#ffe2b0',rough=.45); mem=mat('mem','#ff8a2e',rough=.6,emit='#ff5a1e',es=.25); la=emi('lava','#ff7a1e',3.4); p['_brow']=s2
    Mb=T(0,0,.55)@Ry(p['lean'])@T(0,0,-.55)
    def body():
        ball((0,0,.55),(.40,.39,.43),sk); limb((.03,0,.7),(.10,0,1.02),[(0,.33),(1,.24)],sk)
        for i,(z,r) in enumerate([(.30,.30),(.45,.345),(.60,.345),(.75,.30)]): plate((.125-.02*abs(i-1.5),0,z),(r,r*.80,.105),go if i%2 else g2)
        for y,z in ((-.05,.88),(.05,.88)): ball((.36,y,z-.06),(.05,.06,.07),la)
        for s in (-1,1):
            for q in ((-.03,.62),(-.12,.45)): ball((q[0],s*.375,q[1]),(.075,.03,.03),la,rot=(0,.6,0))
            ball((.0,s*.33,.83),(.19,.15,.14),go,rot=(s*.5,0,0),cut=lambda c:c.z<-.1); cone((-.02,s*.38,.92),(-.10,s*.54,1.08),.06,bo)
        limbs(p,sk,bo,1.12,(.10,.33,.72),(.03,.23,.23)); wing(-1,p['wing'],.82,mem,s2); wing(1,p['wing'],.82,mem,s2)
        for z,x,k in ((.98,-.24,.8),(.76,-.37,1),(.52,-.40,1)): cone((x+.05,0,z),(x-.17*k,0,z+.13*k),.09*k,go)
        tail(p,[(-.25,0,.34),(-.5,.05,.22),(-.74,.08,.22),(-.92,.08,.38),(-.98,.06,.58)],.2,sk,lambda q,i:cone(q,q+V((-.07,0,.15)),.06,go),lambda q,d:[ball(q,(.10,.10,.12),g2),ball(q+d*.12,(.10,.10,.16),la),cone(q+d*.18,q+d*.42,.08,emi('lava2','#ffd24a',4))])
    Mh=Mb@T(.12,0,1.20)@Ry(p['head'])@Rz(p['turn'])
    def head():
        ball((0,0,.04),(.37,.36,.32),sk); jaws(p,sk,s2,bo,.27,-.08,.255,.25,'#ffb02e'); ball((-.02,0,.20),(.30,.12,.20),s2)
        for s in (-1,1):
            ball((.47,s*.085,.0),(.035,.035,.025),mat('pupil','#140a24',rough=.2))
            tube([V((-.06,s*.24,.24)),V((-.12,s*.42,.34)),V((-.04,s*.50,.52)),V((.08,s*.44,.62))],lambda t:.105*(1-t)+.012,bo); limb((-.05,s*.22,.22),(-.09,s*.33,.29),[(0,.13),(.5,.14),(1,.12)],go)
            cone((-.1,s*.32,-.06),(-.28,s*.50,-.10),.075,go); cone((-.12,s*.29,-.18),(-.26,s*.40,-.27),.06,go)
        cone((.10,0,.33),(.16,0,.52),.075,go); ball((.30,0,.13),(.05,.05,.065),la)
    within(Mh,head); eyes(p,Mh,.235,.235,.115,.115,emi('ir0','#ffb81a',1.5))
    within(Mb,body)
def frost(p):
    sk=mat('sk','#2f8cf0',rough=.4,coat=.3,bump=.1,scale=9); s2=mat('sk2','#1d48b0',rough=.5); si=mat('silver','#dbe8ff',metal=.55,rough=.28); si2=mat('silver2','#8aa4dc',metal=.5,rough=.35); ic=mat('ic','#7df0ff',rough=.1,emit='#2fd0ff',es=.9,coat=1); mem=mat('mem','#8a6cff',rough=.6,emit='#5a4aff',es=.25); gl=emi('fro','#6ff4ff',3.2); bo=mat('horn','#e8f8ff',rough=.3); p['_brow']=s2
    Mb=T(0,0,.5)@Ry(p['lean'])@T(0,0,-.5)
    def body():
        ball((-.03,0,.50),(.30,.28,.36),sk); limb((-.02,0,.62),(.12,0,1.14),[(0,.26),(.5,.21),(1,.15)],sk)
        for i in range(6): plate((.075+.022*i*(.6 if i>2 else .4),0,.28+.13*i),(.245-.022*i,.20-.018*i,.085),si if i%2 else si2)
        ball((.29,0,.76),(.055,.06,.09),gl)
        for s in (-1,1): ball((-.02,s*.235,.80),(.15,.11,.12),si,rot=(s*.5,0,0),cut=lambda c:c.z<-.1); cone((-.04,s*.26,.87),(-.22,s*.40,1.05),.05,ic,n=6)
        limbs(p,sk,bo,.86,(.09,.235,.76),(-.02,.18,.22)); wing(-1,p['wing']+10,.98,mem,s2); wing(1,p['wing']+10,.98,mem,s2)
        for z,x,k in ((1.04,-.08,.9),(.84,-.20,1.25),(.62,-.30,1.15),(.42,-.32,.8)): cone((x+.06,0,z),(x-.20*k,0,z+.20*k),.085*k,ic,n=6)
        tail(p,[(-.18,0,.32),(-.46,.05,.14),(-.80,.08,.14),(-1.06,.1,.34),(-1.10,.08,.66),(-.96,.05,.86)],.15,sk,lambda q,i:cone(q,q+V((-.09,0,.16)),.05,ic,n=6),lambda q,d:[cone(q,q+V((.06,0,.32)),.10,ic,n=6),cone(q,q+V((.24,0,.14)),.07,ic,n=6),cone(q,q+V((-.16,0,.16)),.07,ic,n=6)])
    Mh=Mb@T(.16,0,1.30)@Ry(p['head'])@Rz(p['turn'])
    def head():
        ball((0,0,.02),(.34,.29,.26),sk); jaws(p,sk,si2,bo,.29,-.08,.19,.27,'#9ff6ff'); ball((.10,0,.13),(.26,.10,.17),s2)
        for s in (-1,1):
            ball((.52,s*.06,-.02),(.03,.03,.022),mat('pupil','#140a24',rough=.2))
            tube([V((-.10,s*.15,.18)),V((-.34,s*.24,.34)),V((-.58,s*.28,.38)),V((-.80,s*.25,.60))],lambda t:.085*(1-t)+.01,ic); limb((-.08,s*.14,.16),(-.2,s*.18,.25),[(0,.10),(.5,.11),(1,.09)],si)
            a=V((-.08,s*.25,.0)); obj('fin',[a+V((.05,0,.10)),a+V((-.34,s*.24,.16)),a+V((-.20,s*.14,.04)),a+V((-.34,s*.20,-.08)),a+V((-.17,s*.10,-.08)),a+V((-.22,s*.12,-.22)),a+V((.05,0,-.12))],[(0,1,2),(0,2,6),(2,3,4),(2,4,6),(4,5,6)],mem,smooth=False,solid=.025)
        cone((.14,0,.22),(.06,0,.46),.06,ic,n=6)
    within(Mh,head); eyes(p,Mh,.20,.205,.075,.105,emi('ir1','#38e8ff',1.4))
    within(Mb,body)
def pose(who,**k):
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,**k}; M=T(p['x'],0,p['z'])@Rz(p['yaw'])@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1/math.sqrt(p['sq']),p['sq'],1))
    within(M,lambda:(ember if who=='ember' else frost)(p))
def frames():
    L=[]; A=lambda n,l:[L.append((n,i,q)) for i,q in enumerate(l)]; t=math.tau
    A('idle',[dict(sq=1+.022*S(t*i/6),head=2*S(t*i/6+.8),tail=t*i/6,wing=7*S(t*i/6),aF=-38+5*S(t*i/6),aB=-30+5*S(t*i/6),eye=.05 if i==4 and 0 else 1) for i in range(6)])
    A('blink',[dict(eye=.1,mood=1,sq=1)])
    A('fire',[dict(sq=.90,lean=-6,head=-6,aF=-62,aB=-55,mood=-.6),dict(sq=1.08,lean=16,head=8,aF=12,aB=20,jaw=.5,wing=22,mood=-.8,x=.04),dict(sq=1.03,lean=10,head=4,aF=0,aB=8,jaw=.3,wing=10,mood=-.6),dict(sq=.98,lean=5,aF=-24,aB=-18,mood=-.2)])
    A('cheer',[dict(z=max(0,S(t*i/6))*.24,sq=[.88,1.08,1.04,1.02,.92,.86][i],aF=[-10,55,75,70,45,10][i],aB=[-10,60,78,72,45,10][i],rF=.4,rB=.4,jaw=.55,eye=.1 if i in(1,2,3) else 1,mood=.5,wing=[-20,25,40,20,-10,-24][i],tail=t*i/3,head=-8) for i in range(6)])
    A('hurt',[dict(sq=.84,lean=-14,head=-16,aF=30,aB=40,jaw=.6,eye=.1,mood=-1,wing=30,x=-.07),dict(sq=.94,lean=-9,head=-9,aF=10,aB=20,jaw=.4,eye=.1,mood=-1,wing=16,x=-.04),dict(sq=1.03,lean=0,head=2,jaw=.15,mood=.6)])
    A('panic',[dict(sq=1+.05*S(t*i/4),turn=[-22,0,22,0][i],aF=[70,95,70,40][i],aB=[40,70,95,70][i],rF=.42,rB=.42,jaw=[.5,.7,.5,.7][i],mood=1.2,wing=[30,0,30,0][i],step=[1,0,-1,0][i],tail=t*i/4,z=.03*(i%2)) for i in range(4)])
    A('breath',[dict(sq=.88,lean=-12,head=-18,aF=-60,aB=-50,mood=-1,glow=.5,jaw=.1,wing=-14),dict(sq=.94,lean=-16,head=-24,aF=-66,aB=-56,mood=-1,glow=1,jaw=.25,wing=24),dict(sq=1.06,lean=10,head=-30,aF=-30,aB=-20,mood=-1,glow=1.4,jaw=1,wing=16),dict(sq=1.05,lean=12,head=-32,aF=-34,aB=-24,mood=-1,glow=1.6,jaw=1.05,wing=26,tail=1),dict(sq=1.04,lean=10,head=-30,aF=-30,aB=-20,mood=-1,glow=1.4,jaw=1,wing=16,tail=2),dict(sq=.98,lean=4,head=-6,mood=-.4,jaw=.3,glow=.5,wing=10)])
    A('lose',[dict(sq=.86+.02*S(t*i/4),lean=18,head=26,aF=-84,aB=-78,eye=.1,mood=-1,jaw=.05,wing=-34,tail=.5*S(t*i/4)) for i in range(4)])
    return L
if __name__=='__main__':
    who,out=sys.argv[1:3]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); setup(int(os.environ.get('TH','1'))); L=[f for f in frames() if not flt or f[0] in flt or f'{f[0]}{f[1]}' in flt]
    for i,(n,k,ps) in enumerate(L):
        if i%of==part: pose(who,**ps); bpy.context.scene.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
