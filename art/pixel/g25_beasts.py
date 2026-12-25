"""python g25_beasts.py <out dir> [part/of] [過濾，如 lion4,deer1]：合成召喚大戰（game25）的五種怪獸，各四階。
頭朝 +X、腳底在 z=0；檔名為 <種類><階>-<動作>_<格>.exr。icon 是棋盤上的圖，會縮放到同一個大小。"""
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import render_sprites as rs
PPM=40; TAU=math.tau; sin,cos=math.sin,math.cos
TALL=[.80,1.12,1.58,2.25]   # 各階身高（公尺）
def eye(c,r,iris,angry=0,shut=False,lid=None):
    """c 是右眼（靠鏡頭那側，y 為負）；左眼對稱"""
    c=V(c)
    for y in (1,-1):
        p=V((c.x,c.y*y,c.z)); f=V((.72,-.70*y,.05)).normalized()
        if shut:
            q=p+f*r*.6; d=V((.5,.5*y,0)).normalized()*r; tube([q-d+V((0,0,r*.5)),q+V((0,0,-r*.1)),q+d+V((0,0,r*.5))],r*.22,mat('pup','#120a20',rough=.3),res=1); continue
        ball(p,(r,r,r*1.18),mat('eyew','#fff8e8',rough=.25,emit='#fff8e8',es=.35),seg=18); ball(p+f*r*.42,(r*.78,r*.78,r*.95),emi('ir'+iris,iris,1.0),seg=14); ball(p+f*r*.82,(r*.46,r*.46,r*.62),mat('pup','#120a20',rough=.2),seg=12); ball(p+f*r*1.16+V((0,0,.36*r)),r*.27,emi('gl','#ffffff',1.8),seg=8)
        if angry and lid: ball(p+V((0,0,r*.12)),r*1.2,lid,rot=(0,angry,0),seg=18,cut=lambda q:q.z<.42)
def cone(p,d,l,r,m,n=9): p=V(p); d=V(d).normalized(); return limb(p,p+d*l,[(0,r),(.45,r*.72),(1,.006)],m,n=n)
def flame(p,d,l,r,k=0):
    """三層火焰：外橘、中黃、內白"""
    p=V(p); d=V(d).normalized(); w=V((.0,.0,.12*l*sin(k)))
    for q,c,e,s in ((0,'#ff5a1a',1.0,1),(1,'#ffb02a',1.5,.68),(2,'#fff0b0',2.0,.36)): o=V((0,-.02*q,0)); tube([p+o,p+d*l*.35*s+o+w*.3,p+d*l*.7*s+o+w,p+d*l*s+o+w*1.6],lambda u,s=s:r*s*(1.0-u)**.7*(.8+.8*u)+.004,emi(f'fl{q}',c,e),res=2)
def crystal(p,d,l,r,m): p=V(p); d=V(d).normalized(); M,_=frame(p,p+d); return lathe([(r*.7,0),(r,l*.55),(.004,l)],m,M,n=6,smooth=False)
def ring(c,R,r,m,rx=math.pi/2,rz=0): bpy.ops.mesh.primitive_torus_add(location=c,rotation=(rx,0,rz),major_radius=R,minor_radius=r,major_segments=48,minor_segments=6); bpy.context.object.data.materials.append(m)
def legs(P,h,r,m,paw,ph,walk,claw=None,k=1.15):
    """P：四隻腳的 (x,y)；對角的腳同步"""
    for i,(x,y) in enumerate(P):
        a=ph+(0 if i in (0,3) else math.pi); s=sin(a)*walk; up=max(0,cos(a))*walk*.5; f=V((x+s*.55,y,up*.6+r*.55)); limb((x,y,h),f,[(0,r*1.25),(.5,r),(1,r*.95)],m,n=14); ball(f+V((r*.35,0,-r*.05)),(r*1.35*k,r*1.15*k,r*.75),paw,seg=16)
        if claw:
            for q in (-.5,0,.5): cone(f+V((r*1.35,q*r,-r*.1)),(1,0,-.35),r*.8,r*.26,claw,n=6)
