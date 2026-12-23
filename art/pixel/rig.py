"""可擺姿勢的角色：每一格依姿勢參數重新生成網格，再整隻旋轉。面向 +x，鏡頭在 -y。"""
from kit import *
import numpy as np
D=math.radians
def within(M,fn):
    c=bpy.context.scene.collection.objects; n=len(c); r=fn()
    for o in list(c)[n:]: o.matrix_world=M@o.matrix_world
    return r
def T(x,y,z): return Matrix.Translation((x,y,z))
def Ry(a): return Matrix.Rotation(D(a),4,'Y')
def Rz(a): return Matrix.Rotation(D(a),4,'Z')
def Rx(a): return Matrix.Rotation(D(a),4,'X')
def ik(a,c,l1,l2,bend):
    d=c-a; l=min(d.length,(l1+l2)*.999); u=d.normalized(); x=(l*l+l1*l1-l2*l2)/(2*l); h=math.sqrt(max(0,l1*l1-x*x))
    b=V(bend); b=(b-u*b.dot(u)).normalized(); return a+u*x+b*h
BASE=dict(px=0,pz=.95,lean=8,head=0,tw=0,fF=(.24,.1),fB=(-.26,.1),tF=0,tB=0,g=(.42,1.12),wa=35,wy=0,wf=1,gap=.24,hold=1,
          hF=None,hB=None,yaw=-32,rot=0,lift=0,ca=236,cw=0,cp=0,cl=1,bend=1,eye=1,sq=1,wz=0)
def ribbon(a,ang0,ang1,length,width,wave,phase,m,nu=22,nv=26,jag=0,sway=0,spread=1.6,y0=0,k=.55,fold=.05):
    """披風／衣襬：沿角度曲線積分出來的布條"""
    pts=[V(a)]; n=60
    for i in range(n):
        v=i/n; q=D(ang0+(ang1-ang0)*v**k+wave*math.sin(v*6.5-phase)*(.25+v)); pts.append(pts[-1]+V((math.cos(q),0,math.sin(q)))*length/n)
    def f(u,v):
        s=(u-.5)*2; e=v*(1-jag*abs(math.sin(s*7.5+1))*(v>.93)); i=min(n-1,int(e*n)); p=pts[i].lerp(pts[i+1],e*n-i); t=(pts[i+1]-pts[i]).normalized(); nr=V((-t.z,0,t.x))
        w=width*(1+(spread-1)*v); return p+V((0,y0+s*w+sway*v,0))+nr*(math.sin(s*6+v*3-phase*.5)*fold*(.3+v)-abs(s)**2*.10*w)
    return sheet(f,m,nu=nu,nv=nv,solid=.02)
def greatsword(M,glow=0):
    go=mat('gold','#f0a838',metal=.85,rough=.32); lt=mat('leather','#4a2a30',rough=.7); bl=mat('blade','#dfe3f2',metal=.35,rough=.32,emit='#8f86a8',es=.10); b2=mat('blade2','#8d93b8',metal=.35,rough=.4)
    def go_():
        tube([V((-.34,0,0)),V((.16,0,0))],.035,lt); ball((-.38,0,0),.062,go)
        obj('gd',[(.16,0,.30),(.30,0,.36),(.24,0,.1),(.30,0,0),(.24,0,-.1),(.30,0,-.36),(.16,0,-.30),(.1,0,0)],[(0,1,2,3,4,5,6,7)],go,smooth=False,solid=.1,bevel=.02); ball((.2,-.07,0),.06,emi('rgem','#ff4a1a',5))
        prof=[(.24,.135),(.5,.125),(1.12,.155),(1.34,.125),(1.56,0)]
        for side,mm in ((1,bl),(-1,b2)):
            vs=[];fs=[]
            for x,w in prof: vs+=[(x,0,w*side),(x,-.045 if w else 0,0),(x,.045 if w else 0,0)]
            for i in range(4):
                a=i*3; fs+=[(a,a+1,a+4,a+3),(a+2,a,a+3,a+5)]
            obj('bl',vs,fs,mm,smooth=False)
        obj('core',[(.3,-.05,.02),(1.2,-.05,.014),(1.2,-.05,-.014),(.3,-.05,-.02)],[(0,1,2,3)],emi('core','#ff5a1e',3+glow*5),smooth=False)
        if glow:
            for q in (1,-1): tube([V((x,-.004,w*q)) for x,w in prof],.016,emi('bedge','#ffb04a',7),res=1)
    within(M,go_)
