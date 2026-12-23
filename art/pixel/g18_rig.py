"""拔槍對決（game18）的兩位槍手與動作表。python g18_rig.py <1|2> <out dir> [part/of] [name filter]
1＝薔薇：寬帽、長擺風衣、金色重型左輪；2＝蒼星：高帽白羽、斗篷短披、長馬尾、銀色晶體左輪。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from brawl_rig import face,hand
S=math.sin; C=math.cos; TAU=math.tau
SIZE=1.1
def revolver(M,who,open_=0):
    st=mat('gsteel','#ffc85a',metal=.6,rough=.3,emit='#ff9a2a',es=.18) if who==1 else mat('gsteel','#eef4ff',metal=.5,rough=.25,emit='#9ab8ff',es=.15)
    dk=mat('gdark','#4a3040' if who==1 else '#3a4270',metal=.5,rough=.4); gp=mat('grip','#7a2a22' if who==1 else '#f2ead8',rough=.5); gem=emi('ggem','#ff5a2a' if who==1 else '#5fe0ff',5)
    def g():
        limb((.10,0,.075),(.64,0,.075),[(0,.062),(.06,.05),(.9,.046),(.92,.06),(1,.06)],st,n=8,smooth=False); block((.34,0,.018),(.44,.05,.05),dk,bev=.012,jit=0,sub=1)
        block((.02,0,.05),(.26,.085,.15),st,bev=.02,jit=0,sub=1); obj('sight',[(.6,0,.13),(.6,0,.19),(.52,0,.13)],[(0,1,2)],st,solid=.03,smooth=False)
        cy=(.04,-.13*open_,.055-.07*open_); limb((cy[0]-.09,cy[1],cy[2]),(cy[0]+.1,cy[1],cy[2]),[(0,.082),(.1,.094),(.9,.094),(1,.08)],dk,n=6,smooth=False); ball((cy[0]+.0,cy[1]-.09,cy[2]),.03,gem)
        obj('ham',[(-.10,0,.1),(-.2,0,.2),(-.13,0,.08)],[(0,1,2)],dk,solid=.04,smooth=False); limb((-.09,0,.03),(-.19,0,-.2),[(0,.055),(.5,.05),(1,.068)],gp,sy=.75)
        tube([V((.02,0,-.03)),V((.03,0,-.11)),V((-.06,0,-.11)),V((-.09,0,-.04))],.014,st,res=1)
    within(M,g)
def hat(M,who):
    if who==1: fe=mat('felt','#9c1c38',rough=.9); bd=mat('hband','#ffcf5a',metal=.6,rough=.4); R0,cr,hh=.50,.205,.25
    else: fe=mat('felt','#2f5fc0',rough=.9); bd=mat('hband','#dfe9ff',metal=.5,rough=.3); R0,cr,hh=.40,.195,.36
    def brim(u,v):
        a=u*math.tau; r=cr*.9+(R0-cr*.9)*v; c,s=C(a),S(a); up=(.17 if who==2 else .07)*abs(s)**2*v**2-(.02 if who==1 else .05)*max(0,c)*v**2+(.05 if who==1 else 0)*max(0,-c)*v
        return V((c*r*1.08,s*r*(.95 if who==1 else .84),up))
    def h():
        sheet(brim,fe,nu=44,nv=8,solid=.035); lathe([(cr*1.04,-.03),(cr*1.06,.05),(cr*.98,hh*.7),(cr*.86,hh*.95),(cr*.55,hh*1.0),(.02,hh*.86)],fe,sx=1.1); lathe([(cr*1.09,.02),(cr*1.10,.05),(cr*1.07,.10)],bd,sx=1.1)
        if who==1:   # 金玫瑰徽飾
            for i in range(5): a=i/5*TAU; ball((.12+.045*C(a),-.19,.075+.045*S(a)),(.04,.03,.04),bd)
            ball((.12,-.215,.075),(.03,.02,.03),emi('hgem','#ff5a2a',4))
        else:        # 白羽
            wf=mat('feather','#ffffff',rough=.8,emit='#a8c8ff',es=.25)
            for k in range(3): tube([V((-.02,-.2,.05)),V((-.2-.05*k,-.27,.24+.05*k)),V((-.40-.04*k,-.26,.36-.09*k)),V((-.58,-.24,.34-.17*k))],lambda q:.062*(1-q)**.7+.008,wf,res=2)
            ball((.1,-.2,.07),.04,emi('hgem','#5fe0ff',4))
    within(M,h)
def star(M,m,r=.09):
    vs=[V((C(math.pi/2+i*math.pi/5)*(r if i%2==0 else r*.42),0,S(math.pi/2+i*math.pi/5)*(r if i%2==0 else r*.42))) for i in range(10)]; obj('st',[M@v for v in vs],[tuple(range(10))],m,smooth=False,solid=.03)
def rose(p):
    red=mat('coat','#e0263a',rough=.75); r2=mat('coat2','#8a1236',rough=.8); dk=mat('dark','#2e1e30',rough=.8); br=mat('leather','#8a4a2a',rough=.6); go=mat('gold','#ffc44a',metal=.8,rough=.32); cr=mat('cream','#f4dcb8',rough=.8); sk='#e8a47a'; pt=mat('pant','#5a3a44',rough=.85)
    body(p,dict(th=pt,plate=br,shin=dk,trim=dk,boot=br,up=red,fore=red,glove=dk,torso=red,belly=red,rib=red,belt=br,tk=.98,ak=.86,lk=.92,sw=.29,hs=1.2,band=go)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    def chest():
        obj('sh',[(.262,-.1,.24),(.262,.1,.24),(.285,.05,-.1),(.285,-.05,-.1)],[(0,1,2,3)],cr,smooth=False,solid=.04); obj('sh2',[(.27,-.05,-.08),(.27,.05,-.08),(.25,.08,-.36),(.25,-.08,-.36)],[(0,1,2,3)],cr,smooth=False,solid=.05)
        for s in (-1,1): obj('lap',[(.2,s*.17,.27),(.275,s*.05,.12),(.30,s*.1,-.02),(.24,s*.22,.1)],[(0,1,2,3)],r2,smooth=False,solid=.04)
        for i in range(6): q=i/5; x=.2+.1*S(q*math.pi); c=V((x,-.24+.44*q,.2-.42*q)); limb(c+V((0,0,-.05)),c+V((0,0,.05)),[(0,.028),(.7,.028),(1,.012)],go,n=6,smooth=False)
        def col(u,v): a=(u-.5)*4.6+math.pi; return V((-.02+C(a)*(.16+.1*v),S(a)*(.17+.1*v),.2+.2*v))
        sheet(col,r2,nu=24,nv=5,solid=.03); ball((.02,0,.3),(.15,.15,.09),mat('scarf','#ffb03a',rough=.8)); tube([V((.05,-.13,.28)),V((.1,-.2,.18)),V((.08,-.21,.06))],lambda q:.05*(1-q)+.02,mat('scarf','#ffb03a'),res=2)
    within(Mc,chest)
    for s,y in ((p['_sF'],-1),(p['_sB'],1)): within(T(*s)@p['_Rt'],lambda:[ball((0,y*.02,.04),(.165,.155,.12),r2),ball((0,y*.02,.075),(.13,.13,.1),red)])
    # 長風衣下擺，分成六片
    for i,a in enumerate((-2.7,-1.9,-1.1,1.1,1.9,2.7)): ribbon(pel+V((C(a)*.2-.03,S(a)*.24,.10)),262+14*C(a),p['ca']+20*C(a)+10*S(a),1.0,.21,7+p['cw']*.7,p['cp']+i*.5,red if i in (1,2,3) else r2,nu=12,nv=20,spread=1.7,fold=.03)
    def head():
        face(p,sk,'#7a1a1a','#4a1a1c',.0); hr=mat('hair','#5a2230',rough=.7)
        ball((-.045,0,.05),(.215,.2,.215),hr,cut=lambda c:c.x>.35 and c.z<.45)
        for s in (-1,1): tube([V((.08,s*.165,.08)),V((.1,s*.185,-.05)),V((.09,s*.165,-.16))],.035,hr,res=2)
        for k in range(4): limb((.05+.04*k,-.12+.08*k,-.17),(.08+.03*k,-.11+.075*k,-.25),[(0,.05),(1,.01)],hr,n=6)   # 短鬚
        tube([V((.19,-.09,-.085)),V((.225,0,-.07)),V((.19,.09,-.085))],.03,hr,res=2)
    within(Mh,head)
    if p['cap']: hat(Mh@T(-.015,0,.15)@Ry(p['tilt']),1)
def azure(p):
    bl=mat('coat','#2c6ae0',rough=.75); b2=mat('coat2','#173a94',rough=.8); dk=mat('dark','#1c2348',rough=.8); si=mat('silver','#dbe6fa',metal=.7,rough=.28); wh=mat('white','#f2f4fc',rough=.8); sk='#f2c4a4'; pt=mat('pant','#3a4678',rough=.85)
    body(p,dict(th=pt,plate=pt,shin=mat('boot','#26305e',rough=.6),trim=pt,boot=mat('boot','#26305e',rough=.6),up=wh,fore=wh,glove=dk,torso=b2,belly=dk,rib=b2,belt=si,tk=.76,ak=.62,lk=.80,sw=.235,hs=1.16,band=si)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    # 斜披短斗篷：近側長、遠側短，帶流蘇白邊
    def poncho(u,v,o=0):
        a=u*math.tau; r=.10+.31*v+o; lo=.42+.13*max(0,-S(a)); w=.03*S(a*5+p['cp'])*v; back=max(0,-C(a)); return V((-.02+C(a)*(r+w)-back*.12*v*min(1.6,(p['ca']<215)+.4),S(a)*(r+w)*.98,.33-lo*v**1.3-(.045*abs(S(a*7)) if v>.95 else 0)))
    within(Mc,lambda:[sheet(poncho,bl,nu=72,nv=16,solid=.025),sheet(lambda u,v:poncho(u,.80+.10*v,.012),wh,nu=72,nv=4,solid=.02),star(T(.315,-.06,.06)@Rz(-18),mat('gold','#ffd45a',metal=.7,rough=.3,emit='#ffb02a',es=.4),.1)])
    for i,a in enumerate((-2.4,2.4,3.14)): ribbon(pel+V((C(a)*.16,S(a)*.15,.05)),262,p['ca']+8*C(a)+6,.5,.12,8+p['cw'],p['cp']+a,b2,nu=8,nv=12,spread=1.4,fold=.02)
    sc=mat('scarf','#7ac8ff',rough=.8); ball((0,0,0),.001,sc); within(Mc,lambda:lathe([(.15,.24),(.19,.29),(.17,.36)],sc))
    for k in range(2): ribbon(Mc@V((-.14,.04-.1*k,.29)),195,p['ca']-26+18*k,1.05-.25*k,.07,18+p['cw'],p['cp']+k*1.2,sc,nu=6,nv=24,spread=1.5,fold=.015)
    def head():
        face(p,sk,'#1a5ad8','#8a94b8'); hr=mat('hair','#b4c2ee',rough=.55)
        ball((-.04,0,.03),(.205,.19,.205),hr,cut=lambda c:c.x>.42 and c.z<.5)
        for s in (-1,1): tube([V((.13,s*.13,.13)),V((.14,s*.19,.02)),V((.08,s*.2,-.12)),V((.1,s*.17,-.24))],lambda q:.055*(1-q)+.01,hr,res=2)
        ball((-.21,0,.0),(.07,.07,.07),bl)
    within(Mh,head); b=Mh@V((-.25,0,.0))
    for k in range(3): ribbon(b,215-14*k,p['ca']+k*10-6,.82-.1*k,.06,13+p['cw'],p['cp']+k*.6+1,mat('hair','#b4c2ee'),nu=5,nv=18,spread=.45,fold=.012)
    if p['cap']: hat(Mh@T(-.015,0,.15)@Ry(p['tilt']),2)
def pose(who,**k):
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,'cap':1,'tilt':0,'gun':'hip','ga':0,'open':0,**k,'who':9}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Matrix.Scale(SIZE,4)@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted()
    def f():
        (rose if who==1 else azure)(p); hol=mat('holster','#6a3a26' if who==1 else '#22306a',rough=.6); go=mat('gold','#ffc44a'); y=-.27 if who==1 else -.235; H=T(p['px']+.03,y,p['pz']-.06)
        limb(H@V((0,0,.02)),H@V((-.03,-.02,-.34)),[(0,.1),(.4,.085),(1,.05)],hol,sy=.6); tube([H@V((-.09,-.05,-.03)),H@V((.0,-.09,-.03)),H@V((.09,-.04,-.03))],.02,go,res=1)
        if p['gun']=='hip': revolver(H@T(0,-.02,.13)@Ry(82)@Matrix.Rotation(math.pi,4,'X')@Matrix.Rotation(math.pi,4,'X'),who)
        else: revolver(T(*(p['_AF'][2]))@T(.03,-.02,.045)@Ry(-p['ga'])@Matrix.Scale(1.12,4),who,p['open'])
    within(M,f)
def frames(who):
    out=[]; A=who==1
    def seq(n,*ps): out.extend((n,i,{**dict(hold=1,g=(0,1)),**p}) for i,p in enumerate(ps))
    low=.88 if A else .91; w=1.12 if A else .95
    G=((.13,.93),(-.10,1.02)) if A else ((.15,.98),(.02,1.04))
    st=dict(pz=low,lean=2 if A else -2,fF=(.27*w,.1),fB=(-.27*w,.1),hF=G[0],hB=G[1],yaw=-34 if A else -38,ca=236,cw=4)
    s=lambda **k:{**st,**k}; d=dict(gun='hand')
    seq('idle',*[s(pz=low-.02*S(i/8*TAU),cp=i/8*TAU,ca=234+8*S(i/8*TAU),hF=(G[0][0],G[0][1]-.03*S(i/8*TAU+.6))) for i in range(8)])
    # 對峙：壓低、手懸在槍套上
    seq('tense',*[s(pz=low-.10-.015*S(i/6*TAU),lean=12,head=-6,fF=(.38*w,.1),fB=(-.38*w,.1),hF=(.24+.015*(i%2),.92),hB=(-.22,1.04),yaw=-28,cp=i/6*TAU,ca=208+10*S(i/6*TAU),cw=9) for i in range(6)])
    seq('tip',s(hF=(.20,1.34),head=4,ca=230),s(hF=(.27,1.66),head=10,tilt=6,ca=226,cp=1),s(hF=(.27,1.62),head=16,tilt=12,ca=226,cp=2),s(hF=(.29,1.67),head=9,tilt=5,ca=230,cp=3))
    seq('feint',s(pz=low-.14,lean=16,tw=14,hF=(.08,.92),hB=(-.3,1.1),yaw=-24,ca=196,cw=12,fF=(.42*w,.1),fB=(-.42*w,.1)),s(pz=low-.15,lean=6,tw=22,hF=(.36,1.10),hB=(-.36,1.12),yaw=-20,ca=184,cw=16,cp=2,fF=(.46*w,.1),fB=(-.42*w,.12),gun='hand',ga=-38),s(pz=low-.12,lean=11,tw=8,hF=(.16,.95),hB=(-.26,1.06),yaw=-26,ca=200,cw=10,cp=3,fF=(.40*w,.1),fB=(-.40*w,.1)))
    fr=dict(fF=(.44*w,.1),fB=(-.46*w,.12),tB=20); Y=1.44
    seq('shoot',s(pz=low-.12,lean=-4,tw=14,hF=(.44,1.14),hB=(-.30,1.18),yaw=-16,ga=14,ca=190,cw=12,**fr,**d),s(pz=low-.08,lean=4,tw=26,hF=(.94,Y),hB=(-.42,1.16),yaw=-12,ga=0,ca=176,cw=14,cp=1,**fr,**d),s(pz=low-.09,lean=-10,head=-4,tw=20,hF=(.80,Y+.16),hB=(-.44,1.2),yaw=-14,ga=38,ca=164,cw=16,cp=2,**fr,**d),s(pz=low-.09,lean=-3,tw=22,hF=(.90,Y+.05),hB=(-.40,1.16),yaw=-13,ga=13,ca=184,cw=12,cp=3,**fr,**d))
    seq('aim',*[s(pz=low-.07-.012*S(i/4*TAU),lean=4,tw=22,hF=(.90,Y-.01*S(i/4*TAU)),hB=(-.34,1.10),yaw=-14,ga=1,ca=206+8*S(i/4*TAU),cw=7,cp=i/4*TAU,**fr,**d) for i in range(4)])
    seq('clash',*[s(pz=low-.16,lean=16+3*(i%2),head=-6,tw=6,hF=(.84-.02*(i%2),Y-.02),hB=(.68-.02*(i%2),Y-.10),yaw=-22,ga=2+6*(i%2),ca=166+8*i,cw=18,cp=i*2,fF=(.54*w,.1),fB=(-.56*w,.14),tB=36,**d) for i in range(3)])
    # 後空翻：起跳、六個轉角
    tk=dict(pz=.92,lean=30,head=12,fF=(.40,.52),fB=(.22,.46),tF=20,tB=30,hF=(.42,1.02),hB=(.10,1.04),cw=14,yaw=-24,lift=.22,**d)
    seq('dodge',s(pz=.70,lean=-14,head=-10,hF=(.34,1.5),hB=(-.3,1.6),fF=(.30,.1),fB=(-.2,.1),ca=280,cw=10,**d),*[s(rot=-50-i*60,cp=i*1.2,ca=150,**tk) for i in range(6)])
    seq('recover',*[s(pz=low-.16,lean=(-16,14)[i%2],head=(-10,14)[i%2],hF=((.5,1.5),(.4,1.2))[i%2],hB=((-.5,1.44),(-.5,1.1))[i%2],fF=((.42,.26),(.34,.1))[i%2],fB=((-.2,.1),(-.34,.22))[i%2],tF=(-18,0)[i%2],ca=(290,180)[i%2],cw=12,cp=i,eye=.4,ga=(50,-30)[i%2],**d) for i in range(2)])
    seq('jam',*[s(pz=low-.05,lean=8,head=20,tw=6,hF=(.42,1.20+.05*(i%2)),hB=((.40,1.44),(.36,1.26))[i%2],yaw=-34,ga=(34,24)[i%2],ca=228,cp=i,eye=.4,**d) for i in range(2)])
    seq('reload',*[s(pz=low-.05,lean=6,head=18,hF=(.50,1.12),hB=((.10,.94),(.30,1.06),(.44,1.24),(.40,1.2))[i],yaw=-32,ga=(24,22,20,8)[i],open=(1,1,1,.3)[i],ca=226,cp=i,**d) for i in range(4)])
    ow=dict(eye=.25,cap=0)
    seq('hurt',s(lean=-26,head=-34,tw=-20,hF=(.44,1.2),hB=(-.4,1.36),fF=(.42,.2),tF=-20,ca=310,cw=12,ga=70,**ow,**d),s(lean=-14,head=-14,hF=(.36,1.0),hB=(.12,1.1),fF=(.36,.1),ca=270,cw=8,cp=1,ga=20,**ow,**d))
    seq('air',*[s(pz=.95,lean=-22,head=-26,fF=(.5,.36+.06*S(i)),fB=(.22,.12),tF=-30,tB=-10,hF=(.54,1.56),hB=(-.02,1.78),rot=-45-i*45,ca=300,cw=14,cp=i,yaw=-28,**ow,**{'gun':'hand','ga':60}) for i in range(8)])
    seq('down',s(pz=.95,lean=-6,head=-14,fF=(.2,.12),fB=(-.06,.2),tF=-20,tB=10,hF=(.36,1.5),hB=(-.02,1.74),rot=-88,lift=-.82,ca=262,cw=4,yaw=-22,**ow),s(pz=.95,lean=-2,head=-6,fF=(.34,.3),fB=(-.06,.14),tF=-10,hF=(.06,1.3),hB=(.02,1.8),rot=-88,lift=-.85,ca=264,cw=3,cp=1,yaw=-22,**ow))
    seq('getup',s(pz=.5,lean=46,head=-6,fF=(.4,.1),fB=(-.4,.12),tB=50,hF=(.5,.24),hB=(.06,.5),ca=214,**ow),s(pz=.68,lean=32,fF=(.38,.1),fB=(-.38,.1),hF=(.48,.72),hB=(.16,.86),ca=214,cp=1,**ow))
    f=lambda a:(C(a)*.34,.1+max(0,-S(a))*.17)
    seq('walk',*[s(pz=low+.02*abs(S(i/8*TAU)),lean=8,fF=f(i/8*TAU),fB=f(i/8*TAU+math.pi),tF=max(0,-S(i/8*TAU))*24,tB=max(0,S(i/8*TAU))*24,tw=6*S(i/8*TAU),hF=(.12+.12*S(i/8*TAU),.98),hB=(-.02-.14*S(i/8*TAU),.98),ca=212+6*S(i/4*TAU),cw=7,cp=i/8*TAU) for i in range(8)])
    # 勝利：轉槍後把槍口舉到嘴邊吹煙
    seq('spin',*[s(pz=low,lean=-3,hF=(.46,1.22),hB=(-.04,.98),yaw=-36,ga=20+i*90,ca=226,cp=i,**d) for i in range(4)])
    seq('win',*[s(pz=low+.03+.012*S(i/6*TAU),lean=-5,head=2,hF=(.74,1.26+.01*S(i/6*TAU)),hB=(-.04,.98),yaw=-40,ga=78,ca=224+10*S(i/6*TAU),cw=9,cp=i/6*TAU,tilt=-4,**d) for i in range(6)])
    return out
if __name__=='__main__':
    import render_sprites as rs; from tween import duel
    who=int(sys.argv[1]); out=sys.argv[2]; os.makedirs(out,exist_ok=True); part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    rs.setup(int(os.environ.get('TH','1'))); L=[f for f in duel(frames(who)) if not flt or f[0] in flt or f'{f[0]}_{f[1]}' in flt]
    for i,(n,k,ps) in enumerate(L):
        if i%of!=part: continue
        pose(who,**ps); bpy.context.scene.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
