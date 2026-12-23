"""python g15_fish.py <p1|p2|npc> <out dir> [part/of] [name filter]：大魚吃小魚（game15）的魚。
魚頭朝 +X，以半徑 1 建模後整隻縮放；檔名為 <魚名><動作>_<格>.exr。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import render_sprites as rs, numpy as np
PPM=40; CZ=1.0; TAU=math.tau
sm=lambda t:t*t*(3-2*t)
def curve(pts):
    xs=[p[0] for p in pts]; 
    def f(t):
        t=max(xs[0],min(xs[-1],t))
        for (a,b),(c,d) in zip(pts,pts[1:]):
            if t<=c: return b+(d-b)*sm((t-a)/(c-a)) if c>a else d
        return pts[-1][1]
    return f
class Fish:
    """hl 半長、up/lo/wd 為沿身體（0 嘴、1 尾柄）的上高、下高、半寬"""
    def __init__(s,hl,up,lo,wd,phase=0,sway=.22,puff=0):
        s.hl=hl; s.up,s.lo,s.wd=curve(up),curve(lo),curve(wd); s.ph=phase; s.sway=sway; s.puff=puff
    def x(s,t): return s.hl*(1-2*t)
    def bend(s,t): k=max(0,t-.25); return s.sway*math.sin(s.ph-t*2.6)*k*k*1.9
    def lift(s,t): return s.sway*.16*math.sin(s.ph-t*2.6)*max(0,t-.3)
    def pt(s,t,a,k=1):
        u,l,w=s.up(t),s.lo(t),s.wd(t); b=1+s.puff*math.exp(-((t-.36)/.2)**2); c,q=math.cos(a),math.sin(a)
        return V((s.x(t),s.bend(t)+c*w*b*k,s.lift(t)+q*(u if q>0 else l)*b*k))
    def side(s,t,z,k=1):
        h=(s.up(t) if z>0 else s.lo(t)); r=max(-1,min(1,z/max(h,.01))); return s.pt(t,-math.pi+math.asin(r) if False else math.pi+(-math.asin(r)),k)
    def body(s,mats,cf,n=52,m=36):
        vs=[s.pt(j/(n-1),i/m*TAU) for j in range(n) for i in range(m)]; fs=[]; mi=[]
        for j in range(n-1):
            for i in range(m):
                fs.append((j*m+i,(j+1)*m+i,(j+1)*m+(i+1)%m,j*m+(i+1)%m)); mi.append(cf((j+.5)/(n-1),math.sin((i+.5)/m*TAU)))
        fs+=[tuple(range(m)),tuple((n-1)*m+i for i in range(m))[::-1]]; mi+=[mi[0],mi[-1]]
        o=obj('body',vs,fs,mats[0])
        for q in mats[1:]: o.data.materials.append(q)
        for p,k in zip(o.data.polygons,mi): p.material_index=k
        s.o=o; return o
    def mouth(s,corner,cz,ang,inner,lip,teeth=0,tl=.12,tooth=None,down=.6):
        """corner 嘴角在身上的位置（0~1）、ang 張開角度；上顎佔 1-down"""
        cx=s.x(corner); a1=ang*(1-down); a2=-ang*down; R_=s.hl*2.2; W_=2.4
        p=[(cx,cz),(cx+R_*math.cos(a1),cz+R_*math.sin(a1)),(cx+R_*math.cos(a2),cz+R_*math.sin(a2))]
        vs=[V((x,y,z)) for y in (-W_,W_) for x,z in p]; w=obj('cut',vs,[(0,1,2)[::-1],(3,4,5),(0,1,4,3)[::-1],(1,2,5,4)[::-1],(2,0,3,5)[::-1]],inner,smooth=False)
        bm=bmesh.new(); bm.from_mesh(w.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(w.data); bm.free()
        bm=bmesh.new(); bm.from_mesh(s.o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(s.o.data); bm.free()
        b=s.o.modifiers.new('c','BOOLEAN'); b.operation='DIFFERENCE'; b.solver='EXACT'; b.material_mode='TRANSFER'; b.object=w; w.hide_render=True
        for a,sg in ((a1,-1),(a2,1)):
            L=[]
            for i in range(14):
                d=i/13*(s.hl-cx)*1.25; x,z=cx+d*math.cos(a),cz+d*math.sin(a); t=(1-x/s.hl)/2
                if t<.012: break
                h=s.up(t) if z>0 else s.lo(t)
                if abs(z)>h: break
                L.append((t,z))
            if len(L)>2 and lip: tube([s.side(t,z,1.0) for t,z in L],lambda u:.035+.02*u,lip,res=2)
            if teeth and len(L)>2:
                for i in range(teeth):
                    k=(i+.7+(.0 if sg<0 else .4))/teeth
                    if k>1: continue
                    q=k*(len(L)-1); j=int(q); f=q-j; j2=min(j+1,len(L)-1); t=L[j][0]*(1-f)+L[j2][0]*f; z=L[j][1]*(1-f)+L[j2][1]*f; c=s.side(t,z,.97)
                    for y in (1,-1):
                        c2=V((c.x,c.y if y>0 else -c.y,c.z)); l=tl*(1.35 if i==teeth-1 else 1)*(1 if sg<0 else .85); e=c2+V((-math.sin(a)*sg*-1*0,0,sg*l)); limb(c2-V((0,0,sg*l*.25)),e,[(0,.4*tl),(.5,.27*tl),(1,.01)],tooth,n=8)
    def eye(s,t,z,r,iris,angry=.0,lid=None,dead=False,glow=0,wh='#fff8e8'):
        c=s.side(t,z,.86); w=mat('eyew'+wh,wh,rough=.25,emit=wh,es=.35)
        for y in (1,-1):
            p=V((c.x,c.y*y,c.z)); ball(p,r,w,seg=20)
            f=V((.32,-1*y,.02)).normalized()
            if dead:
                k=mat('pup','#120a20',rough=.3); 
                for g in (.785,-.785): d=V((math.cos(g),0,math.sin(g)))*r*.75; q=p+f*r*1.02; tube([q-d,q+d],r*.2,k,res=1)
                continue
            ball(p+f*r*.36,r*.76,emi('ir'+iris,iris,1.1+glow),seg=16); ball(p+f*r*.84,(r*.40,r*.40,r*.50),mat('pup','#120a20',rough=.2),seg=12); ball(p+f*r*1.12+V((-.2*r,0,.28*r)),r*.2,emi('gl','#ffffff',1.6),seg=8)
            if lid and angry: ball(p+V((0,0,r*.1)),r*1.16,lid,rot=(0,angry,0),seg=20,cut=lambda q:q.z<.30)
    def fin(s,base,tip,mats,ragged=0,n=16,wave=.05,both=False,cut=.6,ph=0):
        """base(u)、tip(u) 回傳座標；外側三分之一換成第二種材質"""
        def f(u,v,y=1):
            a,b=base(u),tip(u); k=1-ragged*abs(math.sin(u*math.pi*(n/3))) if v>.5 else 1; p=a.lerp(b,v*(k if v>.5 else 1)); p=p+V((0,wave*v*math.sin(s.ph*1+u*4+ph),0)); return V((p.x,p.y*y,p.z))
        for y in ((1,-1) if both else (1,)):
            sheet(lambda u,v:f(u,v*cut,y),mats[0],nu=26,nv=6,solid=.05,sub=0); sheet(lambda u,v:f(u,cut-.02+v*(1.02-cut),y),mats[1],nu=26,nv=5,solid=.04,sub=0)
    def tail(s,l,h,mats,fork=.5,ragged=.15,low=1,at=.97):
        c=s.pt(at,0); c=V((s.x(at),s.bend(at),s.lift(at))); sw=math.sin(s.ph-2.9)*s.sway*2.6; cs=max(.45,1-abs(sw)*.55)
        def tip(u):
            q=(u-.5)*2; hh=h*(low if q<0 else 1); r=l*(1-fork*(1-abs(q)**.8)); return c+V((-r*cs,sw*r*.9,q*hh+s.lift(1)*1.5))
        s.fin(lambda u:c+V((.06,0,(u-.5)*2*max(.1,s.up(at)*.9))),tip,mats,ragged,wave=.03,cut=.62)
    def dorsal(s,t0,t1,h,lean,mats,ragged=.2,peak=.3,bot=False,cut=.6):
        g=-1 if bot else 1
        def base(u): t=t0+(t1-t0)*u; p=s.pt(t,g*math.pi/2,.9); return p
        def tip(u):
            q=(u/peak if u<peak else 1-(u-peak)/(1-peak)*.75); return base(u)+V((-lean*q-.05,0,g*h*max(.08,sm(max(0,q)))))
        s.fin(base,tip,mats,ragged,wave=.03,cut=cut)
    def pec(s,t,z,l,w,mats,flap=0,ragged=.15,droop=.5):
        c=s.side(t,z,.96); a=.55+.4*math.sin(s.ph*1+flap)
        def base(u): return c+V((-(u-.5)*w*.7,.02,-(u-.5)*w*.25))
        def tip(u): return base(u)+V((-l*(.55+.4*u),-l*a*.8,-l*droop*(1.05-u*.75)))
        s.fin(base,tip,mats,ragged,both=False,wave=0); 
        def mir(f): return lambda u:(lambda q:V((q.x,-q.y+2*s.bend(t),q.z)))(f(u))
        s.fin(mir(base),mir(tip),mats,ragged,wave=0)
    def spike(s,t,l,r,m,a=math.pi/2,lean=.5):
        p=s.pt(t,a,.9); d=(V((0,math.cos(a),math.sin(a)))+V((-lean,0,0))).normalized(); limb(p,p+d*l,[(0,r),(.5,r*.65),(1,.01)],m,n=10)
    def spot(s,t,z,r,m):
        for y in (1,-1): c=s.side(t,z,.97); ball((c.x,s.bend(t)+(c.y-s.bend(t))*y,c.z),(r*1.2,r*.5,r),m,seg=10)
def finish(r,yaw,sx=1,roll=0):
    M=Matrix.Translation((0,0,CZ))@Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(roll,4,'Y')@Matrix.Diagonal((r*sx,r,r/math.sqrt(sx),1))
    for o in bpy.context.scene.collection.objects:
        if o.type in('MESH','CURVE') or o.get('mv'): o.matrix_world=M@o.matrix_world
def glow_at(p,c,e):
    o=light('POINT',p,c,e,.12); o['mv']=1
# ---- 玩家 ----
RAD=[0,.42,.54,.70,.88,1.08]
def p1(lv,phase=0,jaw=.16,puff=0,dead=False,rage=0,sway=.22):
    """赤鱗：越大越像披甲的龍魚，鋸齒背鰭、月牙尾"""
    k=(lv-1)/4; red=mat('red','#e0263a',rough=.38,coat=.5,bump=.25,scale=9); dk=mat('dred','#8a1038',rough=.5,bump=.3,scale=8); bel=mat('bel','#ffd9a0',rough=.5); go=mat('gold','#f0a030',metal=.7,rough=.3)
    f1=mat('fin','#c01840',rough=.5,sss=.2); f2=mat('fint','#ff8a2a',rough=.45,emit='#ff6a1a',es=.45); inn=mat('inn','#5a0a28',rough=.7,emit='#a01838',es=.25); tooth=mat('tooth','#fff6e0',rough=.3,emit='#fff0d0',es=.3)
    F=Fish(1.12+.12*k,[(0,.30+.08*k),(.14,.62+.04*k),(.36,.82-.02*k),(.7,.46),(.92,.17),(1,.15)],[(0,.36+.1*k),(.14,.64+.06*k),(.34,.76-.02*k),(.68,.42),(.92,.16),(1,.14)],[(0,.26+.08*k),(.18,.54),(.4,.6),(.7,.34),(.92,.1),(1,.07)],phase,sway,puff)
    def cf(t,q):
        if q<-.52 and t<.74: return 1
        if t>.33 and t<.9 and q>-.3 and (abs((t*7.2-.1*q)%1-.5)<.2) and lv>=2: return 2
        return 2 if q>.82 else 0
    F.body([red,bel,dk],cf); F.mouth(.30,-.10,jaw,inn,go if lv>=4 else dk,teeth=3+(lv>2)+(lv>4),tl=.17+.05*k,tooth=tooth,down=.55)
    F.eye(.25,.34,.235-.05*k,'#ffc02a',.0 if lv==1 else .30,dk,dead=dead,glow=.6*k); F.tail(.85+.3*k,.72+.32*k,(f1,f2),fork=.45+.12*k,ragged=.1+.12*k); F.dorsal(.3,.86,.34+.34*k,.28+.2*k,(f1,f2),ragged=.12+.35*k,peak=.32); F.pec(.44,-.22,.5+.25*k,.5,(f1,f2)); F.dorsal(.56,.86,.24+.2*k,.25,(f1,f2),bot=True,ragged=.2)
    if lv>=3:
        for i in range(lv): F.spike(.16+i*.055,.16+.08*k,.075,go,lean=.9)
        for i in range(3): c=F.side(.38,.26-i*.24,1.0); c2=F.side(.42,.2-i*.24,1.0); tube([c,c2],.045,emi('gill','#ffb02a',2.2),res=1)
    if lv>=4:
        for a in (math.pi/2+.62,math.pi/2-.62): F.spike(.24,.42+.2*(lv==5),.12,go,a=a,lean=1.3)
        for t in (.52,.62,.72): F.spot(t,.08,.06,emi('gill','#ffb02a',2.2))
    if lv>=5:
        for i in range(5): F.spike(.36+i*.1,.30-.03*i,.085,go,lean=1.1)
        for a in (math.pi+.65,math.pi*2-.65): F.spike(.36,.45,.1,go,a=a,lean=1.5)
def p2(lv,phase=0,jaw=.16,puff=0,dead=False,sway=.22):
    """蒼燈：流線的深海燈籠魚，額頭燈餌、側身發光、薄紗雙尾"""
    k=(lv-1)/4; bl=mat('blu','#2f7dff',rough=.3,coat=.7,bump=.15,scale=8); dk=mat('dblu','#1a2f9a',rough=.45,bump=.2,scale=8); bel=mat('bel2','#d8f6ff',rough=.45); si=mat('sil','#c8dcff',metal=.6,rough=.3)
    f1=mat('fin2','#2450d0',rough=.5,sss=.2); f2=mat('fint2','#5ff0ff',rough=.4,emit='#3fdfff',es=.6); inn=mat('inn2','#141048',rough=.7,emit='#3a2ab0',es=.3); tooth=mat('tooth','#fff6e0',rough=.3,emit='#fff0d0',es=.3); gl=emi('org','#7ffcff',2.6)
    F=Fish(1.24+.2*k,[(0,.24),(.14,.52),(.36,.66),(.7,.38),(.92,.14),(1,.12)],[(0,.32+.06*k),(.14,.58),(.34,.62),(.68,.34),(.92,.13),(1,.11)],[(0,.24),(.18,.5),(.4,.52),(.7,.3),(.92,.09),(1,.06)],phase,sway*1.1,puff)
    F.body([bl,bel,dk],lambda t,q:1 if q<-.45 and t<.8 else 2 if q>.62 or t>.88 else 0); F.mouth(.27,-.14,jaw,inn,si if lv>=4 else dk,teeth=4+(lv>3),tl=.13+.05*k,tooth=tooth,down=.66)
    F.eye(.26,.24,.22-.045*k,'#5ff0ff',.0 if lv==1 else .22,dk,dead=dead,glow=.6*k)
    F.tail(1.0+.45*k,.62+.38*k,(f1,f2),fork=.7,ragged=.05); F.dorsal(.36,.9,.30+.3*k,.55+.3*k,(f1,f2),ragged=.05,peak=.22); F.pec(.44,-.16,.62+.6*k,.55+.1*k,(f1,f2),droop=.35)
    if lv>=3: F.dorsal(.55,.9,.3+.2*k,.6,(f1,f2),bot=True,ragged=.05)
    a=F.pt(.2,math.pi/2,.95); sw=.08*math.sin(phase); L=.55+.25*k; tip=a+V((L*1.0,sw,.42+.1*k)); tube([a,a+V((.02,0,.36+.12*k)),a+V((L*.55,sw*.5,.66+.2*k)),tip],.05,dk,res=2); ball(tip,.19+.04*k,emi('lampo','#4fe8ff',1.0),seg=16); ball(tip+V((0,-.12,.02)),.11+.03*k,emi('lamp','#f0fff8',3),seg=12); glow_at(tip+V((0,-.3,0)),'#7ffcff',9+14*k)
    for i in range(2+lv): F.spot(.42+i*.42/(1+lv),.04+.05*math.sin(i*1.2),.065,gl)
    if lv>=4:
        for y in (1,-1): p=F.pt(.1,-math.pi/2+y*.8,.9); tube([p,p+V((.1,y*.1,-.3)),p+V((-.2,y*.2,-.62)),p+V((-.5,y*.2+.1*math.sin(phase),-.72))],lambda u:.045*(1.1-u),si,res=1)
        for i in range(3): F.spike(.38+i*.09,.24,.07,si,lean=1.4)
    if lv>=5:
        for a_ in (math.pi/2+.7,math.pi/2-.7): F.spike(.3,.66,.11,si,a=a_,lean=2.2)
        for i in range(4): F.spot(.4+i*.12,-.24,.05,gl)
# ---- 其他魚 ----
NR=dict(fry=.22,clown=.36,puffer=.52,grouper=.76,cuda=.96,gold=.3,shark=1.5)
def fry(phase,jaw,**_):
    b=mat('fr','#7fe0c8',metal=.3,rough=.25,emit='#4fc0b0',es=.3); b2=mat('fr2','#eafff4',metal=.2,rough=.3,emit='#c0ffe8',es=.3); d=mat('fr3','#2f8a9a',rough=.4); f=mat('frf','#a8ffe0',emit='#6fe0c0',es=.5)
    F=Fish(1.5,[(0,.14),(.2,.5),(.45,.6),(.85,.2),(1,.16)],[(0,.14),(.2,.5),(.45,.6),(.85,.2),(1,.16)],[(0,.1),(.3,.32),(.8,.12),(1,.06)],phase,.4); F.body([b,b2,d],lambda t,q:1 if q<-.1 else 2 if q>.7 else 0); F.eye(.2,.1,.27,'#203060'); F.tail(1.1,.85,(d,f),fork=.6); F.dorsal(.36,.6,.4,.3,(d,f))
def clown(phase,jaw,**_):
    o=mat('cl','#ffa02a',rough=.35,coat=.5,emit='#ff8a1a',es=.12); w=mat('clw','#fff6e8',rough=.4); d=mat('cld','#4a2a3a',rough=.5); f=mat('clf','#ffd45a',emit='#ffb02a',es=.3)
    F=Fish(1.2,[(0,.22),(.18,.6),(.42,.78),(.8,.34),(1,.2)],[(0,.24),(.18,.6),(.42,.74),(.8,.32),(1,.18)],[(0,.2),(.3,.5),(.8,.2),(1,.08)],phase,.3)
    F.body([o,w,d],lambda t,q:1 if .31<t<.41 or .6<t<.68 else 2 if .28<t<=.31 or .41<=t<.44 or .57<t<=.6 or .68<=t<.71 else 0); F.eye(.17,.2,.2,'#6a3a1a'); F.tail(.7,.6,(o,f),fork=.1); F.dorsal(.26,.86,.36,.2,(o,f),peak=.4); F.pec(.42,-.15,.5,.5,(o,f)); F.dorsal(.55,.85,.3,.2,(o,f),bot=True)
def puffer(phase,jaw,**_):
    b=mat('pu','#8a4ae0',rough=.4,bump=.3,scale=8,coat=.3); y=mat('puy','#ffe9a0',rough=.5); d=mat('pud','#4a2090',rough=.5); f=mat('puf','#ff9ae0',emit='#ff6ad0',es=.3); s=mat('pus','#ffd8f4',rough=.4)
    F=Fish(1.08,[(0,.3),(.16,.8),(.42,.98),(.72,.66),(.92,.2),(1,.16)],[(0,.3),(.16,.8),(.42,1.0),(.72,.66),(.92,.2),(1,.16)],[(0,.28),(.2,.75),(.45,.88),(.75,.5),(.94,.14),(1,.08)],phase,.18)
    F.body([b,y,d],lambda t,q:1 if q<-.3 and t<.84 else 2 if (math.sin(t*23)*math.cos(q*7)>.55 and q>-.1) else 0); F.eye(.24,.36,.24,'#ff7ad0'); F.tail(.5,.45,(b,f),fork=.1); F.pec(.5,-.05,.45,.45,(b,f)); F.dorsal(.7,.88,.3,.25,(b,f))
    c=F.pt(.0,0,0); lathe([(.10,0),(.17,.04),(.17,.12),(.08,.14)],f,Matrix.Translation(c+V((-.05,0,-.05)))@Matrix.Rotation(math.pi/2,4,'Y'),n=14)
    for i,t in enumerate((.18,.3,.42,.54,.66)):
        for a in (1.57,2.3,3.1,3.9,4.7,.8,5.5): F.spike(t+.03*(a>3),.27,.07,s,a=a,lean=.25+(t-.3))
def grouper(phase,jaw,**_):
    b=mat('gr','#4f9a4a',rough=.55,bump=.5,scale=6,col2='#7ac050'); d=mat('grd','#1f5040',rough=.6,bump=.5,scale=6); y=mat('gry','#e8e0a0',rough=.6); f=mat('grf','#c8e05a',emit='#a0d030',es=.15); inn=mat('gri','#4a1030',emit='#802040',es=.3); tooth=mat('tooth','#fff6e0',rough=.3,emit='#fff0d0',es=.3)
    F=Fish(1.22,[(0,.26),(.16,.62),(.4,.84),(.76,.42),(.94,.24),(1,.22)],[(0,.5),(.12,.74),(.34,.82),(.7,.44),(.94,.22),(1,.2)],[(0,.36),(.2,.62),(.42,.66),(.76,.34),(.94,.13),(1,.08)],phase,.2)
    F.body([b,y,d],lambda t,q:1 if q<-.6 and t<.7 else 2 if (math.sin(t*17+q*3)>.62 and q>-.35) or q>.86 else 0); F.mouth(.32,-.02,max(jaw,.2),inn,d,teeth=4,tl=.17,tooth=tooth,down=.62); F.eye(.24,.42,.17,'#ffd020',.38,d,glow=.5); F.tail(.7,.66,(d,f),fork=.05,ragged=.15); F.dorsal(.3,.88,.42,.3,(d,f),ragged=.5,peak=.25); F.pec(.44,-.25,.62,.6,(d,f)); F.dorsal(.62,.86,.3,.3,(d,f),bot=True)
def cuda(phase,jaw,**_):
    b=mat('cu','#7d86b8',metal=.45,rough=.3,bump=.2,scale=9); d=mat('cud','#38305f',rough=.45); y=mat('cuy','#e4e8ff',metal=.2,rough=.35); f=mat('cuf','#ff5a8a',emit='#ff3a6a',es=.35); inn=mat('gri','#4a1030',emit='#802040',es=.3); tooth=mat('tooth','#fff6e0',rough=.3,emit='#fff0d0',es=.3)
    F=Fish(1.72,[(0,.10),(.12,.26),(.3,.46),(.5,.52),(.8,.28),(.95,.14),(1,.13)],[(0,.20),(.12,.36),(.3,.46),(.5,.48),(.8,.26),(.95,.13),(1,.12)],[(0,.12),(.15,.28),(.4,.42),(.8,.2),(.95,.08),(1,.06)],phase,.26)
    F.body([b,y,d],lambda t,q:1 if q<-.5 and t<.85 else 2 if q>.66 or (q>.05 and abs((t*9)%1-.5)<.17 and t>.32) else 0); F.mouth(.25,-.03,max(jaw,.14),inn,d,teeth=6,tl=.15,tooth=tooth,down=.6); F.eye(.21,.15,.135,'#ff3a5a',.35,d,glow=1); F.tail(.8,.72,(d,f),fork=.6); F.dorsal(.34,.5,.4,.3,(d,f)); F.dorsal(.68,.84,.42,.35,(d,f)); F.dorsal(.68,.84,.36,.35,(d,f),bot=True); F.pec(.36,-.18,.45,.36,(d,f))
def gold(phase,jaw,**_):
    b=mat('go','#ffc030',metal=.75,rough=.22,emit='#ffa010',es=.35); w=mat('gow','#fff6c0',metal=.3,rough=.25,emit='#ffe890',es=.5); f=emi('gof','#ffe890',1.25); d=mat('god','#ff9a1a',emit='#ff8a10',es=.5)
    F=Fish(1.2,[(0,.2),(.2,.6),(.42,.76),(.8,.3),(1,.16)],[(0,.24),(.2,.6),(.42,.74),(.8,.28),(1,.14)],[(0,.2),(.3,.5),(.8,.18),(1,.08)],phase,.34); F.body([b,w,d],lambda t,q:1 if q<-.35 else 2 if (t*8+q)%1<.22 and t>.35 else 0); F.eye(.2,.16,.2,'#a03a10'); F.tail(1.25,.95,(d,f),fork=.55); F.dorsal(.28,.8,.62,.45,(d,f)); F.pec(.42,-.15,.7,.5,(d,f)); F.dorsal(.55,.85,.5,.5,(d,f),bot=True)
def shark(phase,jaw,**_):
    b=mat('sh','#3c4468',rough=.5,bump=.35,scale=2.4,col2='#505a86'); d=mat('shd','#1c1a3a',rough=.6,bump=.3,scale=2); y=mat('shy','#b8bcd8',rough=.55,bump=.2,scale=3); f=mat('shf','#2a2850',rough=.6); inn=mat('gri','#4a1030',emit='#b01838',es=.5); tooth=mat('tooth','#fff6e0',rough=.3,emit='#fff0d0',es=.3); sc=emi('scar','#ff4a6a',1.6)
    F=Fish(2.35,[(0,.12),(.1,.42),(.3,.78),(.45,.8),(.76,.36),(.95,.16),(1,.15)],[(0,.10),(.1,.4),(.3,.66),(.45,.66),(.76,.3),(.95,.13),(1,.12)],[(0,.12),(.12,.42),(.36,.66),(.76,.28),(.95,.09),(1,.07)],phase,.34)
    F.body([b,y,d],lambda t,q:1 if q<-.28 and t<.86 else 2 if q>.8 else 0,n=70,m=44); F.mouth(.27,-.22,jaw,inn,d,teeth=8,tl=.2,tooth=tooth,down=.72); F.eye(.17,.16,.10,'#ff2a3a',.4,d,glow=2.4,wh='#ff8a8a'); F.tail(1.35,1.15,(d,f),fork=.6,low=.75,ragged=.05); F.dorsal(.36,.56,.85,.75,(d,f),peak=.45,ragged=.12); F.pec(.42,-.3,1.25,.6,(d,f),droop=.6); F.dorsal(.78,.88,.22,.3,(d,f)); F.dorsal(.74,.85,.26,.3,(d,f),bot=True)
    for i in range(4): p=F.side(.33+i*.022,.24,1.0); q=F.side(.34+i*.022,-.2,1.0); tube([p,q],.03,d,res=1)
    for i in range(3): p=F.side(.52+i*.04,.36,1.0); q=F.side(.56+i*.04,-.02,1.0); tube([p,q],.032,sc,res=1)
YAW=-math.radians(20)
def jobs(who):
    L=[]
    if who in('p1','p2'):
        fn=p1 if who=='p1' else p2
        for lv in range(1,6):
            r=RAD[lv]; W=int(r*40*5.0)//2*2+16; H=int(r*40*4.0)//2*2+16; J=lambda n,k,yaw=YAW,sx=1,**a:L.append((f'{lv}{n}',k,W,H,lambda fn=fn,lv=lv,r=r,yaw=yaw,sx=sx,a=a:(fn(lv,**a),finish(r,yaw,sx))))
            for i in range(8): J('s',i,phase=i/8*TAU)
            for i in range(4): J('o',i,phase=i/4*TAU,jaw=1.0)
            J('b',0,phase=.6,jaw=1.75,sx=1.08); J('b',1,phase=1.6,jaw=1.3,sx=1.14); J('b',2,phase=2.8,jaw=.06,sx=.96)
            for i in range(2): J('u',i,phase=i*2.4,jaw=.7,puff=.16+.06*i,sway=.1)
            for i in range(2): J('g',i,phase=1+i*2,jaw=.03,puff=.24-.1*i,sway=.12)
            for i,y in enumerate((42,66,90)): J('t',i,yaw=-math.radians(y),phase=1.2+i,sway=.4)
            J('h',0,phase=1.2,jaw=.6,dead=True,sx=.92); J('h',1,phase=3.8,jaw=.45,dead=True)
    else:
        for n,fn in dict(fry=fry,clown=clown,puffer=puffer,grouper=grouper,cuda=cuda,gold=gold,shark=shark).items():
            r=NR[n]; W=int(r*40*(6.6 if n in('cuda','shark') else 5.2))//2*2+16; H=int(r*40*4)//2*2+16; J=lambda s,k,yaw=YAW,jaw=.12,**a:L.append((n+'-'+s,k,W,H,lambda fn=fn,r=r,yaw=yaw,jaw=jaw,a=a:(fn(jaw=jaw,**a),finish(r,yaw))))
            for i in range(6 if n!='shark' else 8): J('s',i,phase=i/(6 if n!='shark' else 8)*TAU)
            if n!='shark':
                for i,y in enumerate((52,88)): J('t',i,yaw=-math.radians(y),phase=1.2+i)
            if n in('grouper','cuda'):
                for i in range(3): J('o',i,phase=i/3*TAU,jaw=.95)
            if n=='shark':
                for i in range(4): J('o',i,phase=i/4*TAU,jaw=[.55,.85,.95,.6][i])
    return L
if __name__=='__main__':
    who,out=sys.argv[1:3]; part,of=[int(x) for x in (sys.argv[3] if len(sys.argv)>3 else '0/1').split('/')]; flt=sys.argv[4].split(',') if len(sys.argv)>4 else None; os.makedirs(out,exist_ok=True)
    L=[j for j in jobs(who) if not flt or j[0] in flt]
    for i,(n,k,W,H,go) in enumerate(L):
        if i%of!=part: continue
        MATS.clear(); rs.setup(int(os.environ.get('TH','1'))); go(); sc=bpy.context.scene; sc.render.resolution_x=W; sc.render.resolution_y=H; c=sc.camera; c.data.ortho_scale=max(W,H)/PPM; e=math.radians(9); c.location=(0,-20*math.cos(e),CZ+20*math.sin(e)); c.rotation_euler=(math.pi/2-e,0,0)
        sc.render.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