# ---- 五種怪獸。p：ph 走路相位、walk 步幅、lunge 前傾、open 張嘴、head 抬頭、glow 蓄力、shut 閉眼 ----
def lion(s,ph=0,walk=0,open=0,head=0,glow=0,shut=False,wing=0):
    b=mat('b','#ff9a3a',rough=.55,sss=.1); d=mat('d','#b8401c',rough=.6); c=mat('c','#ffe2b0',rough=.6); go=mat('go','#ffcf4a',metal=.7,rough=.28); k=(s-1)/3; hz=.62+.16*k; bl=.38+.16*k
    legs([(.30+.12*k,-.2),(.30+.12*k,.2),(-.30-.12*k,-.2),(-.30-.12*k,.2)],hz*.75,.105+.02*k,b,c if s<3 else d,ph,.32*walk,go if s>2 else (c if s==2 else None))
    ball((0,0,hz*.86),(bl+.1,.28+.03*k,.27+.03*k),b); ball((.1,0,hz*.74),(bl,.24,.2),c)
    H=V((.42+.16*k,0,hz+.26+.06*k+head)); r=.36-.05*k
    # 鬃毛
    n=[0,9,13,16][s-1]
    for j in range(n):
        a=j/n*TAU+.2; l=[0,.26,.42,.56][s-1]*(1+.12*sin(j*2.4+ph*2))*(1+.35*glow); o=H+V((-.12,cos(a)*r*.75,sin(a)*r*.8)); D=(-.75,cos(a)*.75,sin(a)*.95+.18)
        if s==2: cone(o,D,l,.13,d)
        else: flame(o,D,l,.15,ph+j)
    if s>2: ball(H+V((-.1,0,0)),(r*.8,r*1.12,r*1.12),d)
    ball(H,(r,r*.98,r*.92),b); ball(H+V((r*.72,0,-r*.28)),(r*.42,r*.48,r*.34),c); ball(H+V((r*1.1,0,-r*.12)),(.05,.07,.045),mat('nose','#3a1420',rough=.3),seg=12)
    if open: ball(H+V((r*.86,0,-r*.56)),(r*.26,r*.34,r*.32*open),mat('mo','#6a1028',rough=.6,emit='#c02a2a',es=.4)); [cone(H+V((r*1.05,y,-r*.38)),(0,0,-1),.09,.03,mat('to','#fffaf0'),n=6) for y in (-.09,.09)]
    for y in (-1,1): ball(H+V((-.04,y*r*.72,r*.78)),(.09,.11,.13),b,seg=14); ball(H+V((.02,y*r*.74,r*.78)),(.05,.07,.085),c,seg=10)
    eye(H+V((r*.66,-r*.55,r*.14)),.092-.012*k,'#ffb01a' if s>2 else '#7a2a10',.5 if s>2 else 0,shut,d)
    if s==1: flame(H+V((-.02,0,r*.8)),(-.2,0,1),.26,.09,ph)
    T=V((-.36-.12*k,0,hz)); q=V((-.42-.2*k,0,.30+.14*k+.08*sin(ph))); tube([T,T+V((-.2,0,.0)),T+q*.8,T+q],.05,b,res=2); flame(T+q*.95,(-.3,0,1),.26+.24*k,.1+.05*k,ph*1.3)
    if s>2: 
        for x,y in ((.42,-.3),(-.42,-.3)): flame((x,y,hz*.55),(-.8,0,.5),.3+.1*k,.07,ph+x)
    if s==4:
        for y in (-1,1): ball((.3,y*.3,hz+.05),(.2,.1,.18),go)
        ring(H+V((-.62,.75,.12)),.80,.04,emi('halo','#ffd24a',2.2),rx=math.pi/2,rz=.5)
        for j in range(12): a=j/12*TAU+.05; D=V((.878*cos(a),.479*cos(a),sin(a))); cone(H+V((-.62,.75,.12))+D*.82,D,.28 if j%2 else .16,.07,emi('halo','#ffd24a',2.2),n=5)
        cone(H+V((0,0,r*.85)),(-.1,0,1),.3,.07,go); [cone(H+V((0,y*.14,r*.8)),(-.1,y*.4,1),.2,.055,go) for y in (-1,1)]
    return 1.30+.45*k
