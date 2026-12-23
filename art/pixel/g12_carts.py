"""python g12_carts.py <0|1> <out dir> [part/of] [name filter]：砲彈對決（game12）的砲車。
每位玩家分三層（body 車身與砲手、wheel 近側輪子、barrel 各仰角砲管），遊戲裡疊起來。面向 +x，原點在車底中央。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from render_sprites import setup
PIV=V((.04,0,.66)); YAW=-24; S=math.sin; TAU=math.tau
ANG=[6+i*6 for i in range(14)]      # 砲管仰角
def within(M,fn):   # 先更新矩陣，block 之類只設 location 的物件才會跟著移動
    c=bpy.context.scene.collection.objects; n=len(c); r=fn(); bpy.context.view_layer.update()
    for o in list(c)[n:]: o.matrix_world=M@o.matrix_world
    return r
def clear():
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]:
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
def M0():
    return dict(iron=mat('iron','#4a4668',metal=.45,rough=.42),brass=mat('brass','#f0a838',metal=.85,rough=.3),br2=mat('br2','#a8622a',metal=.7,rough=.42),
      red=mat('red','#e22a38',metal=.2,rough=.4),red2=mat('red2','#a01438',metal=.2,rough=.5),dark=mat('dark','#2b2440',metal=.1,rough=.6),wood=mat('wood','#8a4a34',rough=.7),wood2=mat('wood2','#5c2c30',rough=.75),
      blue=mat('blue','#2f78de',metal=.2,rough=.4),blue2=mat('blue2','#1c3f9a',metal=.2,rough=.5),sil=mat('sil','#d2def6',metal=.6,rough=.28),sil2=mat('sil2','#7f8fc4',metal=.5,rough=.4),
      ice=mat('ice','#a8f0ff',rough=.1,emit='#38b4ff',es=.9,coat=1),glow=emi('glow','#59d8ff',4),fire=emi('fire','#ff7a1e',5),skin=mat('skin','#e89a70',rough=.55,sss=.1),beard=mat('beard','#ff7a24',rough=.7),beard2=mat('beard2','#c8421a',rough=.75),
      leather=mat('leather','#5c3038',rough=.7),white=mat('white','#e8f0ff',rough=.7),wht2=mat('wht2','#9ab0e8',rough=.7),face=mat('facev','#0a0c28',rough=1))
def cyl(c,axis,r,w,m,n=28,prof=None):
    c=V(c); a=V(axis).normalized(); prof=prof or [(r*.94,-w/2),(r,-w/2+.02),(r,w/2-.02),(r*.94,w/2)]
    Q=a.to_track_quat('Z','Y').to_matrix().to_4x4(); return lathe(prof,m,Matrix.Translation(c)@Q,n=n)
def spike(p,d,r,l,m,n=8): p=V(p); return limb(p,p+V(d).normalized()*l,[(0,r),(1,.004)],m,n=n)
# ---- 輪子 ----
def wheel0(cx,y,z,r,rot,m,w=.13):
    cyl((cx,y,z),(0,1,0),r,w,m['iron']); cyl((cx,y-.02,z),(0,1,0),r*.8,w,m['wood2'])
    bpy.ops.mesh.primitive_torus_add(location=(cx,y-w/2,z),rotation=(math.pi/2,0,0),major_radius=r*.86,minor_radius=r*.07,major_segments=40,minor_segments=6); bpy.context.object.data.materials.append(m['brass'])
    for i in range(6):
        a=rot+i*TAU/6; d=V((math.cos(a),0,math.sin(a))); limb(V((cx,y-w/2-.015,z))+d*r*.16,V((cx,y-w/2-.015,z))+d*r*.8,[(0,r*.12),(1,r*.09)],m['wood'],n=8)
    for i in range(12): a=rot+(i+.5)*TAU/12; d=V((math.cos(a),0,math.sin(a))); spike(V((cx,y,z))+d*r*.96,d,r*.13,r*.2,m['iron'],n=5)
    cyl((cx,y-w/2-.03,z),(0,1,0),r*.27,.1,m['brass']); ball((cx,y-w/2-.09,z),r*.13,m['fire'])
def track(y,rot,m,near):
    r=.23; xs=(-.52,.0,.52); z=r+.02
    pts=[]; n=26; L=1.04; per=2*L+TAU*r
    for i in range(n):
        s=((i+rot)/n*per)%per
        if s<L: p=V((-.52+s,0,z+r)); a=0
        elif s<L+math.pi*r: q=(s-L)/r; p=V((.52+math.sin(q)*r,0,z+math.cos(q)*r)); a=math.degrees(q)
        elif s<2*L+math.pi*r: p=V((.52-(s-L-math.pi*r),0,z-r)); a=180
        else: q=(s-2*L-math.pi*r)/r; p=V((-.52-math.sin(q)*r,0,z-math.cos(q)*r)); a=180+math.degrees(q)
        o=block((0,0,0),(.1,.24,.06),m['sil2'] if i%2 else m['blue2'],bev=.012,jit=0,sub=1); o.matrix_world=T(p.x,y,p.z)@Ry(a)
    for x in xs:
        cyl((x,y-.02,z),(0,1,0),r*.8,.2,m['blue2']); cyl((x,y-.1,z),(0,1,0),r*.55,.08,m['sil']); ball((x,y-.15,z),r*.24,m['glow'] if x==0 else m['ice'])
        for k in range(3): a=rot*.5+k*TAU/3; ball((x+math.cos(a)*r*.62,y-.12,z+math.sin(a)*r*.62),.022,m['sil'],seg=8)
# ---- 車身 ----
def chassis0(m,p):
    wheel0(-.02,.42,.38,.38,p.get('wr',0),m); cyl((-.02,0,.38),(0,1,0),.07,.9,m['iron'])
    for y in (-.24,.24):   # 側板
        obj('sd',[(-.78,y,.2),(-.62,y,.12),(.42,y,.3),(.62,y,.46),(.5,y,.66),(.1,y,.74),(-.3,y,.62),(-.8,y,.46)],[(0,1,2,3,4,5,6,7)],m['red'],smooth=False,solid=.09,bevel=.02)
        tube([V((-.8,y*1.24,.45)),V((-.3,y*1.24,.62)),V((.1,y*1.24,.74)),V((.5,y*1.24,.66)),V((.63,y*1.24,.46))],.026,m['brass'],res=2)
        for x,z in ((-.62,.3),(-.36,.4),(.34,.48)): ball((x,y*1.26,z),.035,m['brass'],seg=10)
    for k in range(5): cyl((-.5+k*.2,-.3,.47+.03*k),(0,1,0),.1,.05,m['red2'],n=6); ball((-.5+k*.2,-.335,.47+.03*k),.03,m['brass'],seg=10)
    block((-.12,0,.36),(1.1,.4,.18),m['wood'],bev=.03,jit=.004); block((-.62,0,.5),(.36,.62,.1),m['wood2'],bev=.03,jit=.004)
    # 前鏟與撞角
    obj('ram',[(.46,-.34,.16),(.46,.34,.16),(.6,.36,.5),(.6,-.36,.5),(.8,0,.24)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],m['iron'],smooth=False,solid=.03,bevel=.01)
    for y in (-.2,.0,.2): spike((.66,y,.34),(1,0,.05),.05,.24,m['brass'])
    # 車尾鍋爐與排氣管
    lathe([(.1,0),(.2,.04),(.21,.3),(.12,.4)],m['iron'],T(-.86,.12,.36)); 
    for y in (0,.22): tube([V((-.9,y,.6)),V((-1.0,y,.78)),V((-1.02,y,.98))],.05,m['br2'],res=2); lathe([(.045,0),(.075,.03),(.075,.09)],m['brass'],T(-1.02,y,.95))
    ball((-.86,-.08,.52),.06,m['fire'])
def chassis1(m,p):
    track(.4,p.get('wr',0),m,False)
    hull=[(-.8,.34),(-.66,.24),(.6,.24),(.9,.42),(.72,.58),(.2,.7),(-.28,.66),(-.72,.6)]
    vs=[];fs=[]; n=len(hull)
    for y,k in ((-.3,.92),(-.2,1),(.2,1),(.3,.92)): vs+=[(x*k,y,.42+(z-.42)*k) for x,z in hull]
    for j in range(3):
        for i in range(n): fs.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    fs+=[tuple(range(n))[::-1],tuple(3*n+i for i in range(n))]; obj('hull',vs,fs,mat('hull','#2446a8',metal=.35,rough=.35),smooth=False,bevel=.02)
    for y in (-.31,.31):
        tube([V((-.7,y,.56)),V((-.26,y,.62)),V((.2,y,.65)),V((.68,y,.54)),V((.86,y,.42))],.024,m['sil'],res=2); tube([V((-.5,y*1.02,.42)),V((.4,y*1.02,.42))],.016,m['glow'],res=1)
    for i,(x,h,t) in enumerate(((-.78,.62,-.5),(-.66,.42,-.3),(-.9,.4,-.8))):   # 車尾冰晶翼
        d=V((t,0,1)).normalized(); q=V((x,.08*(i-1),.5)); M,l=frame(q,q+d*h); lathe([(.055,0),(.085,h*.62),(.004,h)],m['ice'],M,n=6,smooth=False)
    spike((.84,0,.44),(1,0,-.05),.07,.32,m['ice'],n=6)
# ---- 砲管 ----
def barrel0(m,hot=0):
    b=m['brass']; r=m['red']
    limb((-.42,0,0),(.86,0,0),[(0,.12),(.06,.21),(.3,.225),(.62,.18),(.9,.17),(1,.2)],m['br2'])
    ball((-.46,0,0),.08,b)
    for x,w in ((-.26,.245),(.06,.23),(.44,.2)): limb((x-.045,0,0),(x+.045,0,0),[(0,w*.95),(.3,w),(.7,w),(1,w*.95)],b)
    limb((-.2,0,0),(.0,0,0),[(0,.235),(1,.228)],r)
    # 龍首砲口：上下顎、牙、角、火眼
    limb((.7,0,.06),(1.2,0,.12),[(0,.2),(.35,.235),(.8,.17),(1,.1)],r,sy=.95); limb((.72,0,-.08),(1.1,0,-.17),[(0,.17),(.4,.19),(1,.07)],m['red2'],sy=.95)
    limb((.78,0,-.02),(1.12,0,-.02),[(0,.17),(1,.15)],m['face']); ball((1.08,0,-.02),.085,m['fire'])
    for s in (-1,1):
        for x in (.96,1.06,1.16): spike((x,s*.13,.03),(.1,0,-1),.026,.1,m['white'],n=6)
        spike((1.03,s*.1,-.13),(.1,0,1),.026,.1,m['white'],n=6)
        tube([V((.78,s*.16,.2)),V((.6,s*.26,.32)),V((.44,s*.3,.34)),V((.28,s*.3,.46))],lambda t:.055*(1-t)+.006,b); ball((.93,s*.185,.17),.045,m['fire']); limb((.84,s*.17,.23),(1.02,s*.17,.22),[(0,.02),(.5,.04),(1,.015)],b)
    for i in range(4): spike((.02+i*.17,0,.19),(-.5,0,1),.045,.14,r,n=6)
def barrel1(m,hot=0):
    s=m['sil']; b=m['blue']
    limb((-.44,0,0),(1.0,0,0),[(0,.1),(.08,.19),(.3,.2),(.36,.125),(.95,.105),(1,.12)],b); ball((-.48,0,0),.07,m['ice'])
    for x in (.18,.36,.54,.72): limb((x-.03,0,0),(x+.03,0,0),[(0,.14),(.5,.185),(1,.14)],s)
    for x in (.27,.45,.63): limb((x-.045,0,0),(x+.045,0,0),[(0,.13),(1,.13)],m['glow'])
    limb((-.3,0,0),(-.16,0,0),[(0,.205),(.5,.225),(1,.205)],s)
    for a in (90,210,330):   # 三叉冰晶砲口
        q=D(a); d=V((0,math.cos(q),math.sin(q))); tube([V((.8,0,0))+d*.12,V((.96,0,0))+d*.23,V((1.12,0,0))+d*.22,V((1.3,0,0))+d*.12],lambda t:.055*(1-t*.8),s); obj('fin',[V((.02,0,0))+d*.17,V((-.34,0,0))+d*.17,V((-.44,0,0))+d*.36],[(0,1,2)],b,smooth=False,solid=.035,bevel=.008)
    ball((1.06,0,0),.095,m['glow'])
# ---- 砲手 ----
B=dict(lean=0,head=0,dz=0,dx=0,hF=(-.2,1.0),hB=(-.12,1.02),ph=0,eye=1,mouth=0,tw=0)
def arm(s,h,m,u,f,g,y,r=1):
    e=ik(V(s),V(h),.27,.27,(-.5,y*.8,-.6)); limb(V(s),e,[(0,.1*r),(.5,.11*r),(1,.085*r)],u); limb(e,V(h),[(0,.09*r),(.4,.115*r),(1,.1*r)],f); ball(h,.095*r,g)
def dwarf(m,p):
    bx=V((-.56+p['dx'],0,.62+p['dz'])); Rt=Ry(p['lean'])@Rz(p['tw']); ch=bx+Rt@V((0,0,.3)); Mc=T(*ch)@Rt
    limb(bx,ch+Rt@V((0,0,.12)),[(0,.24),(.45,.3),(.8,.27),(1,.16)],m['leather'],sy=1.02)
    within(Mc,lambda:[limb((0,0,-.2),(0,0,-.1),[(0,.29),(.5,.315),(1,.295)],m['brass'],sy=1.02),ball((.26,-.05,-.15),.07,m['fire'])])
    for y in (-1,1):
        s=ch+Rt@V((0,y*.3,.06)); 
        within(T(*s)@Rt,lambda:[ball((0,y*.03,.03),(.17,.16,.15),m['red'],cut=lambda c:c.z<-.2),spike((0,y*.1,.12),(-.2,y*.6,1),.05,.16,m['brass'])])
        h=p['hF'] if y<0 else p['hB']; arm(s,(h[0],y*.24,h[1]),m,m['skin'],m['leather'],m['brass'],y,1.1)
    hd=ch+Rt@V((.05,0,.32)); Mh=T(*hd)@Rt@Ry(p['head']-6)
    def head():
        ball((0,0,0),(.22,.21,.22),m['skin']); limb((.17,0,-.0),(.29,0,-.03),[(0,.05),(.6,.075),(1,.04)],m['skin'])
        for i in range(9):   # 大鬍子
            a=(i-4)/4; y=a*.19; w=S(p['ph']+i*.7)*.025; tube([V((.13-.08*abs(a),y,-.04)),V((.24-.12*abs(a)+w,y*1.1,-.2)),V((.22-.12*abs(a)+w*2,y*.8,-.36+.1*abs(a))),V((.27-.14*abs(a)+w*3,y*.5,-.48+.16*abs(a)))],lambda t:.085*(1-t)**.7+.008,m['beard'] if i%2 else m['beard2'],res=3)
        for s in (-1,1): tube([V((.24,s*.02,-.07)),V((.27,s*.12,-.07)),V((.2,s*.24,-.02)),V((.22,s*.3,.08))],lambda t:.05*(1-t)+.008,m['beard'],res=3)
        if p['mouth']: ball((.26,0,-.13),(.05,.07,.06),m['face'])
        # 護目鏡
        limb((-.02,0,.05),(-.02,0,.1),[(0,.235),(1,.235)],m['leather'],sy=.98)
        for s in (-1,1): cyl((.2,s*.095,.07),(1,s*.28,0),.09,.09,m['brass'],n=18); cyl((.235,s*.105,.07),(1,s*.28,0),.066,.075,emi('lens','#ffc21e',1.5) if p['eye']>.5 else m['face'],n=16); ball((.262,s*.118,.09),.024,emi('gl','#fffbe0',5))
        # 鐵盔與火焰鬃
        ball((-.02,0,.06),(.245,.235,.225),m['red'],cut=lambda c:c.z<.22); 
        lathe([(.24,.1),(.262,.12),(.262,.165),(.24,.18)],m['brass'],T(-.02,0,0),sy=.96)
        for i in range(6):
            a=i/5; q=V((.12-.3*a,0,.26-.03*(i-1.6)**2*.5)); w=S(p['ph']*1+i)*.05; tube([q,q+V((-.06,0,.14)),q+V((-.17+w*.5,0,.24)),q+V((-.32+w,0,.27-.05*i))],lambda t:.085*(1-t)+.008,m['beard'] if i%2==0 else emi('mane','#ffb63a',1.5),res=3)
    within(Mh,head)
def mage(m,p):
    bx=V((-.52+p['dx'],0,.6+p['dz'])); Rt=Ry(p['lean'])@Rz(p['tw']); ch=bx+Rt@V((0,0,.36)); Mc=T(*ch)@Rt
    limb(bx-V((0,0,.06)),ch+Rt@V((0,0,.14)),[(0,.25),(.3,.2),(.7,.21),(1,.1)],m['blue'],sy=.95)
    within(Mc,lambda:[limb((0,0,-.2),(0,0,-.14),[(0,.2),(.5,.215),(1,.2)],m['sil'],sy=.95),ball((.19,-.03,-.02),.055,m['glow'])])
    def collar(u,v): a=u*TAU; r=.11+.2*v; return V((-.02+math.cos(a)*r,math.sin(a)*r*1.1,.16-.2*v**1.4-(.07*abs(math.sin(a*4)) if v>.92 else 0)))
    within(Mc,lambda:sheet(collar,m['white'],nu=48,nv=10))
    for y in (-1,1):
        s=ch+Rt@V((0,y*.21,.06)); h=p['hF'] if y<0 else p['hB']; arm(s,(h[0],y*.2,h[1]),m,m['blue2'],m['blue'],m['sil'],y,.85); ball(s,(.12,.11,.11),m['sil'])
    ribbon(ch+Rt@V((-.14,0,.1)),236,206+p['cape'],.72,.22,10,p['ph'],m['blue2'],jag=.14,spread=1.5,nu=20,nv=20)
    hd=ch+Rt@V((.03,0,.32)); Mh=T(*hd)@Rt@Ry(p['head'])
    def head():
        ball((0,0,-.02),(.19,.18,.2),m['face']); e=p['eye']
        for s in (-1,1):
            obj('eye',[(.13,s*.165,.03+.05*e),(.215,s*.03,-.0+.03*e),(.22,s*.035,-.05),(.14,s*.16,-.03)],[(0,1,2,3)],emi('beye','#a8f6ff',8),smooth=False,solid=.012)
            for k in range(3): w=S(p['ph']+k)*.03; tube([V((.08-.09*k,s*.19,.04)),V((.09-.1*k,s*.23,-.12)),V((.05-.12*k+w,s*.22,-.28)),V((.08-.12*k+w*2,s*.18,-.42+.05*k))],lambda t:.055*(1-t)+.008,m['white'] if k%2==0 else m['wht2'],res=3)
        limb((.06,0,-.2),(.16,0,-.13),[(0,.13),(1,.1)],m['blue2'],sy=1.25)   # 面罩
        # 寬簷尖帽
        def brim(u,v): a=u*TAU; r=.16+.29*v; return V((math.cos(a)*r-.02,math.sin(a)*r*.95,.1+.035*math.cos(a*2+.4)*v-.05*v*v+.07*v*math.cos(a)))
        sheet(brim,m['blue'],nu=48,nv=8,solid=.03); lathe([(.215,.08),(.225,.11),(.21,.17)],m['sil'],T(-.02,0,0),sy=.95); w=S(p['ph'])*.04
        tube([V((-.02,0,.1)),V((-.03,0,.3)),V((-.12,0,.5)),V((-.3+w,0,.58)),V((-.46+w*2,0,.5))],lambda t:.21*(1-t)**.85+.012,m['blue'],res=6)
        for k,(x,z) in enumerate(((.17,.14),)): M,l=frame(V((x,-.05,z)),V((x+.06,-.07,z+.2))); lathe([(.035,0),(.055,.1),(.004,.22)],m['ice'],M,n=6,smooth=False)
        ball((-.47+w*2,0,.47),.05,m['glow'])
    within(Mh,head)
def poses(who):
    d=who==0; L=[]
    def add(n,ps): L.extend((n,i,q) for i,q in enumerate(ps))
    A=lambda **k:k
    add('idle',[A(dz=-.012+.014*S(i/6*TAU),head=2*S(i/6*TAU+1),ph=i/6*TAU,cape=4*S(i/6*TAU)) for i in range(6)])
    add('aim',[A(lean=16,head=-4,dz=-.05-.01*i,dx=.04,hF=(-.12,.9),hB=(-.06,.92),ph=i*3,cape=-8) for i in range(2)])
    add('fire',[A(lean=-22,head=-16,dx=-.1,dz=-.03,hF=(-.28,.96),hB=(-.22,.98),ph=0,cape=60,mouth=1),A(lean=-14,head=6,dx=-.07,dz=-.05,hF=(-.24,.96),hB=(-.2,.98),ph=2,cape=36,mouth=1),A(lean=-4,head=4,dx=-.03,dz=-.02,ph=4,cape=14)])
    add('hurt',[A(lean=-34,head=-30,dx=-.1,dz=.06,tw=20,hF=(-.16,1.5),hB=(-.7,1.46),eye=.2,mouth=1,ph=1,cape=70),A(lean=-24,head=-18,dx=-.08,dz=.02,tw=10,hF=(-.2,1.36),hB=(-.66,1.3),eye=.2,mouth=1,ph=2.5,cape=50),A(lean=22,head=24,dx=.02,dz=-.07,hF=(-.12,.86),hB=(-.2,.84),eye=.3,ph=4,cape=-6)])
    add('cheer',[A(lean=-6+5*S(i/4*TAU),head=-10,dz=.05*abs(S(i/4*TAU)),hF=(-.34,1.62+.1*S(i/4*TAU)),hB=(-.6,1.58-.1*S(i/4*TAU)),mouth=1,ph=i/4*TAU,cape=8*S(i)) for i in range(4)])
    add('super',[A(lean=-8,head=-14,tw=-14,hF=(-.12,1.66),hB=(-.5,.96),mouth=1,ph=i/3*TAU,cape=30+10*S(i*2),dz=.03) for i in range(3)])
    add('ko',[A(lean=-46,head=-24,dx=-.12,dz=.1,hF=(-.3,1.66),hB=(-.86,1.52),eye=0,mouth=1,ph=i*2,cape=80) for i in range(2)])
    return [(n,i,('body',{**B,'cape':0,**q})) for n,i,q in L]+[('wheel',i,('wheel',i)) for i in range(4)]+[('barrel',i,('barrel',a)) for i,a in enumerate(ANG)]
def build(who,kind,q):
    clear(); m=M0()
    def go():
        if kind=='body': (chassis0 if who==0 else chassis1)(m,q); (dwarf if who==0 else mage)(m,q)
        elif kind=='wheel':
            if who==0: wheel0(-.02,-.42,.38,.38,-q/4*TAU/6,m); wheel0(-.66,-.4,.2,.2,-q/4*TAU/6,m,w=.1)
            else: track(-.4,q/4*2,m,True)
        else: within(T(*PIV)@Ry(-q),lambda:(barrel0 if who==0 else barrel1)(m))
    within(Rz(YAW),go)
if __name__=='__main__':
    who=int(sys.argv[1]); out=sys.argv[2]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None
    os.makedirs(out,exist_ok=True); setup(int(os.environ.get('TH','1'))); L=[f for f in poses(who) if not flt or f[0] in flt or f'{f[0]}{f[1]}' in flt]
    for i,(n,k,(kind,q)) in enumerate(L):
        if i%of!=part: continue
        build(who,kind,q); bpy.context.scene.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