def scythe(M,wf,glow=0):
    si=mat('silver','#cdd9f2',metal=.7,rough=.3); hf=mat('haft','#3b3560',metal=.3,rough=.5); ice=mat('ice','#d8f4ff',metal=.2,rough=.2,emit='#4fb4ff',es=.35+glow*.8); ic2=mat('ice2','#5aa4e8',metal=.2,rough=.3,emit='#2f7bff',es=.35)
    def f_():
        tube([V((-.72,0,0)),V((1.28,0,0))],.034,hf); limb((-.8,0,0),(-.68,0,0),[(0,.005),(.5,.06),(1,.045)],si)
        for q in (.42,1.1): limb((q,0,0),(q+.09,0,0),[(0,.045),(.5,.062),(1,.045)],si)
        n=22; f=lambda q:V((1.26+.34*math.sin(q*2.0)-.62*q*q,0,wf*-(-.16+1.12*q-.06*q*q)))
        rows=[]
        for i in range(n+1):
            t=i/n; c=f(t); tn=(f(t+.01)-c).normalized(); nr=V((-tn.z,0,tn.x))*(-wf); w=.17*(1-t)**.75*(1+.3*math.sin(t*3))+.004
            if i<3: w*=.6+.13*i
            rows.append((c-nr*w,c,c+nr*w*.8,.04*(1-t)))
        for k,mm in ((0,ice),(1,ic2)):
            vs=[];fs=[]
            for a,b,c,h in rows: p=(a,b) if k==0 else (b,c); vs+=[p[0]+V((0,-h*(k),0)),p[1]+V((0,-h*(1-k),0))]
            for i in range(n): fs.append((i*2,i*2+1,i*2+3,i*2+2))
            obj('sc',vs,fs,mm,smooth=False,solid=.02)
        obj('spk',[(1.3,0,.05),(1.62,0,0),(1.3,0,-.05)],[(0,1,2)],si,solid=.04,smooth=False); ball((1.27,-.05,0),.06,emi('bgem','#5fe6ff',6))
    within(M,f_)