def turtle(s,ph=0,walk=0,open=0,head=0,glow=0,shut=False,wing=0):
    b=mat('b','#8fcf5a',rough=.55,sss=.1); c=mat('c','#e8f0a8',rough=.6); sh=mat('sh','#8a6a4a',rough=.8,bump=.8,scale=5,col2='#a88a60'); rk=mat('rk','#6a6478',rough=.85,bump=.9,scale=4,col2='#8c869a',moss='#5aa04a'); cy=mat('cy','#5affc0',rough=.1,emit='#2affa0',es=1.2+glow,coat=1); go=mat('go','#e0c070',metal=.6,rough=.35); k=(s-1)/3; R=.46+.14*k; hz=.42
    legs([(.34+.1*k,-.3-.05*k),(.34+.1*k,.3+.05*k),(-.32-.1*k,-.3-.05*k),(-.32-.1*k,.3+.05*k)],.34,.13+.03*k,b,b,ph,.24*walk,go if s>2 else None,1)
    ball((0,0,hz),(R*1.02,R*.92,.20),c); lathe([(R*1.12,0),(R*1.16,.05),(R*1.1,.12),(R*.98,.24),(R*.72,.40+.04*k),(R*.36,.50+.05*k),(.02,.53+.05*k)],sh,Matrix.Translation((0,0,hz-.02)),n=30,sy=.92)
    ring((0,0,hz+.04),R*1.13,.055,go if s>3 else mat('rim','#5e4430',rough=.7),rx=0)
    top=hz+.5
    if s==1:
        for a in (0,1.26,2.5,3.77,5.0): ball((cos(a)*.27,sin(a)*.25,hz+.38),(.11,.11,.06),mat('pl','#b89a70',rough=.7),seg=12)
        cone((-.02,0,top-.04),(0,0,1),.12,.03,mat('gn','#4aa040')); ball((.07,0,top+.12),(.09,.05,.04),mat('gn','#4aa040'),seg=10); ball((-.1,0,top+.14),(.09,.05,.04),mat('gn','#4aa040'),seg=10)
    if s==2: [crystal((cos(a)*q,sin(a)*q*.8,hz+z),(cos(a)*.7,sin(a)*.7,1),.32,.12,rk) for a,q,z in ((0.1,.26,.32),(1.4,.28,.3),(2.7,.28,.3),(3.9,.3,.28),(5.1,.3,.28),(0,0,.42))]
    if s>=3:
        S=[(-.05,0,.55),(-.34,-.12,.36),(.26,-.14,.34),(-.1,.3,.36)] if s==3 else [(-.05,.05,.98),(-.42,-.08,.62),(.32,-.1,.60),(-.18,-.3,.44),(.12,.3,.6)]
        for i,(x,y,h) in enumerate(S): rock((x,y,hz+.30+h*.35),(.24+.05*k,.24,h*.62),rk,disp=.35,sub=4,seed=i+3)
        for i,(x,y,z,l) in enumerate([(-.2,-.36,.40,.3),(.22,-.36,.34,.26),(.0,-.4,.30,.22)]+([(-.5,-.2,.5,.4),(.46,-.24,.42,.36),(-.05,-.2,.9,.34)] if s==4 else [])): crystal((x,y,hz+z),(x*.6,-.7,1),l*(1+.2*glow),.07,cy)
        if s==4:
            sn=mat('sn','#f4faff',rough=.6); rock((-.05,.03,hz+1.12),(.13,.13,.22),sn,disp=.2,sub=3,seed=3); rock((-.42,-.09,hz+.86),(.1,.1,.12),sn,disp=.2,sub=3,seed=4)
            for x,y in ((.36,-.3),(-.3,-.38)): limb((x,y,hz+.5),(x,y,hz+.68),[(0,.03),(1,.025)],sh); ball((x,y,hz+.74),(.13,.11,.10),mat('gn','#4aa040',rough=.8),seg=10)
    H=V((R+.24+.08*k,0,hz+.16+.12*k+head)); r=.24+.0*k; limb((R*.6,0,hz),H,[(0,.16),(1,.15)],b); ball(H,(r*1.12,r,r*.95),b); ball(H+V((r*.55,0,-r*.3)),(r*.62,r*.72,r*.42),c)
    if open: ball(H+V((r*.9,0,-r*.5)),(r*.4,r*.45,r*.3*open),mat('mo','#6a1028',rough=.6))
    eye(H+V((r*.5,-r*.66,r*.3)),.082,'#2a7a5a',.45 if s>2 else 0,shut,b)
    if s>2: [cone(H+V((-.05,y*.13,r*.7)),(-.8,y*.35,.7),.2+.24*k,.055,go) for y in (-1,1)]
    if s==4: [tube([H+V((r*.9,y*.1,-.03)),H+V((r*1.5,y*.2,-.12)),H+V((r*1.4,y*.26,-.36)),H+V((r*1.7,y*.3,-.44+.04*sin(ph)))],lambda u:.028*(1.2-u),go,res=1) for y in (-1,1)]
    cone((-R*1.0,0,hz-.02),(-1,0,.1+.1*sin(ph)),.24+.2*k,.09,b)
    return [1.0,1.08,1.42,1.85][s-1]
