"""雙人排球（game21）的兩位球員。沿用 rig.py 的骨架：p1 赤尾（小熊貓、環紋大尾巴）、p2 鯊牙（鯊魚、背鰭與尾鰭、壯碩）。"""
from brawl_rig import *
import render_sprites as rs
def slab(c,s,m,bev,rot=0):
    o=block((0,0,0),s,m,bev=bev,jit=0,sub=1); o.matrix_world=T(*c)@Ry(rot); return o
def shorts(p,cl,trim,w):
    pel=p['_pel']; limb(pel+V((0,0,-.13)),pel+V((0,0,.1)),[(0,.25*w),(.6,.26*w),(1,.22*w)],cl,sy=.94)
    for k in('_LF','_LB'):
        a,b,c,_=p[k]; limb(a+V((0,0,.03)),a.lerp(b,.8),[(0,.18*w),(.4,.21*w),(1,.24*w)],cl); limb(a.lerp(b,.7),a.lerp(b,.82),[(0,.242*w),(1,.252*w)],trim)
def paws(p,m,pad,k=1):
    """光腳：腳掌與三根腳趾"""
    for n in('_LF','_LB'):
        def f():
            limb((-.14,0,-.02),(.3,0,-.04),[(0,.09),(.3,.125),(.7,.135),(1,.05)],m,sy=1.1); [ball((.3,q*.085,-.045),(.075,.05,.055),pad,seg=12) for q in(-1,0,1)]
        within(p[n][3]@Matrix.Scale(k,4),f)
def tail(a,ang0,ang1,L,rad,p,cols,n=14,wave=16):
    """一節一節的尾巴：cols(t) 回傳材質，rad(t) 是半徑"""
    q=V(a); P=[q]
    for i in range(n):
        v=i/n; g=D(ang0+(ang1-ang0)*v**.7+(wave+p['cw'])*math.sin(v*5-p['cp'])*(.2+v)); q=q+V((math.cos(g),0,math.sin(g)))*L/n; P.append(q)
    for i in range(n): limb(P[i],P[i+1]+(P[i+1]-P[i])*.25,[(0,rad(i/n)),(.8,rad((i+1)/n)),(1,rad((i+1)/n)*.97)],cols(i/n),n=18)
    ball(P[-1],rad(1),cols(.99),seg=16); return P
def eyes(p,iris,y=.105,x=.185,z=.03,brow='#2a1220',by=0,tilt=.02,o=-.007):
    """o：瞳孔往外側移多少；眼睛長在頭兩側的角色要調大"""
    e=.28+.72*min(1.3,p['eye']); w=emi('eyew','#fffaf0',1.5); k=emi('iris',iris,1.15); d=mat('ink','#160c22',rough=.9)
    for s in(-1,1):
        ball((x,s*y,z),(.04,.068,.088*e),w,seg=16); ball((x+.022,s*(y+o),z-.004),(.024,.042,.064*e),k,seg=14); ball((x+.036,s*(y+o*1.35),z-.006),(.018,.022,.046*e),d,seg=12)
        tube([V((x+.0,s*(y+.07),z+.1+by+tilt)),V((x+.045,s*(y-.055),z+.085+by-tilt))],.022,mat('brow',brow,rough=.9),res=1)