def knight(p):
    ar=mat('steel','#4d4a68',metal=.35,rough=.45); rd=mat('red','#e0263a',metal=.25,rough=.4); r2=mat('red2','#a5143a',metal=.2,rough=.5); dk=mat('dark','#2b2440',metal=.1,rough=.6); go=mat('gold','#f0a838',metal=.85,rough=.32); cl=mat('cape','#c21a34',rough=.85); cl2=mat('plume','#ff4a3a',rough=.8)
    body(p,dict(th=dk,plate=ar,shin=rd,trim=go,boot=ar,up=ar,fore=rd,glove=dk,torso=rd,belly=dk,rib=r2,belt=go,tk=1.0))
    ch,Mc,Mh,pel=p['_ch'],p['_Mc'],p['_Mh'],p['_pel']
    def chest():
        ball((.26,-.02,.02),(.06,.07,.09),emi('rgem','#ff4a1a',5)); tube([V((.2,-.24,.17)),V((.27,-.08,.05)),V((.27,.08,.05)),V((.2,.24,.17))],.022,go)
    within(Mc,chest)
    for s,y in ((p['_sF'],-1),(p['_sB'],1)):
        def pad():
            for k,(r,dz) in enumerate([(.27,.05),(.23,-.1)]): ball((0,y*.05*(k+1),dz),(r,r*.9,r*.8),rd if k==0 else r2,rot=(y*.5,0,0),cut=lambda c:c.z<-.1)
            ball((0,y*.05,.045),(.285,.255,.225),go,rot=(y*.5,0,0),cut=lambda c:c.z<-.12 or c.z>.08)
            limb((0,y*.12,.2),(-.1,y*.26,.46),[(0,.075),(1,.004)],go,n=8); limb((.13,y*.14,.16),(.13,y*.3,.32),[(0,.05),(1,.004)],go,n=8)
        within(T(*s)@p['_Rt'],pad)
    # 裙甲
    for a in np.linspace(-2.7,1.0,7):
        d=V((math.cos(a),math.sin(a)*.84,0)); q0=pel+d*.22; sw=.05*math.sin(a*3+p['cp']); q=q0+d*.15+V((-.06+sw,0,-.33)); M,l=frame(q0,q)
        obj('ta',[(-.11,0,0),(.11,0,0),(.125,0,l*.55),(0,0,l*1.1),(-.125,0,l*.55)],[(0,1,2,3,4)],r2 if int(a*10)%2 else rd,solid=.035,bevel=.01,M=T(*q0)@(Matrix(((-d.y,d.x,0),(-d.x,-d.y,.0),((q-q0).normalized()))).transposed().to_4x4()))
    def head():
        ball((0,0,.02),(.215,.19,.225),rd); ball((-.02,0,.02),(.222,.05,.235),go)
        obj('vis',[(.09,-.195,.1),(.27,0,.07),(.09,.195,.1),(.05,-.18,-.16),(.30,0,-.13),(.05,.18,-.16),(.18,0,-.25)],[(0,3,4,1),(1,4,5,2),(3,6,4),(4,6,5)],dk,smooth=False,solid=.03,bevel=.006)
        for s in (-1,1):
            e=p['eye']; obj('eye',[(.105,s*.205,.05+.035*e),(.275,s*.04,.02+.018*e),(.285,s*.04,-.012),(.105,s*.205,.05-.035)],[(0,1,2,3)],emi('reye','#ffd23a',7),smooth=False)
            tube([V((-.0,s*.16,.12)),V((-.05,s*.33,.17)),V((.02,s*.38,.36)),V((.16,s*.3,.52))],lambda t:.07*(1-t)+.006,go)
    within(Mh,head)
    top=Mh@V((-.05,0,.22))
    for k in range(7):
        a=k/6; ang=p['ca']+a*30-34; ribbon(top+V((-.03*a,(a-.5)*.03,0)),150-40*a,ang,.72+.16*math.sin(k*2.3),.035,16+p['cw'],p['cp']+k*.4,cl2 if k%2 else cl,nu=5,nv=16,spread=.35,fold=.01)
    bk=Mc@V((-.17,0,.2)); ribbon(bk,250,p['ca'],1.15*p['cl'],.32,12+p['cw'],p['cp'],cl,jag=.10,spread=1.75)