def wingm(root,span,m1,m2,a,n,feather):
    """羽翼：root 肩膀、a 拍動角度（上為正）；n 根羽毛"""
    for y in (-1,1):
        for j in range(n):
            u=j/(n-1); g=a+.5-u*1.15; l=span*(1-.42*u); D=V((-.35-.4*u,y*(-1)*-.55*cos(g),sin(g))); p=V(root)+V((-.05*j,y*.12,0)); q=p+D.normalized()*l
            limb(p,q,[(0,feather*.7),(.55,feather),(.9,feather*.55),(1,.01)],m1 if j%2 else m2,n=8)
def bird(s,ph=0,walk=0,open=0,head=0,glow=0,shut=False,wing=.2):
    b=mat('b','#ffd23a',rough=.5,sss=.1); c=mat('c','#fff6d0',rough=.6); d=mat('d','#4a3a8a',rough=.5); bk=mat('bk','#ff8a2a',rough=.4); z=emi('z','#fff27a',1.8+glow); zb=emi('zb','#7ad8ff',1.8+glow); k=(s-1)/3; lift=[0,.42,.62,.85][s-1]; B=V((0,0,.36+lift+.03*sin(ph)))
    r=[.34,.30,.34,.40][s-1]; tilt=.0 if s==1 else .25
    if s==1: [tube([(0,y*.12,.18),(.02+.12*sin(ph+(y>0)*math.pi)*walk,y*.12,.03),(.12+.12*sin(ph+(y>0)*math.pi)*walk,y*.12,.02)],.028,bk,res=1) for y in (-1,1)]
    else: [tube([B+V((-.05,y*.12,-r*.7)),B+V((-.12,y*.13,-r*1.2)),B+V((-.02,y*.13,-r*1.35))],.032,bk,res=1) for y in (-1,1)]
    ball(B,(r*(1.05+.35*k),r*.92,r*.95),b,rot=(0,-tilt,0)); ball(B+V((r*.3,0,-r*.2)),(r*.85,r*.75,r*.72),c)
    H=B+V((r*(.35+.75*k+(.3 if s>1 else 0)),0,r*(.55+.45*k+(.2 if s>1 else 0))+head)); q=[.30,.27,.27,.29][s-1]; ball(H,q,b if s<3 else d); 
    if s>2: ball(H+V((q*.25,0,-q*.2)),q*.85,b)
    limb(H+V((q*.8,0,-.02)),H+V((q*1.65+.05*k,0,-.08-.04*k)),[(0,.1),(.6,.065),(1,.008)],bk,n=12)
    if open: limb(H+V((q*.75,0,-.1)),H+V((q*1.4,0,-.12-.18*open)),[(0,.07),(1,.01)],bk,n=10)
    eye(H+V((q*.55,-q*.68,q*.16)),.088-.01*k,'#3a5ad8' if s<4 else '#7ad8ff',.5 if s>2 else 0,shut,d)
    # 冠羽是閃電形
    for j in range([1,2,3,5][s-1]):
        a=1.9+j*.28; l=[.2,.3,.4,.55][s-1]*(1-.08*j); p=H+V((-.05*j,0,q*.8)); D=V((cos(a),0,sin(a))); n_=V((-D.z,0,D.x)); tube([p,p+D*l*.45+n_*.06,p+D*l*.4-n_*.05,p+D*l],lambda u:.05*(1.05-u),z,res=1)
    m1,m2=(b,c) if s<3 else (b,d)
    if s==1: [ball(B+V((-.06,y*r*.9,.02+.1*wing)),(.18,.06,.12),b,rot=(.5*wing*y*-1,0,0)) for y in (-1,1)]
    else: wingm(B+V((0,0,r*.45)),[0,.62,.95,1.45][s-1],m1,m2,wing,[0,5,7,9][s-1],[0,.085,.105,.13][s-1])
    for j in range([2,3,5,7][s-1]):
        y=(j-([2,3,5,7][s-1]-1)/2)*.1; l=[.2,.45,.62,1.05][s-1]*(1-abs(y)*.8); p=B+V((-r*(1+.25*k),y*.6,.0)); limb(p,p+V((-l,y*1.4,-.12-.14*k+.05*sin(ph+j))),[(0,.05),(.7,.075+.02*k),(1,.01)],m2 if j%2 else m1,n=8)
        if s==4 and j%2==0: ball(p+V((-l*.95,y*1.4,-.25)),.055,zb,seg=8)
    if s==4:
        ring(B+V((-.25,.2,.42)),.88,.03,zb,rx=math.pi/2)
        for j in range(8): a=j/8*TAU+.2; p=B+V((-.25,.2,.42))+V((cos(a)*.88,0,sin(a)*.88)); ball(p,.07,z if j%2 else zb,seg=10)
        ball(B+V((r*.95,-.2,-.02)),.1,zb,seg=12)
    return [1.0,1.25,1.7,2.3][s-1]
