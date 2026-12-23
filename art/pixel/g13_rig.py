"""五子棋（game13）的兩位棋手：緋狐（玩家 1）與蒼鶴（玩家 2）。沿用 rig.py 的骨架，加上長袍、寬袖與髮型。
python g13_rig.py <fox|crane> <out dir> [part/of] [動作名稱]"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from brawl_rig import face,spike,hand
import render_sprites as RS
S=math.sin; TAU=math.tau
def robe(pel,p,m,trim,l=.82,w=.34):
    """及踝長袍下襬，前方開衩"""
    def f(k0,k1,rr):
        def g(u,v):
            a=.16+u*(TAU-.32); v=k0+(k1-k0)*v; r=(.2+(w-.2)*v**.8)*rr*(1+.09*S(a*7+p['cp'])*v); return pel+V((math.cos(a)*r*1.12+.05*v+.03*v*S(p['cp']+a),math.sin(a)*r*.95,.06-l*v))
        return g
    sheet(f(0,1,1),m,nu=60,nv=16,solid=.03); sheet(f(.9,1.0,1.04),trim,nu=60,nv=4,solid=.03)
def sleeve(p,k,m,trim,s=1):
    a,e,h=p[k]
    for r0,r1,t0,t1,mm in ((.13,.25,.0,.86,m),(.255,.275,.80,.92,trim)):
        d=(h-e); M,l=frame(e+d*t0,e+d*t1); vs=[];n=22
        def g(u,v):
            q=u*TAU; r=(r0+(r1-r0)*v)*s; w=M@V((math.cos(q)*r*.75,math.sin(q)*r*.75,v*l)); return w+V((0,0,-.20*s*v*(t1)*max(0,.5-(w-e.lerp(h,v)).z*3)))
        sheet(g,mm,nu=n,nv=8,solid=.025)
def orb(p,c):
    if p['glow']<=0: return
    s,e,h=p['_AF']; q=h+(h-e).normalized()*.2; ball(q,.06+.07*p['glow'],emi('orb','#fff6d8',4)); ball(q,.11+.1*p['glow'],emi('orb2',c,2.2),cut=lambda v:v.y<-.2)
def fox(p):
    rb=mat('robe','#d8243c',rough=.7); r2=mat('robe2','#8a1238',rough=.75); go=mat('gold','#f4b03c',metal=.8,rough=.32); wh=mat('ivory','#fff0dc',rough=.6); sk=mat('skin','#f2bb94',rough=.6,sss=.1); fu=mat('fur','#ff8a34',rough=.8); f2=mat('furt','#fff0dc',rough=.8); dk=mat('dark','#33182c',rough=.7)
    body(p,dict(th=dk,plate=dk,shin=dk,trim=dk,boot=dk,up=rb,fore=wh,glove=sk,torso=rb,belly=r2,rib=r2,belt=go,tk=.78,ak=.7,lk=.8,sw=.25,hs=1.36,band=go)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    robe(pel,p,rb,go); [sleeve(p,k,rb,go) for k in('_AF','_AB')]
    within(Mc,lambda:[tube([V((.10,s*.2,.24)),V((.24,s*.03,.02)),V((.2,-s*.05,-.22))],.035,wh,res=2) for s in(-1,1)]); ball(pel+V((.2,-.03,.05)),(.05,.08,.08),emi('gm','#ff6a2a',4))
    # 三條蓬鬆狐尾
    for k,(y,a) in enumerate(((-.2,-14),(.0,14),(.2,-2))):
        q=[pel+V((-.16,y*.4,.02))]; ang=D(196+a+6*S(p['cp']+k)); 
        for i in range(9): ang+=D(-14-3*S(p['cp']+k*1.3)+(-6 if i>4 else 2)); q.append(q[-1]+V((math.cos(ang)*.135,y*.12,math.sin(ang)*.135)))
        tube(q[:8],lambda t:.06+.13*S(min(1,t*1.15)*math.pi*.62),fu,res=4); tube(q[6:],lambda t:.165*(1-t)**.7+.01,f2,res=4)
    def head():
        face(p,'#f2bb94','#c23a14','#5a1a24',.01); hr=mat('hair','#5a1830',rough=.55); h2=mat('hair2','#a02a3c',rough=.5)
        ball((-.045,0,.055),(.21,.2,.205),hr,cut=lambda c:c.x>.38 and c.z<.40)
        for s in (-1,1):
            limb((-.02,s*.12,.17),(-.05,s*.2,.47),[(0,.11),(.45,.09),(1,.005)],fu,n=8,sx=.6); limb((.035,s*.125,.2),(-.01,s*.19,.41),[(0,.06),(.45,.05),(1,.004)],mat('earin','#ffd0c0',rough=.8),n=8,sx=.4)
            tube([V((.12,s*.13,.2)),V((.17,s*.19,.06)),V((.11,s*.2,-.1)),V((.13,s*.17,-.24))],lambda q:.05*(1-q)+.01,hr,res=2)
        for y,l in ((-.09,.1),(.0,.13),(.09,.1)): spike(V((.13,y,.2)),V((.215,y*1.2,.2-l)),.06,hr,6)
        lathe([(.03,0),(.075,.02),(.075,.05),(.02,.07)],go,T(-.17,0,.2)@Ry(-60)); b=V((-.2,0,.16))
        for i in range(3): tube([b,b+V((-.14,(i-1)*.07,.04)),b+V((-.22,(i-1)*.12,-.18+.02*S(p['cp']+i))),b+V((-.2,(i-1)*.14,-.46+.03*S(p['cp']+i)))],lambda q:.075*(1-q)+.008,h2 if i==1 else hr,res=2)
        tube([V((.17,-.17,-.03)),V((.19,-.12,-.045))],.012,emi('mk','#ff3a2a',1.5),res=1)
    within(Mh,head); orb(p,'#ff7a2a')
def crane(p):
    rb=mat('robe','#2f74d8',rough=.7); r2=mat('robe2','#1a3a8c',rough=.75); si=mat('silver','#d4e4fa',metal=.6,rough=.3); wh=mat('ivory','#f2f7ff',rough=.6); sk=mat('skin','#f4cdb4',rough=.6,sss=.1); dk=mat('dark','#1c2348',rough=.7); cy=emi('cy','#6fe6ff',4); st=mat('straw','#3a4a94',rough=.7,bump=.4,scale=12,col2='#2c3a78')
    body(p,dict(th=dk,plate=dk,shin=dk,trim=dk,boot=dk,up=wh,fore=wh,glove=sk,torso=rb,belly=r2,rib=r2,belt=si,tk=.74,ak=.64,lk=.78,sw=.25,hs=1.3,band=si)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    robe(pel,p,rb,si,w=.31); [sleeve(p,k,wh,rb,1.12) for k in('_AF','_AB')]
    within(Mc,lambda:[tube([V((.10,s*.2,.24)),V((.23,s*.03,.02)),V((.19,-s*.05,-.22))],.035,wh,res=2) for s in(-1,1)]); ball(pel+V((.2,-.03,.05)),(.05,.07,.07),cy)
    # 鶴羽披肩：背後層疊的羽片，末端墨藍
    for r in range(3):
        for i in range(7):
            u=(i-3)/3; a=D(214+r*13+4*S(p['cp']+r)); o=Mc@V((-.16,u*.2,.2-.02*r)); d=V((math.cos(a),u*.45,math.sin(a))).normalized(); l=.46+.14*r-.08*abs(u); n_=V((-d.z,0,d.x)); s_=V((0,1,0))*.065
            obj('fe',[o-s_*.6,o+s_*.6,o+d*l*.8+s_,o+d*l,o+d*l*.8-s_],[(0,1,2,3,4)],wh if r<2 else dk,smooth=False,solid=.025)
    def head():
        face(p,'#f4cdb4','#1a6ad0','#8a9cc8',.0); hr=mat('hair','#dfe8ff',rough=.5); h2=mat('hair2','#a8bcec',rough=.5)
        ball((-.045,0,.045),(.21,.2,.2),hr,cut=lambda c:c.x>.4 and c.z<.35)
        for s in (-1,1): tube([V((.1,s*.15,.12)),V((.15,s*.2,.0)),V((.09,s*.21,-.18)),V((.11,s*.19,-.36))],lambda q:.05*(1-q)+.01,hr,res=2)
        for i in range(5): y=(i-2)*.085; tube([V((-.16,y,.08)),V((-.25,y*1.2,-.12)),V((-.27-.03*S(p['cp']+i),y*1.4,-.4)),V((-.33-.04*S(p['cp']+i),y*1.5,-.66))],lambda q:.075*(1-q)+.01,h2 if i%2 else hr,res=2)
        # 斗笠
        M=T(-.03,0,.13)@Ry(-7); lathe([(.46,-.03),(.47,.0),(.27,.13),(.05,.25),(.02,.27)],st,M,n=40); lathe([(.475,-.035),(.485,-.01),(.455,.015)],si,M,n=40); ball(M@V((0,0,.28)),.045,emi('hb','#6fe6ff',3))
        for s in (-1,1): tube([M@V((.05,s*.44,-.02)),M@V((.06,s*.45,-.16)),M@V((.05,s*.45,-.3+.01*S(p['cp'])))],.022,mat('tas','#e84a5a',rough=.7),res=1)
    within(Mh,head); orb(p,'#4ab4ff')
WHO=dict(fox=fox,crane=crane)
def frames(who):
    out=[]; F=who=='fox'
    def add(n,ps): out.extend((n,i,p) for i,p in enumerate(ps))
    A=lambda **k:k; st=dict(pz=.92,lean=3,fF=(.14,.1),fB=(-.14,.1),yaw=-34)
    add('idle',[{**st,'pz':.92-.014*S(i/6*TAU),'hF':(.30,.94+.012*S(i/6*TAU)),'hB':(.26,.88),'cp':i/6*TAU} for i in range(6)])
    # 思考：手抵下巴
    add('think',[{**st,'lean':8,'head':6,'pz':.92-.012*S(i/6*TAU),'hF':(.30,1.42),'hB':(.24,1.02),'cp':i/6*TAU} for i in range(6)])
    # 落子：舉手，甩袖往棋盤指
    add('cast',[A(**{**st,'lean':-8,'tw':-22},hF=(.0,1.78),hB=(.24,1.0),glow=.8,cp=0),A(**{**st,'lean':-12,'tw':-30,'yaw':-42},hF=(-.12,1.86),hB=(.3,1.05),glow=1,cp=1),A(**{**st,'lean':22,'tw':24,'yaw':-14,'fF':(.42,.1),'fB':(-.32,.12),'pz':.84},hF=(.86,1.12),hB=(-.3,1.1),cp=2.4),A(**{**st,'lean':18,'tw':20,'yaw':-16,'fF':(.42,.1),'fB':(-.32,.12),'pz':.85},hF=(.8,1.04),hB=(-.26,1.04),cp=3.4),A(**{**st,'lean':8},hF=(.46,1.0),hB=(.1,.92),cp=4.6)])
    # 術法：雙手高舉聚氣
    add('skill',[A(**{**st,'lean':10,'pz':.82},hF=(.3,.9),hB=(.2,.9),glow=.3,eye=.4,cp=0),A(**{**st,'lean':-8,'head':-10},hF=(.26,1.86),hB=(.0,1.84),glow=.8,cp=1.4),A(**{**st,'lean':-10,'head':-12,'lift':.06},hF=(.28,1.94),hB=(.0,1.9),glow=1.3,eye=1.3,cp=2.8),A(**{**st,'lean':-10,'head':-12,'lift':.08},hF=(.28,1.95),hB=(.0,1.91),glow=1.3,eye=1.3,cp=4.2),A(**{**st,'lean':26,'tw':26,'yaw':-12,'fF':(.46,.1),'fB':(-.36,.12),'pz':.8},hF=(.88,1.0),hB=(.6,1.3),cp=5.2)])
    # 叫陣：催促對手
    add('taunt',[A(**{**st,'lean':14,'head':-6},hF=(.62,1.28),hB=(-.1,.98),eye=1.2,cp=0),A(**{**st,'lean':18,'head':-8,'pz':.88},hF=(.74,1.4),hB=(-.16,1.0),eye=1.2,cp=1.5),A(**{**st,'lean':14,'head':-6},hF=(.66,1.24),hB=(-.1,.98),eye=1.2,cp=3)])
    add('hurt',[A(**{**st,'lean':-26,'head':-16,'pz':.84,'fF':(.3,.16),'fB':(-.34,.1)},hF=(.42,1.5),hB=(-.5,1.4),eye=-.05,cp=0),A(**{**st,'lean':-34,'head':-20,'pz':.8,'fF':(.36,.2),'fB':(-.36,.1)},hF=(.36,1.56),hB=(-.6,1.3),eye=-.05,cp=2),A(**{**st,'lean':-14,'pz':.82,'fF':(.26,.1),'fB':(-.3,.1)},hF=(.3,1.2),hB=(-.3,1.0),eye=.3,cp=3.6)])
    add('lose',[A(**{**st,'lean':34,'head':22,'pz':.62+.01*S(i/4*TAU),'fF':(.16,.1),'fB':(-.42,.12),'tB':40},hF=(.52,.46),hB=(.3,.42),eye=.05,cp=i/4*TAU) for i in range(4)])
    add('win',[A(**{**st,'lean':-6,'head':-8,'lift':.05*abs(S(i/6*TAU)),'yaw':-46},hF=(.34+.05*S(i/6*TAU),1.88+.05*S(i/6*TAU)),hB=(-.36,1.0),glow=1,eye=1.1,cp=i/6*TAU) for i in range(6)])
    return out
def pose(who,**k):
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,'glow':0,**k,'who':who}; piv=T(p['px'],0,p['pz']+.1)
    within(T(0,0,p['lift'])@Rz(p['yaw'])@piv@Ry(p['rot'])@piv.inverted(),lambda:WHO[who](p))
if __name__=='__main__':
    who,out=sys.argv[1:3]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); RS.setup(int(os.environ.get('TH','1'))); sc=bpy.context.scene
    # 鏡頭比橫向遊戲高一點，和俯視的棋盤才接得起來；腳底仍在 (W/2, H-60)
    e=D(22); cz=(RS.H/2-60)/RS.PPM/math.cos(e); o=sc.camera; o.location=(0,-20*math.cos(e),cz+20*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0)
    for i,(n,k,ps) in enumerate([f for f in frames(who) if not flt or f[0] in flt]):
        if i%of!=part: continue
        pose(who,**ps); sc.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