def panda(p):
    fur=mat('fur','#d8562a',rough=.85,col2='#c2431f',scale=9); drk=mat('drk','#4a2230',rough=.85); wh=mat('wht','#fff0dc',rough=.85); tm=mat('team','#e8213c',rough=.6); go=mat('gold','#ffc44a',metal=.5,rough=.35); sh=mat('short','#2c2140',rough=.75); r1=mat('ring','#ff8a42',rough=.85,emit='#ff5a14',es=.1+p['glow']*.8); r2=mat('ring2','#8f2a2c',rough=.85)
    body(p,dict(th=drk,plate=drk,shin=drk,trim=drk,boot=drk,up=fur,fore=drk,glove=drk,torso=tm,belly=tm,rib=tm,belt=wh,tk=.84,ak=.74,lk=.86,sw=.26,hs=1.36,band=drk)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    shorts(p,sh,tm,.9); paws(p,drk,wh,.98)
    within(Mc,lambda:[tube([V((.0,-.21,.25)),V((.19,-.1,.17)),V((.225,0,.09)),V((.19,.1,.17)),V((.0,.21,.25))],.026,wh),obj('n1',[(.262,-.03,.02),(.262,.03,.05),(.262,.03,-.2),(.262,-.03,-.2)],[(0,1,2,3)],wh,smooth=False,solid=.02),ball((-.0,0,.27),(.2,.21,.09),fur)])
    for k in('_AF','_AB'): s,e,h=p[k]; limb(e.lerp(h,.55),e.lerp(h,.85),[(0,.118),(.5,.125),(1,.118)],wh); limb(e.lerp(h,.66),e.lerp(h,.74),[(0,.128),(1,.128)],tm)
    tail(pel+V((-.16,0,.02)),205,p['ca']-62,1.12,lambda t:.075+.15*math.sin(min(1,t*1.12)*2.5)**.8,p,lambda t:r1 if int(t*7)%2==0 else r2)
    def head():
        ball((-.02,0,.02),(.235,.245,.215),fur); ball((.1,0,-.09),(.15,.16,.11),wh); ball((.225,0,-.045),(.05,.055,.04),mat('nose','#1c0f1e',rough=.35))
        for s in(-1,1):
            ball((.11,s*.165,-.06),(.095,.075,.1),wh); ball((.15,s*.1,.135),(.05,.045,.032),wh,seg=14); limb((.165,s*.135,-.005),(.1,s*.225,-.19),[(0,.03),(.45,.05),(1,.012)],r2)
            ball((-.05,s*.225,.21),(.065,.115,.125),fur,rot=(-s*.5,0,0)); ball((-.02,s*.225,.212),(.05,.088,.098),wh,rot=(-s*.5,0,0)); ball((.012,s*.222,.205),(.035,.05,.058),drk,rot=(-s*.5,0,0))
            [spike(V((.02,s*.2,-.05-.05*i)),V((-.08,s*.33,-.1-.075*i)),.05,wh,6) for i in range(3)]
        tube([V((.225,0,-.085)),V((.222,0,-.12)),V((.2,-.05,-.14))],.012,drk,res=1); tube([V((.222,0,-.12)),V((.2,.05,-.14))],.012,drk,res=1)
        eyes(p,'#3a1420',.105,.18,.04,'#fff0dc',.035); lathe([(.238,-.03),(.25,0),(.238,.032)],tm,T(-.025,0,.155)@Ry(-10),sy=1.0)
    within(Mh,head); b=Mh@V((-.26,0,.11))
    for k in range(2): ribbon(b,195-22*k,p['ca']+16-26*k,.62,.05,18+p['cw'],p['cp']+k*1.3,tm,nu=5,nv=16,spread=1.5,fold=.012)
def shark(p):
    sk=mat('sk','#3f8fe0',rough=.42,coat=.3,col2='#3580d4',scale=5); dk=mat('skd','#1f4fa8',rough=.45,coat=.3); wh=mat('bel','#eaf6ff',rough=.5); tm=mat('team','#1f5fd0',rough=.6); ye=mat('yel','#ffd23a',metal=.2,rough=.4,emit='#ffb000',es=.1); sh=mat('short','#1a2658',rough=.75); fl=mat('fin','#2f73cc',rough=.4,coat=.3,emit='#3fb4ff',es=p['glow']*.9)
    body(p,dict(th=sk,plate=sk,shin=sk,trim=sk,boot=dk,up=sk,fore=sk,glove=dk,torso=sk,belly=wh,rib=wh,belt=ye,tk=1.08,ak=1.0,lk=.98,sw=.335,hs=1.32,band=sk,st=1.45)); Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']
    shorts(p,sh,ye,1.04); paws(p,sk,dk,1.1)
    def finp(L,w,m,th=.07):   # 三角鰭
        obj('fin',[(0,0,-w*.55),(0,0,w*.6),(-L*.55,0,w*.62),(-L,0,w*.95),(-L*.78,0,w*.2),(-L*.35,0,-w*.35)],[(0,1,2,3,4,5)],m,smooth=False,solid=th,bevel=.02)
    def chest():
        ball((.1,0,-.02),(.235,.24,.3),wh)
        within(T(-.2,0,.02)@Ry(-24),lambda:finp(.56,.36,fl,.09)); tube([V((.06,-.3,.3)),V((.27,-.16,.12)),V((.335,0,.02)),V((.27,.16,.12)),V((.06,.3,.3))],.022,mat('cord','#2a2038'),res=1); spike(V((.34,0,.05)),V((.36,0,-.12)),.05,mat('tooth','#fff6e0',rough=.4),6)
        for s in(-1,1): [tube([V((.12-.05*i,s*.275,.2)),V((.1-.05*i,s*.3,.06))],.014,dk,res=1) for i in range(3)]
    within(Mc,chest)
    for k in('_AF','_AB'):
        s,e,h=p[k]; limb(e.lerp(h,.6),e.lerp(h,.88),[(0,.15),(.5,.156),(1,.15)],ye); within(hand(p,k),lambda:within(T(-.34,0,0)@Matrix.Rotation(math.pi if k=='_AB' else 0,4,'X'),lambda:finp(.26,.2,fl,.05)))
    P=tail(pel+V((-.17,0,.0)),212,p['ca']-30,.86,lambda t:.2*(1-t)**.8+.055,p,lambda t:sk,n=11,wave=12); d=(P[-1]-P[-3]).normalized(); g=math.atan2(d.z,d.x)
    within(T(*P[-1])@Matrix.Rotation(-g,4,'Y'),lambda:[obj('cf',[(-.1,0,0),(.12,0,.12),(.34,0,.42),(.17,0,.06),(.17,0,-.04),(.28,0,-.3),(.1,0,-.1)],[(0,6,5,4,3,2,1)],fl,smooth=False,solid=.07,bevel=.02)])
    def head():
        limb((-.24,0,.03),(.42,0,-.0),[(0,.1),(.12,.19),(.35,.235),(.6,.215),(.85,.12),(1,.03)],sk,sy=1.05); limb((-.12,0,-.07),(.33,0,-.075),[(0,.12),(.35,.185),(.75,.15),(1,.04)],wh,sy=1.08)
        obj('mo',[(.34,-.02,-.1),(.22,-.165,-.1),(.05,-.2,-.06),(.06,-.2,-.125),(.21,-.165,-.17),(.32,-.02,-.16),(.34,.02,-.1),(.22,.165,-.1),(.05,.2,-.06),(.06,.2,-.125),(.21,.165,-.17),(.32,.02,-.16)],[(0,1,4,5),(1,2,3,4),(6,11,10,7),(7,10,9,8),(0,5,11,6)],mat('mouth','#7a1c3a',rough=.7),smooth=False,solid=.03)
        for s in(-1,1): [spike(V((.31-.075*i,s*(.075+.04*i),-.095+.008*i)),V((.315-.075*i,s*(.08+.042*i),-.155+.008*i)),.03,wh,4) for i in range(4)]; ball((.32,s*.07,.06),(.02,.02,.014),dk,seg=8)
        eyes(p,'#10285e',.17,.185,.045,'#12306e',.0,.035,.036)
        within(T(-.08,0,.17)@Ry(-58),lambda:finp(.4,.27,fl,.08)); lathe([(.236,-.028),(.246,0),(.236,.028)],ye,T(-.04,0,.145)@Ry(-12),sy=1.02)
    within(Mh,head)
WHO={'1':panda,'2':shark}; SCALE={'1':.98,'2':1.03}
def pose(who,**k):
    """回傳雙手在畫面上的位置（像素，相對腳底中心）"""
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,'glow':0,**k,'who':'g21'+who}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Matrix.Scale(SCALE[who],4)@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted()
    within(M,lambda:WHO[who](p)); cz=(rs.H/2-60)/rs.PPM; out=[]
    for n in('_AF','_AB'): q=M@p[n][2]; out+=[round(q.x*rs.PPM),round((cz+q.y*math.sin(D(9))+(q.z-cz)*math.cos(D(9)))*rs.PPM)]
    return out