def antler(H,y,s,m,l,ph):
    p=H+V((-.04,y*.12,.2)); D=V((-.25,y*.5,1)).normalized(); a=p+D*l*.5; b=p+V((-.35,y*.75,.9))*l; tube([p,a,p+V((-.32,y*.62,.7))*l*.9,b],lambda u:.045*(1.15-u)+.006,m,res=1)
    for i in range(s-1+(s==4)): t=(i+1)/(s+.6); q=p+(b-p)*t+V((.04,0,.04)); crystal(q,(.75-.35*i*.4,y*.25,1),l*(.42-.05*i),.045+.008*s,m)
def deer(s,ph=0,walk=0,open=0,head=0,glow=0,shut=False,wing=0):
    b=mat('b','#e8f6ff',rough=.6,sss=.15); c=mat('c','#ffffff',rough=.7,bump=.3,scale=9); d=mat('d','#6ab0e0',rough=.55); ic=mat('ic','#8ff0ff',rough=.08,emit='#4fdcff',es=.9+glow,coat=1); au=mat('au','#c8a0ff',rough=.1,emit='#a070ff',es=.9+glow,coat=1); k=(s-1)/3; hz=[.34,.50,.64,.78][s-1]
    legs([(.24+.06*k,-.15),(.24+.06*k,.15),(-.24-.08*k,-.15),(-.24-.08*k,.15)],hz*.95,.07-.012*k,b,d,ph,(.18+.2*k)*walk,None,1.15)
    B=V((0,0,hz+.08)); ball(B,(.38+.14*k,.25,.24+.02*k),b); 
    for j in range([12,10,12,16][s-1]):   # 胸前與背上的蓬毛
        a=j*2.4; q=j/16; ball(B+V((.30+.10*k-q*.24,cos(a)*.15,.02+sin(a)*.15)),.11+.02*k,c,seg=12)
    H=V((.36+.14*k,0,hz+[.34,.44,.52,.64][s-1]+head)); r=.30-.04*k; limb(B+V((.18,0,.05)),H,[(0,.2),(1,.15)],b); ball(H,(r,r*.93,r*.9),b); ball(H+V((r*.75,0,-r*.3)),(r*.45,r*.45,r*.36),c); ball(H+V((r*1.14,0,-r*.18)),.045,mat('nose','#3a5a9a',rough=.3),seg=12)
    if open: ball(H+V((r*.95,0,-r*.62)),(r*.2,r*.26,r*.24*open),mat('mo','#4a3a8a',rough=.6))
    for y in (-1,1): limb(H+V((-.06,y*.18,.12)),H+V((-.16,y*.42,.20)),[(0,.05),(.5,.085),(1,.01)],b,sy=.6,n=12)
    eye(H+V((r*.55,-r*.64,r*.1)),.095-.012*k,'#2a6ad8' if s<4 else '#9a5aff',.0 if s<4 else .3,shut,d)
    if s==1: [crystal(H+V((-.02,y*.1,r*.75)),(0,y*.3,1),.13,.045,ic) for y in (-1,1)]; ball(B+V((-.36,0,.08)),.14,c,seg=14)
    else:
        for y in (-1,1): antler(H,y,s,ic,[0,.42,.62,.98][s-1]*(1+.06*glow),ph)
        ball(B+V((-.42-.1*k,0,.1)),(.16,.12,.15),c,seg=14)
    if s>=3:
        for j,x in enumerate((-.32,-.12,.08)): crystal(B+V((x,-.02,.22)),(-.5,0,1),.24+.12*k,.06,ic if j%2 else au)
        ball(B+V((.42+.04*k,-.12,.06)),.085,au,seg=12)
    if s==4:   # 極光披帛
        for q,(m,h) in enumerate(((emi('a1','#5affd0',1.3),.0),(emi('a2','#7ab8ff',1.3),.10),(emi('a3','#d08aff',1.4),.20))):
            sheet(lambda u,v:V((-.05-u*1.35,.12*sin(u*5+ph+q)-.05,hz+.30+h+v*.12+.16*sin(u*4.4+ph+q*.6)+u*.25)),m,nu=30,nv=4,solid=.015,sub=0)
        for j in range(5): a=ph*.0+j*1.26; crystal(H+V((-.35+cos(a)*.75,sin(a)*.4,.42+.32*sin(a*1.7))),(0,0,1),.18,.05,au if j%2 else ic)
    return [.98,1.45,1.95,2.45][s-1]