def reaper(p):
    cl=mat('cloth','#2c6ac8',rough=.8); c2=mat('cloth2','#1c3a8a',rough=.85); si=mat('silver','#cdd9f2',metal=.7,rough=.3); s2=mat('silver2','#7f8fc4',metal=.5,rough=.4); dk=mat('dark','#2b2440',metal=.1,rough=.6); bb=emi('bband','#59d8ff',4)
    body(p,dict(th=c2,plate=c2,shin=si,trim=s2,boot=dk,up=cl,fore=si,glove=dk,torso=cl,belly=c2,rib=s2,belt=si,tk=.86,band=bb))
    Mc,Mh,pel=p['_Mc'],p['_Mh'],p['_pel']; ch=p['_ch']
    within(Mc,lambda:ball((.24,-.03,.02),(.06,.06,.08),emi('bgem','#5fe6ff',6)))
    for s,y in ((p['_sF'],-1),(p['_sB'],1)):
        def pad():
            for k,(r,dz) in enumerate([(.21,.05),(.18,-.08)]): ball((0,y*.05*(k+1),dz),(r,r*.9,r*.8),si if k==0 else s2,rot=(y*.5,0,0),cut=lambda c:c.z<-.08)
        within(T(*s)@p['_Rt'],pad)
    for k,y in enumerate((-.17,.0,.17)): ribbon(pel+V((-.1+(.02 if y else -.04),y,.06)),255,p['ca']+(k-1)*9,.98*p['cl'],.13,14+p['cw'],p['cp']+k*.9,cl if k!=1 else c2,nu=14,nv=24,jag=.18,spread=1.5)
    def mantle(u,v):
        a=u*math.tau; r=.12+.27*v; return V((-.02+math.cos(a)*r,math.sin(a)*r*1.08,.33-.27*v**1.5-(.11*abs(math.sin(a*4)) if v>.93 else 0)))
    within(Mc,lambda:sheet(mantle,cl,nu=64,nv=14))
    def head():
        def hood(u,v):
            a=(u-.5)*4.3; t=v*math.pi*.93; r=math.sin(t); x=math.cos(a)*r; y=math.sin(a)*r; z=math.cos(t)
            return V((-(x*.26+.44*max(0,1-t/1.3)**1.6)-.03,y*.235,z*.27+.02+.05*max(0,1-t/1.2)**2))
        sheet(hood,cl,nu=40,nv=28,solid=.035); ball((-.01,0,-.01),(.19,.185,.22),mat('void','#070a24',rough=1))
        tube([V((-.03+.26*-math.cos((q-.5)*4.3)*math.sin(1.2),0,0)) if 0 else V((.02,.235*math.sin(D(w)),.02+.27*math.cos(D(w)))) for w,q in [(x,0) for x in range(-140,141,20)]],.022,si,res=2)
        for s in (-1,1): e=p['eye']; obj('e',[(.165,s*.135,.055+.03*e),(.2,s*.03,.0),(.2,s*.035,-.03),(.165,s*.125,-.0)],[(0,1,2,3)],emi('beye','#9ff6ff',8),smooth=False,solid=.01)
    within(Mh,head)