def bwing(root,span,m,bone,a,s):
    for y in (-1,1):
        R0=V(root)+V((0,y*.12,0)); el=R0+V((-.12,y*.42*cos(a),.5+.45*sin(a)))*span*.55; T=[el+V((-.55-.12*j,y*(.55-.12*j)*cos(a),.50*sin(a)+.28-.36*j))*span*.72 for j in range(4)]; tube([R0,el],.045*span+.015,bone,res=1)
        for t in T: tube([el,t],lambda u:.035*span*(1.2-u)+.008,bone,res=1)
        P=[R0]+[el]+T; vs=[el]; fs=[]
        L=T+[R0+V((-.35*span,0,-.05))]
        for j in range(len(L)-1): i=len(vs); mid=(L[j]+L[j+1])*.5+(el-(L[j]+L[j+1])*.5)*.28; vs+=[L[j],mid,L[j+1]]; fs+=[(0,i,i+1),(0,i+1,i+2)]
        obj('w',vs+[R0],fs+[(0,len(vs)-1,len(vs))],m,smooth=False,solid=.02)
def dragon(s,ph=0,walk=0,open=0,head=0,glow=0,shut=False,wing=.2):
    b=mat('b','#9a5aec',rough=.45,coat=.3); c=mat('c','#f0d8ff',rough=.6); d=mat('d','#4a2496',rough=.5); w=mat('w','#ff8ad8',rough=.5,emit='#d04ab0',es=.35); h=mat('h','#ffe8c8',rough=.4); cy=mat('cy','#ff7af0',rough=.08,emit='#ff4ae0',es=1.1+glow*1.5,coat=1); k=(s-1)/3; hz=[.34,.46,.60,.74][s-1]; g=.28+.12*k
    for x,y,i in ((.06,-.17-.06*k,0),(.06,.17+.06*k,1)):   # 兩足站立
        a=ph+i*math.pi; st=sin(a)*.2*walk; up=max(0,cos(a))*.1*walk; f=V((x+st,y,.06+up)); limb((x-.02,y,hz*.75),f,[(0,.15+.05*k),(.6,.1+.03*k),(1,.09+.02*k)],b,n=14); ball(f+V((.07,0,-.01)),(.16+.04*k,.11+.03*k,.07),d,seg=14)
        if s>1: [cone(f+V((.2+.03*k,q*.06,-.01)),(1,0,-.2),.08,.028,h,n=6) for q in (-1,0,1)]
    B=V((0,0,hz+.12)); ball(B,(g,g*.92,g*1.15),b,rot=(0,.2,0)); ball(B+V((g*.28,0,-.02)),(g*.8,g*.72,g*.98),c,rot=(0,.2,0))
    H=B+V((.16+.18*k,0,g*1.0+[.20,.24,.30,.42][s-1]+head)); r=[.36,.32,.31,.33][s-1]; limb(B+V((.02,0,g*.6)),H,[(0,.2+.03*k),(1,.17)],b); ball(H,(r*1.02,r*.95,r*.9),b); ball(H+V((r*.75,0,-r*.26)),(r*(.52+.2*k),r*.58,r*.36),b); ball(H+V((r*.75,0,-r*.42)),(r*(.46+.2*k),r*.52,r*.26),c)
    for y in (-1,1): ball(H+V((r*(1.2+.2*k),y*.07,-r*.12)),.022,d,seg=8)
    if open: ball(H+V((r*.95,0,-r*.62)),(r*(.36+.15*k),r*.42,r*.34*open),mat('mo','#6a1048',rough=.6,emit='#ff4ae0',es=.6)); [cone(H+V((r*1.2,y*.1,-r*.36)),(0,0,-1),.08,.028,h,n=6) for y in (-1,1)]
    eye(H+V((r*.55,-r*.66,r*.2)),.098-.012*k,'#ffd02a' if s>2 else '#e04ab0',.5 if s>2 else 0,shut,d)
    for y in (-1,1):
        P=H+V((-.1,y*r*.5,r*.6)); l=[.12,.24,.42,.66][s-1]; tube([P,P+V((-.3,y*.15,.35))*l*1.4,P+V((-.9,y*.25,.6))*l*1.2,P+V((-1.2,y*.2,1.0))*l],lambda u:(.055+.02*k)*(1.05-u)+.005,h,res=1)
        if s==4: tube([P+V((-.05,y*.05,-.12)),P+V((-.35,y*.3,-.05)),P+V((-.6,y*.3,.1))],lambda u:.05*(1.05-u)+.004,h,res=1); limb(B+V((.15,y*.3,.2)),B+V((.42,y*.34,.05+.05*sin(ph))),[(0,.09),(1,.06)],b); [cone(B+V((.44,y*.34+q*.04,.05)),(1,0,-.4),.1,.025,h,n=6) for q in (-1,0,1)]
    if s<4: [limb(B+V((.12,y*g*.8,.08)),B+V((.30,y*g*.9,.02)),[(0,.075),(1,.05)],b) for y in (-1,1)]
    if s==1:   # 頭上還頂著蛋殼
        e=mat('e','#fff4e0',rough=.7); ball(H+V((-.04,0,r*.30)),(r*1.08,r*1.05,r*.95),e,cut=lambda q:q.z<.30+.13*(abs((math.atan2(q.y,q.x)*7/TAU)%1-.5)*2)); [ball(H+V((x,y,r*1.05)),(.06,.06,.03),d,seg=10) for x,y in ((.1,-.16),(-.12,-.2))]
    T=B+V((-g*.7,0,-g*.55)); L=[.32,.55,.85,1.2][s-1]; sw=.1*sin(ph); E=T+V((-L,sw,.12+.22*k)); tube([T,T+V((-L*.4,0,-.12)),T+V((-L*.8,sw*.5,-.06)),E],lambda u:(.15+.05*k)*(1.05-u*.85),b,res=2)
    if s>1: crystal(E+V((.02,0,-.03)),(-.8,0,.7),.18+.18*k,.08+.03*k,cy); bwing(B+V((-.12,0,g*.55)),[0,.62,.95,1.35][s-1],w if s<4 else mat('w4','#5a1fc0',rough=.4,emit='#a02aff',es=.5),d,wing,s)
    if s>2:
        for j in range(4): u=j/3; crystal(B+V((-g*.75-.04*j,0,g*.75-u*g*1.3)),(-1,0,.55),.16+.1*k,.055,cy)
        crystal(B+V((g*.95,-.12,.02)),(.8,-.3,.1),.13+.05*k,.09+.03*k,cy)
    if s==4:
        for j in range(3): cone(H+V((.02-.12*j,0,r*.8)),(-.25,0,1),.26-.05*j,.06,cy,n=6)
        ring(H+V((-.2,.25,.25)),.62,.028,emi('hal','#ff7af0',2),rx=math.pi/2)
    return [1.05,1.45,1.95,2.45][s-1]
FN=dict(lion=lion,turtle=turtle,bird=bird,deer=deer,dragon=dragon)
def bounds():
    bpy.context.view_layer.update(); g=bpy.context.evaluated_depsgraph_get(); P=[o.matrix_world@V(q) for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE') for q in o.evaluated_get(g).bound_box]; return min(p.x for p in P),max(p.x for p in P),min(p.z for p in P),max(p.z for p in P)
YAW=-math.radians(30)
def finish(k,sx=1,pitch=0,dx=0):
    bpy.context.view_layer.update()
    M=Matrix.Translation((dx,0,0))@Matrix.Rotation(YAW,4,'Z')@Matrix.Rotation(pitch,4,'Y')@Matrix.Diagonal((k*sx,k,k/sx,1))
    for o in bpy.context.scene.collection.objects:
        if o.type in('MESH','CURVE'): o.matrix_world=M@o.matrix_world
def jobs():
    L=[]
    for n,fn in FN.items():
        for s in range(1,5):
            t=TALL[s-1]; fl=n in('bird','dragon'); W=int(t*40*2.6)//2*2+36; H=int(t*40*1.75)//2*2+30
            def J(a,k,sx=1,pitch=0,dx=0,ppm=PPM,W=W,H=H,**p): L.append((f'{n}{s}-{a}',k,W,H,ppm,lambda n=n,fn=fn,s=s,t=t:finish(t/REAL[n][s-1],sx,pitch,dx*t) if fn(s,**p) else 0))
            for i in range(6): J('walk',i,ph=i/6*TAU,walk=1,wing=.55*sin(i/6*TAU)+.1,head=.02*sin(i/6*TAU*2),pitch=.03*sin(i/6*TAU))
            for i in range(3): J('idle',i,ph=i/3*TAU,wing=.4*sin(i/3*TAU)+.1,sx=1+.02*sin(i/3*TAU))
            J('hit',0,ph=.6,walk=.4,pitch=-.22,dx=-.06,wing=.8,head=.05); J('hit',1,ph=2,walk=1,pitch=.22,dx=.16,sx=1.08,open=1,wing=-.4); J('hit',2,ph=2.6,walk=.6,pitch=.1,dx=.06,open=.5,wing=0)
            J('cast',0,pitch=-.12,sx=.93,glow=.4,wing=.7,shut=True); J('cast',1,pitch=-.2,sx=.95,glow=.8,wing=1.0,open=.6,head=.05); J('cast',2,pitch=.12,sx=1.06,glow=1,wing=.3,open=1.1)
            J('hurt',0,pitch=-.25,sx=.93,shut=True,wing=.9,open=.6,ph=1,walk=.5)
            J('icon',0,ppm=1,W=[48,48,50,58][s-1],H=[48,48,50,58][s-1],wing=.45,ph=.6)
    return L
REAL=dict(lion=[1.28,1.22,1.42,1.85],turtle=[1.08,1.12,1.45,1.95],bird=[.98,1.45,1.9,2.25],deer=[.98,1.38,1.82,2.35],dragon=[1.18,1.55,2.05,2.75])   # 建模時的實際高度
if __name__=='__main__':
    out=sys.argv[1]; part,of=[int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '0/1').split('/')]; flt=sys.argv[3].split(',') if len(sys.argv)>3 else None; os.makedirs(out,exist_ok=True)
    L=[j for j in jobs() if not flt or any(j[0].startswith(f) for f in flt)]
    for i,(n,k,W,H,ppm,go) in enumerate(L):
        if i%of!=part: continue
        MATS.clear(); rs.setup(int(os.environ.get('TH','1'))); go(); sc=bpy.context.scene; r=sc.render; r.resolution_x=W; r.resolution_y=H; c=sc.camera; c.data.ortho_scale=max(W,H)/ppm; e=math.radians(9); cz=(H/2-(4 if n.endswith('icon') else 14))/ppm; c.location=(0,-20*cos(e),cz*cos(e)+20*sin(e)); c.rotation_euler=(math.pi/2-e,0,0)
        if n.endswith('icon'): a,b,lo,hi=bounds(); c.data.ortho_scale=W/(W-5)*max(b-a,(hi-lo)*1.02)*.93; cz=(lo+hi)/2; c.location=((a+b)/2,-20*cos(e),cz*cos(e)+20*sin(e)+.0)
        elif os.environ.get('MEASURE'): print('BOX',n,k,[round(q,2) for q in bounds()],flush=True)
        r.filepath=f'{out}/{n}_{k:02d}.exr'; bpy.ops.render.render(write_still=True)