def body(p,m):
    """骨架、四肢與武器；k=粗細"""
    k=m['tk']; ak=m.get('ak',k); lk=m.get('lk',k); sw=m.get('sw',.30); pel=V((p['px'],0,p['pz'])); Rt=Ry(p['lean'])@Rz(p['tw']); ch=pel+Ry(p['lean']*.8)@V((0,0,.46)); Mc=T(*ch)@Rt; Rh=Ry(p['lean']*.35+p['head']); hd=ch+Rt@V((.05,0,.27))+Rh@V((.02,0,.21)); Mh=T(*hd)@Rh@Rz(p['tw']*.35)@Matrix.Scale(m.get('hs',1.22),4)
    sF,sB=ch+Rt@V((0,-sw,.13)),ch+Rt@V((0,sw,.13)); p.update(_pel=pel,_ch=ch,_Mc=Mc,_Mh=Mh,_sF=sF,_sB=sB,_Rt=Rt)
    for y,(fx,fz),tilt in ((-.15,p['fF'],p['tF']),(.15,p['fB'],p['tB'])):
        a=pel+V((0,y,-.04)); c=V((fx,y*m.get('st',1.35),fz)); b=ik(a,c,.46,.45,(1,y*.4,.15)); c=b+(c-b).normalized()*min(.5,(c-b).length)
        limb(a,b,[(0,.13*lk),(.3,.155*lk),(.8,.12*lk),(1,.1*lk)],m['th']); limb(a.lerp(b,.1),b.lerp(a,.18),[(0,.15*lk),(.25,.18*lk),(.75,.15*lk),(1,.13*lk)],m['plate'],sub=1)
        limb(b,c,[(0,.12*lk),(.35,.165*lk),(.75,.12*lk),(1,.13*lk)],m['shin'],sub=1); limb(b.lerp(c,.84),b.lerp(c,1.02),[(0,.135*lk),(.5,.15*lk),(1,.13*lk)],m.get('band',m['trim'])); ball(b+V((.04,0,0)),(.125*lk,.13*lk,.145*lk),m['trim'])
        Mf=T(*c)@Ry(tilt)
        def foot(): limb((-.13,0,-.03),(.34,0,-.045),[(0,.07),(.25,.115),(.62,.12),(.9,.07),(1,.02)],m['boot'],sy=1.05); limb((.12,0,-.0),(.33,0,-.035),[(0,.09),(.6,.09),(1,.02)],m['trim'],sy=.9)
        within(Mf,foot); p['_LF' if y<0 else '_LB']=(a,b,c,Mf)
    limb(pel+V((0,0,-.1)),ch+V((0,0,-.05)),[(0,.2*k),(.35,.185*k),(.7,.2*k),(1,.22*k)],m['belly'],sy=.86)
    within(Mc,lambda:[limb((-.02,0,-.26),(0,0,.26),[(0,.17*k),(.25,.24*k),(.6,.30*k),(.85,.27*k),(1,.13*k)],m['torso'],sy=.95,sub=1),*[limb((0,0,-.33+.09*i),(0,0,-.25+.09*i),[(0,(.19+.02*i)*k),(.55,(.225+.02*i)*k),(1,(.19+.02*i)*k)],m['rib'],sy=.92) for i in range(2)]])
    lathe([(.22*k,-.05),(.25*k,0),(.22*k,.05)],m['belt'],T(pel.x,0,pel.z+.05),sy=.9)
    limb(ch+Rt@V((.02,0,.2)),hd,[(0,.11),(1,.1)],m['belly'])
    # 武器與雙手
    wa,wy=D(p['wa']),D(p['wy']); d=V((math.cos(wa)*math.cos(wy),math.sin(wy),math.sin(wa)*math.cos(wy))); g=V((p['g'][0],-.16,p['g'][1])); up=V((-math.sin(wa),0,math.cos(wa))); side=d.cross(up).normalized(); up=side.cross(d); Mw=Matrix((d,-side,up)).transposed().to_4x4(); Mw.translation=g
    if Mw.determinant()<0: Mw=Matrix((d,side,up)).transposed().to_4x4(); Mw.translation=g
    if p['hold']==0:   # 武器背在背上
        q=D(118); d=V((math.cos(q),0,math.sin(q))); up=V((-math.sin(q),0,math.cos(q))); Mb=Matrix((d,V((0,1,0)),up)).transposed().to_4x4(); Mb.translation=V((.02,.0,-.5)); Mw=Mc@T(-.27,.1,0)@Mb
    p['_Mw']=Mw; p['tk']=k
    hF=V((p['hF'][0],-.26,p['hF'][1])) if p['hF'] else g+d*.05; hB=V((p['hB'][0],.26,p['hB'][1])) if p['hB'] else g-d*p['gap']
    for s,h,y in ((sF,hF,-1),(sB,hB,1)):
        l=(h-s).length; L=max(.37,l*.505); e=ik(s,h,L,L,(-.35*p['bend'],y*.8,-.8))
        limb(s,e,[(0,.12*ak),(.45,.135*ak),(1,.1*ak)],m['up'],sub=1); limb(e,h,[(0,.1*ak),(.3,.15*ak),(.75,.12*ak),(1,.125*ak)],m['fore'],sub=1); limb(e.lerp(h,.76),e.lerp(h,.92),[(0,.115*ak),(.5,.14*ak),(1,.115*ak)],m.get('band',m['trim'])); ball(e,(.11*ak,.11*ak,.11*ak),m['trim']); ball(h,(.115,.11,.11),m['glove']); p['_AF' if y<0 else '_AB']=(s,e,h)
    if p['who'] in (0,1): (greatsword if p['who']==0 else scythe)(*((Mw,p.get('glow',0)) if p['who']==0 else (Mw,p['wf'],p.get('glow',0))))
def pose(who,**k):
    """清掉上一格，生成新的一格。回傳武器尖端的位置"""
    for o in [o for o in bpy.context.scene.collection.objects if o.type in('MESH','CURVE')]: 
        dd=o.data; bpy.data.objects.remove(o); (bpy.data.meshes if isinstance(dd,bpy.types.Mesh) else bpy.data.curves).remove(dd)
    p={**BASE,**k,'who':who}; piv=T(p['px'],0,p['pz']+.1)
    M=T(0,0,p['lift'])@Rz(p['yaw'])@piv@Ry(p['rot'])@Matrix.Diagonal((1/math.sqrt(p['sq']),1,p['sq'],1))@piv.inverted()
    within(M,lambda:(knight if who==0 else reaper)(p)); return M@p['_Mw']@V((1.5,0,0))
